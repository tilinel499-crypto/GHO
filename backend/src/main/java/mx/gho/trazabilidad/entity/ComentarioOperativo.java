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
@Table(name = "comentarios_operativos", indexes = @Index(
		name = "idx_comentario_objetivo_fecha", columnList = "tipo_objetivo, id_objetivo, fecha"))
public class ComentarioOperativo {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "tipo_objetivo", nullable = false, length = 40)
	private String tipoObjetivo;

	@Column(name = "id_objetivo", nullable = false, length = 100)
	private String idObjetivo;

	@Column(nullable = false, length = 100)
	private String usuario;

	@Column(nullable = false, length = 5000)
	private String contenido;

	@Column(nullable = false)
	private LocalDateTime fecha;

	@Column(name = "comentario_padre_id")
	private Long comentarioPadreId;

	@Column(nullable = false)
	private boolean importante;

	@Column(nullable = false)
	private boolean privado;

	public Long getId() { return id; }
	public String getTipoObjetivo() { return tipoObjetivo; }
	public void setTipoObjetivo(String tipoObjetivo) { this.tipoObjetivo = tipoObjetivo; }
	public String getIdObjetivo() { return idObjetivo; }
	public void setIdObjetivo(String idObjetivo) { this.idObjetivo = idObjetivo; }
	public String getUsuario() { return usuario; }
	public void setUsuario(String usuario) { this.usuario = usuario; }
	public String getContenido() { return contenido; }
	public void setContenido(String contenido) { this.contenido = contenido; }
	public LocalDateTime getFecha() { return fecha; }
	public void setFecha(LocalDateTime fecha) { this.fecha = fecha; }
	public Long getComentarioPadreId() { return comentarioPadreId; }
	public void setComentarioPadreId(Long comentarioPadreId) { this.comentarioPadreId = comentarioPadreId; }
	public boolean isImportante() { return importante; }
	public void setImportante(boolean importante) { this.importante = importante; }
	public boolean isPrivado() { return privado; }
	public void setPrivado(boolean privado) { this.privado = privado; }
}
