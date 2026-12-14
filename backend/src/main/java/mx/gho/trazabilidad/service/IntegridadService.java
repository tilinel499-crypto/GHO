package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.dto.response.CasoIntegridadResponse;
import mx.gho.trazabilidad.dto.response.EscaneoIntegridadResponse;
import mx.gho.trazabilidad.dto.response.IntegridadTecnicoResponse;

import java.time.LocalDate;
import java.util.List;

public interface IntegridadService {
    List<CasoIntegridadResponse> findCases(String estado, int limite, String tecnicoAsignado);
    List<IntegridadTecnicoResponse> findTechnicians();
    EscaneoIntegridadResponse scan(String usuario, int limite);
    CasoIntegridadResponse updateCase(Long id, String estado, String nota, String usuario);
    CasoIntegridadResponse assignCase(Long id, String tecnicoUsername, LocalDate fechaObjetivo, String usuario);
    CasoIntegridadResponse startReview(Long id, String nota, String usuario);
}
