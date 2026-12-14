package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDateTime;

@Entity
@Table(name = "bandejas", uniqueConstraints = {
        @UniqueConstraint(name = "uk_bandejas_grabador_posicion", columnNames = { "grabador_id", "posicion" })
})
public class Bandeja {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "grabador_id", nullable = false)
    private Grabador grabador;

    @Column(nullable = false, length = 20)
    private String posicion;

    @Column(name = "codigo_qr", nullable = false, unique = true, updatable = false, length = 100)
    private String codigoQr;

    @Column(nullable = false)
    private boolean activa = true;

    @Column(name = "fecha_creacion", nullable = false)
    private LocalDateTime fechaCreacion;

    @OneToOne(mappedBy = "bandeja", fetch = FetchType.LAZY)
    private AsignacionDiscoActual asignacionActual;

    public Long getId() {
        return id;
    }

    public Grabador getGrabador() {
        return grabador;
    }

    public void setGrabador(Grabador grabador) {
        this.grabador = grabador;
    }

    public String getPosicion() {
        return posicion;
    }

    public void setPosicion(String posicion) {
        this.posicion = posicion;
    }

    public String getCodigoQr() {
        return codigoQr;
    }

    public void setCodigoQr(String codigoQr) {
        this.codigoQr = codigoQr;
    }

    public boolean isActiva() {
        return activa;
    }

    public void setActiva(boolean activa) {
        this.activa = activa;
    }

    public LocalDateTime getFechaCreacion() {
        return fechaCreacion;
    }

    public void setFechaCreacion(LocalDateTime fechaCreacion) {
        this.fechaCreacion = fechaCreacion;
    }

    public AsignacionDiscoActual getAsignacionActual() {
        return asignacionActual;
    }

    public void setAsignacionActual(AsignacionDiscoActual asignacionActual) {
        this.asignacionActual = asignacionActual;
    }
}
