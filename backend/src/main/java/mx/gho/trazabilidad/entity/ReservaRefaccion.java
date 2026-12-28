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
@Table(name = "reservas_refacciones", indexes = {
        @Index(name = "idx_reserva_refaccion_estado", columnList = "refaccion_id, estado"),
        @Index(name = "idx_reserva_refaccion_orden", columnList = "orden_trabajo_id, estado")
})
public class ReservaRefaccion {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "refaccion_id", nullable = false)
    private Refaccion refaccion;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "orden_trabajo_id", nullable = false)
    private OrdenTrabajo ordenTrabajo;

    @Column(name = "cantidad_reservada", nullable = false)
    private int cantidadReservada;

    @Column(name = "cantidad_consumida", nullable = false)
    private int cantidadConsumida;

    @Column(nullable = false, length = 20)
    private String estado;

    @Column(nullable = false, length = 500)
    private String motivo;

    @Column(nullable = false, length = 100)
    private String responsable;

    @Column(name = "fecha_reserva", nullable = false)
    private LocalDateTime fechaReserva;

    @Column(name = "fecha_cierre")
    private LocalDateTime fechaCierre;

    public Long getId() { return id; }
    public Refaccion getRefaccion() { return refaccion; }
    public void setRefaccion(Refaccion refaccion) { this.refaccion = refaccion; }
    public OrdenTrabajo getOrdenTrabajo() { return ordenTrabajo; }
    public void setOrdenTrabajo(OrdenTrabajo ordenTrabajo) { this.ordenTrabajo = ordenTrabajo; }
    public int getCantidadReservada() { return cantidadReservada; }
    public void setCantidadReservada(int cantidadReservada) { this.cantidadReservada = cantidadReservada; }
    public int getCantidadConsumida() { return cantidadConsumida; }
    public void setCantidadConsumida(int cantidadConsumida) { this.cantidadConsumida = cantidadConsumida; }
    public String getEstado() { return estado; }
    public void setEstado(String estado) { this.estado = estado; }
    public String getMotivo() { return motivo; }
    public void setMotivo(String motivo) { this.motivo = motivo; }
    public String getResponsable() { return responsable; }
    public void setResponsable(String responsable) { this.responsable = responsable; }
    public LocalDateTime getFechaReserva() { return fechaReserva; }
    public void setFechaReserva(LocalDateTime fechaReserva) { this.fechaReserva = fechaReserva; }
    public LocalDateTime getFechaCierre() { return fechaCierre; }
    public void setFechaCierre(LocalDateTime fechaCierre) { this.fechaCierre = fechaCierre; }
    public int getCantidadPendiente() {
        return "ACTIVA".equals(estado) || "PARCIAL".equals(estado)
                ? cantidadReservada - cantidadConsumida : 0;
    }
}
