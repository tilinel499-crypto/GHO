package mx.gho.trazabilidad.dto.response;

import java.util.List;

public record TerminalProfileResponse(
        TerminalResponse terminal,
        List<UsuarioResponse> equipo,
        List<OperacionDiariaTecnicaResponse> actividades
) { }
