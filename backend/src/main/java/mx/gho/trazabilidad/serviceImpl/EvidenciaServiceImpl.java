package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.entity.ArchivoEvidencia;
import mx.gho.trazabilidad.repository.ArchivoEvidenciaRepository;
import mx.gho.trazabilidad.service.EvidenciaService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.ByteArrayInputStream;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.zip.ZipInputStream;

@Service
@Transactional
public class EvidenciaServiceImpl implements EvidenciaService {
	private static final long MAX_FILE_SIZE = 10 * 1024 * 1024;
	private static final Set<String> TARGET_TYPES = Set.of("DISCO", "MOVIMIENTO", "INCIDENCIA", "INTERVENCION", "REEMPLAZO",
			"INSPECCION_FISICA",
			"ORDEN_TRABAJO", "RECEPCION", "REVISION", "COMENTARIO", "SOLICITUD", "TERMINAL", "GRABADOR", "CAMARA", "RACK");
	private static final Set<String> CONTENT_TYPES = Set.of("image/jpeg", "image/png", "image/webp", "application/pdf",
			"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "text/csv");

	private final ArchivoEvidenciaRepository repository;
	private final Path storageDirectory;

	public EvidenciaServiceImpl(ArchivoEvidenciaRepository repository,
			@Value("${gho.evidence.directory:${user.home}/gho-evidence}") String storageDirectory) {
		this.repository = repository;
		this.storageDirectory = Path.of(storageDirectory).toAbsolutePath().normalize();
	}

	@Override
	@Transactional(readOnly = true)
	public List<ArchivoEvidencia> findAll(String tipoObjetivo, String idObjetivo) {
		String type = normalizeTargetType(tipoObjetivo);
		String targetId = normalizeTargetId(idObjetivo);
		return repository.findByTipoObjetivoAndIdObjetivoOrderByFechaCreacionDesc(type, targetId);
	}

	@Override
	public ArchivoEvidencia save(String tipoObjetivo, String idObjetivo, MultipartFile archivo, String usuario) {
		String type = normalizeTargetType(tipoObjetivo);
		String targetId = normalizeTargetId(idObjetivo);
		if (archivo == null || archivo.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecciona un archivo no vacío");
		if (archivo.getSize() > MAX_FILE_SIZE) throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "El archivo supera el límite de 10 MB");
		if (usuario == null || usuario.isBlank()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "No se pudo identificar al usuario");

		byte[] contents;
		try {
			contents = archivo.getBytes();
		} catch (IOException error) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No se pudo leer el archivo", error);
		}
		String originalName = StringUtils.cleanPath(archivo.getOriginalFilename() == null ? "evidencia" : archivo.getOriginalFilename());
		originalName = originalName.substring(originalName.lastIndexOf('/') + 1).substring(Math.max(0, originalName.lastIndexOf('\\') + 1));
		if (originalName.isBlank()) originalName = "evidencia";
		if (originalName.length() > 255) originalName = originalName.substring(originalName.length() - 255);
		String contentType = detectContentType(contents, originalName);
		if (!CONTENT_TYPES.contains(contentType)) {
			throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
					"Solo se permiten imágenes JPG, PNG, WEBP, PDF, XLSX o CSV válidos");
		}

		String storedName = UUID.randomUUID().toString();
		Path destination = storageDirectory.resolve(storedName).normalize();
		if (!destination.startsWith(storageDirectory)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nombre de archivo no válido");
		try {
			Files.createDirectories(storageDirectory);
			Files.write(destination, contents);
		} catch (IOException error) {
			throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "No se pudo guardar el archivo de evidencia", error);
		}

		ArchivoEvidencia evidence = new ArchivoEvidencia();
		evidence.setTipoObjetivo(type);
		evidence.setIdObjetivo(targetId);
		evidence.setNombreOriginal(originalName);
		evidence.setNombreAlmacenado(storedName);
		evidence.setTipoContenido(contentType);
		evidence.setTamano(contents.length);
		evidence.setUsuario(usuario.trim());
		evidence.setFechaCreacion(LocalDateTime.now());
		try {
			return repository.save(evidence);
		} catch (RuntimeException error) {
			try {
				Files.deleteIfExists(destination);
			} catch (IOException cleanupError) {
				error.addSuppressed(cleanupError);
			}
			throw error;
		}
	}

	@Override
	@Transactional(readOnly = true)
	public Resource load(Long id) {
		ArchivoEvidencia evidence = findById(id);
		Path path = storageDirectory.resolve(evidence.getNombreAlmacenado()).normalize();
		if (!path.startsWith(storageDirectory) || !Files.isRegularFile(path)) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "El archivo de evidencia no está disponible");
		}
		return new FileSystemResource(path);
	}

	@Override
	@Transactional(readOnly = true)
	public ArchivoEvidencia findById(Long id) {
		return repository.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Evidencia no encontrada"));
	}

	@Override
	public void delete(Long id) {
		ArchivoEvidencia evidence = findById(id);
		Path path = storageDirectory.resolve(evidence.getNombreAlmacenado()).normalize();
		if (!path.startsWith(storageDirectory)) throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Ruta de evidencia no válida");
		try {
			Files.deleteIfExists(path);
		} catch (IOException error) {
			throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "No se pudo eliminar el archivo de evidencia", error);
		}
		repository.delete(evidence);
	}

	private String normalizeTargetType(String value) {
		if (value == null || !TARGET_TYPES.contains(value.trim().toUpperCase(Locale.ROOT))) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tipo de registro no válido");
		}
		return value.trim().toUpperCase(Locale.ROOT);
	}

	private String normalizeTargetId(String value) {
		if (value == null || !value.trim().matches("[A-Za-z0-9._:-]{1,100}")) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identificador de registro no válido");
		}
		return value.trim();
	}

	private String detectContentType(byte[] contents, String fileName) {
		String lowerName = fileName.toLowerCase(Locale.ROOT);
		if (contents.length >= 3 && (contents[0] & 0xFF) == 0xFF && (contents[1] & 0xFF) == 0xD8 && (contents[2] & 0xFF) == 0xFF) return "image/jpeg";
		if (contents.length >= 8 && (contents[0] & 0xFF) == 0x89 && contents[1] == 0x50 && contents[2] == 0x4E && contents[3] == 0x47) return "image/png";
		if (contents.length >= 12 && new String(contents, 0, 4, java.nio.charset.StandardCharsets.US_ASCII).equals("RIFF")
				&& new String(contents, 8, 4, java.nio.charset.StandardCharsets.US_ASCII).equals("WEBP")) return "image/webp";
		if (contents.length >= 5 && new String(contents, 0, 5, java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF-")) return "application/pdf";
		if (lowerName.endsWith(".xlsx") && isXlsxArchive(contents)) {
			return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
		}
		if (lowerName.endsWith(".csv") && isCsvText(contents)) return "text/csv";
		return "application/octet-stream";
	}

	private boolean isXlsxArchive(byte[] contents) {
		if (contents.length < 4 || contents[0] != 'P' || contents[1] != 'K') return false;
		boolean contentTypes = false;
		boolean workbook = false;
		try (ZipInputStream zip = new ZipInputStream(new ByteArrayInputStream(contents))) {
			java.util.zip.ZipEntry entry;
			while ((entry = zip.getNextEntry()) != null) {
				if ("[Content_Types].xml".equals(entry.getName())) contentTypes = true;
				if ("xl/workbook.xml".equals(entry.getName())) workbook = true;
				if (contentTypes && workbook) return true;
			}
		} catch (IOException ignored) {
			return false;
		}
		return false;
	}

	private boolean isCsvText(byte[] contents) {
		if (contents.length == 0) return false;
		for (byte value : contents) if (value == 0) return false;
		try {
			String text = StandardCharsets.UTF_8.newDecoder()
					.onMalformedInput(CodingErrorAction.REPORT)
					.onUnmappableCharacter(CodingErrorAction.REPORT)
					.decode(java.nio.ByteBuffer.wrap(contents)).toString();
			return text.contains(",") || text.contains(";") || text.contains("\n") || text.contains("\r");
		} catch (java.nio.charset.CharacterCodingException exception) {
			return false;
		}
	}
}
