package mx.gho.trazabilidad.dto.response;

public record CargaTecnicoResponse (

    String tecnico,
    Long pendientes,
    Long enProceso,
    Long vencidas,
    Long escaladasSla

)  {}
