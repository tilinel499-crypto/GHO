package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.OrdenTrabajo;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface OrdenTrabajoRepository extends JpaRepository<OrdenTrabajo, Long> {
	List<OrdenTrabajo> findAllByOrderByVencimientoAsc();
	List<OrdenTrabajo> findByEstadoOrderByVencimientoAsc(String estado);
}
