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
@Table(name = "inspecciones_fisicas", indexes = {
        @Index(name = "idx_inspeccion_autor_fecha", columnList = "autor, fecha_creacion"),
        @Index(name = "idx_inspeccion_unidad_fecha", columnList = "unidad_id, fecha_creacion")
})
public class InspeccionFisica {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "unidad_id", nullable = false)
    private Unidad unidad;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "disco_id")
    private Disco disco;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "bandeja_id")
    private Bandeja bandeja;

    @Column(nullable = false, length = 100)
    private String autor;

    @Column(nullable = false, length = 30)
    private String resultado;

    @Column(name = "estado_disco", nullable = false, length = 20)
    private String estadoDisco;

    @Column(name = "estado_bandeja", nullable = false, length = 20)
    private String estadoBandeja;

    @Column(name = "estado_conexiones", nullable = false, length = 20)
    private String estadoConexiones;

    @Column(name = "estado_grabador", nullable = false, length = 20)
    private String estadoGrabador;

    @Column(name = "estado_identificacion", nullable = false, length = 20)
    private String estadoIdentificacion;

    @Column(length = 1500)
    private String observaciones;

    @Column(name = "fecha_creacion", nullable = false)
    private LocalDateTime fechaCreacion;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Unidad getUnidad() { return unidad; }
    public void setUnidad(Unidad unidad) { this.unidad = unidad; }
    public Disco getDisco() { return disco; }
    public void setDisco(Disco disco) { this.disco = disco; }
    public Bandeja getBandeja() { return bandeja; }
    public void setBandeja(Bandeja bandeja) { this.bandeja = bandeja; }
    public String getAutor() { return autor; }
    public void setAutor(String autor) { this.autor = autor; }
    public String getResultado() { return resultado; }
    public void setResultado(String resultado) { this.resultado = resultado; }
    public String getEstadoDisco() { return estadoDisco; }
    public void setEstadoDisco(String estadoDisco) { this.estadoDisco = estadoDisco; }
    public String getEstadoBandeja() { return estadoBandeja; }
    public void setEstadoBandeja(String estadoBandeja) { this.estadoBandeja = estadoBandeja; }
    public String getEstadoConexiones() { return estadoConexiones; }
    public void setEstadoConexiones(String estadoConexiones) { this.estadoConexiones = estadoConexiones; }
    public String getEstadoGrabador() { return estadoGrabador; }
    public void setEstadoGrabador(String estadoGrabador) { this.estadoGrabador = estadoGrabador; }
    public String getEstadoIdentificacion() { return estadoIdentificacion; }
    public void setEstadoIdentificacion(String estadoIdentificacion) { this.estadoIdentificacion = estadoIdentificacion; }
    public String getObservaciones() { return observaciones; }
    public void setObservaciones(String observaciones) { this.observaciones = observaciones; }
    public LocalDateTime getFechaCreacion() { return fechaCreacion; }
    public void setFechaCreacion(LocalDateTime fechaCreacion) { this.fechaCreacion = fechaCreacion; }
}
