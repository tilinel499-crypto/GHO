package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotNull;

import java.util.List;

public record AgregarDependenciasTareaRequest(@NotNull List<Long> dependencias) { }
