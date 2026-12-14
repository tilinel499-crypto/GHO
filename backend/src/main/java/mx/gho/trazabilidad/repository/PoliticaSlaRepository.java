package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.PoliticaSla;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PoliticaSlaRepository extends JpaRepository<PoliticaSla, Long> {
    Optional<PoliticaSla> findByPrioridadIgnoreCase(String prioridad);
    List<PoliticaSla> findByActivoTrue();
}
