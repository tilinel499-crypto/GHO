package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.dto.request.OperacionDiariaTecnicaRequest;
import mx.gho.trazabilidad.dto.response.OperacionDiariaTecnicaResponse;

import java.util.List;

public interface OperacionDiariaTecnicaService {
    List<OperacionDiariaTecnicaResponse> findAll(String username, boolean globalAccess);
    OperacionDiariaTecnicaResponse create(OperacionDiariaTecnicaRequest request, String username, boolean globalAccess);
}
