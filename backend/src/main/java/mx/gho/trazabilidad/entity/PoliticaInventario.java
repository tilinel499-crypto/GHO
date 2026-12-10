package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(name = "politicas_inventario", uniqueConstraints = @UniqueConstraint(name = "uk_politica_inventario_ubicacion", columnNames = "ubicacion"))
public class PoliticaInventario {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 180)
	private String ubicacion;

	@Column(name = "stock_minimo", nullable = false)
	private int stockMinimo;

	@Column(name = "stock_maximo", nullable = false)
	private int stockMaximo;

	@Column(name = "punto_reorden", nullable = false)
	private int puntoReorden;

	public Long getId() { return id; }
	public String getUbicacion() { return ubicacion; }
	public void setUbicacion(String ubicacion) { this.ubicacion = ubicacion; }
	public int getStockMinimo() { return stockMinimo; }
	public void setStockMinimo(int stockMinimo) { this.stockMinimo = stockMinimo; }
	public int getStockMaximo() { return stockMaximo; }
	public void setStockMaximo(int stockMaximo) { this.stockMaximo = stockMaximo; }
	public int getPuntoReorden() { return puntoReorden; }
	public void setPuntoReorden(int puntoReorden) { this.puntoReorden = puntoReorden; }
}
