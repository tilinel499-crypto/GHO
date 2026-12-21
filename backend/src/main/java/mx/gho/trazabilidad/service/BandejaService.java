package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.dto.request.BandejaRequest;
import mx.gho.trazabilidad.dto.request.ConciliarAsignacionBandejaRequest;
import mx.gho.trazabilidad.dto.response.BandejaResponse;

import java.util.List;

public interface BandejaService {

    List<BandejaResponse> findAll(Long grabadorId);

    BandejaResponse findById(Long id);

    BandejaResponse create(BandejaRequest request, String username, boolean globalAccess);

    BandejaResponse reconcileAssignment(Long id, ConciliarAsignacionBandejaRequest request,
            String username, boolean globalAccess);
}
