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
@Table(name = "versiones_disco")
public class VersionDisco {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "disco_id", nullable = false)
	private Disco disco;

	@Column(name = "snapshot_json", nullable = false, columnDefinition = "text")
	private String snapshotJson;

	@Column(nullable = false, length = 100)
	private String usuario;

	@Column(nullable = false, length = 500)
	private String motivo;

	@Column(nullable = false)
	private LocalDateTime fecha;

	public Long getId() { return id; }
	public Disco getDisco() { return disco; }
	public void setDisco(Disco disco) { this.disco = disco; }
	public String getSnapshotJson() { return snapshotJson; }
	public void setSnapshotJson(String snapshotJson) { this.snapshotJson = snapshotJson; }
	public String getUsuario() { return usuario; }
	public void setUsuario(String usuario) { this.usuario = usuario; }
	public String getMotivo() { return motivo; }
	public void setMotivo(String motivo) { this.motivo = motivo; }
	public LocalDateTime getFecha() { return fecha; }
	public void setFecha(LocalDateTime fecha) { this.fecha = fecha; }
}
