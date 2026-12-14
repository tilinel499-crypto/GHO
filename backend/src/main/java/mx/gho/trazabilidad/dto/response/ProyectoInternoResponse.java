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
		long totalTareas,
		long tareasFinalizadas,
		LocalDateTime fechaCreacion,
		LocalDateTime fechaActualizacion
) {
	public static ProyectoInternoResponse from(ProyectoInterno project, long totalTasks, long completedTasks) {
		return new ProyectoInternoResponse(project.getId(), project.getNombre(), project.getObjetivo(),
				project.getResponsable(), project.getEstado(), project.getFechaInicio(), project.getFechaLimite(),
				totalTasks, completedTasks, project.getFechaCreacion(), project.getFechaActualizacion());
	}
}
