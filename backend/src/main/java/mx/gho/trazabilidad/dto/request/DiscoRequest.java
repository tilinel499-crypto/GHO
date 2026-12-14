package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

public record DiscoRequest(
	@NotBlank String clave,
	String marca,
	String modelo,
	Integer capacidadGb,
	@Pattern(regexp = "HDD|SSD") String tipoDisco,
	String numeroSerie,
	String unidad,
	String terminal,
	String edificio,
	String cuarto,
	String rack,
	String dvr,
	String bahia,
	Long grabadorId,
	LocalDate fechaCompra,
	LocalDate fechaInstalacion,
	LocalDate fechaGarantia,
	Integer vidaUtilAnios,
	LocalDate fechaRetiro,
	String motivoRetiro,
	@NotBlank String estado,
	Integer temperaturaC,
	Long horasUso,
	String smart,
	Integer sectoresDanados,
	LocalDate ultimaRevision,
	LocalDate proximaRevision,
	@Min(1) @Max(3650) Integer periodoRevisionDias,
	String responsableRevision,
	String resultadoRevision,
	String proveedor,
	String factura,
	BigDecimal costoCompra,
	String observaciones,
	@Size(max = 150) String ubicacionResguardo
) {
}
