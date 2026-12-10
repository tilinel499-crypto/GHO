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

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "reservas_inventario", indexes = {
		@Index(name = "idx_reserva_disco_estado", columnList = "disco_id, estado"),
		@Index(name = "idx_reserva_estado_fecha", columnList = "estado, fecha_reserva")
})
public class ReservaInventario {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "disco_id", nullable = false)
	private Disco disco;

	@Column(nullable = false, length = 180)
	private String destino;

	@Column(nullable = false, length = 100)
	private String responsable;

	@Column(nullable = false, length = 500)
	private String motivo;

	@Column(nullable = false, length = 20)
	private String estado;

	@Column(name = "fecha_reserva", nullable = false)
	private LocalDateTime fechaReserva;

	@Column(name = "fecha_vencimiento")
	private LocalDate fechaVencimiento;

	@Column(name = "fecha_liberacion")
	private LocalDateTime fechaLiberacion;

	public Long getId() { return id; }
	public Disco getDisco() { return disco; }
	public void setDisco(Disco disco) { this.disco = disco; }
	public String getDestino() { return destino; }
	public void setDestino(String destino) { this.destino = destino; }
	public String getResponsable() { return responsable; }
	public void setResponsable(String responsable) { this.responsable = responsable; }
	public String getMotivo() { return motivo; }
	public void setMotivo(String motivo) { this.motivo = motivo; }
	public String getEstado() { return estado; }
	public void setEstado(String estado) { this.estado = estado; }
	public LocalDateTime getFechaReserva() { return fechaReserva; }
	public void setFechaReserva(LocalDateTime fechaReserva) { this.fechaReserva = fechaReserva; }
	public LocalDate getFechaVencimiento() { return fechaVencimiento; }
	public void setFechaVencimiento(LocalDate fechaVencimiento) { this.fechaVencimiento = fechaVencimiento; }
	public LocalDateTime getFechaLiberacion() { return fechaLiberacion; }
	public void setFechaLiberacion(LocalDateTime fechaLiberacion) { this.fechaLiberacion = fechaLiberacion; }
}
