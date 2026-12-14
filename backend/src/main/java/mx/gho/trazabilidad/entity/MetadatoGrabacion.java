package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "metadatos_grabacion")
public class MetadatoGrabacion {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "disco_id", nullable = false)
    private Disco disco;

    @ManyToOne
    @JoinColumn(name = "unidad_id")
    private Unidad unidad;

    @ManyToOne
    @JoinColumn(name = "revision_id")
    private Revision revision;

    @Column(name = "fecha_inicio")
    private LocalDateTime fechaInicio;

    @Column(name = "fecha_fin")
    private LocalDateTime fechaFin;

    @Column(name = "camaras_detectadas", nullable = false)
    private Integer camarasDetectadas = 0;

    @Column(name = "espacio_ocupado_gb", precision = 12, scale = 2)
    private BigDecimal espacioOcupadoGb;

    @Column(name = "espacio_disponible_gb", precision = 12, scale = 2)
    private BigDecimal espacioDisponibleGb;

    @Column(name = "fecha_consulta", nullable = false)
    private LocalDateTime fechaConsulta;

    @Column(name = "estado_grabacion", nullable = false, length = 40)
    private String estadoGrabacion;

    @Column(length = 5000)
    private String observaciones;

    @Column(nullable = false, length = 100)
    private String responsable;

    public Long getId() { return id; }
    public Disco getDisco() { return disco; }
    public void setDisco(Disco disco) { this.disco = disco; }
    public Unidad getUnidad() { return unidad; }
    public void setUnidad(Unidad unidad) { this.unidad = unidad; }
    public Revision getRevision() { return revision; }
    public void setRevision(Revision revision) { this.revision = revision; }
    public LocalDateTime getFechaInicio() { return fechaInicio; }
    public void setFechaInicio(LocalDateTime fechaInicio) { this.fechaInicio = fechaInicio; }
    public LocalDateTime getFechaFin() { return fechaFin; }
    public void setFechaFin(LocalDateTime fechaFin) { this.fechaFin = fechaFin; }
    public Integer getCamarasDetectadas() { return camarasDetectadas; }
    public void setCamarasDetectadas(Integer camarasDetectadas) { this.camarasDetectadas = camarasDetectadas; }
    public BigDecimal getEspacioOcupadoGb() { return espacioOcupadoGb; }
    public void setEspacioOcupadoGb(BigDecimal espacioOcupadoGb) { this.espacioOcupadoGb = espacioOcupadoGb; }
    public BigDecimal getEspacioDisponibleGb() { return espacioDisponibleGb; }
    public void setEspacioDisponibleGb(BigDecimal espacioDisponibleGb) { this.espacioDisponibleGb = espacioDisponibleGb; }
    public LocalDateTime getFechaConsulta() { return fechaConsulta; }
    public void setFechaConsulta(LocalDateTime fechaConsulta) { this.fechaConsulta = fechaConsulta; }
    public String getEstadoGrabacion() { return estadoGrabacion; }
    public void setEstadoGrabacion(String estadoGrabacion) { this.estadoGrabacion = estadoGrabacion; }
    public String getObservaciones() { return observaciones; }
    public void setObservaciones(String observaciones) { this.observaciones = observaciones; }
    public String getResponsable() { return responsable; }
    public void setResponsable(String responsable) { this.responsable = responsable; }
}
