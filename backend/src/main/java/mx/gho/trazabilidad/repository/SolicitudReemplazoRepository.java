package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.SolicitudReemplazo;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SolicitudReemplazoRepository extends JpaRepository<SolicitudReemplazo, Long> {
	List<SolicitudReemplazo> findAllByOrderByFechaSolicitudDesc();

	boolean existsByDiscoRetirado_IdAndFechaCierreIsNull(Long discoRetiradoId);
}
