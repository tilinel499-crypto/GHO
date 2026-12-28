package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RefaccionRequest(
        @NotBlank @Size(max = 80) String codigo,
        @NotBlank @Size(max = 180) String nombre,
        @NotBlank @Size(max = 80) String categoria,
        @NotBlank @Size(max = 150) String terminal,
        @Size(max = 30) String unidadMedida,
        @Size(max = 180) String proveedor,
        @Min(0) int stockInicial,
        @Min(0) int stockMinimo,
        @Min(0) int puntoReorden,
        @Min(0) int stockMaximo,
        @NotBlank @Size(max = 500) String motivo
) { }
