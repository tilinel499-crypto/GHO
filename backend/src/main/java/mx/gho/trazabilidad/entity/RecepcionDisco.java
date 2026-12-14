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

import java.time.LocalDateTime;

@Entity
@Table(name = "recepciones_discos")
public class RecepcionDisco {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "disco_id", nullable = false)
	private Disco disco;

	@Column(nullable = false, length = 120)
	private String terminal;

	@Column(name = "recibido_por", nullable = false, length = 100)
	private String recibidoPor;

	@Column(name = "condicion_llegada", nullable = false, length = 500)
	private String condicionLlegada;

	@Column(nullable = false, length = 30)
	private String estado;

	@Column(name = "fecha_recepcion", nullable = false)
	private LocalDateTime fechaRecepcion;

	@Column(name = "fecha_salida")
	private LocalDateTime fechaSalida;

	@Column(length = 1000)
	private String notaSalida;

	@Column(length = 255)
	private String checklist;

	public Long getId() { return id; }
	public Disco getDisco() { return disco; }
	public void setDisco(Disco disco) { this.disco = disco; }
	public String getTerminal() { return terminal; }
	public void setTerminal(String terminal) { this.terminal = terminal; }
	public String getRecibidoPor() { return recibidoPor; }
	public void setRecibidoPor(String recibidoPor) { this.recibidoPor = recibidoPor; }
	public String getCondicionLlegada() { return condicionLlegada; }
	public void setCondicionLlegada(String condicionLlegada) { this.condicionLlegada = condicionLlegada; }
	public String getEstado() { return estado; }
	public void setEstado(String estado) { this.estado = estado; }
	public LocalDateTime getFechaRecepcion() { return fechaRecepcion; }
	public void setFechaRecepcion(LocalDateTime fechaRecepcion) { this.fechaRecepcion = fechaRecepcion; }
	public LocalDateTime getFechaSalida() { return fechaSalida; }
	public void setFechaSalida(LocalDateTime fechaSalida) { this.fechaSalida = fechaSalida; }
	public String getNotaSalida() { return notaSalida; }
	public void setNotaSalida(String notaSalida) { this.notaSalida = notaSalida; }
	public String getChecklist() { return checklist; }
	public void setChecklist(String checklist) { this.checklist = checklist; }
}
