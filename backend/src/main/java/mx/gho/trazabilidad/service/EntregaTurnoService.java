package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.dto.request.CrearEntregaTurnoRequest;
import mx.gho.trazabilidad.dto.response.EntregaTurnoResponse;

import java.util.List;

public interface EntregaTurnoService {
    List<EntregaTurnoResponse> findRecent(int limite);
    EntregaTurnoResponse findById(Long id);
    EntregaTurnoResponse create(CrearEntregaTurnoRequest request, String usuario);
    EntregaTurnoResponse acknowledge(Long id, String usuario);
}
