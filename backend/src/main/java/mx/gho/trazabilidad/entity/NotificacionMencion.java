package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

@Entity
@Table(name = "notificaciones_mencion", indexes = @Index(
		name = "idx_notificacion_destinatario_fecha", columnList = "destinatario, fecha"))
public class NotificacionMencion {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 100)
	private String destinatario;

	@Column(name = "comentario_id", nullable = false)
	private Long comentarioId;

	@Column(name = "tipo_objetivo", nullable = false, length = 40)
	private String tipoObjetivo;

	@Column(name = "id_objetivo", nullable = false, length = 100)
	private String idObjetivo;

	@Column(nullable = false, length = 100)
	private String autor;

	@Column(nullable = false, length = 240)
	private String resumen;

	@Column(nullable = false)
	private LocalDateTime fecha;

	@Column(nullable = false)
	private boolean leida;

	public Long getId() { return id; }
	public String getDestinatario() { return destinatario; }
	public void setDestinatario(String destinatario) { this.destinatario = destinatario; }
	public Long getComentarioId() { return comentarioId; }
	public void setComentarioId(Long comentarioId) { this.comentarioId = comentarioId; }
	public String getTipoObjetivo() { return tipoObjetivo; }
	public void setTipoObjetivo(String tipoObjetivo) { this.tipoObjetivo = tipoObjetivo; }
	public String getIdObjetivo() { return idObjetivo; }
	public void setIdObjetivo(String idObjetivo) { this.idObjetivo = idObjetivo; }
	public String getAutor() { return autor; }
	public void setAutor(String autor) { this.autor = autor; }
	public String getResumen() { return resumen; }
	public void setResumen(String resumen) { this.resumen = resumen; }
	public LocalDateTime getFecha() { return fecha; }
	public void setFecha(LocalDateTime fecha) { this.fecha = fecha; }
	public boolean isLeida() { return leida; }
	public void setLeida(boolean leida) { this.leida = leida; }
}
