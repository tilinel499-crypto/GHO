package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.dto.request.ConsumoRefaccionRequest;
import mx.gho.trazabilidad.dto.request.MovimientoRefaccionRequest;
import mx.gho.trazabilidad.dto.request.RefaccionPoliticaRequest;
import mx.gho.trazabilidad.dto.request.RefaccionRequest;
import mx.gho.trazabilidad.dto.request.ReservaRefaccionRequest;
import mx.gho.trazabilidad.dto.response.MovimientoRefaccionResponse;
import mx.gho.trazabilidad.dto.response.RefaccionResponse;
import mx.gho.trazabilidad.dto.response.ReservaRefaccionResponse;

import java.util.List;

public interface RefaccionService {
    List<RefaccionResponse> findAll(String username, boolean globalAccess);
    List<ReservaRefaccionResponse> findActiveReservations(String username, boolean globalAccess);
    List<MovimientoRefaccionResponse> findHistory(Long refaccionId, String username, boolean globalAccess);
    RefaccionResponse create(RefaccionRequest request, String username, boolean globalAccess);
    RefaccionResponse updatePolicy(Long id, RefaccionPoliticaRequest request, String username, boolean globalAccess);
    RefaccionResponse moveStock(Long id, MovimientoRefaccionRequest request, String username, boolean globalAccess);
    ReservaRefaccionResponse reserve(Long id, ReservaRefaccionRequest request, String username, boolean globalAccess);
    ReservaRefaccionResponse consume(Long reservationId, ConsumoRefaccionRequest request, String username, boolean globalAccess);
    ReservaRefaccionResponse release(Long reservationId, String username, boolean globalAccess);
}
