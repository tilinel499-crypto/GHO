package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

@Entity
@Table(name = "solicitudes_correccion_operacion", indexes = {
        @Index(name = "idx_correccion_estado_fecha", columnList = "estado, fecha_creacion"),
        @Index(name = "idx_correccion_solicitante_fecha", columnList = "solicitante, fecha_creacion")
})
public class SolicitudCorreccionOperacion {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "operacion_id", nullable = false)
    private OperacionDiariaTecnica operacion;

    @Column(nullable = false, length = 2000)
    private String motivo;

    @Column(nullable = false, length = 2000)
    private String correccionPropuesta;

    @Column(nullable = false, length = 30)
    private String estado;

    @Column(nullable = false, length = 100)
    private String solicitante;

    @Column(length = 100)
    private String aprobador;

    @Column(name = "nota_decision", length = 1000)
    private String notaDecision;

    @Column(name = "fecha_decision")
    private LocalDateTime fechaDecision;

    @Column(name = "fecha_creacion", nullable = false)
    private LocalDateTime fechaCreacion;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public OperacionDiariaTecnica getOperacion() { return operacion; }
    public void setOperacion(OperacionDiariaTecnica operacion) { this.operacion = operacion; }
    public String getMotivo() { return motivo; }
    public void setMotivo(String motivo) { this.motivo = motivo; }
    public String getCorreccionPropuesta() { return correccionPropuesta; }
    public void setCorreccionPropuesta(String correccionPropuesta) { this.correccionPropuesta = correccionPropuesta; }
    public String getEstado() { return estado; }
    public void setEstado(String estado) { this.estado = estado; }
    public String getSolicitante() { return solicitante; }
    public void setSolicitante(String solicitante) { this.solicitante = solicitante; }
    public String getAprobador() { return aprobador; }
    public void setAprobador(String aprobador) { this.aprobador = aprobador; }
    public String getNotaDecision() { return notaDecision; }
    public void setNotaDecision(String notaDecision) { this.notaDecision = notaDecision; }
    public LocalDateTime getFechaDecision() { return fechaDecision; }
    public void setFechaDecision(LocalDateTime fechaDecision) { this.fechaDecision = fechaDecision; }
    public LocalDateTime getFechaCreacion() { return fechaCreacion; }
    public void setFechaCreacion(LocalDateTime fechaCreacion) { this.fechaCreacion = fechaCreacion; }
}
