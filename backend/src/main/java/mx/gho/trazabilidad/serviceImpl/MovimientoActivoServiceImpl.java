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
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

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

	public MovimientoActivoServiceImpl(MovimientoActivoRepository movimientoRepository, DiscoRepository discoRepository,
			EventoOperativoRepository eventoRepository, TerminalRepository terminalRepository, UnidadRepository unidadRepository,
			ReservaInventarioRepository reservationRepository) {
		this.movimientoRepository = movimientoRepository;
		this.discoRepository = discoRepository;
		this.eventoRepository = eventoRepository;
		this.terminalRepository = terminalRepository;
		this.unidadRepository = unidadRepository;
		this.reservationRepository = reservationRepository;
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
	public MovimientoActivoResponse create(MovimientoActivoRequest request) {
		Disco disk = discoRepository.findByIdForUpdate(request.discoId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
		if (!disk.isActivo() || "Retirado".equalsIgnoreCase(disk.getEstado()) || "Destruido".equalsIgnoreCase(disk.getEstado())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "No se puede mover un disco retirado o inactivo");
		}
		if (!"RETIRO".equals(request.tipo()) && reservationRepository.existsByDiscoIdAndEstado(disk.getId(), "ACTIVA")) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Libera la reserva del disco antes de asignarlo o transferirlo");
		}
		if (!"RETIRO".equals(request.tipo()) && (request.terminal() == null || request.terminal().isBlank())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La terminal de destino es obligatoria");
		}
		Terminal destination = null;
		Unidad destinationUnit = null;
		if (!"RETIRO".equals(request.tipo())) {
			destination = terminalRepository.findByNombre(request.terminal().trim())
					.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La terminal de destino no existe"));
			if (!destination.isActivo()) throw new ResponseStatusException(HttpStatus.CONFLICT, "La terminal de destino está inactiva");
			if (request.unidad() != null && !request.unidad().isBlank()) {
				destinationUnit = unidadRepository.findByClave(request.unidad().trim())
						.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La unidad de destino no existe"));
				if (!destinationUnit.isActivo()) throw new ResponseStatusException(HttpStatus.CONFLICT, "La unidad de destino está inactiva");
				if (destinationUnit.getTerminal() != null && !destinationUnit.getTerminal().getId().equals(destination.getId())) {
					throw new ResponseStatusException(HttpStatus.CONFLICT, "La unidad no pertenece a la terminal de destino");
				}
			}
		}
		if (!"RETIRO".equals(request.tipo()) && request.bahia() != null && !request.bahia().isBlank()) {
			boolean occupied = discoRepository.findByActivoTrue().stream()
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
		String after = retirement ? "Retirado · " + before : location(request.unidad(), request.terminal(), request.dvr(), request.rack(), request.bahia());

		MovimientoActivo movement = new MovimientoActivo();
		movement.setDisco(disk);
		movement.setTipo(request.tipo());
		movement.setAntes(before);
		movement.setDespues(after);
		movement.setResponsable(request.responsable().trim());
		movement.setMotivo(request.motivo().trim());
		movement.setFecha(request.fecha());
		movement = movimientoRepository.saveAndFlush(movement);

		if (retirement) {
			disk.setEstado("Retirado");
			disk.setActivo(false);
			disk.setFechaRetiro(request.fecha());
			disk.setMotivoRetiro(request.motivo().trim());
			disk.setUnidadClave(null);
			disk.setUnidadActual(null);
			disk.setTerminalActual(null);
			disk.setTerminalNombre(null);
			disk.setGrabador(null);
			disk.setRack(null);
			disk.setBahia(null);
		} else {
			disk.setUnidadClave(blankToNull(request.unidad()));
			disk.setUnidadActual(destinationUnit);
			disk.setTerminalActual(destination);
			disk.setTerminalNombre(destination.getNombre());
			disk.setGrabador(blankToNull(request.dvr()));
			disk.setRack(blankToNull(request.rack()));
			disk.setBahia(blankToNull(request.bahia()));
		}
		String nextLifecycleStage = retirement ? "Retirado" : "Asignado";
		if (!previousLifecycleStage.equals(nextLifecycleStage)) {
			disk.setEtapaCicloVida(nextLifecycleStage);
			disk.setFechaInicioEtapa(request.fecha().atStartOfDay());
			recordLifecycleEvent(disk, previousLifecycleStage, nextLifecycleStage, request.responsable(), request.motivo());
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
	}

	private String value(String value) { return value == null || value.isBlank() ? "—" : value.trim(); }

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
