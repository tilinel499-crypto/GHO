package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.dto.request.ActualizarPoliticaSlaRequest;
import mx.gho.trazabilidad.dto.response.EscalamientoSlaResponse;
import mx.gho.trazabilidad.dto.response.PoliticaSlaResponse;

import java.util.List;

public interface SlaManagementService {
    List<PoliticaSlaResponse> findPolicies();
    PoliticaSlaResponse updatePolicy(String prioridad, ActualizarPoliticaSlaRequest request, String usuario);
    List<EscalamientoSlaResponse> findEscalations(int limite);
    void scanForEscalations();
}
