package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.dto.request.RegistrarPruebaRestauracionRequest;
import mx.gho.trazabilidad.dto.response.EstadoRespaldosResponse;
import mx.gho.trazabilidad.dto.response.RespaldoBaseDatosResponse;

import java.util.List;

public interface RespaldosService {
    EstadoRespaldosResponse status();
    List<RespaldoBaseDatosResponse> findAll(int limite);
    RespaldoBaseDatosResponse create(String usuario);
    RespaldoBaseDatosResponse verify(Long id, String usuario);
    RespaldoBaseDatosResponse recordRestoreTest(Long id, RegistrarPruebaRestauracionRequest request, String usuario);
}
