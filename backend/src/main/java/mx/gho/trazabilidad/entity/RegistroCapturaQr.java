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
@Table(name = "registros_captura_qr")
public class RegistroCapturaQr {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "disco_id", nullable = false)
	private Disco disco;

	@Column(name = "numero_unidad", nullable = false, length = 20)
	private String numeroUnidad;

	@Column(name = "terminal_origen", nullable = false, length = 100)
	private String terminalOrigen;

	@Column(nullable = false, length = 180)
	private String destino;

	@Column(name = "nombre_chofer", nullable = false, length = 120)
	private String nombreChofer;

	@Column(name = "tiene_incidencia", nullable = false)
	private boolean tieneIncidencia;

	@Column(name = "atendio_revision", nullable = false)
	private boolean atendioRevision;

	@Column(name = "tipo_incidencia", length = 100)
	private String tipoIncidencia;

	@Column(name = "descripcion_incidencia", length = 500)
	private String descripcionIncidencia;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "incidencia_id")
	private Incidencia incidencia;

	@Column(name = "capturado_por", nullable = false, length = 100)
	private String capturadoPor;

	@Column(name = "clave_sincronizacion", unique = true, length = 36)
	private String claveSincronizacion;

	@Column(name = "fecha_registro", nullable = false)
	private LocalDateTime fechaRegistro;

	public RegistroCapturaQr() {
	}

	public Long getId() { return id; }
	public Disco getDisco() { return disco; }
	public void setDisco(Disco disco) { this.disco = disco; }
	public String getNumeroUnidad() { return numeroUnidad; }
	public void setNumeroUnidad(String numeroUnidad) { this.numeroUnidad = numeroUnidad; }
	public String getTerminalOrigen() { return terminalOrigen; }
	public void setTerminalOrigen(String terminalOrigen) { this.terminalOrigen = terminalOrigen; }
	public String getDestino() { return destino; }
	public void setDestino(String destino) { this.destino = destino; }
	public String getNombreChofer() { return nombreChofer; }
	public void setNombreChofer(String nombreChofer) { this.nombreChofer = nombreChofer; }
	public boolean isTieneIncidencia() { return tieneIncidencia; }
	public void setTieneIncidencia(boolean tieneIncidencia) { this.tieneIncidencia = tieneIncidencia; }
	public boolean isAtendioRevision() { return atendioRevision; }
	public void setAtendioRevision(boolean atendioRevision) { this.atendioRevision = atendioRevision; }
	public String getTipoIncidencia() { return tipoIncidencia; }
	public void setTipoIncidencia(String tipoIncidencia) { this.tipoIncidencia = tipoIncidencia; }
	public String getDescripcionIncidencia() { return descripcionIncidencia; }
	public void setDescripcionIncidencia(String descripcionIncidencia) { this.descripcionIncidencia = descripcionIncidencia; }
	public Incidencia getIncidencia() { return incidencia; }
	public void setIncidencia(Incidencia incidencia) { this.incidencia = incidencia; }
	public String getCapturadoPor() { return capturadoPor; }
	public void setCapturadoPor(String capturadoPor) { this.capturadoPor = capturadoPor; }
	public String getClaveSincronizacion() { return claveSincronizacion; }
	public void setClaveSincronizacion(String claveSincronizacion) { this.claveSincronizacion = claveSincronizacion; }
	public LocalDateTime getFechaRegistro() { return fechaRegistro; }
	public void setFechaRegistro(LocalDateTime fechaRegistro) { this.fechaRegistro = fechaRegistro; }
}
