package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record ConciliarAsignacionBandejaRequest(
        @NotNull @Positive Long discoId,
        @NotBlank @Size(min = 5, max = 500) String motivo,
        @AssertTrue(message = "Confirma que verificaste físicamente la etiqueta del disco y la bandeja")
        boolean confirmacionFisica) {
}
