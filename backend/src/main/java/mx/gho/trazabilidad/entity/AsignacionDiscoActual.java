package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDateTime;

@Entity
@Table(name = "asignaciones_disco_actuales", uniqueConstraints = {
        @UniqueConstraint(name = "uk_asignacion_actual_bandeja", columnNames = "bandeja_id"),
        @UniqueConstraint(name = "uk_asignacion_actual_disco", columnNames = "disco_id")
})
public class AsignacionDiscoActual {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "bandeja_id", nullable = false, unique = true)
    private Bandeja bandeja;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "disco_id", nullable = false, unique = true)
    private Disco disco;

    @Column(name = "fecha_asignacion", nullable = false)
    private LocalDateTime fechaAsignacion;

    public Long getId() {
        return id;
    }

    public Bandeja getBandeja() {
        return bandeja;
    }

    public void setBandeja(Bandeja bandeja) {
        this.bandeja = bandeja;
    }

    public Disco getDisco() {
        return disco;
    }

    public void setDisco(Disco disco) {
        this.disco = disco;
    }

    public LocalDateTime getFechaAsignacion() {
        return fechaAsignacion;
    }

    public void setFechaAsignacion(LocalDateTime fechaAsignacion) {
        this.fechaAsignacion = fechaAsignacion;
    }
}
