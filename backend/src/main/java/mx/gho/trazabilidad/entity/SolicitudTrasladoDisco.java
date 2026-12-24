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
@Table(name = "solicitudes_traslado_disco")
public class SolicitudTrasladoDisco {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "disco_id", nullable = false)
    private Disco disco;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "terminal_origen_id", nullable = false)
    private Terminal terminalOrigen;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "terminal_destino_id", nullable = false)
    private Terminal terminalDestino;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "unidad_destino_id")
    private Unidad unidadDestino;

    @Column(name = "dvr_destino", length = 80)
    private String dvrDestino;

    @Column(name = "rack_destino", length = 80)
    private String rackDestino;

    @Column(name = "bahia_destino", length = 40)
    private String bahiaDestino;

    @Column(nullable = false, length = 500)
    private String motivo;

    @Column(nullable = false, length = 20)
    private String estado = "PENDIENTE";

    @Column(name = "solicitado_por", nullable = false, length = 100)
    private String solicitadoPor;

    @Column(name = "fecha_solicitud", nullable = false)
    private LocalDateTime fechaSolicitud;

    @Column(name = "revisado_por", length = 100)
    private String revisadoPor;

    @Column(name = "fecha_revision")
    private LocalDateTime fechaRevision;

    @Column(name = "nota_revision", length = 500)
    private String notaRevision;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "movimiento_id")
    private MovimientoActivo movimiento;

    public Long getId() { return id; }
    public Disco getDisco() { return disco; }
    public void setDisco(Disco disco) { this.disco = disco; }
    public Terminal getTerminalOrigen() { return terminalOrigen; }
    public void setTerminalOrigen(Terminal terminalOrigen) { this.terminalOrigen = terminalOrigen; }
    public Terminal getTerminalDestino() { return terminalDestino; }
    public void setTerminalDestino(Terminal terminalDestino) { this.terminalDestino = terminalDestino; }
    public Unidad getUnidadDestino() { return unidadDestino; }
    public void setUnidadDestino(Unidad unidadDestino) { this.unidadDestino = unidadDestino; }
    public String getDvrDestino() { return dvrDestino; }
    public void setDvrDestino(String dvrDestino) { this.dvrDestino = dvrDestino; }
    public String getRackDestino() { return rackDestino; }
    public void setRackDestino(String rackDestino) { this.rackDestino = rackDestino; }
    public String getBahiaDestino() { return bahiaDestino; }
    public void setBahiaDestino(String bahiaDestino) { this.bahiaDestino = bahiaDestino; }
    public String getMotivo() { return motivo; }
    public void setMotivo(String motivo) { this.motivo = motivo; }
    public String getEstado() { return estado; }
    public void setEstado(String estado) { this.estado = estado; }
    public String getSolicitadoPor() { return solicitadoPor; }
    public void setSolicitadoPor(String solicitadoPor) { this.solicitadoPor = solicitadoPor; }
    public LocalDateTime getFechaSolicitud() { return fechaSolicitud; }
    public void setFechaSolicitud(LocalDateTime fechaSolicitud) { this.fechaSolicitud = fechaSolicitud; }
    public String getRevisadoPor() { return revisadoPor; }
    public void setRevisadoPor(String revisadoPor) { this.revisadoPor = revisadoPor; }
    public LocalDateTime getFechaRevision() { return fechaRevision; }
    public void setFechaRevision(LocalDateTime fechaRevision) { this.fechaRevision = fechaRevision; }
    public String getNotaRevision() { return notaRevision; }
    public void setNotaRevision(String notaRevision) { this.notaRevision = notaRevision; }
    public MovimientoActivo getMovimiento() { return movimiento; }
    public void setMovimiento(MovimientoActivo movimiento) { this.movimiento = movimiento; }
}
