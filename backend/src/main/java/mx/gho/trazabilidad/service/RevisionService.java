package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.dto.request.RevisionRequest;
import mx.gho.trazabilidad.dto.response.RevisionResponse;

import java.util.List;

public interface RevisionService {

	List<RevisionResponse> findAll(Long discoId);
	RevisionResponse findById(Long id);
	RevisionResponse create(RevisionRequest request, String usuarioAutenticado);
}
