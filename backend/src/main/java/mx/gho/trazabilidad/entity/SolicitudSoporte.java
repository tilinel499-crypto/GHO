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
@Table(name = "solicitudes_soporte", indexes = {
		@Index(name = "idx_solicitud_estado_fecha", columnList = "estado, fecha_creacion"),
		@Index(name = "idx_solicitud_solicitante_fecha", columnList = "solicitante, fecha_creacion")
})
public class SolicitudSoporte {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 40)
	private String tipo;

	@Column(nullable = false, length = 180)
	private String titulo;

	@Column(nullable = false, length = 5000)
	private String descripcion;

	@Column(nullable = false, length = 30)
	private String prioridad;

	@Column(nullable = false, length = 40)
	private String estado;

	@Column(nullable = false, length = 100)
	private String solicitante;

	@Column(length = 100)
	private String aprobador;

	@Column(length = 100)
	private String responsable;

	@Column(name = "nota_decision", length = 1000)
	private String notaDecision;

	@Column(name = "orden_trabajo_id")
	private Long ordenTrabajoId;

	@Column(name = "fecha_vencimiento")
	private LocalDate fechaVencimiento;

	@Column(name = "fecha_decision")
	private LocalDateTime fechaDecision;

	@Column(name = "fecha_creacion", nullable = false)
	private LocalDateTime fechaCreacion;

	@Column(name = "fecha_actualizacion", nullable = false)
	private LocalDateTime fechaActualizacion;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "disco_id")
	private Disco disco;

	@PrePersist
	void onCreate() {
		LocalDateTime now = LocalDateTime.now();
		fechaCreacion = now;
		fechaActualizacion = now;
		if (estado == null) estado = "PENDIENTE_APROBACION";
	}

	@PreUpdate
	void onUpdate() {
		fechaActualizacion = LocalDateTime.now();
	}

	public Long getId() { return id; }
	public String getTipo() { return tipo; }
	public void setTipo(String tipo) { this.tipo = tipo; }
	public String getTitulo() { return titulo; }
	public void setTitulo(String titulo) { this.titulo = titulo; }
	public String getDescripcion() { return descripcion; }
	public void setDescripcion(String descripcion) { this.descripcion = descripcion; }
	public String getPrioridad() { return prioridad; }
	public void setPrioridad(String prioridad) { this.prioridad = prioridad; }
	public String getEstado() { return estado; }
	public void setEstado(String estado) { this.estado = estado; }
	public String getSolicitante() { return solicitante; }
	public void setSolicitante(String solicitante) { this.solicitante = solicitante; }
	public String getAprobador() { return aprobador; }
	public void setAprobador(String aprobador) { this.aprobador = aprobador; }
	public String getResponsable() { return responsable; }
	public void setResponsable(String responsable) { this.responsable = responsable; }
	public String getNotaDecision() { return notaDecision; }
	public void setNotaDecision(String notaDecision) { this.notaDecision = notaDecision; }
	public Long getOrdenTrabajoId() { return ordenTrabajoId; }
	public void setOrdenTrabajoId(Long ordenTrabajoId) { this.ordenTrabajoId = ordenTrabajoId; }
	public LocalDate getFechaVencimiento() { return fechaVencimiento; }
	public void setFechaVencimiento(LocalDate fechaVencimiento) { this.fechaVencimiento = fechaVencimiento; }
	public LocalDateTime getFechaDecision() { return fechaDecision; }
	public void setFechaDecision(LocalDateTime fechaDecision) { this.fechaDecision = fechaDecision; }
	public LocalDateTime getFechaCreacion() { return fechaCreacion; }
	public LocalDateTime getFechaActualizacion() { return fechaActualizacion; }
	public Disco getDisco() { return disco; }
	public void setDisco(Disco disco) { this.disco = disco; }
}
