package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record ActualizacionMasivaDiscosRequest(
		@NotEmpty @Size(max = 250) List<@NotNull @Min(1) Long> discoIds,
		@Size(max = 150) String terminal,
		@Size(max = 50) String unidad,
		@Size(max = 150) String edificio,
		@Size(max = 150) String cuarto,
		@Size(max = 80) String rack,
		@Size(max = 80) String dvr,
		@Size(max = 40) String bahia,
		@Pattern(regexp = "Nuevo|Operativo|En observacion|Proximo a reemplazo|Retirado|Destruido") String estado,
		@Size(max = 150) String responsableRevision,
		@Size(max = 150) String proveedor,
		@Size(max = 100) String factura,
		@Min(1) @jakarta.validation.constraints.Max(100) Integer vidaUtilAnios,
		@DecimalMin("0.0") @Digits(integer = 10, fraction = 2) BigDecimal costoCompra,
		LocalDate fechaCompra,
		LocalDate fechaInstalacion,
		LocalDate fechaGarantia,
		@NotBlank @Size(max = 500) String motivo
) {
	public boolean hasChanges() {
		return terminal != null || unidad != null || edificio != null || cuarto != null || rack != null
				|| dvr != null || bahia != null || estado != null || responsableRevision != null
				|| proveedor != null || factura != null || vidaUtilAnios != null || costoCompra != null
				|| fechaCompra != null || fechaInstalacion != null || fechaGarantia != null;
	}
}
