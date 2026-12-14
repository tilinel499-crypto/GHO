package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

@Entity
@EntityListeners(EventoOperativoRequestMetadataListener.class)
@Table(name = "eventos_operativos", indexes = @Index(name = "idx_evento_entidad_fecha", columnList = "entidad_tipo, entidad_id, fecha"))
public class EventoOperativo {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "entidad_tipo", nullable = false, length = 40)
	private String entidadTipo;

	@Column(name = "entidad_id", nullable = false, length = 100)
	private String entidadId;

	@Column(nullable = false, length = 80)
	private String accion;

	@Column(name = "usuario", nullable = false, length = 100)
	private String usuario;

	@Column(name = "valor_anterior", length = 500)
	private String valorAnterior;

	@Column(name = "valor_nuevo", length = 500)
	private String valorNuevo;

	@Column(length = 1000)
	private String nota;

	@Column(nullable = false)
	private LocalDateTime fecha;

	@Column(name = "ip_origen", length = 64)
	private String ipOrigen;

	@Column(name = "agente_usuario", length = 500)
	private String agenteUsuario;

	public EventoOperativo() { }

	public Long getId() { return id; }
	public String getEntidadTipo() { return entidadTipo; }
	public void setEntidadTipo(String entidadTipo) { this.entidadTipo = entidadTipo; }
	public String getEntidadId() { return entidadId; }
	public void setEntidadId(String entidadId) { this.entidadId = entidadId; }
	public String getAccion() { return accion; }
	public void setAccion(String accion) { this.accion = accion; }
	public String getUsuario() { return usuario; }
	public void setUsuario(String usuario) { this.usuario = usuario; }
	public String getValorAnterior() { return valorAnterior; }
	public void setValorAnterior(String valorAnterior) { this.valorAnterior = valorAnterior; }
	public String getValorNuevo() { return valorNuevo; }
	public void setValorNuevo(String valorNuevo) { this.valorNuevo = valorNuevo; }
	public String getNota() { return nota; }
	public void setNota(String nota) { this.nota = nota; }
	public LocalDateTime getFecha() { return fecha; }
	public void setFecha(LocalDateTime fecha) { this.fecha = fecha; }
	public String getIpOrigen() { return ipOrigen; }
	public void setIpOrigen(String ipOrigen) { this.ipOrigen = ipOrigen; }
	public String getAgenteUsuario() { return agenteUsuario; }
	public void setAgenteUsuario(String agenteUsuario) { this.agenteUsuario = agenteUsuario; }
}
