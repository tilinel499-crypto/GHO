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
@Table(name = "archivos_evidencia", indexes = @Index(name = "idx_evidencia_objetivo_fecha", columnList = "tipo_objetivo, id_objetivo, fecha_creacion"))
public class ArchivoEvidencia {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "tipo_objetivo", nullable = false, length = 40)
	private String tipoObjetivo;

	@Column(name = "id_objetivo", nullable = false, length = 100)
	private String idObjetivo;

	@Column(name = "nombre_original", nullable = false, length = 255)
	private String nombreOriginal;

	@Column(name = "nombre_almacenado", nullable = false, unique = true, length = 80)
	private String nombreAlmacenado;

	@Column(name = "tipo_contenido", nullable = false, length = 80)
	private String tipoContenido;

	@Column(nullable = false)
	private long tamano;

	@Column(nullable = false, length = 100)
	private String usuario;

	@Column(name = "fecha_creacion", nullable = false)
	private LocalDateTime fechaCreacion;

	public Long getId() { return id; }
	public String getTipoObjetivo() { return tipoObjetivo; }
	public void setTipoObjetivo(String tipoObjetivo) { this.tipoObjetivo = tipoObjetivo; }
	public String getIdObjetivo() { return idObjetivo; }
	public void setIdObjetivo(String idObjetivo) { this.idObjetivo = idObjetivo; }
	public String getNombreOriginal() { return nombreOriginal; }
	public void setNombreOriginal(String nombreOriginal) { this.nombreOriginal = nombreOriginal; }
	public String getNombreAlmacenado() { return nombreAlmacenado; }
	public void setNombreAlmacenado(String nombreAlmacenado) { this.nombreAlmacenado = nombreAlmacenado; }
	public String getTipoContenido() { return tipoContenido; }
	public void setTipoContenido(String tipoContenido) { this.tipoContenido = tipoContenido; }
	public long getTamano() { return tamano; }
	public void setTamano(long tamano) { this.tamano = tamano; }
	public String getUsuario() { return usuario; }
	public void setUsuario(String usuario) { this.usuario = usuario; }
	public LocalDateTime getFechaCreacion() { return fechaCreacion; }
	public void setFechaCreacion(LocalDateTime fechaCreacion) { this.fechaCreacion = fechaCreacion; }
}
