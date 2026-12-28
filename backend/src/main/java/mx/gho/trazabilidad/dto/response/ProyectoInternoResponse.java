package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.ProyectoInterno;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record ProyectoInternoResponse(
		Long id,
		String nombre,
		String objetivo,
		String responsable,
		String estado,
		LocalDate fechaInicio,
		LocalDate fechaLimite,
		Long terminalId,
		String terminalNombre,
		long totalTareas,
		long tareasFinalizadas,
		LocalDateTime fechaCreacion,
		LocalDateTime fechaActualizacion
) {
	public static ProyectoInternoResponse from(ProyectoInterno project, long totalTasks, long completedTasks) {
		return new ProyectoInternoResponse(project.getId(), project.getNombre(), project.getObjetivo(),
				project.getResponsable(), project.getEstado(), project.getFechaInicio(), project.getFechaLimite(),
				project.getTerminal() == null ? null : project.getTerminal().getId(),
				project.getTerminal() == null ? null : project.getTerminal().getNombre(),
				totalTasks, completedTasks, project.getFechaCreacion(), project.getFechaActualizacion());
	}
}
