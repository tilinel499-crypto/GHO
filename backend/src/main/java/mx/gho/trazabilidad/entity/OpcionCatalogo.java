package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDateTime;

@Entity
@Table(name = "opciones_catalogo", uniqueConstraints = @UniqueConstraint(
		name = "uk_opcion_catalogo_normalizada", columnNames = { "catalogo", "valor_normalizado" }))
public class OpcionCatalogo {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 80)
	private String catalogo;

	@Column(nullable = false, length = 120)
	private String valor;

	@Column(name = "valor_normalizado", nullable = false, length = 120)
	private String valorNormalizado;

	@Column(name = "creada_por", nullable = false, length = 100)
	private String creadaPor;

	@Column(name = "fecha_creacion", nullable = false)
	private LocalDateTime fechaCreacion;

	public Long getId() { return id; }
	public String getCatalogo() { return catalogo; }
	public void setCatalogo(String catalogo) { this.catalogo = catalogo; }
	public String getValor() { return valor; }
	public void setValor(String valor) { this.valor = valor; }
	public String getValorNormalizado() { return valorNormalizado; }
	public void setValorNormalizado(String valorNormalizado) { this.valorNormalizado = valorNormalizado; }
	public String getCreadaPor() { return creadaPor; }
	public void setCreadaPor(String creadaPor) { this.creadaPor = creadaPor; }
	public LocalDateTime getFechaCreacion() { return fechaCreacion; }
	public void setFechaCreacion(LocalDateTime fechaCreacion) { this.fechaCreacion = fechaCreacion; }
}
