package mx.gho.trazabilidad.entity;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import org.hibernate.annotations.Check;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "discos", uniqueConstraints = @UniqueConstraint(
        name = "uk_discos_grabador_bahia", columnNames = { "grabador_id", "bahia" }))
@Check(constraints = "tipo_disco IN ('HDD', 'SSD')")
public class Disco {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 100)
    private String clave;

    @Column(name = "numero_serie", unique = true, length = 150)
    private String numeroSerie;

    @Column(length = 100)
    private String marca;

    @Column(length = 100)
    private String modelo;

    @Column(name = "capacidad_gb")
    private Integer capacidadGb;

    @Column(name = "tipo_disco", nullable = false, length = 10, columnDefinition = "varchar(10) default 'HDD'")
    private String tipoDisco = "HDD";

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "grabador_id")
    private Grabador grabadorActual;

    @Column(nullable = false, length = 50)
    private String estado;

    @Column(name = "fecha_instalacion")
    private LocalDate fechaInstalacion;

    @Column(name = "fecha_ultima_revision")
    private LocalDate fechaUltimaRevision;

    @Column(name = "fecha_proxima_revision")
    private LocalDate fechaProximaRevision;

    @Column(name = "periodo_revision_dias")
    private Integer periodoRevisionDias;

    @Column(nullable = false)
    private boolean activo = true;

    @Column(name = "eliminado", nullable = false)
    private boolean eliminado;

    @Column(name = "fecha_eliminacion")
    private LocalDateTime fechaEliminacion;

    @Column(name = "eliminado_por", length = 100)
    private String eliminadoPor;

    @Column(name = "motivo_eliminacion", length = 500)
    private String motivoEliminacion;

    @Column(length = 500)
    private String observaciones;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "unidad_actual_id")
    private Unidad unidadActual;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "terminal_actual_id")
    private Terminal terminalActual;

    @Column(name = "fecha_creacion", nullable = false)
    private LocalDateTime fechaCreacion;

    @Column(name = "fecha_actualizacion")
    private LocalDateTime fechaActualizacion;

    @Column(name = "unidad_clave", length = 50)
    private String unidadClave;

    @Column(name = "terminal_nombre", length = 150)
    private String terminalNombre;

    @Column(name = "ubicacion_resguardo", length = 150)
    private String ubicacionResguardo;

    @Column(name = "terminal_propietaria", nullable = false, updatable = false, length = 150)
    private String terminalPropietaria;

    @Column(length = 150)
    private String edificio;

    @Column(length = 150)
    private String cuarto;

    @Column(length = 80)
    private String rack;

    @Column(length = 80)
    private String grabador;

    @Column(length = 40)
    private String bahia;

    @Column(name = "fecha_compra")
    private LocalDate fechaCompra;

    @Column(name = "fecha_garantia")
    private LocalDate fechaGarantia;

    @Column(name = "vida_util_anios")
    private Integer vidaUtilAnios;

    @Column(name = "fecha_retiro")
    private LocalDate fechaRetiro;

    @Column(name = "motivo_retiro", length = 500)
    private String motivoRetiro;

    @Column(name = "temperatura_c")
    private Integer temperaturaC;

    @Column(name = "horas_uso")
    private Long horasUso;

    @Column(name = "estado_smart", length = 40)
    private String estadoSmart;

    @Column(name = "sectores_danados")
    private Integer sectoresDanados;

    @Column(name = "responsable_revision", length = 150)
    private String responsableRevision;

    @Column(name = "resultado_revision", length = 500)
    private String resultadoRevision;

    @Column(length = 150)
    private String proveedor;

    @Column(length = 100)
    private String factura;

    @Column(name = "costo_compra", precision = 12, scale = 2)
    private BigDecimal costoCompra;

    @Column(name = "etapa_ciclo_vida", length = 40)
    private String etapaCicloVida;

    @Column(name = "fecha_inicio_etapa")
    private LocalDateTime fechaInicioEtapa;

    @Column(name = "disco_sustituto_id")
    private Long discoSustitutoId;

    @OneToMany(mappedBy = "disco", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Revision> revisiones = new ArrayList<>();

    @OneToMany(mappedBy = "disco", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Incidencia> incidencias = new ArrayList<>();

    @OneToMany(mappedBy = "disco", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<HistorialTrazabilidad> trazabilidad = new ArrayList<>();

    public Disco() {
    }
    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (fechaCreacion == null) fechaCreacion = now;
        fechaActualizacion = now;
        if (estado == null || estado.isBlank()) estado = "Nuevo";
        if (temperaturaC == null) temperaturaC = 0;
        if (horasUso == null) horasUso = 0L;
        if (sectoresDanados == null) sectoresDanados = 0;
        if (vidaUtilAnios == null) vidaUtilAnios = 4;
        if (terminalPropietaria == null) {
            terminalPropietaria = terminalActual == null
                    ? terminalNombre
                    : terminalActual.getNombre();
            if (terminalPropietaria == null || terminalPropietaria.isBlank()) {
                terminalPropietaria = "Sin asignar";
            }
        }
    }

    @PreUpdate
    protected void onUpdate() {
        fechaActualizacion = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getClave() {
        return clave;
    }

    public void setClave(String clave) {
        this.clave = clave;
    }

    public String getNumeroSerie() {
        return numeroSerie;
    }

    public void setNumeroSerie(String numeroSerie) {
        this.numeroSerie = numeroSerie;
    }

    public String getMarca() {
        return marca;
    }

    public void setMarca(String marca) {
        this.marca = marca;
    }

    public String getModelo() {
        return modelo;
    }

    public void setModelo(String modelo) {
        this.modelo = modelo;
    }

    public Integer getCapacidadGb() {
        return capacidadGb;
    }

    public Integer getCapacidadGB() {
        return capacidadGb;
    }

    public void setCapacidadGb(Integer capacidadGb) {
        this.capacidadGb = capacidadGb;
    }

    public String getTipoDisco() {
        return tipoDisco;
    }

    public void setTipoDisco(String tipoDisco) {
        this.tipoDisco = tipoDisco;
    }

    public Grabador getGrabadorActual() {
        return grabadorActual;
    }

    public void setGrabadorActual(Grabador grabadorActual) {
        this.grabadorActual = grabadorActual;
    }

    public String getEstado() {
        return estado;
    }

    public void setEstado(String estado) {
        this.estado = estado;
    }

    public String getEtapaCicloVida() { return etapaCicloVida; }
    public void setEtapaCicloVida(String etapaCicloVida) { this.etapaCicloVida = etapaCicloVida; }
    public LocalDateTime getFechaInicioEtapa() { return fechaInicioEtapa; }
    public void setFechaInicioEtapa(LocalDateTime fechaInicioEtapa) { this.fechaInicioEtapa = fechaInicioEtapa; }
    public Long getDiscoSustitutoId() { return discoSustitutoId; }
    public void setDiscoSustitutoId(Long discoSustitutoId) { this.discoSustitutoId = discoSustitutoId; }

    public LocalDate getFechaInstalacion() {
        return fechaInstalacion;
    }

    public void setFechaInstalacion(LocalDate fechaInstalacion) {
        this.fechaInstalacion = fechaInstalacion;
    }

    public LocalDate getFechaUltimaRevision() {
        return fechaUltimaRevision;
    }

    public void setFechaUltimaRevision(LocalDate fechaUltimaRevision) {
        this.fechaUltimaRevision = fechaUltimaRevision;
    }

    public LocalDate getFechaProximaRevision() {
        return fechaProximaRevision;
    }

    public void setFechaProximaRevision(LocalDate fechaProximaRevision) {
        this.fechaProximaRevision = fechaProximaRevision;
    }

    public Integer getPeriodoRevisionDias() {
        return periodoRevisionDias;
    }

    public void setPeriodoRevisionDias(Integer periodoRevisionDias) {
        this.periodoRevisionDias = periodoRevisionDias;
    }

    public boolean isActivo() {
        return activo;
    }

    public void setActivo(boolean activo) {
        this.activo = activo;
    }

    public boolean isEliminado() { return eliminado; }
    public void setEliminado(boolean eliminado) { this.eliminado = eliminado; }
    public LocalDateTime getFechaEliminacion() { return fechaEliminacion; }
    public void setFechaEliminacion(LocalDateTime fechaEliminacion) { this.fechaEliminacion = fechaEliminacion; }
    public String getEliminadoPor() { return eliminadoPor; }
    public void setEliminadoPor(String eliminadoPor) { this.eliminadoPor = eliminadoPor; }
    public String getMotivoEliminacion() { return motivoEliminacion; }
    public void setMotivoEliminacion(String motivoEliminacion) { this.motivoEliminacion = motivoEliminacion; }

    public String getObservaciones() {
        return observaciones;
    }

    public void setObservaciones(String observaciones) {
        this.observaciones = observaciones;
    }

    public Unidad getUnidadActual() {
        return unidadActual;
    }

    public void setUnidadActual(Unidad unidadActual) {
        this.unidadActual = unidadActual;
    }

    public Terminal getTerminalActual() {
        return terminalActual;
    }

    public void setTerminalActual(Terminal terminalActual) {
        this.terminalActual = terminalActual;
    }

    public LocalDateTime getFechaCreacion() {
        return fechaCreacion;
    }

    public void setFechaCreacion(LocalDateTime fechaCreacion) {
        this.fechaCreacion = fechaCreacion;
    }

    public LocalDateTime getFechaActualizacion() {
        return fechaActualizacion;
    }

    public void setFechaActualizacion(LocalDateTime fechaActualizacion) {
        this.fechaActualizacion = fechaActualizacion;
    }

    public String getUnidadClave() { return unidadClave; }
    public void setUnidadClave(String unidadClave) { this.unidadClave = unidadClave; }
    public String getTerminalNombre() { return terminalNombre; }
    public void setTerminalNombre(String terminalNombre) { this.terminalNombre = terminalNombre; }
    public String getUbicacionResguardo() { return ubicacionResguardo; }
    public void setUbicacionResguardo(String ubicacionResguardo) { this.ubicacionResguardo = ubicacionResguardo; }
    public String getTerminalPropietaria() { return terminalPropietaria; }
    public String getEdificio() { return edificio; }
    public void setEdificio(String edificio) { this.edificio = edificio; }
    public String getCuarto() { return cuarto; }
    public void setCuarto(String cuarto) { this.cuarto = cuarto; }
    public String getRack() { return rack; }
    public void setRack(String rack) { this.rack = rack; }
    public String getGrabador() { return grabador; }
    public void setGrabador(String grabador) { this.grabador = grabador; }
    public String getBahia() { return bahia; }
    public void setBahia(String bahia) { this.bahia = bahia; }
    public LocalDate getFechaCompra() { return fechaCompra; }
    public void setFechaCompra(LocalDate fechaCompra) { this.fechaCompra = fechaCompra; }
    public LocalDate getFechaGarantia() { return fechaGarantia; }
    public void setFechaGarantia(LocalDate fechaGarantia) { this.fechaGarantia = fechaGarantia; }
    public Integer getVidaUtilAnios() { return vidaUtilAnios; }
    public void setVidaUtilAnios(Integer vidaUtilAnios) { this.vidaUtilAnios = vidaUtilAnios; }
    public LocalDate getFechaRetiro() { return fechaRetiro; }
    public void setFechaRetiro(LocalDate fechaRetiro) { this.fechaRetiro = fechaRetiro; }
    public String getMotivoRetiro() { return motivoRetiro; }
    public void setMotivoRetiro(String motivoRetiro) { this.motivoRetiro = motivoRetiro; }
    public Integer getTemperaturaC() { return temperaturaC; }
    public void setTemperaturaC(Integer temperaturaC) { this.temperaturaC = temperaturaC; }
    public Long getHorasUso() { return horasUso; }
    public void setHorasUso(Long horasUso) { this.horasUso = horasUso; }
    public String getEstadoSmart() { return estadoSmart; }
    public void setEstadoSmart(String estadoSmart) { this.estadoSmart = estadoSmart; }
    public Integer getSectoresDanados() { return sectoresDanados; }
    public void setSectoresDanados(Integer sectoresDanados) { this.sectoresDanados = sectoresDanados; }
    public String getResponsableRevision() { return responsableRevision; }
    public void setResponsableRevision(String responsableRevision) { this.responsableRevision = responsableRevision; }
    public String getResultadoRevision() { return resultadoRevision; }
    public void setResultadoRevision(String resultadoRevision) { this.resultadoRevision = resultadoRevision; }
    public String getProveedor() { return proveedor; }
    public void setProveedor(String proveedor) { this.proveedor = proveedor; }
    public String getFactura() { return factura; }
    public void setFactura(String factura) { this.factura = factura; }
    public BigDecimal getCostoCompra() { return costoCompra; }
    public void setCostoCompra(BigDecimal costoCompra) { this.costoCompra = costoCompra; }

    public List<Revision> getRevisiones() {
        return revisiones;
    }

    public void setRevisiones(List<Revision> revisiones) {
        this.revisiones = revisiones;
    }

    public List<Incidencia> getIncidencias() {
        return incidencias;
    }

    public void setIncidencias(List<Incidencia> incidencias) {
        this.incidencias = incidencias;
    }

    public List<HistorialTrazabilidad> getTrazabilidad() {
        return trazabilidad;
    }

    public void setTrazabilidad(List<HistorialTrazabilidad> trazabilidad) {
        this.trazabilidad = trazabilidad;
    }
}
