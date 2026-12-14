package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

@Entity
@Table(name = "intervenciones_tecnicas")
public class IntervencionTecnica {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "unidad_id", nullable = false)
    private Unidad unidad;

    @ManyToOne
    @JoinColumn(name = "bandeja_id")
    private Bandeja bandeja;

    @ManyToOne
    @JoinColumn(name = "disco_retirado_id")
    private Disco discoRetirado;

    @ManyToOne
    @JoinColumn(name = "disco_instalado_id")
    private Disco discoInstalado;

    @Column(nullable = false, length = 100)
    private String tecnico;

    @Column(nullable = false, length = 60)
    private String actividad;

    @Column(nullable = false, length = 500)
    private String motivo;

    @Column(length = 5000)
    private String observaciones;

    @Column(nullable = false, length = 40)
    private String resultado;

    @Column(nullable = false, length = 30)
    private String estado;

    @Column(name = "fecha_inicio", nullable = false)
    private LocalDateTime fechaInicio;

    @Column(name = "fecha_fin")
    private LocalDateTime fechaFin;

    @Column(name = "fecha_sincronizacion")
    private LocalDateTime fechaSincronizacion;

    @Column(name = "clave_sincronizacion", unique = true, length = 80)
    private String claveSincronizacion;

    @Column(name = "fecha_creacion", nullable = false)
    private LocalDateTime fechaCreacion = LocalDateTime.now();

    public Long getId() { return id; }
    public Unidad getUnidad() { return unidad; }
    public void setUnidad(Unidad unidad) { this.unidad = unidad; }
    public Bandeja getBandeja() { return bandeja; }
    public void setBandeja(Bandeja bandeja) { this.bandeja = bandeja; }
    public Disco getDiscoRetirado() { return discoRetirado; }
    public void setDiscoRetirado(Disco discoRetirado) { this.discoRetirado = discoRetirado; }
    public Disco getDiscoInstalado() { return discoInstalado; }
    public void setDiscoInstalado(Disco discoInstalado) { this.discoInstalado = discoInstalado; }
    public String getTecnico() { return tecnico; }
    public void setTecnico(String tecnico) { this.tecnico = tecnico; }
    public String getActividad() { return actividad; }
    public void setActividad(String actividad) { this.actividad = actividad; }
    public String getMotivo() { return motivo; }
    public void setMotivo(String motivo) { this.motivo = motivo; }
    public String getObservaciones() { return observaciones; }
    public void setObservaciones(String observaciones) { this.observaciones = observaciones; }
    public String getResultado() { return resultado; }
    public void setResultado(String resultado) { this.resultado = resultado; }
    public String getEstado() { return estado; }
    public void setEstado(String estado) { this.estado = estado; }
    public LocalDateTime getFechaInicio() { return fechaInicio; }
    public void setFechaInicio(LocalDateTime fechaInicio) { this.fechaInicio = fechaInicio; }
    public LocalDateTime getFechaFin() { return fechaFin; }
    public void setFechaFin(LocalDateTime fechaFin) { this.fechaFin = fechaFin; }
    public LocalDateTime getFechaSincronizacion() { return fechaSincronizacion; }
    public void setFechaSincronizacion(LocalDateTime fechaSincronizacion) { this.fechaSincronizacion = fechaSincronizacion; }
    public String getClaveSincronizacion() { return claveSincronizacion; }
    public void setClaveSincronizacion(String claveSincronizacion) { this.claveSincronizacion = claveSincronizacion; }
    public LocalDateTime getFechaCreacion() { return fechaCreacion; }
    public void setFechaCreacion(LocalDateTime fechaCreacion) { this.fechaCreacion = fechaCreacion; }
}
