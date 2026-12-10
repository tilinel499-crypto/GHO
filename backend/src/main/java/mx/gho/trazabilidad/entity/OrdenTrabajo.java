package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "ordenes_trabajo", indexes = {
		@Index(name = "idx_orden_estado_vencimiento", columnList = "estado, vencimiento"),
		@Index(name = "idx_orden_terminal", columnList = "terminal")
})
public class OrdenTrabajo {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 180)
	private String titulo;

	@Column(name = "activo_id", nullable = false, length = 100)
	private String activo;

	@Column(name = "activo_tipo", length = 40)
	private String activoTipo;

	@Column(nullable = false, length = 120)
	private String terminal;

	@Column(nullable = false, length = 100)
	private String responsable;

	@Column(nullable = false, length = 30)
	private String prioridad;

	@Column(nullable = false, length = 30)
	private String estado;

	@Column(nullable = false)
	private LocalDate fecha;

	@Column
	private LocalDate vencimiento;

	@Column(name = "fecha_creacion", nullable = false)
	private LocalDateTime fechaCreacion;

	@Column(name = "fecha_cierre")
	private LocalDateTime fechaCierre;

	@Column(name = "fecha_inicio")
	private LocalDateTime fechaInicio;

	@Column(name = "incidencia_id")
	private Long incidenciaId;

	@Column(columnDefinition = "TEXT")
	private String actividades;

	@Column(columnDefinition = "TEXT")
	private String materiales;

	@Column(name = "resultado_operativo", length = 40)
	private String resultadoOperativo;

	public OrdenTrabajo() { }
	public Long getId() { return id; }
	public String getTitulo() { return titulo; }
	public void setTitulo(String titulo) { this.titulo = titulo; }
	public String getActivo() { return activo; }
	public void setActivo(String activo) { this.activo = activo; }
	public String getActivoTipo() { return activoTipo; }
	public void setActivoTipo(String activoTipo) { this.activoTipo = activoTipo; }
	public String getTerminal() { return terminal; }
	public void setTerminal(String terminal) { this.terminal = terminal; }
	public String getResponsable() { return responsable; }
	public void setResponsable(String responsable) { this.responsable = responsable; }
	public String getPrioridad() { return prioridad; }
	public void setPrioridad(String prioridad) { this.prioridad = prioridad; }
	public String getEstado() { return estado; }
	public void setEstado(String estado) { this.estado = estado; }
	public LocalDate getFecha() { return fecha; }
	public void setFecha(LocalDate fecha) { this.fecha = fecha; }
	public LocalDate getVencimiento() { return vencimiento; }
	public void setVencimiento(LocalDate vencimiento) { this.vencimiento = vencimiento; }
	public LocalDateTime getFechaCreacion() { return fechaCreacion; }
	public void setFechaCreacion(LocalDateTime fechaCreacion) { this.fechaCreacion = fechaCreacion; }
	public LocalDateTime getFechaCierre() { return fechaCierre; }
	public void setFechaCierre(LocalDateTime fechaCierre) { this.fechaCierre = fechaCierre; }
	public LocalDateTime getFechaInicio() { return fechaInicio; }
	public void setFechaInicio(LocalDateTime fechaInicio) { this.fechaInicio = fechaInicio; }
	public Long getIncidenciaId() { return incidenciaId; }
	public void setIncidenciaId(Long incidenciaId) { this.incidenciaId = incidenciaId; }
	public String getActividades() { return actividades; }
	public void setActividades(String actividades) { this.actividades = actividades; }
	public String getMateriales() { return materiales; }
	public void setMateriales(String materiales) { this.materiales = materiales; }
	public String getResultadoOperativo() { return resultadoOperativo; }
	public void setResultadoOperativo(String resultadoOperativo) { this.resultadoOperativo = resultadoOperativo; }
}
