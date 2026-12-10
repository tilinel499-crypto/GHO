package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.dto.request.CrearReservaInventarioRequest;
import mx.gho.trazabilidad.dto.request.PoliticaInventarioRequest;
import mx.gho.trazabilidad.dto.response.InventarioResumenResponse;

public interface InventarioService {
	InventarioResumenResponse getSummary();
	InventarioResumenResponse.UbicacionStock savePolicy(PoliticaInventarioRequest request);
	InventarioResumenResponse.Reserva reserve(CrearReservaInventarioRequest request, String responsable);
	InventarioResumenResponse.Reserva releaseReservation(Long id, String responsable);
}
