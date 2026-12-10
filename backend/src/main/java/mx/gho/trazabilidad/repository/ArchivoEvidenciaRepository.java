package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.ArchivoEvidencia;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ArchivoEvidenciaRepository extends JpaRepository<ArchivoEvidencia, Long> {
	List<ArchivoEvidencia> findByTipoObjetivoAndIdObjetivoOrderByFechaCreacionDesc(String tipoObjetivo, String idObjetivo);
}
