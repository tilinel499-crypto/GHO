package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "proyectos_internos", indexes = @Index(name = "idx_proyecto_estado_fecha", columnList = "estado, fecha_inicio"))
public class ProyectoInterno {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 180)
	private String nombre;

	@Column(length = 3000)
	private String objetivo;

	@Column(nullable = false, length = 100)
	private String responsable;

	@Column(nullable = false, length = 30)
	private String estado;

	@Column(name = "fecha_inicio")
	private LocalDate fechaInicio;

	@Column(name = "fecha_limite")
	private LocalDate fechaLimite;

	@Column(name = "fecha_creacion", nullable = false)
	private LocalDateTime fechaCreacion;

	@Column(name = "fecha_actualizacion", nullable = false)
	private LocalDateTime fechaActualizacion;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "terminal_id")
	private Terminal terminal;

	@PrePersist
	void onCreate() {
		LocalDateTime now = LocalDateTime.now();
		fechaCreacion = now;
		fechaActualizacion = now;
		if (estado == null) estado = "Planeacion";
	}

	@PreUpdate
	void onUpdate() {
		fechaActualizacion = LocalDateTime.now();
	}

	public Long getId() { return id; }
	public String getNombre() { return nombre; }
	public void setNombre(String nombre) { this.nombre = nombre; }
	public String getObjetivo() { return objetivo; }
	public void setObjetivo(String objetivo) { this.objetivo = objetivo; }
	public String getResponsable() { return responsable; }
	public void setResponsable(String responsable) { this.responsable = responsable; }
	public String getEstado() { return estado; }
	public void setEstado(String estado) { this.estado = estado; }
	public LocalDate getFechaInicio() { return fechaInicio; }
	public void setFechaInicio(LocalDate fechaInicio) { this.fechaInicio = fechaInicio; }
	public LocalDate getFechaLimite() { return fechaLimite; }
	public void setFechaLimite(LocalDate fechaLimite) { this.fechaLimite = fechaLimite; }
	public LocalDateTime getFechaCreacion() { return fechaCreacion; }
	public LocalDateTime getFechaActualizacion() { return fechaActualizacion; }
	public Terminal getTerminal() { return terminal; }
	public void setTerminal(Terminal terminal) { this.terminal = terminal; }
}
