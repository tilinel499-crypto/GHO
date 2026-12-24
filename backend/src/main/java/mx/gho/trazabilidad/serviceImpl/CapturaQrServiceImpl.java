package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.CapturaQrRequest;
import mx.gho.trazabilidad.dto.request.IncidenciaRequest;
import mx.gho.trazabilidad.dto.response.CapturaQrAtencionResponse;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.Incidencia;
import mx.gho.trazabilidad.entity.RegistroCapturaQr;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.RegistroCapturaQrRepository;
import mx.gho.trazabilidad.service.IncidenciaService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class CapturaQrServiceImpl {

	private static final String TERMINAL_ORIGEN = "Atlacomulco";

	private final DiscoRepository discoRepository;
	private final RegistroCapturaQrRepository capturaRepository;
	private final EventoOperativoRepository eventoRepository;
	private final IncidenciaService incidenciaService;

	public CapturaQrServiceImpl(DiscoRepository discoRepository, RegistroCapturaQrRepository capturaRepository,
			EventoOperativoRepository eventoRepository, IncidenciaService incidenciaService) {
		this.discoRepository = discoRepository;
		this.capturaRepository = capturaRepository;
		this.eventoRepository = eventoRepository;
		this.incidenciaService = incidenciaService;
	}

	@Transactional(readOnly = true)
	public List<RegistroCapturaQr> findByDisk(Long discoId) {
		if (!discoRepository.existsById(discoId)) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado");
		}
		return capturaRepository.findByDisco_IdOrderByFechaRegistroDesc(discoId);
	}

	@Transactional(readOnly = true)
	public List<CapturaQrAtencionResponse> findLatestReviewAttentions() {
		return capturaRepository.findLatestReviewAttentions();
	}

	@Transactional
	public RegistroCapturaQr create(CapturaQrRequest request, String capturedBy) {
		Disco disk = discoRepository.findByIdForUpdate(request.discoId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
		var existingCapture = capturaRepository.findByClaveSincronizacion(request.claveSincronizacion());
		if (existingCapture.isPresent()) {
			RegistroCapturaQr existing = existingCapture.get();
			if (matchesRequest(existing, request, capturedBy)) return existing;
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"La clave de sincronización ya fue utilizada para otra captura.");
		}
		if (disk.isEliminado()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "No se puede registrar una operación para un disco en la papelera");
		}
		if (!disk.isActivo() || "Retirado".equalsIgnoreCase(disk.getEstado()) || "Destruido".equalsIgnoreCase(disk.getEstado())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "No se puede registrar una operación para un disco inactivo o retirado");
		}

		String incidentType = normalize(request.tipoIncidencia());
		String incidentDescription = normalize(request.descripcionIncidencia());
		if (request.tieneIncidencia() && (incidentType == null || incidentDescription == null)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Indica el tipo y la descripción de la incidencia");
		}

		Incidencia incident = null;
		if (request.tieneIncidencia()) {
			incident = incidenciaService.create(new IncidenciaRequest(
					disk.getId(), null, null, incidentType, incidentDescription, "Media", capturedBy,
					LocalDate.now(), null, List.of()));
		}

		RegistroCapturaQr registro = new RegistroCapturaQr();
		registro.setDisco(disk);
		registro.setNumeroUnidad(request.numeroUnidad().trim());
		registro.setTerminalOrigen(TERMINAL_ORIGEN);
		registro.setDestino(request.destino().trim());
		registro.setNombreChofer(request.nombreChofer().trim());
		registro.setTieneIncidencia(request.tieneIncidencia());
		registro.setAtendioRevision(request.atendioRevision());
		registro.setTipoIncidencia(request.tieneIncidencia() ? incidentType : null);
		registro.setDescripcionIncidencia(request.tieneIncidencia() ? incidentDescription : null);
		registro.setIncidencia(incident);
		registro.setCapturadoPor(capturedBy);
		registro.setClaveSincronizacion(request.claveSincronizacion());
		registro.setFechaRegistro(LocalDateTime.now());
		RegistroCapturaQr saved = capturaRepository.save(registro);

		EventoOperativo event = new EventoOperativo();
		event.setEntidadTipo("DISCO");
		event.setEntidadId(String.valueOf(disk.getId()));
		event.setAccion("CAPTURA_QR_REGISTRADA");
		event.setUsuario(capturedBy);
		event.setValorNuevo(limit("Unidad " + saved.getNumeroUnidad() + " · destino " + saved.getDestino(), 500));
		event.setNota(limit("Chofer: " + saved.getNombreChofer()
				+ (saved.isAtendioRevision() ? " · Revisión pendiente atendida" : "")
				+ (incident == null ? "" : " · Incidencia #" + incident.getId()), 1000));
		event.setFecha(saved.getFechaRegistro());
		eventoRepository.save(event);
		return saved;
	}

	private boolean matchesRequest(RegistroCapturaQr existing, CapturaQrRequest request, String capturedBy) {
		return existing.getDisco().getId().equals(request.discoId())
				&& existing.getCapturadoPor().equals(capturedBy)
				&& existing.getNumeroUnidad().equals(request.numeroUnidad().trim())
				&& existing.getDestino().equals(request.destino().trim())
				&& existing.getNombreChofer().equals(request.nombreChofer().trim())
				&& existing.isTieneIncidencia() == request.tieneIncidencia()
				&& existing.isAtendioRevision() == request.atendioRevision()
				&& equalNormalized(existing.getTipoIncidencia(), request.tieneIncidencia() ? normalize(request.tipoIncidencia()) : null)
				&& equalNormalized(existing.getDescripcionIncidencia(), request.tieneIncidencia() ? normalize(request.descripcionIncidencia()) : null);
	}

	private boolean equalNormalized(String first, String second) {
		return first == null ? second == null : first.equals(second);
	}

	private String normalize(String value) {
		return value == null || value.isBlank() ? null : value.trim();
	}

	private String limit(String value, int maxLength) {
		return value.length() <= maxLength ? value : value.substring(0, maxLength);
	}
}
