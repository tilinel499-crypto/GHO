package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDateTime;

@Entity
@Table(name = "notificaciones_operativas",
		indexes = @Index(name = "idx_notificacion_operativa_destinatario_fecha", columnList = "destinatario, fecha"),
		uniqueConstraints = @UniqueConstraint(name = "uk_notificacion_operativa_evento_destinatario",
				columnNames = { "destinatario", "evento_id" }))
public class NotificacionOperativa {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 100)
	private String destinatario;

	@Column(name = "evento_id", nullable = false)
	private Long eventoId;

	@Column(name = "disco_id", nullable = false)
	private Long discoId;

	@Column(nullable = false, length = 50)
	private String clave;

	@Column(nullable = false, length = 150)
	private String terminal;

	@Column(nullable = false, length = 100)
	private String autor;

	@Column(nullable = false)
	private LocalDateTime fecha;

	@Column(nullable = false)
	private boolean leida;

	public Long getId() { return id; }
	public String getDestinatario() { return destinatario; }
	public void setDestinatario(String destinatario) { this.destinatario = destinatario; }
	public Long getEventoId() { return eventoId; }
	public void setEventoId(Long eventoId) { this.eventoId = eventoId; }
	public Long getDiscoId() { return discoId; }
	public void setDiscoId(Long discoId) { this.discoId = discoId; }
	public String getClave() { return clave; }
	public void setClave(String clave) { this.clave = clave; }
	public String getTerminal() { return terminal; }
	public void setTerminal(String terminal) { this.terminal = terminal; }
	public String getAutor() { return autor; }
	public void setAutor(String autor) { this.autor = autor; }
	public LocalDateTime getFecha() { return fecha; }
	public void setFecha(LocalDateTime fecha) { this.fecha = fecha; }
	public boolean isLeida() { return leida; }
	public void setLeida(boolean leida) { this.leida = leida; }
}
