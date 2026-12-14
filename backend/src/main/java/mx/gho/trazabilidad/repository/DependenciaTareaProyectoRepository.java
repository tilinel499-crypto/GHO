package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.DependenciaTareaProyecto;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DependenciaTareaProyectoRepository extends JpaRepository<DependenciaTareaProyecto, Long> {
	List<DependenciaTareaProyecto> findByTarea_Id(Long taskId);
	boolean existsByTarea_IdAndPrerrequisito_Id(Long taskId, Long prerequisiteId);
}
