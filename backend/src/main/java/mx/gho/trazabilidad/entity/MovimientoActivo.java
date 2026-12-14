package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.LocalDate;

@Entity
@Table(name = "movimientos_activos")
public class MovimientoActivo {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "disco_id", nullable = false)
	private Disco disco;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "unidad_id")
	private Unidad unidad;

	@Column(nullable = false, length = 30)
	private String tipo;

	@Column(nullable = false, length = 500)
	private String antes;

	@Column(nullable = false, length = 500)
	private String despues;

	@Column(nullable = false, length = 100)
	private String responsable;

	@Column(nullable = false, length = 500)
	private String motivo;

	@Column(nullable = false)
	private LocalDate fecha;

	public Long getId() { return id; }
	public Disco getDisco() { return disco; }
	public void setDisco(Disco disco) { this.disco = disco; }
	public Unidad getUnidad() { return unidad; }
	public void setUnidad(Unidad unidad) { this.unidad = unidad; }
	public String getTipo() { return tipo; }
	public void setTipo(String tipo) { this.tipo = tipo; }
	public String getAntes() { return antes; }
	public void setAntes(String antes) { this.antes = antes; }
	public String getDespues() { return despues; }
	public void setDespues(String despues) { this.despues = despues; }
	public String getResponsable() { return responsable; }
	public void setResponsable(String responsable) { this.responsable = responsable; }
	public String getMotivo() { return motivo; }
	public void setMotivo(String motivo) { this.motivo = motivo; }
	public LocalDate getFecha() { return fecha; }
	public void setFecha(LocalDate fecha) { this.fecha = fecha; }
}
