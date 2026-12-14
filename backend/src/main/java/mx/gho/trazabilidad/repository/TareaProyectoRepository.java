package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.TareaProyecto;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TareaProyectoRepository extends JpaRepository<TareaProyecto, Long> {
	List<TareaProyecto> findByProyecto_IdOrderByFechaCreacionAsc(Long proyectoId);
	List<TareaProyecto> findByTareaPadre_Id(Long parentTaskId);
	boolean existsByProyecto_IdAndTareaPadre_Id(Long projectId, Long parentTaskId);
	boolean existsByProyecto_IdAndEstadoNot(Long projectId, String state);
	boolean existsByProyecto_IdAndTareaPadre_IdAndEstadoNot(Long projectId, Long parentTaskId, String state);
	boolean existsByOrdenTrabajoId(Long workOrderId);
}
