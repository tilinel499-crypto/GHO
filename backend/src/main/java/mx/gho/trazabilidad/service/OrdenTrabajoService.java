package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.dto.request.OrdenTrabajoRequest;
import mx.gho.trazabilidad.dto.request.ActualizarDetalleOrdenRequest;
import mx.gho.trazabilidad.entity.OrdenTrabajo;
import mx.gho.trazabilidad.entity.Incidencia;
import mx.gho.trazabilidad.dto.response.CargaTecnicoResponse;

import java.util.List;

public interface OrdenTrabajoService {
	List<CargaTecnicoResponse> cargaTecnicos();
	List<OrdenTrabajo> findAll();
	OrdenTrabajo findById(Long id);
	OrdenTrabajo create(OrdenTrabajoRequest request);
	OrdenTrabajo createForCriticalIncident(Incidencia incidencia);
	OrdenTrabajo changeStatus(Long id, String estado, String responsable, String nota, String resultado);
	OrdenTrabajo updateDetails(Long id, ActualizarDetalleOrdenRequest request);
}
