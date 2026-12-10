package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.Terminal;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TerminalRepository extends JpaRepository<Terminal, Long> {

    Optional<Terminal> findByNombre(String nombre);

    List<Terminal> findByActivoTrue();

    List<Terminal> findByEstado(String estado);
}
