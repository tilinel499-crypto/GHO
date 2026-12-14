package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record AsignarCasoIntegridadRequest(
        @NotBlank @Size(max = 100) String tecnicoUsername,
        @NotNull LocalDate fechaObjetivo
) { }
