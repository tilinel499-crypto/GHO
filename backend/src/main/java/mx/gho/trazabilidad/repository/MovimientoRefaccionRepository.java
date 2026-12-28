package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.MovimientoRefaccion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MovimientoRefaccionRepository extends JpaRepository<MovimientoRefaccion, Long> {
    List<MovimientoRefaccion> findTop100ByRefaccionIdOrderByFechaDesc(Long refaccionId);
}
