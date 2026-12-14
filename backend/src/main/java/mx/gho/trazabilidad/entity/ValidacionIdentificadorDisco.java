package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

@Entity
@Table(name = "validaciones_identificador_disco")
public class ValidacionIdentificadorDisco {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String identificador;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "disco_existente_id")
    private Disco discoExistente;

    @Column(name = "marca_propuesta", nullable = false, length = 100)
    private String marcaPropuesta;

    @Column(name = "modelo_propuesto", nullable = false, length = 100)
    private String modeloPropuesto;

    @Column(name = "numero_serie_propuesto", length = 150)
    private String numeroSeriePropuesto;

    @Column(name = "terminal_propuesta", nullable = false, length = 150)
    private String terminalPropuesta;

    @Column(name = "reportado_por", nullable = false, length = 100)
    private String reportadoPor;

    @Column(name = "fecha_registro", nullable = false)
    private LocalDateTime fechaRegistro;

    @Column(nullable = false, length = 20)
    private String estado = "PENDIENTE";

    @PrePersist
    protected void onCreate() {
        if (fechaRegistro == null) fechaRegistro = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public String getIdentificador() { return identificador; }
    public void setIdentificador(String identificador) { this.identificador = identificador; }
    public Disco getDiscoExistente() { return discoExistente; }
    public void setDiscoExistente(Disco discoExistente) { this.discoExistente = discoExistente; }
    public String getMarcaPropuesta() { return marcaPropuesta; }
    public void setMarcaPropuesta(String marcaPropuesta) { this.marcaPropuesta = marcaPropuesta; }
    public String getModeloPropuesto() { return modeloPropuesto; }
    public void setModeloPropuesto(String modeloPropuesto) { this.modeloPropuesto = modeloPropuesto; }
    public String getNumeroSeriePropuesto() { return numeroSeriePropuesto; }
    public void setNumeroSeriePropuesto(String numeroSeriePropuesto) { this.numeroSeriePropuesto = numeroSeriePropuesto; }
    public String getTerminalPropuesta() { return terminalPropuesta; }
    public void setTerminalPropuesta(String terminalPropuesta) { this.terminalPropuesta = terminalPropuesta; }
    public String getReportadoPor() { return reportadoPor; }
    public void setReportadoPor(String reportadoPor) { this.reportadoPor = reportadoPor; }
    public LocalDateTime getFechaRegistro() { return fechaRegistro; }
    public String getEstado() { return estado; }
    public void setEstado(String estado) { this.estado = estado; }
}
