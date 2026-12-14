package mx.gho.trazabilidad.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "reportes_semanales_inventario", uniqueConstraints = @UniqueConstraint(
		name = "uk_reporte_inventario_semana", columnNames = "semana_inicio"))
public class ReporteSemanalInventario {
	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "semana_inicio", nullable = false)
	private LocalDate semanaInicio;

	@Column(name = "generado_en", nullable = false)
	private LocalDateTime generadoEn;

	@Column(name = "cantidad_discos", nullable = false)
	private int cantidadDiscos;

	@Column(name = "contenido_csv", nullable = false, columnDefinition = "text")
	private String contenidoCsv;

	public Long getId() { return id; }
	public LocalDate getSemanaInicio() { return semanaInicio; }
	public void setSemanaInicio(LocalDate semanaInicio) { this.semanaInicio = semanaInicio; }
	public LocalDateTime getGeneradoEn() { return generadoEn; }
	public void setGeneradoEn(LocalDateTime generadoEn) { this.generadoEn = generadoEn; }
	public int getCantidadDiscos() { return cantidadDiscos; }
	public void setCantidadDiscos(int cantidadDiscos) { this.cantidadDiscos = cantidadDiscos; }
	public String getContenidoCsv() { return contenidoCsv; }
	public void setContenidoCsv(String contenidoCsv) { this.contenidoCsv = contenidoCsv; }
}
