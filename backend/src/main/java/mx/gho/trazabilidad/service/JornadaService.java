package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.dto.response.JornadaEmpleadoResponse;
import mx.gho.trazabilidad.dto.response.JornadaPersonalResponse;

import java.util.List;

public interface JornadaService {
    JornadaPersonalResponse findMyDay(String username);
    JornadaPersonalResponse start(String username);
    JornadaPersonalResponse finish(String username);
    List<JornadaEmpleadoResponse> findTeamToday(String requesterUsername);
}
