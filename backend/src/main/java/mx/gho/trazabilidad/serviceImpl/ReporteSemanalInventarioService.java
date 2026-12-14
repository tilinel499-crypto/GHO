package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.response.ReporteSemanalInventarioResponse;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.ReporteSemanalInventario;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.ReporteSemanalInventarioRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.List;

@Service
public class ReporteSemanalInventarioService {
	private static final ZoneId REPORT_ZONE = ZoneId.of("America/Mexico_City");
	private final DiscoRepository discoRepository;
	private final ReporteSemanalInventarioRepository reportRepository;

	public ReporteSemanalInventarioService(DiscoRepository discoRepository,
			ReporteSemanalInventarioRepository reportRepository) {
		this.discoRepository = discoRepository;
		this.reportRepository = reportRepository;
	}

	@Scheduled(cron = "0 0 8 * * MON", zone = "America/Mexico_City")
	@Transactional
	public void generateWeeklyReport() {
		generateForWeek(LocalDate.now(REPORT_ZONE).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)));
	}

	@Transactional
	public ReporteSemanalInventarioResponse generateCurrentWeek() {
		LocalDate monday = LocalDate.now(REPORT_ZONE).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
		return ReporteSemanalInventarioResponse.from(generateForWeek(monday));
	}

	@Transactional(readOnly = true)
	public List<ReporteSemanalInventarioResponse> findRecent() {
		return reportRepository.findTop26ByOrderBySemanaInicioDesc().stream()
				.map(ReporteSemanalInventarioResponse::from).toList();
	}

	@Transactional(readOnly = true)
	public ReporteSemanalInventario findById(Long id) {
		return reportRepository.findById(id).orElseThrow(() ->
				new org.springframework.web.server.ResponseStatusException(
						org.springframework.http.HttpStatus.NOT_FOUND, "Reporte semanal no encontrado"));
	}

	private ReporteSemanalInventario generateForWeek(LocalDate monday) {
		return reportRepository.findBySemanaInicio(monday).orElseGet(() -> {
			List<Disco> disks = discoRepository.findByEliminadoFalse();
			ReporteSemanalInventario report = new ReporteSemanalInventario();
			report.setSemanaInicio(monday);
			report.setGeneradoEn(LocalDateTime.now(REPORT_ZONE));
			report.setCantidadDiscos(disks.size());
			report.setContenidoCsv(toCsv(disks));
			return reportRepository.save(report);
		});
	}

	private String toCsv(List<Disco> disks) {
		StringBuilder csv = new StringBuilder("\uFEFFclave,numeroSerie,marca,modelo,capacidadGb,terminal,unidad,estado,etapaCicloVida,fechaCompra\r\n");
		for (Disco disk : disks) {
			String stage = disk.getEtapaCicloVida();
			if (stage == null) {
				if ("Retirado".equalsIgnoreCase(disk.getEstado()) || "Destruido".equalsIgnoreCase(disk.getEstado())) {
					stage = "Retirado";
				} else if (disk.getTerminalNombre() != null || disk.getUnidadClave() != null) {
					stage = "Asignado";
				} else {
					stage = "Disponible";
				}
			}
			appendRow(csv, disk.getClave(), disk.getNumeroSerie(), disk.getMarca(), disk.getModelo(),
					disk.getCapacidadGb(), disk.getTerminalNombre(), disk.getUnidadClave(), disk.getEstado(),
					stage, disk.getFechaCompra());
		}
		return csv.toString();
	}

	private void appendRow(StringBuilder csv, Object... fields) {
		for (int index = 0; index < fields.length; index++) {
			if (index > 0) csv.append(',');
			String value = fields[index] == null ? "" : fields[index].toString();
			if (value.matches("^\\s*[=+@-].*")) value = "'" + value;
			csv.append('"').append(value.replace("\"", "\"\"")).append('"');
		}
		csv.append("\r\n");
	}
}
