package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.dto.request.UnidadCreateRequest;
import mx.gho.trazabilidad.dto.request.UnidadCapturaRequest;
import mx.gho.trazabilidad.dto.request.UnidadUpdateRequest;
import mx.gho.trazabilidad.dto.response.UnidadOpcionResponse;
import mx.gho.trazabilidad.dto.response.UnidadResponse;

import java.util.List;

public interface UnidadAdministracionService {
    List<UnidadResponse> findAll(String username, boolean globalAccess);

    UnidadResponse create(UnidadCreateRequest request, String username, boolean globalAccess);

    UnidadOpcionResponse createFromCapture(UnidadCapturaRequest request, String username, boolean globalAccess);

    UnidadResponse update(Long id, UnidadUpdateRequest request, String username, boolean globalAccess);
}
