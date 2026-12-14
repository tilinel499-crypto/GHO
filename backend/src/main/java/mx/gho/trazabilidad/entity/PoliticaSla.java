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
@Table(name = "politicas_sla",
        uniqueConstraints = @UniqueConstraint(name = "uk_politica_sla_prioridad", columnNames = "prioridad"),
        indexes = @Index(name = "idx_politica_sla_activa", columnList = "activo, prioridad"))
public class PoliticaSla {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 30)
    private String prioridad;

    @Column(name = "respuesta_minutos")
    private Integer respuestaMinutos;

    @Column(name = "resolucion_minutos")
    private Integer resolucionMinutos;

    @Column(nullable = false)
    private boolean activo;

    @Column(name = "fecha_activacion")
    private LocalDateTime fechaActivacion;

    @Column(name = "actualizado_por", nullable = false, length = 100)
    private String actualizadoPor;

    @Column(name = "fecha_actualizacion", nullable = false)
    private LocalDateTime fechaActualizacion;

    public Long getId() { return id; }
    public String getPrioridad() { return prioridad; }
    public void setPrioridad(String prioridad) { this.prioridad = prioridad; }
    public Integer getRespuestaMinutos() { return respuestaMinutos; }
    public void setRespuestaMinutos(Integer respuestaMinutos) { this.respuestaMinutos = respuestaMinutos; }
    public Integer getResolucionMinutos() { return resolucionMinutos; }
    public void setResolucionMinutos(Integer resolucionMinutos) { this.resolucionMinutos = resolucionMinutos; }
    public boolean isActivo() { return activo; }
    public void setActivo(boolean activo) { this.activo = activo; }
    public LocalDateTime getFechaActivacion() { return fechaActivacion; }
    public void setFechaActivacion(LocalDateTime fechaActivacion) { this.fechaActivacion = fechaActivacion; }
    public String getActualizadoPor() { return actualizadoPor; }
    public void setActualizadoPor(String actualizadoPor) { this.actualizadoPor = actualizadoPor; }
    public LocalDateTime getFechaActualizacion() { return fechaActualizacion; }
    public void setFechaActualizacion(LocalDateTime fechaActualizacion) { this.fechaActualizacion = fechaActualizacion; }
}
