package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.entity.IntervencionTecnica;
import mx.gho.trazabilidad.entity.Incidencia;
import mx.gho.trazabilidad.entity.MetadatoGrabacion;
import mx.gho.trazabilidad.entity.OperacionDiariaTecnica;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.IncidenciaRepository;
import mx.gho.trazabilidad.repository.IntervencionTecnicaRepository;
import mx.gho.trazabilidad.repository.MetadatoGrabacionRepository;
import mx.gho.trazabilidad.repository.OperacionDiariaTecnicaRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class ReporteOperacionesSemanalesService {
    private static final ZoneId REPORT_ZONE = ZoneId.of("America/Mexico_City");
    private static final String HEADER =
            "\uFEFFfecha,tipo,autobus,bandeja,disco_retirado,disco_instalado,responsable,actividad,estado,resultado,detalle\r\n";

    private final OperacionDiariaTecnicaRepository operationRepository;
    private final IntervencionTecnicaRepository interventionRepository;
    private final MetadatoGrabacionRepository metadataRepository;
    private final IncidenciaRepository incidentRepository;
    private final UnidadRepository unitRepository;

    public ReporteOperacionesSemanalesService(OperacionDiariaTecnicaRepository operationRepository,
            IntervencionTecnicaRepository interventionRepository,
            MetadatoGrabacionRepository metadataRepository, IncidenciaRepository incidentRepository,
            UnidadRepository unitRepository) {
        this.operationRepository = operationRepository;
        this.interventionRepository = interventionRepository;
        this.metadataRepository = metadataRepository;
        this.incidentRepository = incidentRepository;
        this.unitRepository = unitRepository;
    }

    @Transactional(readOnly = true)
    public String generate(LocalDate from, LocalDate through) {
        LocalDate start = from;
        LocalDate end = through;
        if (start == null && end == null) {
            start = LocalDate.now(REPORT_ZONE).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            end = start.plusDays(6);
        } else if (start == null || end == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Indica las fechas inicial y final del reporte.");
        }
        if (start.isAfter(end)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La fecha inicial no puede ser posterior a la final.");
        }
        if (ChronoUnit.DAYS.between(start, end) > 6) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "El reporte debe abarcar como máximo siete días.");
        }

        LocalDateTime fromDate = start.atStartOfDay();
        LocalDateTime untilDate = end.plusDays(1).atStartOfDay();
        List<ReportRow> rows = new ArrayList<>();
        for (OperacionDiariaTecnica item : operationRepository
                .findByFechaGreaterThanEqualAndFechaLessThanOrderByFechaDesc(fromDate, untilDate)) {
            rows.add(new ReportRow(item.getFecha().toString(), "OPERACION_DIARIA",
                    item.getUnidad().getClave(), item.getBandeja() == null ? "" : item.getBandeja().getCodigoQr(),
                    item.getDiscoBaja().getClave(), item.getDiscoSube().getClave(), item.getResponsable(),
                    item.getObservacion(), "Registrada", "",
                    item.getDetalleObservacion() == null ? "" : item.getDetalleObservacion()));
        }
        for (IntervencionTecnica item : interventionRepository
                .findByFechaInicioGreaterThanEqualAndFechaInicioLessThanOrderByFechaInicioDesc(fromDate, untilDate)) {
            rows.add(new ReportRow(item.getFechaInicio().toString(), "INTERVENCION",
                    item.getUnidad().getClave(), item.getBandeja() == null ? "" : item.getBandeja().getCodigoQr(),
                    item.getDiscoRetirado() == null ? "" : item.getDiscoRetirado().getClave(),
                    item.getDiscoInstalado() == null ? "" : item.getDiscoInstalado().getClave(),
                    item.getTecnico(), item.getActividad(), item.getEstado(), item.getResultado(),
                    join(item.getMotivo(), item.getObservaciones())));
        }
        for (MetadatoGrabacion item : metadataRepository
                .findByFechaConsultaGreaterThanEqualAndFechaConsultaLessThanOrderByFechaConsultaDesc(fromDate, untilDate)) {
            rows.add(new ReportRow(item.getFechaConsulta().toString(), "METADATOS_GRABACION",
                    item.getUnidad() == null ? "" : item.getUnidad().getClave(), "",
                    item.getDisco().getClave(), "", item.getResponsable(), item.getEstadoGrabacion(),
                    item.getEstadoGrabacion(), "",
                    "Cámaras: " + item.getCamarasDetectadas()
                            + "; ocupado GB: " + value(item.getEspacioOcupadoGb())
                            + "; disponible GB: " + value(item.getEspacioDisponibleGb())
                            + (item.getObservaciones() == null ? "" : "; " + item.getObservaciones())));
        }
        List<Incidencia> incidents = incidentRepository
                .findByFechaReporteGreaterThanEqualAndFechaReporteLessThanOrderByFechaReporteDesc(start, end.plusDays(1));
        Map<String, String> unitKeys = resolveUnitKeys(incidents);
        for (Incidencia item : incidents) {
            String unitId = "UNIDAD".equalsIgnoreCase(item.getActivoTipo()) ? item.getActivoId() : null;
            String unit = unitId == null ? "" : unitKeys.getOrDefault(unitId, "Unidad " + unitId);
            String disk = item.getDisco() != null ? item.getDisco().getClave()
                    : "DISCO".equalsIgnoreCase(item.getActivoTipo()) ? item.getActivoId() : "";
            rows.add(new ReportRow(item.getFechaReporte().toString(), "INCIDENCIA",
                    unit, "", disk, "", item.getResponsable(), item.getTipo(), item.getEstado(),
                    item.getSeveridad(), item.getDescripcion()));
        }
        rows.sort((first, second) -> second.date().compareTo(first.date()));

        StringBuilder csv = new StringBuilder(HEADER);
        for (ReportRow row : rows) {
            csv.append(csv(row.date())).append(',')
                    .append(csv(row.type())).append(',')
                    .append(csv(row.unit())).append(',')
                    .append(csv(row.tray())).append(',')
                    .append(csv(row.diskDown())).append(',')
                    .append(csv(row.diskUp())).append(',')
                    .append(csv(row.actor())).append(',')
                    .append(csv(row.activity())).append(',')
                    .append(csv(row.status())).append(',')
                    .append(csv(row.result())).append(',')
                    .append(csv(row.detail())).append("\r\n");
        }
        return csv.toString();
    }

    private Map<String, String> resolveUnitKeys(List<Incidencia> incidents) {
        Set<Long> unitIds = incidents.stream()
                .filter(item -> "UNIDAD".equalsIgnoreCase(item.getActivoTipo()))
                .map(Incidencia::getActivoId)
                .filter(id -> id != null && id.matches("\\d{1,18}"))
                .map(Long::valueOf)
                .collect(Collectors.toSet());
        return unitRepository.findAllById(unitIds).stream()
                .collect(Collectors.toMap(unit -> String.valueOf(unit.getId()), Unidad::getClave));
    }

    private String csv(String input) {
        String safe = input == null ? "" : input;
        if (safe.matches("^\\s*[=+@-].*")) safe = "'" + safe;
        return "\"" + safe.replace("\"", "\"\"") + "\"";
    }

    private String value(Object value) {
        return value == null ? "—" : value.toString();
    }

    private String join(String first, String second) {
        if (second == null || second.isBlank()) return first;
        return first + " · " + second;
    }

    private record ReportRow(String date, String type, String unit, String tray, String diskDown,
            String diskUp, String actor, String activity, String status, String result, String detail) {}
}
