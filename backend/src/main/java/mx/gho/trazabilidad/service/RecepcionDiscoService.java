package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.dto.request.ActualizarEstadoRecepcionRequest;
import mx.gho.trazabilidad.dto.request.ActualizarChecklistRecepcionRequest;
import mx.gho.trazabilidad.dto.request.RecepcionDiscoRequest;
import mx.gho.trazabilidad.entity.RecepcionDisco;

import java.util.List;

public interface RecepcionDiscoService {
	List<RecepcionDisco> findAll();
	RecepcionDisco create(RecepcionDiscoRequest request);
	RecepcionDisco create(RecepcionDiscoRequest request, String username, boolean globalAccess);
	RecepcionDisco updateChecklist(Long id, ActualizarChecklistRecepcionRequest request, String user);
	RecepcionDisco updateChecklist(Long id, ActualizarChecklistRecepcionRequest request, String user, boolean globalAccess);
	RecepcionDisco changeStatus(Long id, ActualizarEstadoRecepcionRequest request);
	RecepcionDisco changeStatus(Long id, ActualizarEstadoRecepcionRequest request, String user, boolean globalAccess);
}
