package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.RegistrarPruebaRestauracionRequest;
import mx.gho.trazabilidad.dto.response.EstadoRespaldosResponse;
import mx.gho.trazabilidad.dto.response.PruebaRestauracionResponse;
import mx.gho.trazabilidad.dto.response.RespaldoBaseDatosResponse;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.PruebaRestauracionRespaldo;
import mx.gho.trazabilidad.entity.RespaldoBaseDatos;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.PruebaRestauracionRespaldoRepository;
import mx.gho.trazabilidad.repository.RespaldoBaseDatosRepository;
import mx.gho.trazabilidad.service.RespaldosService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class RespaldosServiceImpl implements RespaldosService {
    private static final Logger LOGGER = LoggerFactory.getLogger(RespaldosServiceImpl.class);
    private static final String RUNNING = "EN_PROCESO";
    private static final String VERIFIED = "VERIFICADO";
    private static final String FAILED = "FALLIDO";
    private static final String VERIFICATION_FAILED = "VERIFICACION_FALLIDA";
    private static final Duration COMMAND_TIMEOUT = Duration.ofMinutes(20);
    private static final DateTimeFormatter FILE_TIMESTAMP = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss-SSS");

    private final RespaldoBaseDatosRepository backupRepository;
    private final PruebaRestauracionRespaldoRepository restoreTestRepository;
    private final EventoOperativoRepository eventRepository;
    private final String backupDirectory;
    private final String jdbcUrl;
    private final String databaseUsername;
    private final String databasePassword;
    private final String pgDumpExecutable;
    private final String pgRestoreExecutable;

    public RespaldosServiceImpl(RespaldoBaseDatosRepository backupRepository,
            PruebaRestauracionRespaldoRepository restoreTestRepository,
            EventoOperativoRepository eventRepository,
            @Value("${gho.backup.directory:}") String backupDirectory,
            @Value("${spring.datasource.url:}") String jdbcUrl,
            @Value("${spring.datasource.username:}") String databaseUsername,
            @Value("${spring.datasource.password:}") String databasePassword,
            @Value("${gho.backup.pg-dump:pg_dump}") String pgDumpExecutable,
            @Value("${gho.backup.pg-restore:pg_restore}") String pgRestoreExecutable) {
        this.backupRepository = backupRepository;
        this.restoreTestRepository = restoreTestRepository;
        this.eventRepository = eventRepository;
        this.backupDirectory = backupDirectory;
        this.jdbcUrl = jdbcUrl;
        this.databaseUsername = databaseUsername;
        this.databasePassword = databasePassword;
        this.pgDumpExecutable = pgDumpExecutable;
        this.pgRestoreExecutable = pgRestoreExecutable;
    }

    @Override
    public EstadoRespaldosResponse status() {
        if (backupDirectory.isBlank()) {
            return new EstadoRespaldosResponse(false,
                    "Respaldo automático desactivado. Configura GHO_BACKUP_DIRECTORY en el servidor.");
        }
        if (!jdbcUrl.startsWith("jdbc:postgresql://")) {
            return new EstadoRespaldosResponse(false,
                    "Los respaldos solo se habilitan cuando el backend está configurado con PostgreSQL.");
        }
        return new EstadoRespaldosResponse(true,
                "Respaldo manual disponible. La aplicación no programa ejecuciones ni elimina archivos automáticamente.");
    }

    @Override
    public List<RespaldoBaseDatosResponse> findAll(int limite) {
        return backupRepository.findAllByOrderByFechaInicioDesc(
                        PageRequest.of(0, Math.max(1, Math.min(limite, 200))))
                .stream().map(this::toResponse).toList();
    }

    @Override
    public RespaldoBaseDatosResponse create(String usuario) {
        requireConfiguration();
        DbTarget target = parseTarget();
        Path directory = configuredDirectory();
        Path logFile = null;
        Path archive = null;
        RespaldoBaseDatos run = new RespaldoBaseDatos();
        run.setNombreArchivo(createFileName(target.database()));
        run.setBaseDatos(target.database());
        run.setCreadoPor(usuario);
        run.setEstado(RUNNING);
        run.setFechaInicio(LocalDateTime.now());
        run = backupRepository.save(run);
        try {
            Files.createDirectories(directory);
            archive = resolveArchive(directory, run.getNombreArchivo());
            logFile = directory.resolve("." + run.getId() + ".backup-process.log");
            runCommand(buildDumpCommand(target, archive), logFile);
            if (!Files.isRegularFile(archive) || Files.size(archive) == 0) {
                throw new IOException("pg_dump no creó un archivo de respaldo válido");
            }
            String checksum = sha256(archive);
            runCommand(List.of(pgRestoreExecutable, "--list", archive.toString()), logFile);
            run.setEstado(VERIFIED);
            run.setTamanoBytes(Files.size(archive));
            run.setSha256(checksum);
            run.setFechaFin(LocalDateTime.now());
            run.setFechaVerificacion(LocalDateTime.now());
            run.setDetalle("Archivo generado y validado con pg_restore --list; no se ejecutó una restauración.");
            RespaldoBaseDatos saved = backupRepository.save(run);
            recordEvent(saved, "RESPALDO_CREADO_Y_VERIFICADO", null, saved.getEstado(), usuario,
                    "Archivo " + saved.getNombreArchivo() + "; SHA-256 " + checksum);
            return toResponse(saved);
        } catch (IOException | InterruptedException | IllegalStateException exception) {
            if (exception instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            String detail = exception.getMessage() == null ? "Falló el proceso de respaldo" : exception.getMessage();
            try {
                removePartialArchive(archive);
            } catch (IOException cleanupException) {
                detail += "; no se pudo retirar el archivo parcial: " + cleanupException.getMessage();
            }
            run.setEstado(FAILED);
            run.setFechaFin(LocalDateTime.now());
            run.setDetalle(truncate(detail, 1000));
            RespaldoBaseDatos failed = backupRepository.save(run);
            recordEvent(failed, "RESPALDO_FALLIDO", RUNNING, FAILED, usuario, failed.getDetalle());
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "No se pudo completar el respaldo: " + failed.getDetalle(), exception);
        } finally {
            if (logFile != null) {
                deleteTemporaryLog(logFile);
            }
        }
    }

    @Override
    public RespaldoBaseDatosResponse verify(Long id, String usuario) {
        RespaldoBaseDatos backup = requireBackup(id);
        Path archive = resolveArchive(configuredDirectory(), backup.getNombreArchivo());
        try {
            if (!Files.isRegularFile(archive)) {
                throw new IOException("El archivo de respaldo no se encuentra en el directorio configurado");
            }
            String actualHash = sha256(archive);
            if (backup.getSha256() == null || !backup.getSha256().equalsIgnoreCase(actualHash)) {
                throw new IOException("El SHA-256 del archivo no coincide con el registrado");
            }
            Path logFile = archive.resolveSibling("." + backup.getId() + ".verify-process.log");
            try {
                runCommand(List.of(pgRestoreExecutable, "--list", archive.toString()), logFile);
            } finally {
                deleteTemporaryLog(logFile);
            }
            backup.setEstado(VERIFIED);
            backup.setTamanoBytes(Files.size(archive));
            backup.setFechaVerificacion(LocalDateTime.now());
            backup.setDetalle("SHA-256 y estructura del archivo verificados; la restauración aún debe probarse en un destino aislado.");
            RespaldoBaseDatos saved = backupRepository.save(backup);
            recordEvent(saved, "RESPALDO_VERIFICADO", null, saved.getEstado(), usuario, saved.getDetalle());
            return toResponse(saved);
        } catch (IOException | InterruptedException exception) {
            if (exception instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            backup.setEstado(VERIFICATION_FAILED);
            backup.setFechaVerificacion(LocalDateTime.now());
            backup.setDetalle(truncate(exception.getMessage() == null ? "No se pudo verificar el respaldo" : exception.getMessage(), 1000));
            RespaldoBaseDatos saved = backupRepository.save(backup);
            recordEvent(saved, "VERIFICACION_RESPALDO_FALLIDA", null, saved.getEstado(), usuario, saved.getDetalle());
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El respaldo no pasó la verificación: " + saved.getDetalle(), exception);
        }
    }

    @Override
    public RespaldoBaseDatosResponse recordRestoreTest(Long id, RegistrarPruebaRestauracionRequest request, String usuario) {
        RespaldoBaseDatos backup = requireBackup(id);
        if (!VERIFIED.equals(backup.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Verifica el archivo antes de registrar una prueba de restauración");
        }
        String destination = request.destino().trim();
        if (destination.equalsIgnoreCase(backup.getBaseDatos())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La prueba debe realizarse en una base aislada, no sobre la base de origen");
        }
        PruebaRestauracionRespaldo restoreTest = new PruebaRestauracionRespaldo();
        restoreTest.setRespaldo(backup);
        restoreTest.setDestino(destination);
        restoreTest.setResultado(request.resultado());
        restoreTest.setEvidencia(request.evidencia().trim());
        restoreTest.setVerificadoPor(usuario);
        restoreTest.setFechaPrueba(LocalDateTime.now());
        restoreTestRepository.save(restoreTest);
        recordEvent(backup, "PRUEBA_RESTAURACION_DOCUMENTADA", null, request.resultado(), usuario,
                destination + ": " + request.evidencia().trim());
        return toResponse(backup);
    }

    private void requireConfiguration() {
        EstadoRespaldosResponse status = status();
        if (!status.configurado()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, status.mensaje());
        }
    }

    private DbTarget parseTarget() {
        try {
            URI uri = URI.create(jdbcUrl.substring("jdbc:".length()));
            String path = uri.getPath();
            if (path == null || path.length() < 2) throw new IllegalArgumentException("La URL no incluye el nombre de la base");
            String database = URLDecoder.decode(path.substring(1), StandardCharsets.UTF_8);
            int port = uri.getPort() < 0 ? 5432 : uri.getPort();
            if (uri.getHost() == null || database.isBlank() || database.contains("/") || database.contains("\\")
                    || databaseUsername.isBlank()) {
                throw new IllegalArgumentException("La conexión PostgreSQL no tiene host, base o usuario válidos");
            }
            return new DbTarget(uri.getHost(), port, database, databaseUsername);
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "No se pudo leer de forma segura la configuración de PostgreSQL para respaldo", exception);
        }
    }

    private Path configuredDirectory() {
        if (backupDirectory.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Configura GHO_BACKUP_DIRECTORY en el servidor");
        }
        return Path.of(backupDirectory).toAbsolutePath().normalize();
    }

    private Path resolveArchive(Path directory, String fileName) {
        Path normalizedDirectory = directory.toAbsolutePath().normalize();
        Path archive = normalizedDirectory.resolve(fileName).normalize();
        if (!archive.startsWith(normalizedDirectory)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nombre de archivo de respaldo no válido");
        }
        return archive;
    }

    private List<String> buildDumpCommand(DbTarget target, Path archive) {
        List<String> command = new ArrayList<>(List.of(pgDumpExecutable, "--format=custom", "--no-owner",
                "--no-acl", "--no-password", "--host", target.host(), "--port", String.valueOf(target.port()),
                "--username", target.username(), "--dbname", target.database(), "--file", archive.toString()));
        return command;
    }

    private void runCommand(List<String> command, Path logFile) throws IOException, InterruptedException {
        Files.deleteIfExists(logFile);
        ProcessBuilder builder = new ProcessBuilder(command).redirectErrorStream(true).redirectOutput(logFile.toFile());
        builder.environment().remove("PGPASSWORD");
        if (!databasePassword.isBlank()) {
            builder.environment().put("PGPASSWORD", databasePassword);
        }
        builder.environment().put("PGCONNECT_TIMEOUT", "15");
        Process process = builder.start();
        if (!process.waitFor(COMMAND_TIMEOUT.toMillis(), java.util.concurrent.TimeUnit.MILLISECONDS)) {
            process.destroyForcibly();
            process.waitFor();
            throw new IOException("La herramienta de PostgreSQL excedió el tiempo máximo permitido");
        }
        if (process.exitValue() != 0) {
            String output = Files.exists(logFile) ? Files.readString(logFile, StandardCharsets.UTF_8) : "";
            throw new IOException("Herramienta de PostgreSQL terminó con código " + process.exitValue()
                    + (output.isBlank() ? "" : ": " + truncate(output.trim(), 600)));
        }
    }

    private String sha256(Path archive) throws IOException {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            try (InputStream input = Files.newInputStream(archive)) {
                byte[] buffer = new byte[8192];
                int count;
                while ((count = input.read(buffer)) != -1) digest.update(buffer, 0, count);
            }
            return HexFormat.of().formatHex(digest.digest());
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 no está disponible", exception);
        }
    }

    private String createFileName(String database) {
        String safeDatabase = database.replaceAll("[^A-Za-z0-9_-]", "_").toLowerCase(Locale.ROOT);
        return "hdo_" + safeDatabase + "_" + LocalDateTime.now().format(FILE_TIMESTAMP)
                + "_" + UUID.randomUUID().toString().substring(0, 8) + ".dump";
    }

    private void removePartialArchive(Path archive) throws IOException {
        if (archive == null) return;
        Files.deleteIfExists(archive);
    }

    private void deleteTemporaryLog(Path logFile) {
        try {
            Files.deleteIfExists(logFile);
        } catch (IOException exception) {
            LOGGER.error("No se pudo eliminar el log temporal del proceso de respaldo: {}", logFile, exception);
        }
    }

    private String truncate(String value, int maxLength) {
        return value.length() <= maxLength ? value : value.substring(0, maxLength);
    }

    private RespaldoBaseDatos requireBackup(Long id) {
        return backupRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Respaldo no encontrado"));
    }

    private RespaldoBaseDatosResponse toResponse(RespaldoBaseDatos backup) {
        List<PruebaRestauracionResponse> tests = restoreTestRepository
                .findByRespaldoIdOrderByFechaPruebaDesc(backup.getId()).stream()
                .map(PruebaRestauracionResponse::from)
                .toList();
        return RespaldoBaseDatosResponse.from(backup, tests);
    }

    private void recordEvent(RespaldoBaseDatos backup, String action, String previous, String next,
            String user, String note) {
        EventoOperativo event = new EventoOperativo();
        event.setEntidadTipo("RESPALDO");
        event.setEntidadId(String.valueOf(backup.getId()));
        event.setAccion(action);
        event.setUsuario(user);
        event.setValorAnterior(previous);
        event.setValorNuevo(next);
        event.setNota(truncate(note, 1000));
        event.setFecha(LocalDateTime.now());
        eventRepository.save(event);
    }

    private record DbTarget(String host, int port, String database, String username) { }
}
