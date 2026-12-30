package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.Check;

import java.time.LocalDateTime;

@Entity
@Table(name = "seguimientos_operativos", uniqueConstraints = @UniqueConstraint(
        name = "uk_seguimiento_objetivo", columnNames = { "tipo_objetivo", "id_objetivo" }), indexes = {
                @Index(name = "idx_seguimiento_terminal_estado", columnList = "terminal, estado"),
                @Index(name = "idx_seguimiento_actualizado", columnList = "actualizado_en")
        })
@Check(constraints = "tipo_objetivo IN ('OPERACION_DIARIA', 'INCIDENCIA', 'ORDEN_TRABAJO', 'INTERVENCION', 'MOVIMIENTO', 'RECEPCION') AND prioridad IN ('Baja', 'Media', 'Alta', 'Critica') AND estado IN ('Pendiente', 'En proceso', 'Bloqueada', 'Resuelta')")
public class SeguimientoOperativo {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tipo_objetivo", nullable = false, length = 40)
    private String tipoObjetivo;

    @Column(name = "id_objetivo", nullable = false, length = 100)
    private String idObjetivo;

    @Column(nullable = false, length = 150)
    private String terminal;

    @Column(nullable = false, length = 80)
    private String categoria;

    @Column(nullable = false, length = 20)
    private String prioridad;

    @Column(nullable = false, length = 30)
    private String estado;

    @Column(nullable = false, length = 100)
    private String responsable;

    @Column(nullable = false, length = 100)
    private String creadoPor;

    @Column(nullable = false, length = 100)
    private String actualizadoPor;

    @Column(name = "fecha_creacion", nullable = false)
    private LocalDateTime fechaCreacion;

    @Column(name = "actualizado_en", nullable = false)
    private LocalDateTime actualizadoEn;

    public Long getId() { return id; }
    public String getTipoObjetivo() { return tipoObjetivo; }
    public void setTipoObjetivo(String tipoObjetivo) { this.tipoObjetivo = tipoObjetivo; }
    public String getIdObjetivo() { return idObjetivo; }
    public void setIdObjetivo(String idObjetivo) { this.idObjetivo = idObjetivo; }
    public String getTerminal() { return terminal; }
    public void setTerminal(String terminal) { this.terminal = terminal; }
    public String getCategoria() { return categoria; }
    public void setCategoria(String categoria) { this.categoria = categoria; }
    public String getPrioridad() { return prioridad; }
    public void setPrioridad(String prioridad) { this.prioridad = prioridad; }
    public String getEstado() { return estado; }
    public void setEstado(String estado) { this.estado = estado; }
    public String getResponsable() { return responsable; }
    public void setResponsable(String responsable) { this.responsable = responsable; }
    public String getCreadoPor() { return creadoPor; }
    public void setCreadoPor(String creadoPor) { this.creadoPor = creadoPor; }
    public String getActualizadoPor() { return actualizadoPor; }
    public void setActualizadoPor(String actualizadoPor) { this.actualizadoPor = actualizadoPor; }
    public LocalDateTime getFechaCreacion() { return fechaCreacion; }
    public void setFechaCreacion(LocalDateTime fechaCreacion) { this.fechaCreacion = fechaCreacion; }
    public LocalDateTime getActualizadoEn() { return actualizadoEn; }
    public void setActualizadoEn(LocalDateTime actualizadoEn) { this.actualizadoEn = actualizadoEn; }
}
