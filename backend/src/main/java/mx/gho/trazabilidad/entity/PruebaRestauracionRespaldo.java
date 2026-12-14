package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

@Entity
@Table(name = "pruebas_restauracion_respaldo")
public class PruebaRestauracionRespaldo {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "respaldo_id", nullable = false)
    private RespaldoBaseDatos respaldo;

    @Column(nullable = false, length = 120)
    private String destino;

    @Column(nullable = false, length = 20)
    private String resultado;

    @Column(nullable = false, length = 1000)
    private String evidencia;

    @Column(name = "verificado_por", nullable = false, length = 100)
    private String verificadoPor;

    @Column(name = "fecha_prueba", nullable = false)
    private LocalDateTime fechaPrueba;

    public Long getId() { return id; }
    public RespaldoBaseDatos getRespaldo() { return respaldo; }
    public void setRespaldo(RespaldoBaseDatos respaldo) { this.respaldo = respaldo; }
    public String getDestino() { return destino; }
    public void setDestino(String destino) { this.destino = destino; }
    public String getResultado() { return resultado; }
    public void setResultado(String resultado) { this.resultado = resultado; }
    public String getEvidencia() { return evidencia; }
    public void setEvidencia(String evidencia) { this.evidencia = evidencia; }
    public String getVerificadoPor() { return verificadoPor; }
    public void setVerificadoPor(String verificadoPor) { this.verificadoPor = verificadoPor; }
    public LocalDateTime getFechaPrueba() { return fechaPrueba; }
    public void setFechaPrueba(LocalDateTime fechaPrueba) { this.fechaPrueba = fechaPrueba; }
}
