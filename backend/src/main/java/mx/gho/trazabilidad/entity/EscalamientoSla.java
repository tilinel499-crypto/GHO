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
@Table(name = "escalamientos_sla",
        uniqueConstraints = @UniqueConstraint(name = "uk_escalamiento_sla_fase",
                columnNames = { "entidad_tipo", "entidad_id", "fase" }),
        indexes = @Index(name = "idx_escalamiento_sla_fecha", columnList = "fecha_escalamiento"))
public class EscalamientoSla {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "entidad_tipo", nullable = false, length = 30)
    private String entidadTipo;

    @Column(name = "entidad_id", nullable = false, length = 100)
    private String entidadId;

    @Column(nullable = false, length = 20)
    private String fase;

    @Column(nullable = false, length = 30)
    private String prioridad;

    @Column(name = "fecha_objetivo", nullable = false)
    private LocalDateTime fechaObjetivo;

    @Column(name = "fecha_escalamiento", nullable = false)
    private LocalDateTime fechaEscalamiento;

    @Column(nullable = false, length = 100)
    private String responsable;

    @Column(nullable = false, length = 120)
    private String terminal;

    @Column(nullable = false, length = 500)
    private String detalle;

    public Long getId() { return id; }
    public String getEntidadTipo() { return entidadTipo; }
    public void setEntidadTipo(String entidadTipo) { this.entidadTipo = entidadTipo; }
    public String getEntidadId() { return entidadId; }
    public void setEntidadId(String entidadId) { this.entidadId = entidadId; }
    public String getFase() { return fase; }
    public void setFase(String fase) { this.fase = fase; }
    public String getPrioridad() { return prioridad; }
    public void setPrioridad(String prioridad) { this.prioridad = prioridad; }
    public LocalDateTime getFechaObjetivo() { return fechaObjetivo; }
    public void setFechaObjetivo(LocalDateTime fechaObjetivo) { this.fechaObjetivo = fechaObjetivo; }
    public LocalDateTime getFechaEscalamiento() { return fechaEscalamiento; }
    public void setFechaEscalamiento(LocalDateTime fechaEscalamiento) { this.fechaEscalamiento = fechaEscalamiento; }
    public String getResponsable() { return responsable; }
    public void setResponsable(String responsable) { this.responsable = responsable; }
    public String getTerminal() { return terminal; }
    public void setTerminal(String terminal) { this.terminal = terminal; }
    public String getDetalle() { return detalle; }
    public void setDetalle(String detalle) { this.detalle = detalle; }
}
