package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "casos_integridad", indexes = {
        @Index(name = "idx_integridad_estado_fecha", columnList = "estado, ultima_deteccion"),
        @Index(name = "idx_integridad_entidad", columnList = "entidad_tipo, entidad_id")
})
public class CasoIntegridad {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 64)
    private String huella;

    @Column(name = "regla_codigo", nullable = false, length = 60)
    private String reglaCodigo;

    @Column(nullable = false, length = 20)
    private String severidad;

    @Column(name = "entidad_tipo", nullable = false, length = 40)
    private String entidadTipo;

    @Column(name = "entidad_id", nullable = false, length = 100)
    private String entidadId;

    @Column(nullable = false, length = 500)
    private String resumen;

    @Column(columnDefinition = "TEXT")
    private String evidencia;

    @Column(nullable = false, length = 20)
    private String estado = "PENDIENTE";

    @Column(name = "fecha_primera_deteccion", nullable = false)
    private LocalDateTime fechaPrimeraDeteccion;

    @Column(name = "ultima_deteccion", nullable = false)
    private LocalDateTime ultimaDeteccion;

    @Column(nullable = false)
    private int ocurrencias = 1;

    @Column(name = "resuelto_por", length = 100)
    private String resueltoPor;

    @Column(name = "fecha_resolucion")
    private LocalDateTime fechaResolucion;

    @Column(name = "nota_resolucion", length = 1000)
    private String notaResolucion;

    @Column(name = "tecnico_asignado", length = 100)
    private String tecnicoAsignado;

    @Column(name = "asignado_por", length = 100)
    private String asignadoPor;

    @Column(name = "fecha_asignacion")
    private LocalDateTime fechaAsignacion;

    @Column(name = "fecha_objetivo")
    private LocalDate fechaObjetivo;

    @Version
    private long version;

    public Long getId() { return id; }
    public String getHuella() { return huella; }
    public void setHuella(String huella) { this.huella = huella; }
    public String getReglaCodigo() { return reglaCodigo; }
    public void setReglaCodigo(String reglaCodigo) { this.reglaCodigo = reglaCodigo; }
    public String getSeveridad() { return severidad; }
    public void setSeveridad(String severidad) { this.severidad = severidad; }
    public String getEntidadTipo() { return entidadTipo; }
    public void setEntidadTipo(String entidadTipo) { this.entidadTipo = entidadTipo; }
    public String getEntidadId() { return entidadId; }
    public void setEntidadId(String entidadId) { this.entidadId = entidadId; }
    public String getResumen() { return resumen; }
    public void setResumen(String resumen) { this.resumen = resumen; }
    public String getEvidencia() { return evidencia; }
    public void setEvidencia(String evidencia) { this.evidencia = evidencia; }
    public String getEstado() { return estado; }
    public void setEstado(String estado) { this.estado = estado; }
    public LocalDateTime getFechaPrimeraDeteccion() { return fechaPrimeraDeteccion; }
    public void setFechaPrimeraDeteccion(LocalDateTime fechaPrimeraDeteccion) { this.fechaPrimeraDeteccion = fechaPrimeraDeteccion; }
    public LocalDateTime getUltimaDeteccion() { return ultimaDeteccion; }
    public void setUltimaDeteccion(LocalDateTime ultimaDeteccion) { this.ultimaDeteccion = ultimaDeteccion; }
    public int getOcurrencias() { return ocurrencias; }
    public void setOcurrencias(int ocurrencias) { this.ocurrencias = ocurrencias; }
    public String getResueltoPor() { return resueltoPor; }
    public void setResueltoPor(String resueltoPor) { this.resueltoPor = resueltoPor; }
    public LocalDateTime getFechaResolucion() { return fechaResolucion; }
    public void setFechaResolucion(LocalDateTime fechaResolucion) { this.fechaResolucion = fechaResolucion; }
    public String getNotaResolucion() { return notaResolucion; }
    public void setNotaResolucion(String notaResolucion) { this.notaResolucion = notaResolucion; }
    public String getTecnicoAsignado() { return tecnicoAsignado; }
    public void setTecnicoAsignado(String tecnicoAsignado) { this.tecnicoAsignado = tecnicoAsignado; }
    public String getAsignadoPor() { return asignadoPor; }
    public void setAsignadoPor(String asignadoPor) { this.asignadoPor = asignadoPor; }
    public LocalDateTime getFechaAsignacion() { return fechaAsignacion; }
    public void setFechaAsignacion(LocalDateTime fechaAsignacion) { this.fechaAsignacion = fechaAsignacion; }
    public LocalDate getFechaObjetivo() { return fechaObjetivo; }
    public void setFechaObjetivo(LocalDate fechaObjetivo) { this.fechaObjetivo = fechaObjetivo; }
}
