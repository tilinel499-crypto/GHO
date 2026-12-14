package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;

public record CambiarEstadoProyectoRequest(@NotBlank String estado) { }
