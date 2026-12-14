package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.dto.request.CrearIdentificadorDiscoRequest;
import mx.gho.trazabilidad.dto.response.DiscoResponse;
import mx.gho.trazabilidad.dto.response.IdentificadorDiscoResponse;
import mx.gho.trazabilidad.dto.response.ResolucionIdentificadorDiscoResponse;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;

public interface IdentificadorDiscoService {
    ResolucionIdentificadorDiscoResponse buscar(String valor);

    List<IdentificadorDiscoResponse> listar(Long discoId);

    IdentificadorDiscoResponse registrar(Long discoId, CrearIdentificadorDiscoRequest request, String usuario);

    void registrarCanonicos(Long discoId, String clave, String numeroSerie, String usuario);

    static String normalizar(String valor) {
        if (valor == null || valor.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El identificador es obligatorio");
        }
        String normalizado = valor.trim().toUpperCase(Locale.ROOT).replaceAll("[\\s._-]+", "");
        if (normalizado.isEmpty() || normalizado.length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El identificador no es válido");
        }
        return normalizado;
    }
}
