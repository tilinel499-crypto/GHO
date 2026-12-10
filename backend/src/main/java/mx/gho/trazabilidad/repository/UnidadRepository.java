package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.Unidad;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UnidadRepository extends JpaRepository<Unidad, Long> {

    Optional<Unidad> findByClave(String clave);

    List<Unidad> findByActivoTrue();

    List<Unidad> findByEstado(String estado);

    List<Unidad> findByTerminalId(Long terminalId);
}
