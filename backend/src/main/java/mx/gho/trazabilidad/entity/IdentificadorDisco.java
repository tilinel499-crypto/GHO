package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDateTime;

@Entity
@Table(name = "identificadores_disco", uniqueConstraints = @UniqueConstraint(
        name = "uk_identificadores_disco_normalizado", columnNames = "valor_normalizado"))
public class IdentificadorDisco {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "disco_id", nullable = false)
    private Disco disco;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private TipoIdentificadorDisco tipo;

    @Column(name = "valor_original", nullable = false, length = 200)
    private String valorOriginal;

    @Column(name = "valor_normalizado", nullable = false, length = 200)
    private String valorNormalizado;

    @Column(nullable = false)
    private boolean principal;

    @Column(nullable = false)
    private boolean activo = true;

    @Column(name = "fecha_registro", nullable = false)
    private LocalDateTime fechaRegistro = LocalDateTime.now();

    @Column(name = "registrado_por", nullable = false, length = 100)
    private String registradoPor;

    protected IdentificadorDisco() {
    }

    public IdentificadorDisco(Disco disco, TipoIdentificadorDisco tipo, String valorOriginal,
            String valorNormalizado, boolean principal, String registradoPor) {
        this.disco = disco;
        this.tipo = tipo;
        this.valorOriginal = valorOriginal;
        this.valorNormalizado = valorNormalizado;
        this.principal = principal;
        this.registradoPor = registradoPor;
    }

    public Long getId() {
        return id;
    }

    public Disco getDisco() {
        return disco;
    }

    public TipoIdentificadorDisco getTipo() {
        return tipo;
    }

    public String getValorOriginal() {
        return valorOriginal;
    }

    public String getValorNormalizado() {
        return valorNormalizado;
    }

    public boolean isPrincipal() {
        return principal;
    }

    public boolean isActivo() {
        return activo;
    }

    public LocalDateTime getFechaRegistro() {
        return fechaRegistro;
    }

    public String getRegistradoPor() {
        return registradoPor;
    }
}
