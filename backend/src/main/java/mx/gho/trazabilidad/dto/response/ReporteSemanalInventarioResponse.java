package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.ReporteSemanalInventario;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record ReporteSemanalInventarioResponse(Long id, LocalDate semanaInicio, LocalDateTime generadoEn,
		int cantidadDiscos) {
	public static ReporteSemanalInventarioResponse from(ReporteSemanalInventario report) {
		return new ReporteSemanalInventarioResponse(report.getId(), report.getSemanaInicio(), report.getGeneradoEn(),
				report.getCantidadDiscos());
	}
}
