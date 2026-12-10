package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.MovimientoActivo;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MovimientoActivoRepository extends JpaRepository<MovimientoActivo, Long> {
	List<MovimientoActivo> findAllByOrderByFechaDesc();
	List<MovimientoActivo> findByDiscoIdOrderByFechaDesc(Long discoId);
}
