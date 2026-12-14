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
import jakarta.persistence.Index;



import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity 
@Table(name = "incidencias", indexes = {
    @Index(name = "idx_incidencia_estado_fecha", columnList = "estado, fecha_reporte"),
    @Index(name = "idx_incidencia_activo", columnList = "activo_tipo, activo_id")
})
public class Incidencia {

        @Id 
        @GeneratedValue(strategy = GenerationType.IDENTITY)
        private Long id;

        @ManyToOne(fetch = FetchType.LAZY)
        @JoinColumn(name = "disco_id")
        private Disco disco;

        @Column(name = "activo_tipo", length = 40)
        private String activoTipo;

        @Column(name = "activo_id", length = 100)
        private String activoId;

        @Column(nullable = false, length = 100)
        private String tipo;

        @Column(nullable = false, length = 500)
        private String descripcion;

        @Column(nullable = false, length = 50)
        private String severidad;

        @Column(name = "fecha_reporte", nullable = false)
        private LocalDate fechaReporte;

        @Column(nullable = false, length = 50)
        private String estado;

        @Column(name = "sla_horas")
        private Integer slaHoras;

        @Column(name = "fecha_cierre")
        private LocalDateTime fechaCierre;

        @Column(name = "fecha_primera_respuesta")
        private LocalDateTime fechaPrimeraRespuesta;

        @Column(nullable = false, length = 100)
        private String responsable;

        @Column(name = "fecha_creacion", nullable = false)
        private LocalDateTime fechaCreacion;

        @Column(name = "sintoma_observado", length = 1000)
        private String sintomaObservado;

        @Column(name = "causa_analisis", length = 1000)
        private String causaAnalisis;

        @Column(name = "estado_causa", nullable = false, length = 20)
        private String estadoCausa = "NO_EVALUADA";

        @Column(name = "accion_correctiva", length = 1000)
        private String accionCorrectiva;

        public Incidencia() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Disco getDisco() {
        return disco;
    }

    public void setDisco(Disco disco) {
        this.disco = disco;
    }

    public String getActivoTipo() { return activoTipo; }

    public void setActivoTipo(String activoTipo) { this.activoTipo = activoTipo; }

    public String getActivoId() { return activoId; }

    public void setActivoId(String activoId) { this.activoId = activoId; }

    public String getTipo() {
        return tipo;
    }

    public void setTipo(String tipo) {
        this.tipo = tipo;
    }

    public String getDescripcion() {
        return descripcion;
    }

    public void setDescripcion(String descripcion) {
        this.descripcion = descripcion;
    }

    public String getSeveridad() {
        return severidad;
    }

    public void setSeveridad(String severidad) {
        this.severidad = severidad;
    }

    public LocalDate getFechaReporte() {
        return fechaReporte;
    }

    public void setFechaReporte(LocalDate fechaReporte) {
        this.fechaReporte = fechaReporte;
    }

    public String getEstado() {
        return estado;
    }

    public void setEstado(String estado) {
        this.estado = estado;
    }

    public Integer getSlaHoras() { return slaHoras; }

    public void setSlaHoras(Integer slaHoras) { this.slaHoras = slaHoras; }

    public LocalDateTime getFechaCierre() { return fechaCierre; }

    public void setFechaCierre(LocalDateTime fechaCierre) { this.fechaCierre = fechaCierre; }

    public LocalDateTime getFechaPrimeraRespuesta() { return fechaPrimeraRespuesta; }

    public void setFechaPrimeraRespuesta(LocalDateTime fechaPrimeraRespuesta) { this.fechaPrimeraRespuesta = fechaPrimeraRespuesta; }

    public String getResponsable() {
        return responsable;
    }

    public void setResponsable(String responsable) {
            this.responsable = responsable;

    }

    public LocalDateTime getFechaCreacion() {
        return fechaCreacion;

    }

    public void setFechaCreacion(LocalDateTime fechaCreacion){
        this.fechaCreacion = fechaCreacion;
    }

    public String getSintomaObservado() { return sintomaObservado; }

    public void setSintomaObservado(String sintomaObservado) { this.sintomaObservado = sintomaObservado; }

    public String getCausaAnalisis() { return causaAnalisis; }

    public void setCausaAnalisis(String causaAnalisis) { this.causaAnalisis = causaAnalisis; }

    public String getEstadoCausa() { return estadoCausa; }

    public void setEstadoCausa(String estadoCausa) { this.estadoCausa = estadoCausa; }

    public String getAccionCorrectiva() { return accionCorrectiva; }

    public void setAccionCorrectiva(String accionCorrectiva) { this.accionCorrectiva = accionCorrectiva; }


}