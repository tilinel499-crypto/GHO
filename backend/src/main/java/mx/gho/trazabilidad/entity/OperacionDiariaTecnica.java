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
import org.hibernate.annotations.Check;

import java.time.LocalDateTime;

@Entity
@Table(name = "operaciones_diarias_tecnicas", indexes = {
        @Index(name = "idx_operacion_diaria_unidad_fecha", columnList = "unidad_id, fecha"),
        @Index(name = "idx_operacion_diaria_fecha", columnList = "fecha")
})
@Check(constraints = "disco_baja_id <> disco_sube_id")
public class OperacionDiariaTecnica {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "unidad_id", nullable = false)
    private Unidad unidad;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "disco_baja_id", nullable = false)
    private Disco discoBaja;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "disco_sube_id", nullable = false)
    private Disco discoSube;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "bandeja_id")
    private Bandeja bandeja;

    @Column(nullable = false, length = 40)
    private String observacion;

    @Column(name = "posicion_disco", nullable = false, length = 20)
    private String posicionDisco;

    @Column(length = 20)
    private String placa;

    @Column(name = "disco_baja_verificado_fisicamente", nullable = false,
            columnDefinition = "boolean not null default false")
    private boolean discoBajaVerificadoFisicamente;

    @Column(nullable = false, length = 150)
    private String chofer;

    @Column(nullable = false, length = 150)
    private String destino;

    @Column(name = "ubicacion_resguardo", length = 150)
    private String ubicacionResguardo;

    @Column(name = "estado_disco_baja", nullable = false, length = 50)
    private String estadoDiscoBaja;

    @Column(name = "estado_disco_sube", nullable = false, length = 50)
    private String estadoDiscoSube;

    @Column(name = "detalle_observacion", length = 500)
    private String detalleObservacion;

    @Column(nullable = false, length = 100)
    private String responsable;

    @Column(nullable = false)
    private LocalDateTime fecha;

    public Long getId() { return id; }
    public Unidad getUnidad() { return unidad; }
    public void setUnidad(Unidad unidad) { this.unidad = unidad; }
    public Disco getDiscoBaja() { return discoBaja; }
    public void setDiscoBaja(Disco discoBaja) { this.discoBaja = discoBaja; }
    public Disco getDiscoSube() { return discoSube; }
    public void setDiscoSube(Disco discoSube) { this.discoSube = discoSube; }
    public Bandeja getBandeja() { return bandeja; }
    public void setBandeja(Bandeja bandeja) { this.bandeja = bandeja; }
    public String getObservacion() { return observacion; }
    public void setObservacion(String observacion) { this.observacion = observacion; }
    public String getPosicionDisco() { return posicionDisco; }
    public void setPosicionDisco(String posicionDisco) { this.posicionDisco = posicionDisco; }
    public String getPlaca() { return placa; }
    public void setPlaca(String placa) { this.placa = placa; }
    public boolean isDiscoBajaVerificadoFisicamente() { return discoBajaVerificadoFisicamente; }
    public void setDiscoBajaVerificadoFisicamente(boolean discoBajaVerificadoFisicamente) {
        this.discoBajaVerificadoFisicamente = discoBajaVerificadoFisicamente;
    }
    public String getChofer() { return chofer; }
    public void setChofer(String chofer) { this.chofer = chofer; }
    public String getDestino() { return destino; }
    public void setDestino(String destino) { this.destino = destino; }
    public String getUbicacionResguardo() { return ubicacionResguardo; }
    public void setUbicacionResguardo(String ubicacionResguardo) { this.ubicacionResguardo = ubicacionResguardo; }
    public String getEstadoDiscoBaja() { return estadoDiscoBaja; }
    public void setEstadoDiscoBaja(String estadoDiscoBaja) { this.estadoDiscoBaja = estadoDiscoBaja; }
    public String getEstadoDiscoSube() { return estadoDiscoSube; }
    public void setEstadoDiscoSube(String estadoDiscoSube) { this.estadoDiscoSube = estadoDiscoSube; }
    public String getDetalleObservacion() { return detalleObservacion; }
    public void setDetalleObservacion(String detalleObservacion) { this.detalleObservacion = detalleObservacion; }
    public String getResponsable() { return responsable; }
    public void setResponsable(String responsable) { this.responsable = responsable; }
    public LocalDateTime getFecha() { return fecha; }
    public void setFecha(LocalDateTime fecha) { this.fecha = fecha; }
}
