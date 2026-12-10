package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "solicitudes_reemplazo")
public class SolicitudReemplazo {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "disco_retirado_id", nullable = false)
	private Disco discoRetirado;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "disco_nuevo_id")
	private Disco discoNuevo;

	@Column(nullable = false, length = 30)
	private String etapa;

	@Column(nullable = false, length = 1000)
	private String causa;

	@Column(nullable = false, length = 100)
	private String responsable;

	@Column(name = "fecha_solicitud", nullable = false)
	private LocalDateTime fechaSolicitud;

	@Column(name = "fecha_actualizacion", nullable = false)
	private LocalDateTime fechaActualizacion;

	@Column(name = "fecha_cierre")
	private LocalDateTime fechaCierre;

	@Column(name = "costo_estimado", precision = 12, scale = 2)
	private BigDecimal costoEstimado;

	@Column(name = "costo_real", precision = 12, scale = 2)
	private BigDecimal costoReal;

	@PrePersist
	void onCreate() {
		LocalDateTime now = LocalDateTime.now();
		fechaSolicitud = now;
		fechaActualizacion = now;
		if (etapa == null) etapa = "Solicitud";
	}

	@PreUpdate
	void onUpdate() {
		fechaActualizacion = LocalDateTime.now();
	}

	public Long getId() { return id; }
	public Disco getDiscoRetirado() { return discoRetirado; }
	public void setDiscoRetirado(Disco discoRetirado) { this.discoRetirado = discoRetirado; }
	public Disco getDiscoNuevo() { return discoNuevo; }
	public void setDiscoNuevo(Disco discoNuevo) { this.discoNuevo = discoNuevo; }
	public String getEtapa() { return etapa; }
	public void setEtapa(String etapa) { this.etapa = etapa; }
	public String getCausa() { return causa; }
	public void setCausa(String causa) { this.causa = causa; }
	public String getResponsable() { return responsable; }
	public void setResponsable(String responsable) { this.responsable = responsable; }
	public LocalDateTime getFechaSolicitud() { return fechaSolicitud; }
	public LocalDateTime getFechaActualizacion() { return fechaActualizacion; }
	public LocalDateTime getFechaCierre() { return fechaCierre; }
	public void setFechaCierre(LocalDateTime fechaCierre) { this.fechaCierre = fechaCierre; }
	public BigDecimal getCostoEstimado() { return costoEstimado; }
	public void setCostoEstimado(BigDecimal costoEstimado) { this.costoEstimado = costoEstimado; }
	public BigDecimal getCostoReal() { return costoReal; }
	public void setCostoReal(BigDecimal costoReal) { this.costoReal = costoReal; }
}
