package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.ActualizarPoliticaPreventivaRequest;
import mx.gho.trazabilidad.dto.response.AnalisisDiscoPreventivoResponse;
import mx.gho.trazabilidad.dto.response.PoliticaPreventivaResponse;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.PoliticaPreventiva;
import mx.gho.trazabilidad.entity.Revision;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.PoliticaPreventivaRepository;
import mx.gho.trazabilidad.repository.RevisionRepository;
import mx.gho.trazabilidad.service.EvaluadorPreventivo;
import mx.gho.trazabilidad.service.MantenimientoPreventivoService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.text.Normalizer;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
@Transactional
public class MantenimientoPreventivoServiceImpl implements MantenimientoPreventivoService {
    private static final Pattern MEDICIONES = Pattern.compile(
            "Temp=(-?\\d+); sectores=(-?\\d+); horas=(-?\\d+); SMART=(.*)");

    private final DiscoRepository discoRepository;
    private final RevisionRepository revisionRepository;
    private final PoliticaPreventivaRepository politicaRepository;
    private final EventoOperativoRepository eventoRepository;
    private final EvaluadorPreventivo evaluador;

    public MantenimientoPreventivoServiceImpl(DiscoRepository discoRepository,
            RevisionRepository revisionRepository, PoliticaPreventivaRepository politicaRepository,
            EventoOperativoRepository eventoRepository, EvaluadorPreventivo evaluador) {
        this.discoRepository = discoRepository;
        this.revisionRepository = revisionRepository;
        this.politicaRepository = politicaRepository;
        this.eventoRepository = eventoRepository;
        this.evaluador = evaluador;
    }

    @Override
    @Transactional(readOnly = true)
    public PoliticaPreventivaResponse obtenerPolitica() {
        return politicaRepository.findById(PoliticaPreventiva.SINGLETON_ID)
                .map(PoliticaPreventivaResponse::from)
                .orElseGet(() -> new PoliticaPreventivaResponse(null, null, null, false, null, null));
    }

    @Override
    public PoliticaPreventivaResponse actualizarPolitica(ActualizarPoliticaPreventivaRequest request, String usuario) {
        if (request.activo() && (request.temperaturaMaximaC() == null
                || request.sectoresDanadosDesde() == null || request.horasUsoDesde() == null)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Define los tres umbrales aprobados antes de activar la política preventiva");
        }

        PoliticaPreventiva policy = politicaRepository.findById(PoliticaPreventiva.SINGLETON_ID)
                .orElseGet(PoliticaPreventiva::new);
        String anterior = describir(policy);
        policy.setTemperaturaMaximaC(request.temperaturaMaximaC());
        policy.setSectoresDanadosDesde(request.sectoresDanadosDesde());
        policy.setHorasUsoDesde(request.horasUsoDesde());
        policy.setActivo(request.activo());
        policy.setActualizadoPor(usuario);
        policy.setFechaActualizacion(LocalDateTime.now());
        PoliticaPreventiva guardada = politicaRepository.save(policy);
        registrarCambioPolitica(guardada, anterior, usuario);
        return PoliticaPreventivaResponse.from(guardada);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AnalisisDiscoPreventivoResponse> analizarDiscos() {
        List<Disco> discos = discoRepository.findByActivoTrueAndEliminadoFalse().stream()
                .filter(disco -> !esEstadoInactivo(disco.getEstado()))
                .sorted(Comparator.comparing(Disco::getClave, Comparator.nullsLast(String.CASE_INSENSITIVE_ORDER)))
                .toList();
        if (discos.isEmpty()) {
            return List.of();
        }

        List<Long> discoIds = discos.stream().map(Disco::getId).filter(Objects::nonNull).toList();
        Map<Long, Revision> ultimaRevisionPorDisco = revisionRepository.findUltimaPorDisco(discoIds).stream()
                .collect(Collectors.toMap(revision -> revision.getDisco().getId(), revision -> revision));
        PoliticaPreventiva policy = politicaRepository.findById(PoliticaPreventiva.SINGLETON_ID).orElse(null);
        if (policy != null && policy.isActivo()
                && (policy.getTemperaturaMaximaC() == null || policy.getSectoresDanadosDesde() == null
                        || policy.getHorasUsoDesde() == null)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La política preventiva activa está incompleta; Administración debe revisarla");
        }
        EvaluadorPreventivo.Umbrales thresholds = policy != null && policy.isActivo()
                ? new EvaluadorPreventivo.Umbrales(policy.getTemperaturaMaximaC(),
                        policy.getSectoresDanadosDesde(), policy.getHorasUsoDesde())
                : null;

        return discos.stream()
                .map(disco -> analizarDisco(disco, ultimaRevisionPorDisco.get(disco.getId()), thresholds))
                .toList();
    }

    private AnalisisDiscoPreventivoResponse analizarDisco(Disco disco, Revision ultimaRevision,
            EvaluadorPreventivo.Umbrales thresholds) {
        Integer temperatura = disco.getTemperaturaC();
        Integer sectores = disco.getSectoresDanados();
        Long horas = disco.getHorasUso();
        String smart = disco.getEstadoSmart();
        List<String> alertas = new ArrayList<>(evaluador.evaluar(
                new EvaluadorPreventivo.LecturaDisco(
                        temperatura == null ? 0 : temperatura,
                        sectores == null ? 0 : sectores,
                        horas == null ? 0 : horas,
                        esSmartCritico(smart)),
                thresholds));

        LocalDate hoy = LocalDate.now();
        if (disco.getFechaProximaRevision() == null) {
            alertas.add("Próxima revisión sin programar");
        } else if (disco.getFechaProximaRevision().isBefore(hoy)) {
            alertas.add("Revisión vencida");
        }
        if (disco.getFechaUltimaRevision() == null) {
            alertas.add("Mediciones sin revisión registrada");
        }
        if (smart == null || smart.isBlank()) {
            alertas.add("Lectura SMART sin registrar");
        }
        if (thresholds != null) {
            if (temperatura == null) {
                alertas.add("Temperatura sin lectura");
            }
            if (sectores == null) {
                alertas.add("Sectores dañados sin lectura");
            }
            if (horas == null) {
                alertas.add("Horas de uso sin lectura");
            }
        }

        Tendencia trend = calcularTendencia(ultimaRevision);
        boolean critico = alertas.contains("SMART critico")
                || thresholds != null && alertas.contains("Sectores dañados");
        boolean atencion = !alertas.isEmpty() || trend.adversa();
        String nivel = critico ? "CRITICO" : atencion ? "ATENCION" : "SIN_ALERTA";
        String recomendacion = critico
                ? "Programar una revisión técnica prioritaria."
                : atencion ? "Validar las alertas y registrar seguimiento."
                : "Continuar con el calendario de revisión.";

        return new AnalisisDiscoPreventivoResponse(disco.getId(), disco.getClave(),
                disco.getTerminalNombre(), disco.getEstado(), temperatura, sectores, horas, smart,
                disco.getFechaProximaRevision(), nivel, List.copyOf(alertas), trend.detalles(),
                trend.disponible(), trend.adversa(), recomendacion);
    }

    private Tendencia calcularTendencia(Revision revision) {
        if (revision == null) {
            return new Tendencia(false, false, List.of());
        }
        Mediciones antes = parsearMediciones(revision.getEstadoAnterior());
        Mediciones despues = parsearMediciones(revision.getEstadoNuevo());
        if (antes == null || despues == null) {
            return new Tendencia(false, false, List.of());
        }

        List<String> detalles = new ArrayList<>();
        boolean adversa = false;
        if (despues.temperatura() != antes.temperatura()) {
            boolean subio = despues.temperatura() > antes.temperatura();
            detalles.add("Temperatura " + (subio ? "subió" : "bajó") + " de "
                    + antes.temperatura() + " °C a " + despues.temperatura() + " °C");
            adversa |= subio;
        }
        if (despues.sectores() != antes.sectores()) {
            boolean aumento = despues.sectores() > antes.sectores();
            detalles.add("Sectores dañados " + (aumento ? "aumentaron" : "disminuyeron")
                    + " de " + antes.sectores() + " a " + despues.sectores());
            adversa |= aumento;
        }
        if (despues.horas() != antes.horas()) {
            detalles.add("Horas de uso cambiaron de " + antes.horas() + " a " + despues.horas());
        }
        int smartAntes = nivelSmart(antes.smart());
        int smartDespues = nivelSmart(despues.smart());
        if (smartAntes != smartDespues) {
            boolean deterioro = smartDespues > smartAntes;
            detalles.add("Estado SMART " + (deterioro ? "se deterioró" : "mejoró")
                    + " de " + antes.smart() + " a " + despues.smart());
            adversa |= deterioro;
        }
        return new Tendencia(true, adversa, List.copyOf(detalles));
    }

    private Mediciones parsearMediciones(String value) {
        if (value == null) {
            return null;
        }
        Matcher matcher = MEDICIONES.matcher(value);
        if (!matcher.matches()) {
            return null;
        }
        return new Mediciones(Integer.parseInt(matcher.group(1)), Integer.parseInt(matcher.group(2)),
                Long.parseLong(matcher.group(3)), matcher.group(4));
    }

    private boolean esEstadoInactivo(String estado) {
        String normalized = normalizar(estado);
        return normalized.equals("retirado") || normalized.equals("destruido");
    }

    private boolean esSmartCritico(String smart) {
        return normalizar(smart).equals("critico");
    }

    private int nivelSmart(String smart) {
        return switch (normalizar(smart)) {
            case "critico" -> 3;
            case "advertencia", "warning" -> 2;
            case "bueno", "regular", "saludable", "ok" -> 1;
            case "excelente" -> 0;
            default -> -1;
        };
    }

    private String normalizar(String value) {
        if (value == null) {
            return "";
        }
        return Normalizer.normalize(value, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .trim()
                .toLowerCase(Locale.ROOT);
    }

    private String describir(PoliticaPreventiva policy) {
        return "Temperatura=" + policy.getTemperaturaMaximaC()
                + "; sectores=" + policy.getSectoresDanadosDesde()
                + "; horas=" + policy.getHorasUsoDesde()
                + "; activa=" + policy.isActivo();
    }

    private void registrarCambioPolitica(PoliticaPreventiva policy, String anterior, String usuario) {
        EventoOperativo event = new EventoOperativo();
        event.setEntidadTipo("POLITICA_MANTENIMIENTO");
        event.setEntidadId(String.valueOf(policy.getId()));
        event.setAccion("ACTUALIZADA");
        event.setUsuario(usuario);
        event.setValorAnterior(anterior);
        event.setValorNuevo(describir(policy));
        event.setNota("Se actualizó la política de umbrales preventivos.");
        event.setFecha(LocalDateTime.now());
        eventoRepository.save(event);
    }

    private record Mediciones(int temperatura, int sectores, long horas, String smart) { }
    private record Tendencia(boolean disponible, boolean adversa, List<String> detalles) { }
}
