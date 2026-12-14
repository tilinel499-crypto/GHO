package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.DependenciaTareaProyecto;
import mx.gho.trazabilidad.entity.TareaProyecto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record TareaProyectoResponse(
		Long id,
		Long proyectoId,
		Long tareaPadreId,
		String titulo,
		String descripcion,
		String responsable,
		String prioridad,
		String estado,
		LocalDate fechaLimite,
		Long ordenTrabajoId,
		List<Long> dependencias,
		LocalDateTime fechaCreacion,
		LocalDateTime fechaActualizacion
) {
	public static TareaProyectoResponse from(TareaProyecto task, List<DependenciaTareaProyecto> dependencies) {
		return new TareaProyectoResponse(task.getId(), task.getProyecto().getId(),
				task.getTareaPadre() == null ? null : task.getTareaPadre().getId(),
				task.getTitulo(), task.getDescripcion(), task.getResponsable(), task.getPrioridad(),
				task.getEstado(), task.getFechaLimite(), task.getOrdenTrabajoId(),
				dependencies.stream().map(dependency -> dependency.getPrerrequisito().getId()).toList(),
				task.getFechaCreacion(), task.getFechaActualizacion());
	}
}
