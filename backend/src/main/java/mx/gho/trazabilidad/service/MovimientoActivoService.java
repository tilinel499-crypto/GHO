package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.dto.request.MovimientoActivoRequest;
import mx.gho.trazabilidad.dto.response.MovimientoActivoResponse;

import java.util.List;

public interface MovimientoActivoService {
	List<MovimientoActivoResponse> findAll(Long discoId);
	MovimientoActivoResponse create(MovimientoActivoRequest request, String username, boolean globalAccess);
}
