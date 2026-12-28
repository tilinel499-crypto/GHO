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
@Table(name = "movimientos_refacciones", indexes = {
        @Index(name = "idx_movimiento_refaccion_fecha", columnList = "refaccion_id, fecha")
})
public class MovimientoRefaccion {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "refaccion_id", nullable = false)
    private Refaccion refaccion;

    @Column(nullable = false, length = 20)
    private String tipo;

    @Column(nullable = false)
    private int cantidad;

    @Column(name = "stock_antes", nullable = false)
    private int stockAntes;

    @Column(name = "stock_despues", nullable = false)
    private int stockDespues;

    @Column(name = "disponible_antes", nullable = false)
    private int disponibleAntes;

    @Column(name = "disponible_despues", nullable = false)
    private int disponibleDespues;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reserva_id")
    private ReservaRefaccion reserva;

    @Column(name = "orden_trabajo_id")
    private Long ordenTrabajoId;

    @Column(nullable = false, length = 500)
    private String motivo;

    @Column(nullable = false, length = 100)
    private String responsable;

    @Column(nullable = false)
    private LocalDateTime fecha;

    public Long getId() { return id; }
    public Refaccion getRefaccion() { return refaccion; }
    public void setRefaccion(Refaccion refaccion) { this.refaccion = refaccion; }
    public String getTipo() { return tipo; }
    public void setTipo(String tipo) { this.tipo = tipo; }
    public int getCantidad() { return cantidad; }
    public void setCantidad(int cantidad) { this.cantidad = cantidad; }
    public int getStockAntes() { return stockAntes; }
    public void setStockAntes(int stockAntes) { this.stockAntes = stockAntes; }
    public int getStockDespues() { return stockDespues; }
    public void setStockDespues(int stockDespues) { this.stockDespues = stockDespues; }
    public int getDisponibleAntes() { return disponibleAntes; }
    public void setDisponibleAntes(int disponibleAntes) { this.disponibleAntes = disponibleAntes; }
    public int getDisponibleDespues() { return disponibleDespues; }
    public void setDisponibleDespues(int disponibleDespues) { this.disponibleDespues = disponibleDespues; }
    public ReservaRefaccion getReserva() { return reserva; }
    public void setReserva(ReservaRefaccion reserva) { this.reserva = reserva; }
    public Long getOrdenTrabajoId() { return ordenTrabajoId; }
    public void setOrdenTrabajoId(Long ordenTrabajoId) { this.ordenTrabajoId = ordenTrabajoId; }
    public String getMotivo() { return motivo; }
    public void setMotivo(String motivo) { this.motivo = motivo; }
    public String getResponsable() { return responsable; }
    public void setResponsable(String responsable) { this.responsable = responsable; }
    public LocalDateTime getFecha() { return fecha; }
    public void setFecha(LocalDateTime fecha) { this.fecha = fecha; }
}
