package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.CrearIdentificadorDiscoRequest;
import mx.gho.trazabilidad.dto.response.DiscoResponse;
import mx.gho.trazabilidad.dto.response.IdentificadorDiscoResponse;
import mx.gho.trazabilidad.dto.response.ResolucionIdentificadorDiscoResponse;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.IdentificadorDisco;
import mx.gho.trazabilidad.entity.TipoIdentificadorDisco;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.IdentificadorDiscoRepository;
import mx.gho.trazabilidad.service.IdentificadorDiscoService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

@Service
public class IdentificadorDiscoServiceImpl implements IdentificadorDiscoService {
    private final DiscoRepository discoRepository;
    private final IdentificadorDiscoRepository identificadorRepository;
    private final EventoOperativoRepository eventoRepository;

    public IdentificadorDiscoServiceImpl(DiscoRepository discoRepository,
            IdentificadorDiscoRepository identificadorRepository,
            EventoOperativoRepository eventoRepository) {
        this.discoRepository = discoRepository;
        this.identificadorRepository = identificadorRepository;
        this.eventoRepository = eventoRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public ResolucionIdentificadorDiscoResponse buscar(String valor) {
        String normalizado = normalizar(valor);
        var maybeIdentifier = identificadorRepository.findByValorNormalizadoAndActivoTrue(normalizado);
        if (maybeIdentifier.isEmpty() || maybeIdentifier.get().getDisco().isEliminado()) {
            return ResolucionIdentificadorDiscoResponse.noEncontrado();
        }
        IdentificadorDisco identifier = maybeIdentifier.get();
        return ResolucionIdentificadorDiscoResponse.encontrado(
                DiscoResponse.from(identifier.getDisco()), IdentificadorDiscoResponse.from(identifier));
    }

    @Override
    @Transactional(readOnly = true)
    public List<IdentificadorDiscoResponse> listar(Long discoId) {
        if (!discoRepository.existsById(discoId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado");
        }
        return identificadorRepository.findByDiscoIdAndActivoTrueOrderByPrincipalDescTipoAsc(discoId)
                .stream().map(IdentificadorDiscoResponse::from).toList();
    }

    @Override
    @Transactional
    public IdentificadorDiscoResponse registrar(Long discoId, CrearIdentificadorDiscoRequest request, String usuario) {
        Disco disco = discoRepository.findByIdAndEliminadoFalse(discoId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
        String valorOriginal = request.valor().trim();
        String valorNormalizado = normalizar(valorOriginal);
        TipoIdentificadorDisco tipo = parsearTipo(request.tipo());
        var existing = identificadorRepository.findByValorNormalizado(valorNormalizado);
        if (existing.isPresent()) {
            if (existing.get().getDisco().getId().equals(discoId)) {
                return IdentificadorDiscoResponse.from(existing.get());
            }
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Ese identificador ya está asociado a otro disco");
        }

        IdentificadorDisco identificador = identificadorRepository.save(new IdentificadorDisco(
                disco, tipo, valorOriginal, valorNormalizado, tipo == TipoIdentificadorDisco.QR, usuario));
        EventoOperativo evento = new EventoOperativo();
        evento.setEntidadTipo("DISCO");
        evento.setEntidadId(String.valueOf(discoId));
        evento.setAccion("IDENTIFICADOR_AGREGADO");
        evento.setUsuario(usuario);
        evento.setValorNuevo(tipo.name() + ": " + valorOriginal);
        evento.setNota("Identificador alternativo vinculado al disco.");
        evento.setFecha(LocalDateTime.now());
        eventoRepository.save(evento);
        return IdentificadorDiscoResponse.from(identificador);
    }

    @Override
    @Transactional
    public void registrarCanonicos(Long discoId, String clave, String numeroSerie, String usuario) {
        if (clave != null && !clave.isBlank()) {
            registrar(discoId, new CrearIdentificadorDiscoRequest("QR", clave), usuario);
        }
        if (numeroSerie != null && !numeroSerie.isBlank()) {
            registrar(discoId, new CrearIdentificadorDiscoRequest("SERIE_FISICA", numeroSerie), usuario);
        }
    }

    public static String normalizar(String valor) {
        return IdentificadorDiscoService.normalizar(valor);
    }

    private TipoIdentificadorDisco parsearTipo(String valor) {
        try {
            return TipoIdentificadorDisco.valueOf(valor.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "El tipo debe ser QR, SERIE_FISICA, ETIQUETA u OTRO");
        }
    }
}
