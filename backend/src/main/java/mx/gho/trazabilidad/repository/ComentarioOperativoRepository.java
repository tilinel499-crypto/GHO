package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.ComentarioOperativo;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ComentarioOperativoRepository extends JpaRepository<ComentarioOperativo, Long> {
	List<ComentarioOperativo> findByTipoObjetivoAndIdObjetivoOrderByFechaDesc(String tipoObjetivo, String idObjetivo);
}
