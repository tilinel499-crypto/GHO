package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

@Entity
@Table(name = "politicas_mantenimiento_preventivo")
public class PoliticaPreventiva {
    public static final long SINGLETON_ID = 1L;

    @Id
    private Long id = SINGLETON_ID;

    @Column(name = "temperatura_maxima_c")
    private Integer temperaturaMaximaC;

    @Column(name = "sectores_danados_desde")
    private Integer sectoresDanadosDesde;

    @Column(name = "horas_uso_desde")
    private Long horasUsoDesde;

    @Column(nullable = false)
    private boolean activo;

    @Column(name = "actualizado_por", length = 100)
    private String actualizadoPor;

    @Column(name = "fecha_actualizacion")
    private LocalDateTime fechaActualizacion;

    public Long getId() { return id; }
    public Integer getTemperaturaMaximaC() { return temperaturaMaximaC; }
    public void setTemperaturaMaximaC(Integer temperaturaMaximaC) { this.temperaturaMaximaC = temperaturaMaximaC; }
    public Integer getSectoresDanadosDesde() { return sectoresDanadosDesde; }
    public void setSectoresDanadosDesde(Integer sectoresDanadosDesde) { this.sectoresDanadosDesde = sectoresDanadosDesde; }
    public Long getHorasUsoDesde() { return horasUsoDesde; }
    public void setHorasUsoDesde(Long horasUsoDesde) { this.horasUsoDesde = horasUsoDesde; }
    public boolean isActivo() { return activo; }
    public void setActivo(boolean activo) { this.activo = activo; }
    public String getActualizadoPor() { return actualizadoPor; }
    public void setActualizadoPor(String actualizadoPor) { this.actualizadoPor = actualizadoPor; }
    public LocalDateTime getFechaActualizacion() { return fechaActualizacion; }
    public void setFechaActualizacion(LocalDateTime fechaActualizacion) { this.fechaActualizacion = fechaActualizacion; }
}
