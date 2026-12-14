package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.dto.request.ActualizarPoliticaPreventivaRequest;
import mx.gho.trazabilidad.dto.response.AnalisisDiscoPreventivoResponse;
import mx.gho.trazabilidad.dto.response.PoliticaPreventivaResponse;

import java.util.List;

public interface MantenimientoPreventivoService {
    PoliticaPreventivaResponse obtenerPolitica();
    PoliticaPreventivaResponse actualizarPolitica(ActualizarPoliticaPreventivaRequest request, String usuario);
    List<AnalisisDiscoPreventivoResponse> analizarDiscos();
}
