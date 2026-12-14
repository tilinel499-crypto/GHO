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
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "tareas_proyecto", indexes = {
		@Index(name = "idx_tarea_proyecto_estado", columnList = "proyecto_id, estado"),
		@Index(name = "idx_tarea_padre", columnList = "tarea_padre_id")
})
public class TareaProyecto {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "proyecto_id", nullable = false)
	private ProyectoInterno proyecto;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "tarea_padre_id")
	private TareaProyecto tareaPadre;

	@Column(name = "orden_trabajo_id", unique = true)
	private Long ordenTrabajoId;

	@Column(nullable = false, length = 180)
	private String titulo;

	@Column(length = 3000)
	private String descripcion;

	@Column(nullable = false, length = 30)
	private String responsable;

	@Column(nullable = false, length = 30)
	private String prioridad;

	@Column(nullable = false, length = 30)
	private String estado;

	@Column(name = "fecha_limite")
	private LocalDate fechaLimite;

	@Column(name = "fecha_creacion", nullable = false)
	private LocalDateTime fechaCreacion;

	@Column(name = "fecha_actualizacion", nullable = false)
	private LocalDateTime fechaActualizacion;

	@PrePersist
	void onCreate() {
		LocalDateTime now = LocalDateTime.now();
		fechaCreacion = now;
		fechaActualizacion = now;
		if (estado == null) estado = "Pendiente";
	}

	@PreUpdate
	void onUpdate() {
		fechaActualizacion = LocalDateTime.now();
	}

	public Long getId() { return id; }
	public ProyectoInterno getProyecto() { return proyecto; }
	public void setProyecto(ProyectoInterno proyecto) { this.proyecto = proyecto; }
	public TareaProyecto getTareaPadre() { return tareaPadre; }
	public void setTareaPadre(TareaProyecto tareaPadre) { this.tareaPadre = tareaPadre; }
	public Long getOrdenTrabajoId() { return ordenTrabajoId; }
	public void setOrdenTrabajoId(Long ordenTrabajoId) { this.ordenTrabajoId = ordenTrabajoId; }
	public String getTitulo() { return titulo; }
	public void setTitulo(String titulo) { this.titulo = titulo; }
	public String getDescripcion() { return descripcion; }
	public void setDescripcion(String descripcion) { this.descripcion = descripcion; }
	public String getResponsable() { return responsable; }
	public void setResponsable(String responsable) { this.responsable = responsable; }
	public String getPrioridad() { return prioridad; }
	public void setPrioridad(String prioridad) { this.prioridad = prioridad; }
	public String getEstado() { return estado; }
	public void setEstado(String estado) { this.estado = estado; }
	public LocalDate getFechaLimite() { return fechaLimite; }
	public void setFechaLimite(LocalDate fechaLimite) { this.fechaLimite = fechaLimite; }
	public LocalDateTime getFechaCreacion() { return fechaCreacion; }
	public LocalDateTime getFechaActualizacion() { return fechaActualizacion; }
}
