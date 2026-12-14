package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.OrdenTrabajo;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;
import java.util.Set;

public interface OrdenTrabajoRepository extends JpaRepository<OrdenTrabajo, Long> {

@Query("""
SELECT o.responsable AS tecnico,
       SUM(CASE WHEN o.estado = 'Pendiente' THEN 1 ELSE 0 END) AS pendientes,
       SUM(CASE WHEN o.estado = 'En proceso' THEN 1 ELSE 0 END) AS enProceso,
       SUM(CASE WHEN o.estado <> 'Finalizada'
                 AND o.vencimiento < CURRENT_DATE
                THEN 1 ELSE 0 END) AS vencidas
FROM OrdenTrabajo o
GROUP BY o.responsable
ORDER BY o.responsable
""")
List<CargaTecnicoProjection> resumirCargaPorTecnico();
	List<OrdenTrabajo> findAllByOrderByVencimientoAsc();
List<OrdenTrabajo> findByEstadoIgnoreCase(String estado);
	List<OrdenTrabajo> findByEstadoOrderByVencimientoAsc(String estado);
	List<OrdenTrabajo> findByIdInOrderByVencimientoAsc(List<Long> ids);
	java.util.Optional<OrdenTrabajo> findFirstByIncidenciaIdOrderByIdAsc(Long incidenciaId);
	List<OrdenTrabajo> findByEstadoIn(Set<String> estados);
}
