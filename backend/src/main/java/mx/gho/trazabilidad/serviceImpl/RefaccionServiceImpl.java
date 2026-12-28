package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.ConsumoRefaccionRequest;
import mx.gho.trazabilidad.dto.request.MovimientoRefaccionRequest;
import mx.gho.trazabilidad.dto.request.RefaccionPoliticaRequest;
import mx.gho.trazabilidad.dto.request.RefaccionRequest;
import mx.gho.trazabilidad.dto.request.ReservaRefaccionRequest;
import mx.gho.trazabilidad.dto.response.MovimientoRefaccionResponse;
import mx.gho.trazabilidad.dto.response.RefaccionResponse;
import mx.gho.trazabilidad.dto.response.ReservaRefaccionResponse;
import mx.gho.trazabilidad.entity.MovimientoRefaccion;
import mx.gho.trazabilidad.entity.OrdenTrabajo;
import mx.gho.trazabilidad.entity.Refaccion;
import mx.gho.trazabilidad.entity.ReservaRefaccion;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.repository.MovimientoRefaccionRepository;
import mx.gho.trazabilidad.repository.OrdenTrabajoRepository;
import mx.gho.trazabilidad.repository.RefaccionRepository;
import mx.gho.trazabilidad.repository.ReservaRefaccionRepository;
import mx.gho.trazabilidad.service.RefaccionService;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@Transactional
public class RefaccionServiceImpl implements RefaccionService {
    private static final List<String> OPEN_RESERVATION_STATES = List.of("ACTIVA", "PARCIAL");
    private static final Set<String> ACTIVE_ORDER_STATES = Set.of("Pendiente", "En proceso", "Bloqueada");

    private final RefaccionRepository partRepository;
    private final ReservaRefaccionRepository reservationRepository;
    private final MovimientoRefaccionRepository movementRepository;
    private final OrdenTrabajoRepository orderRepository;
    private final TerminalAccessService terminalAccessService;

    public RefaccionServiceImpl(RefaccionRepository partRepository,
            ReservaRefaccionRepository reservationRepository,
            MovimientoRefaccionRepository movementRepository,
            OrdenTrabajoRepository orderRepository,
            TerminalAccessService terminalAccessService) {
        this.partRepository = partRepository;
        this.reservationRepository = reservationRepository;
        this.movementRepository = movementRepository;
        this.orderRepository = orderRepository;
        this.terminalAccessService = terminalAccessService;
    }

    @Override
    @Transactional(readOnly = true)
    public List<RefaccionResponse> findAll(String username, boolean globalAccess) {
        Set<String> terminales = accessibleTerminalNames(username, globalAccess);
        return partRepository.findByActivoTrueOrderByTerminalAscNombreAsc().stream()
                .filter(part -> globalAccess || containsTerminal(terminales, part.getTerminal()))
                .map(part -> RefaccionResponse.from(part, pendingQuantity(part.getId())))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ReservaRefaccionResponse> findActiveReservations(String username, boolean globalAccess) {
        Set<String> terminales = accessibleTerminalNames(username, globalAccess);
        return reservationRepository.findByEstadoInOrderByFechaReservaDesc(OPEN_RESERVATION_STATES).stream()
                .filter(reservation -> globalAccess
                        || containsTerminal(terminales, reservation.getRefaccion().getTerminal()))
                .map(ReservaRefaccionResponse::from)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<MovimientoRefaccionResponse> findHistory(Long refaccionId, String username, boolean globalAccess) {
        Refaccion part = findPart(refaccionId);
        requireTerminalAccess(part.getTerminal(), username, globalAccess);
        return movementRepository.findTop100ByRefaccionIdOrderByFechaDesc(refaccionId).stream()
                .map(MovimientoRefaccionResponse::from)
                .toList();
    }

    @Override
    public RefaccionResponse create(RefaccionRequest request, String username, boolean globalAccess) {
        String code = request.codigo().trim().toUpperCase(Locale.ROOT);
        String terminal = request.terminal().trim();
        requireTerminalAccess(terminal, username, globalAccess);
        validateThresholds(request.stockMinimo(), request.puntoReorden(), request.stockMaximo());
        if (partRepository.existsByCodigoIgnoreCase(code)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya existe una refacción con esa clave.");
        }

        Refaccion part = new Refaccion();
        part.setCodigo(code);
        part.setNombre(request.nombre().trim());
        part.setCategoria(request.categoria().trim());
        part.setTerminal(terminal);
        part.setUnidadMedida(hasText(request.unidadMedida()) ? request.unidadMedida().trim() : "pieza");
        part.setProveedor(trimToNull(request.proveedor()));
        part.setStockActual(request.stockInicial());
        part.setStockMinimo(request.stockMinimo());
        part.setPuntoReorden(request.puntoReorden());
        part.setStockMaximo(request.stockMaximo());
        part.setFechaActualizacion(LocalDateTime.now());
        try {
            part = partRepository.saveAndFlush(part);
        } catch (DataIntegrityViolationException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya existe una refacción con esa clave.", exception);
        }
        if (request.stockInicial() > 0) {
            recordMovement(part, "ENTRADA", request.stockInicial(), 0, request.stockInicial(), 0,
                    request.stockInicial(), null, null, request.motivo(), username);
        }
        return RefaccionResponse.from(part, 0);
    }

    @Override
    public RefaccionResponse updatePolicy(Long id, RefaccionPoliticaRequest request,
            String username, boolean globalAccess) {
        Refaccion part = lockPart(id);
        requireTerminalAccess(part.getTerminal(), username, globalAccess);
        validateThresholds(request.stockMinimo(), request.puntoReorden(), request.stockMaximo());
        part.setStockMinimo(request.stockMinimo());
        part.setPuntoReorden(request.puntoReorden());
        part.setStockMaximo(request.stockMaximo());
        part.setFechaActualizacion(LocalDateTime.now());
        Refaccion saved = partRepository.save(part);
        return RefaccionResponse.from(saved, pendingQuantity(saved.getId()));
    }

    @Override
    public RefaccionResponse moveStock(Long id, MovimientoRefaccionRequest request,
            String username, boolean globalAccess) {
        Refaccion part = lockPart(id);
        requireTerminalAccess(part.getTerminal(), username, globalAccess);
        int reserved = pendingQuantity(part.getId());
        int availableBefore = part.getStockActual() - reserved;
        int before = part.getStockActual();
        int after;
        int availableAfter;
        if ("ENTRADA".equals(request.tipo())) {
            after = Math.addExact(before, request.cantidad());
            availableAfter = Math.addExact(availableBefore, request.cantidad());
        } else {
            if (request.cantidad() > availableBefore) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "La salida supera las existencias disponibles después de reservas.");
            }
            after = before - request.cantidad();
            availableAfter = availableBefore - request.cantidad();
        }
        part.setStockActual(after);
        part.setFechaActualizacion(LocalDateTime.now());
        Refaccion saved = partRepository.save(part);
        recordMovement(saved, request.tipo(), request.cantidad(), before, after, availableBefore,
                availableAfter, null, null, request.motivo().trim(), username);
        return RefaccionResponse.from(saved, reserved);
    }

    @Override
    public ReservaRefaccionResponse reserve(Long id, ReservaRefaccionRequest request,
            String username, boolean globalAccess) {
        Refaccion part = lockPart(id);
        requireTerminalAccess(part.getTerminal(), username, globalAccess);
        OrdenTrabajo order = orderRepository.findById(request.ordenTrabajoId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Orden de trabajo no encontrada."));
        requireTerminalAccess(order.getTerminal(), username, globalAccess);
        if (!part.getTerminal().equalsIgnoreCase(order.getTerminal().trim())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La refacción y la orden deben pertenecer a la misma terminal.");
        }
        if (!ACTIVE_ORDER_STATES.contains(order.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Solo se pueden reservar materiales para órdenes que no estén finalizadas.");
        }
        int reservedBefore = pendingQuantity(part.getId());
        int availableBefore = part.getStockActual() - reservedBefore;
        if (request.cantidad() > availableBefore) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "No hay existencias disponibles suficientes para esa reserva.");
        }

        ReservaRefaccion reservation = new ReservaRefaccion();
        reservation.setRefaccion(part);
        reservation.setOrdenTrabajo(order);
        reservation.setCantidadReservada(request.cantidad());
        reservation.setCantidadConsumida(0);
        reservation.setEstado("ACTIVA");
        reservation.setMotivo(request.motivo().trim());
        reservation.setResponsable(username);
        reservation.setFechaReserva(LocalDateTime.now());
        reservation = reservationRepository.saveAndFlush(reservation);
        int availableAfter = availableBefore - request.cantidad();
        recordMovement(part, "RESERVA", request.cantidad(), part.getStockActual(), part.getStockActual(),
                availableBefore, availableAfter, reservation, order.getId(), request.motivo().trim(), username);
        part.setFechaActualizacion(LocalDateTime.now());
        partRepository.save(part);
        return ReservaRefaccionResponse.from(reservation);
    }

    @Override
    public ReservaRefaccionResponse consume(Long reservationId, ConsumoRefaccionRequest request,
            String username, boolean globalAccess) {
        ReservaRefaccion reservation = lockOpenReservation(reservationId);
        Refaccion part = lockPart(reservation.getRefaccion().getId());
        requireTerminalAccess(part.getTerminal(), username, globalAccess);
        int pending = reservation.getCantidadPendiente();
        if (request.cantidad() > pending) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La cantidad consumida no puede superar lo reservado que aún queda pendiente.");
        }
        if (request.cantidad() > part.getStockActual()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Las existencias físicas son insuficientes.");
        }
        int reservedBefore = pendingQuantity(part.getId());
        int availableBefore = part.getStockActual() - reservedBefore;
        int stockBefore = part.getStockActual();
        part.setStockActual(stockBefore - request.cantidad());
        part.setFechaActualizacion(LocalDateTime.now());
        reservation.setCantidadConsumida(reservation.getCantidadConsumida() + request.cantidad());
        reservation.setEstado(reservation.getCantidadPendiente() == 0 ? "CONSUMIDA" : "PARCIAL");
        if ("CONSUMIDA".equals(reservation.getEstado())) reservation.setFechaCierre(LocalDateTime.now());
        partRepository.save(part);
        ReservaRefaccion saved = reservationRepository.save(reservation);
        int availableAfter = part.getStockActual() - (reservedBefore - request.cantidad());
        String reason = hasText(request.motivo()) ? request.motivo().trim() : "Consumo registrado en la orden de trabajo";
        recordMovement(part, "CONSUMO", request.cantidad(), stockBefore, part.getStockActual(),
                availableBefore, availableAfter, saved, saved.getOrdenTrabajo().getId(), reason, username);
        return ReservaRefaccionResponse.from(saved);
    }

    @Override
    public ReservaRefaccionResponse release(Long reservationId, String username, boolean globalAccess) {
        ReservaRefaccion reservation = lockOpenReservation(reservationId);
        Refaccion part = lockPart(reservation.getRefaccion().getId());
        requireTerminalAccess(part.getTerminal(), username, globalAccess);
        int pending = reservation.getCantidadPendiente();
        int reservedBefore = pendingQuantity(part.getId());
        int availableBefore = part.getStockActual() - reservedBefore;
        reservation.setEstado("LIBERADA");
        reservation.setFechaCierre(LocalDateTime.now());
        ReservaRefaccion saved = reservationRepository.save(reservation);
        int availableAfter = availableBefore + pending;
        recordMovement(part, "LIBERACION", pending, part.getStockActual(), part.getStockActual(),
                availableBefore, availableAfter, saved, saved.getOrdenTrabajo().getId(),
                "Se liberó el material no consumido.", username);
        part.setFechaActualizacion(LocalDateTime.now());
        partRepository.save(part);
        return ReservaRefaccionResponse.from(saved);
    }

    private int pendingQuantity(Long partId) {
        return Math.toIntExact(reservationRepository.sumPendingByRefaccionId(partId));
    }

    private Refaccion findPart(Long id) {
        return partRepository.findById(id)
                .filter(Refaccion::isActivo)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Refacción no encontrada."));
    }

    private Refaccion lockPart(Long id) {
        return partRepository.findActiveByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Refacción no encontrada."));
    }

    private ReservaRefaccion lockOpenReservation(Long id) {
        return reservationRepository.findByIdForUpdate(id)
                .filter(reservation -> OPEN_RESERVATION_STATES.contains(reservation.getEstado()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "No existe una reserva de refacción activa con ese folio."));
    }

    private void requireTerminalAccess(String terminal, String username, boolean globalAccess) {
        if (globalAccess) return;
        boolean allowed = terminalAccessService.requireUserTerminals(username).stream()
                .anyMatch(assigned -> assigned.getNombre().equalsIgnoreCase(terminal.trim()));
        if (!allowed) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "No puedes operar inventario de otra terminal.");
        }
    }

    private Set<String> accessibleTerminalNames(String username, boolean globalAccess) {
        if (globalAccess) return Set.of();
        return terminalAccessService.requireUserTerminals(username).stream()
                .map(Terminal::getNombre)
                .map(name -> name.trim().toLowerCase(Locale.ROOT))
                .collect(Collectors.toSet());
    }

    private boolean containsTerminal(Set<String> terminales, String terminal) {
        return terminales.contains(terminal.trim().toLowerCase(Locale.ROOT));
    }

    private void validateThresholds(int minimum, int reorder, int maximum) {
        if (minimum > reorder || reorder > maximum) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Define los niveles en orden: mínimo ≤ punto de reorden ≤ máximo.");
        }
    }

    private void recordMovement(Refaccion part, String type, int quantity, int stockBefore, int stockAfter,
            int availableBefore, int availableAfter, ReservaRefaccion reservation, Long orderId,
            String reason, String username) {
        MovimientoRefaccion movement = new MovimientoRefaccion();
        movement.setRefaccion(part);
        movement.setTipo(type);
        movement.setCantidad(quantity);
        movement.setStockAntes(stockBefore);
        movement.setStockDespues(stockAfter);
        movement.setDisponibleAntes(availableBefore);
        movement.setDisponibleDespues(availableAfter);
        movement.setReserva(reservation);
        movement.setOrdenTrabajoId(orderId);
        movement.setMotivo(reason);
        movement.setResponsable(username);
        movement.setFecha(LocalDateTime.now());
        movementRepository.save(movement);
    }

    private String trimToNull(String value) {
        return hasText(value) ? value.trim() : null;
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
