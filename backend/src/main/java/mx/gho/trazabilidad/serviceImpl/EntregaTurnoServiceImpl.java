package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.CrearEntregaTurnoRequest;
import mx.gho.trazabilidad.dto.request.PendienteEntregaTurnoRequest;
import mx.gho.trazabilidad.dto.response.EntregaTurnoResponse;
import mx.gho.trazabilidad.entity.EntregaTurno;
import mx.gho.trazabilidad.entity.EntregaTurnoPendiente;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.repository.EntregaTurnoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.service.EntregaTurnoService;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
@Transactional
public class EntregaTurnoServiceImpl implements EntregaTurnoService {
    private static final String PENDIENTE = "PENDIENTE";
    private static final String RECIBIDA = "RECIBIDA";

    private final EntregaTurnoRepository entregaRepository;
    private final EventoOperativoRepository eventoRepository;

    public EntregaTurnoServiceImpl(EntregaTurnoRepository entregaRepository,
            EventoOperativoRepository eventoRepository) {
        this.entregaRepository = entregaRepository;
        this.eventoRepository = eventoRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public List<EntregaTurnoResponse> findRecent(int limite) {
        return entregaRepository.findAllByOrderByFechaCreacionDesc(
                        PageRequest.of(0, Math.max(1, Math.min(limite, 100))))
                .stream().map(EntregaTurnoResponse::from).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public EntregaTurnoResponse findById(Long id) {
        return entregaRepository.findById(id)
                .map(EntregaTurnoResponse::from)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "No se encontró la entrega de turno."));
    }

    @Override
    public EntregaTurnoResponse create(CrearEntregaTurnoRequest request, String usuario) {
        String terminal = request.terminal().trim();
        String nota = request.nota() == null ? "" : request.nota().trim();
        if (nota.isEmpty() && request.pendientes().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Agrega una nota o incluye al menos un pendiente para entregar.");
        }

        Set<String> referencias = new HashSet<>();
        for (PendienteEntregaTurnoRequest pending : request.pendientes()) {
            if (!referencias.add(pending.tipo() + ":" + pending.folio().trim())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "La entrega contiene un pendiente repetido.");
            }
        }

        LocalDateTime now = LocalDateTime.now();
        EntregaTurno entrega = new EntregaTurno();
        entrega.setTerminal(terminal);
        entrega.setNota(nota);
        entrega.setCreadoPor(usuario);
        entrega.setFechaCreacion(now);
        entrega.setEstado(PENDIENTE);
        for (PendienteEntregaTurnoRequest pending : request.pendientes()) {
            EntregaTurnoPendiente item = new EntregaTurnoPendiente();
            item.setEntregaTurno(entrega);
            item.setTipo(pending.tipo());
            item.setFolio(pending.folio().trim());
            item.setTitulo(pending.titulo().trim());
            item.setFechaObjetivo(pending.fechaObjetivo());
            entrega.getPendientes().add(item);
        }

        EntregaTurno saved = entregaRepository.saveAndFlush(entrega);
        recordEvent(saved, "ENTREGA_CREADA", null, PENDIENTE, usuario, nota);
        return EntregaTurnoResponse.from(saved);
    }

    @Override
    public EntregaTurnoResponse acknowledge(Long id, String usuario) {
        EntregaTurno entrega = entregaRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "No se encontró la entrega de turno."));
        if (!PENDIENTE.equals(entrega.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Esta entrega ya fue recibida.");
        }
        if (usuario.equals(entrega.getCreadoPor())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La recepción debe confirmarla otra persona del equipo.");
        }

        entrega.setEstado(RECIBIDA);
        entrega.setRecibidoPor(usuario);
        entrega.setFechaRecepcion(LocalDateTime.now());
        EntregaTurno saved = entregaRepository.save(entrega);
        recordEvent(saved, "ENTREGA_RECIBIDA", PENDIENTE, RECIBIDA, usuario, "Recepción confirmada.");
        return EntregaTurnoResponse.from(saved);
    }

    private void recordEvent(EntregaTurno entrega, String action, String previous, String next,
            String usuario, String note) {
        EventoOperativo event = new EventoOperativo();
        event.setEntidadTipo("ENTREGA_TURNO");
        event.setEntidadId(String.valueOf(entrega.getId()));
        event.setAccion(action);
        event.setUsuario(usuario);
        event.setValorAnterior(previous);
        event.setValorNuevo(next);
        event.setNota(note == null || note.isBlank() ? action : note);
        event.setFecha(LocalDateTime.now());
        eventoRepository.save(event);
    }
}
