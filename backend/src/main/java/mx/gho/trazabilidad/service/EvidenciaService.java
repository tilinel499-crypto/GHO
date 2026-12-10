package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.entity.ArchivoEvidencia;
import org.springframework.core.io.Resource;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface EvidenciaService {
	List<ArchivoEvidencia> findAll(String tipoObjetivo, String idObjetivo);
	ArchivoEvidencia save(String tipoObjetivo, String idObjetivo, MultipartFile archivo, String usuario);
	Resource load(Long id);
	ArchivoEvidencia findById(Long id);
	void delete(Long id);
}
