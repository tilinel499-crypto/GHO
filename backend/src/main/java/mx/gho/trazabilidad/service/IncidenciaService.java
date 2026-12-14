package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.dto.request.IncidenciaRequest;
import mx.gho.trazabilidad.dto.request.ActualizarAnalisisIncidenciaRequest;
import mx.gho.trazabilidad.entity.Incidencia;

import java.util.List;

public interface IncidenciaService {
	List<Incidencia> findAll();
	Incidencia findById(Long id);
	Incidencia create(IncidenciaRequest request);
	Incidencia createFromReview(IncidenciaRequest request);
	Incidencia updateAnalysis(Long id, ActualizarAnalisisIncidenciaRequest request, String responsable);
	Incidencia updateSla(Long id, Integer slaHoras, String responsable);
	Incidencia changeStatus(Long id, String estado, String responsable, String nota);
}
