package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "dependencias_tarea_proyecto", indexes = {
		@Index(name = "idx_dependencia_tarea", columnList = "tarea_id"),
		@Index(name = "idx_dependencia_prerrequisito", columnList = "prerrequisito_id")
})
public class DependenciaTareaProyecto {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "tarea_id", nullable = false)
	private TareaProyecto tarea;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "prerrequisito_id", nullable = false)
	private TareaProyecto prerrequisito;

	public Long getId() { return id; }
	public TareaProyecto getTarea() { return tarea; }
	public void setTarea(TareaProyecto tarea) { this.tarea = tarea; }
	public TareaProyecto getPrerrequisito() { return prerrequisito; }
	public void setPrerrequisito(TareaProyecto prerrequisito) { this.prerrequisito = prerrequisito; }
}
