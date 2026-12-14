package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.CrearReservaInventarioRequest;
import mx.gho.trazabilidad.dto.request.PoliticaInventarioRequest;
import mx.gho.trazabilidad.dto.response.InventarioResumenResponse;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.PoliticaInventario;
import mx.gho.trazabilidad.entity.ReservaInventario;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.PoliticaInventarioRepository;
import mx.gho.trazabilidad.repository.ReservaInventarioRepository;
import mx.gho.trazabilidad.service.InventarioService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@Transactional
public class InventarioServiceImpl implements InventarioService {
	private static final String CENTRAL_WAREHOUSE = "Almacén central";
	private static final String ACTIVE_RESERVATION = "ACTIVA";
	private static final String RELEASED_RESERVATION = "LIBERADA";

	private final DiscoRepository discoRepository;
	private final PoliticaInventarioRepository policyRepository;
	private final ReservaInventarioRepository reservationRepository;
	private final EventoOperativoRepository eventRepository;

	public InventarioServiceImpl(DiscoRepository discoRepository, PoliticaInventarioRepository policyRepository,
			ReservaInventarioRepository reservationRepository, EventoOperativoRepository eventRepository) {
		this.discoRepository = discoRepository;
		this.policyRepository = policyRepository;
		this.reservationRepository = reservationRepository;
		this.eventRepository = eventRepository;
	}

	@Override
	@Transactional(readOnly = true)
	public InventarioResumenResponse getSummary() {
		List<Disco> disks = discoRepository.findByEliminadoFalse();
		List<ReservaInventario> reservations = reservationRepository.findAllByEstadoOrderByFechaReservaDesc(ACTIVE_RESERVATION);
		Map<Long, ReservaInventario> reservationsByDisk = new LinkedHashMap<>();
		reservations.forEach(reservation -> reservationsByDisk.put(reservation.getDisco().getId(), reservation));
		Map<String, MutableStock> stockByLocation = new LinkedHashMap<>();
		MutableStock total = new MutableStock();

		for (Disco disk : disks) {
			String location = locationOf(disk);
			MutableStock locationStock = stockByLocation.computeIfAbsent(location, key -> new MutableStock());
			addDisk(total, disk, reservationsByDisk.containsKey(disk.getId()));
			addDisk(locationStock, disk, reservationsByDisk.containsKey(disk.getId()));
		}

		List<PoliticaInventario> policies = policyRepository.findAll();
		Map<String, PoliticaInventario> policiesByLocation = new LinkedHashMap<>();
		policies.forEach(policy -> policiesByLocation.put(normalizeLocation(policy.getUbicacion()), policy));
		policies.forEach(policy -> stockByLocation.computeIfAbsent(policy.getUbicacion(), key -> new MutableStock()));

		List<InventarioResumenResponse.UbicacionStock> locations = stockByLocation.entrySet().stream()
				.sorted(Map.Entry.comparingByKey(String.CASE_INSENSITIVE_ORDER))
				.map(entry -> toLocationStock(entry.getKey(), entry.getValue(), policiesByLocation.get(normalizeLocation(entry.getKey()))))
				.toList();
		List<InventarioResumenResponse.Reserva> reservationResponses = reservations.stream()
				.map(this::toReservation).toList();
		return new InventarioResumenResponse(total.total, total.available, total.assigned, total.review,
				total.damaged, total.repair, total.reserved, total.retired, locations, reservationResponses);
	}

	@Override
	public InventarioResumenResponse.UbicacionStock savePolicy(PoliticaInventarioRequest request) {
		String location = request.ubicacion().trim();
		if (request.stockMaximo() < request.stockMinimo() || request.puntoReorden() < request.stockMinimo()
				|| request.puntoReorden() > request.stockMaximo()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Define los niveles en orden: mínimo ≤ punto de reorden ≤ máximo");
		}
		PoliticaInventario policy = policyRepository.findByUbicacionIgnoreCase(location).orElseGet(PoliticaInventario::new);
		policy.setUbicacion(location);
		policy.setStockMinimo(request.stockMinimo());
		policy.setStockMaximo(request.stockMaximo());
		policy.setPuntoReorden(request.puntoReorden());
		policyRepository.save(policy);
		MutableStock stock = countAtLocation(location);
		return toLocationStock(location, stock, policy);
	}

	@Override
	public InventarioResumenResponse.Reserva reserve(CrearReservaInventarioRequest request, String responsable) {
		Disco disk = discoRepository.findByIdForUpdate(request.discoId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
		if (!disk.isActivo() || "Retirado".equalsIgnoreCase(disk.getEstado()) || "Destruido".equalsIgnoreCase(disk.getEstado())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "No se puede reservar un disco retirado o inactivo");
		}
		String stage = lifecycleStage(disk);
		if (!"Disponible".equals(stage) || hasText(disk.getUnidadClave())
				|| disk.getGrabadorActual() != null || hasText(disk.getGrabador())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"Solo se pueden reservar discos disponibles que no estén asignados a un autobús o grabador");
		}
		if (reservationRepository.existsByDiscoIdAndEstado(disk.getId(), ACTIVE_RESERVATION)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "El disco ya tiene una reserva activa");
		}
		if (request.fechaVencimiento() != null && request.fechaVencimiento().isBefore(LocalDate.now())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La fecha de vencimiento no puede estar en el pasado");
		}

		ReservaInventario reservation = new ReservaInventario();
		reservation.setDisco(disk);
		reservation.setDestino(request.destino().trim());
		reservation.setMotivo(request.motivo().trim());
		reservation.setResponsable(responsable.trim());
		reservation.setEstado(ACTIVE_RESERVATION);
		reservation.setFechaReserva(LocalDateTime.now());
		reservation.setFechaVencimiento(request.fechaVencimiento());
		ReservaInventario saved = reservationRepository.save(reservation);
		recordEvent(disk.getId(), "RESERVA_INVENTARIO_CREADA", "Disponible", "Reservado",
				responsable, saved.getDestino() + " · " + saved.getMotivo());
		return toReservation(saved);
	}

	@Override
	public InventarioResumenResponse.Reserva releaseReservation(Long id, String responsable) {
		ReservaInventario reservation = reservationRepository.findByIdAndEstado(id, ACTIVE_RESERVATION)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No existe una reserva activa con ese folio"));
		reservation.setEstado(RELEASED_RESERVATION);
		reservation.setFechaLiberacion(LocalDateTime.now());
		ReservaInventario saved = reservationRepository.save(reservation);
		recordEvent(saved.getDisco().getId(), "RESERVA_INVENTARIO_LIBERADA", "Reservado", "Disponible", responsable,
				"Reserva " + id + " liberada por " + responsable);
		return toReservation(saved);
	}

	private MutableStock countAtLocation(String location) {
		List<ReservaInventario> reservations = reservationRepository.findAllByEstadoOrderByFechaReservaDesc(ACTIVE_RESERVATION);
		Map<Long, Boolean> reserved = new LinkedHashMap<>();
		reservations.forEach(reservation -> reserved.put(reservation.getDisco().getId(), true));
		MutableStock stock = new MutableStock();
		for (Disco disk : discoRepository.findByEliminadoFalse()) {
			if (locationOf(disk).equalsIgnoreCase(location)) addDisk(stock, disk, reserved.containsKey(disk.getId()));
		}
		return stock;
	}

	private void addDisk(MutableStock stock, Disco disk, boolean reserved) {
		stock.total++;
		String stage = lifecycleStage(disk);
		if ("Retirado".equals(stage)) {
			stock.retired++;
			return;
		}
		if (reserved) stock.reserved++;
		if ("Disponible".equals(stage) && !reserved) stock.available++;
		if ("Asignado".equals(stage)) stock.assigned++;
		if ("Pendiente de revisión".equals(stage) || "En revisión".equals(stage)) stock.review++;
		if ("En reparación".equals(stage)) stock.repair++;
		if (isDamaged(disk)) stock.damaged++;
	}

	private boolean isDamaged(Disco disk) {
		return "En observacion".equalsIgnoreCase(disk.getEstado())
				|| "Proximo a reemplazo".equalsIgnoreCase(disk.getEstado())
				|| "Advertencia".equalsIgnoreCase(disk.getEstadoSmart())
				|| "Critico".equalsIgnoreCase(disk.getEstadoSmart())
				|| (disk.getSectoresDanados() != null && disk.getSectoresDanados() > 0);
	}

	private String locationOf(Disco disk) {
		return hasText(disk.getTerminalNombre()) ? disk.getTerminalNombre().trim() : CENTRAL_WAREHOUSE;
	}

	private String lifecycleStage(Disco disk) {
		if (disk.getEtapaCicloVida() != null && !disk.getEtapaCicloVida().isBlank()) return disk.getEtapaCicloVida();
		if (!disk.isActivo() || "Retirado".equalsIgnoreCase(disk.getEstado()) || "Destruido".equalsIgnoreCase(disk.getEstado())) return "Retirado";
		return hasText(disk.getUnidadClave()) || hasText(disk.getTerminalNombre()) ? "Asignado" : "Disponible";
	}

	private InventarioResumenResponse.UbicacionStock toLocationStock(String location, MutableStock stock, PoliticaInventario policy) {
		int minimum = policy == null ? 0 : policy.getStockMinimo();
		int maximum = policy == null ? 0 : policy.getStockMaximo();
		int reorderPoint = policy == null ? 0 : policy.getPuntoReorden();
		return new InventarioResumenResponse.UbicacionStock(location, stock.total, stock.available, stock.assigned,
				stock.review, stock.damaged, stock.repair, stock.reserved, stock.retired, minimum, maximum, reorderPoint,
				stock.available < minimum, policy != null && stock.available <= reorderPoint);
	}

	private InventarioResumenResponse.Reserva toReservation(ReservaInventario reservation) {
		Disco disk = reservation.getDisco();
		return new InventarioResumenResponse.Reserva(reservation.getId(), disk.getId(), disk.getClave(),
				locationOf(disk), reservation.getDestino(), reservation.getResponsable(), reservation.getMotivo(),
				reservation.getEstado(), reservation.getFechaReserva(), reservation.getFechaVencimiento());
	}

	private void recordEvent(Long diskId, String action, String previous, String next, String user, String note) {
		EventoOperativo event = new EventoOperativo();
		event.setEntidadTipo("DISCO");
		event.setEntidadId(String.valueOf(diskId));
		event.setAccion(action);
		event.setUsuario(user.trim());
		event.setValorAnterior(previous);
		event.setValorNuevo(next);
		event.setNota(note);
		event.setFecha(LocalDateTime.now());
		eventRepository.save(event);
	}

	private String normalizeLocation(String value) { return value.trim().toLowerCase(java.util.Locale.ROOT); }
	private boolean hasText(String value) { return value != null && !value.isBlank(); }

	private static final class MutableStock {
		private int total;
		private int available;
		private int assigned;
		private int review;
		private int damaged;
		private int repair;
		private int reserved;
		private int retired;
	}
}
