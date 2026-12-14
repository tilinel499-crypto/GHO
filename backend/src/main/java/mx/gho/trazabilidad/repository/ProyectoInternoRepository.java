package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.ProyectoInterno;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ProyectoInternoRepository extends JpaRepository<ProyectoInterno, Long> {
	List<ProyectoInterno> findAllByOrderByFechaActualizacionDesc();
}
