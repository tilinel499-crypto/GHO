package mx.gho.trazabilidad.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record CrearEntregaTurnoRequest(
        @NotBlank @Size(max = 120) String terminal,
        @Size(max = 1000) String nota,
        @NotNull @Size(max = 100) List<@Valid PendienteEntregaTurnoRequest> pendientes
) { }
