package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record NotaCasoIntegridadRequest(
        @NotBlank @Size(min = 10, max = 1000) String nota
) { }
