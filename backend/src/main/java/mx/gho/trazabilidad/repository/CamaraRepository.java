package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.Camara;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CamaraRepository extends JpaRepository<Camara, Long> {
    Optional<Camara> findByClave(String clave);
    List<Camara> findByTerminalId(Long terminalId);
    List<Camara> findByGrabadorId(Long grabadorId);
    List<Camara> findByActivoTrue();
}
