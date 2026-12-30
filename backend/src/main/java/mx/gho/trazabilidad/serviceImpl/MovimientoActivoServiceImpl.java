package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.MovimientoActivoRequest;
import mx.gho.trazabilidad.dto.response.MovimientoActivoResponse;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.MovimientoActivo;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.MovimientoActivoRepository;
import mx.gho.trazabilidad.repository.ReservaInventarioRepository;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.service.MovimientoActivoService;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
@Transactional
public class MovimientoActivoServiceImpl implements MovimientoActivoService {
	private final MovimientoActivoRepository movimientoRepository;
	private final DiscoRepository discoRepository;
	private final EventoOperativoRepository eventoRepository;
	private final TerminalRepository terminalRepository;
	private final UnidadRepository unidadRepository;
	private final ReservaInventarioRepository reservationRepository;
	private final TerminalAccessService terminalAccessService;
	private final OperationalFeedNotifier operationalFeedNotifier;

	public MovimientoActivoServiceImpl(MovimientoActivoRepository movimientoRepository, DiscoRepository discoRepository,
			EventoOperativoRepository eventoRepository, TerminalRepository terminalRepository, UnidadRepository unidadRepository,
			ReservaInventarioRepository reservationRepository, TerminalAccessService terminalAccessService,
			OperationalFeedNotifier operationalFeedNotifier) {
		this.movimientoRepository = movimientoRepository;
		this.discoRepository = discoRepository;
		this.eventoRepository = eventoRepository;
		this.terminalRepository = terminalRepository;
		this.unidadRepository = unidadRepository;
		this.reservationRepository = reservationRepository;
		this.terminalAccessService = terminalAccessService;
		this.operationalFeedNotifier = operationalFeedNotifier;
	}

	@Override
	@Transactional(readOnly = true)
	public List<MovimientoActivoResponse> findAll(Long discoId) {
		List<MovimientoActivo> movements = discoId == null
				? movimientoRepository.findAllByOrderByFechaDesc()
				: movimientoRepository.findByDiscoIdOrderByFechaDesc(discoId);
		return movements.stream().map(MovimientoActivoResponse::from).toList();
	}

	@Override
	public MovimientoActivoResponse create(MovimientoActivoRequest request, String username, boolean globalAccess) {
		Disco disk = discoRepository.findByIdForUpdate(request.discoId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
		terminalAccessService.requireDiskAccess(disk, username, globalAccess);
		if (!disk.isActivo() || "Retirado".equalsIgnoreCase(disk.getEstado()) || "Destruido".equalsIgnoreCase(disk.getEstado())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "No se puede mover un disco retirado o inactivo");
		}
		if (!"RETIRO".equals(request.tipo()) && reservationRepository.existsByDiscoIdAndEstado(disk.getId(), "ACTIVA")) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Libera la reserva del disco antes de asignarlo o transferirlo");
		}
		if (!"RETIRO".equals(request.tipo()) && (request.terminal() == null || request.terminal().isBlank())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La terminal de destino es obligatoria");
		}
		if ("RETIRO".equals(request.tipo()) && !hasText(request.ubicacionResguardo())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Indica la ubicación de resguardo del disco retirado");
		}
		Terminal destination = null;
		Unidad destinationUnit = null;
		if (!"RETIRO".equals(request.tipo())) {
			destination = terminalRepository.findByNombre(request.terminal().trim())
					.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La terminal de destino no existe"));
			if (!destination.isActivo()) throw new ResponseStatusException(HttpStatus.CONFLICT, "La terminal de destino está inactiva");
			Terminal source = currentTerminal(disk);
			if (source == null && hasText(disk.getTerminalNombre())) {
				throw new ResponseStatusException(HttpStatus.CONFLICT,
						"Asigna una región a la terminal de origen antes de mover el disco.");
			}
			if (source != null && !source.getId().equals(destination.getId())) {
				if (source.getRegion() == null || destination.getRegion() == null) {
					throw new ResponseStatusException(HttpStatus.CONFLICT,
							"Asigna una región a las terminales de origen y destino antes de mover el disco.");
				}
				if (!source.getRegion().getId().equals(destination.getRegion().getId())) {
					throw new ResponseStatusException(HttpStatus.CONFLICT,
							"Los traslados entre regiones requieren autorización del coordinador de la terminal destino.");
				}
			}
			terminalAccessService.requireDestinationAccess(destination, username, globalAccess);
			if (request.unidad() != null && !request.unidad().isBlank()) {
				destinationUnit = unidadRepository.findByClave(request.unidad().trim())
						.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La unidad de destino no existe"));
				if (!destinationUnit.isActivo()) throw new ResponseStatusException(HttpStatus.CONFLICT, "La unidad de destino está inactiva");
				terminalAccessService.requireUnitAccess(destinationUnit, username, globalAccess);
				if (destinationUnit.getTerminal() != null && !destinationUnit.getTerminal().getId().equals(destination.getId())) {
					throw new ResponseStatusException(HttpStatus.CONFLICT, "La unidad no pertenece a la terminal de destino");
				}
			}
		}
		if (!"RETIRO".equals(request.tipo()) && request.bahia() != null && !request.bahia().isBlank()) {
			boolean occupied = discoRepository.findByActivoTrueAndEliminadoFalse().stream()
					.filter(existing -> !existing.getId().equals(disk.getId()))
					.filter(existing -> !"Retirado".equalsIgnoreCase(existing.getEstado()) && !"Destruido".equalsIgnoreCase(existing.getEstado()))
					.anyMatch(existing -> equalsIgnoreCase(existing.getTerminalNombre(), request.terminal())
							&& equalsIgnoreCase(existing.getGrabador(), request.dvr())
							&& equalsIgnoreCase(existing.getBahia(), request.bahia()));
			if (occupied) throw new ResponseStatusException(HttpStatus.CONFLICT, "La bahía ya está ocupada por otro disco activo");
		}

		String before = location(disk.getUnidadClave(), disk.getTerminalNombre(), disk.getGrabador(), disk.getRack(), disk.getBahia());
		String previousLifecycleStage = lifecycleStage(disk);
		boolean retirement = "RETIRO".equals(request.tipo());
		LocalDate movementDate = LocalDate.now();
		String after = retirement
				? "Retirado · " + before + " · Resguardo: " + request.ubicacionResguardo().trim()
				: location(request.unidad(), request.terminal(), request.dvr(), request.rack(), request.bahia());

		MovimientoActivo movement = new MovimientoActivo();
		movement.setDisco(disk);
		Unidad affectedUnit = destinationUnit;
		if (affectedUnit == null && disk.getUnidadActual() != null) {
			affectedUnit = disk.getUnidadActual();
		} else if (affectedUnit == null && disk.getUnidadClave() != null) {
			affectedUnit = unidadRepository.findByClave(disk.getUnidadClave()).orElse(null);
		}
		movement.setUnidad(affectedUnit);
		movement.setTipo(request.tipo());
		movement.setAntes(before);
		movement.setDespues(after);
		movement.setResponsable(username);
		movement.setMotivo(request.motivo().trim());
		movement.setFecha(movementDate);
		movement = movimientoRepository.saveAndFlush(movement);

		if (retirement) {
			disk.setEstado("Retirado");
			disk.setActivo(false);
			disk.setFechaRetiro(movementDate);
			disk.setMotivoRetiro(request.motivo().trim());
			disk.setUnidadClave(null);
			disk.setUnidadActual(null);
			disk.setUbicacionResguardo(request.ubicacionResguardo().trim());
			disk.setTerminalActual(null);
			disk.setTerminalNombre(null);
			disk.setGrabador(null);
			disk.setGrabadorActual(null);
			disk.setRack(null);
			disk.setBahia(null);
		} else {
			disk.setUbicacionResguardo(null);
			disk.setUnidadClave(blankToNull(request.unidad()));
			disk.setUnidadActual(destinationUnit);
			disk.setTerminalActual(destination);
			disk.setTerminalNombre(destination.getNombre());
			String destinationRecorder = blankToNull(request.dvr());
			String destinationBay = blankToNull(request.bahia());
			boolean keepsRegisteredRecorder = disk.getGrabadorActual() != null
					&& disk.getGrabadorActual().getTerminal() != null
					&& disk.getGrabadorActual().getTerminal().getId().equals(destination.getId())
					&& equalsIgnoreCase(disk.getGrabador(), destinationRecorder)
					&& equalsIgnoreCase(disk.getBahia(), destinationBay);
			disk.setGrabador(destinationRecorder);
			if (!keepsRegisteredRecorder) disk.setGrabadorActual(null);
			disk.setRack(blankToNull(request.rack()));
			disk.setBahia(destinationBay);
		}
		String nextLifecycleStage = retirement ? "Retirado" : "Asignado";
		if (!previousLifecycleStage.equals(nextLifecycleStage)) {
			disk.setEtapaCicloVida(nextLifecycleStage);
			disk.setFechaInicioEtapa(movementDate.atStartOfDay());
			recordLifecycleEvent(disk, previousLifecycleStage, nextLifecycleStage, username, request.motivo());
		}
		discoRepository.save(disk);
		recordEvent(movement);
		return MovimientoActivoResponse.from(movement);
	}

	private String location(String unit, String terminal, String recorder, String rack, String bay) {
		return String.join(" / ", List.of(value(unit), value(terminal), value(recorder), value(rack), value(bay)));
	}

	private String lifecycleStage(Disco disk) {
		if (disk.getEtapaCicloVida() != null) return disk.getEtapaCicloVida();
		if ("Retirado".equalsIgnoreCase(disk.getEstado()) || "Destruido".equalsIgnoreCase(disk.getEstado())) return "Retirado";
		return disk.getUnidadClave() != null || disk.getTerminalNombre() != null ? "Asignado" : "Disponible";
	}

	private Terminal currentTerminal(Disco disk) {
		if (disk.getTerminalActual() != null) return disk.getTerminalActual();
		if (disk.getUnidadActual() != null && disk.getUnidadActual().getTerminal() != null) {
			return disk.getUnidadActual().getTerminal();
		}
		if (disk.getUnidadClave() != null && !disk.getUnidadClave().isBlank()) {
			Unidad unit = unidadRepository.findByClave(disk.getUnidadClave().trim()).orElse(null);
			if (unit != null && unit.getTerminal() != null) return unit.getTerminal();
		}
		return hasText(disk.getTerminalNombre())
				? terminalRepository.findFirstByNombreIgnoreCaseOrderByIdAsc(disk.getTerminalNombre().trim()).orElse(null)
				: null;
	}

	private void recordLifecycleEvent(Disco disk, String previous, String next, String user, String note) {
		EventoOperativo event = new EventoOperativo();
		event.setEntidadTipo("DISCO");
		event.setEntidadId(String.valueOf(disk.getId()));
		event.setAccion("CICLO_VIDA_ACTUALIZADO");
		event.setUsuario(user.trim());
		event.setValorAnterior(previous);
		event.setValorNuevo(next);
		event.setNota(note.trim());
		event.setFecha(LocalDateTime.now());
		eventoRepository.save(event);
		operationalFeedNotifier.publishAfterCommit();
	}

	private String value(String value) { return value == null || value.isBlank() ? "—" : value.trim(); }

	private boolean hasText(String value) { return value != null && !value.isBlank(); }

	private String blankToNull(String value) { return value == null || value.isBlank() ? null : value.trim(); }

	private boolean equalsIgnoreCase(String first, String second) {
		return first != null && second != null && first.equalsIgnoreCase(second);
	}

	private void recordEvent(MovimientoActivo movement) {
		EventoOperativo event = new EventoOperativo();
		event.setEntidadTipo("DISCO");
		event.setEntidadId(String.valueOf(movement.getDisco().getId()));
		event.setAccion(movement.getTipo());
		event.setUsuario(movement.getResponsable());
		event.setValorAnterior(movement.getAntes());
		event.setValorNuevo(movement.getDespues());
		event.setNota(movement.getMotivo());
		event.setFecha(LocalDateTime.now());
		eventoRepository.save(event);
	}
}
