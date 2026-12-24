package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.Region;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RegionRepository extends JpaRepository<Region, Long> {
    List<Region> findAllByActivaTrueOrderByNombreAsc();
    Optional<Region> findByCodigoIgnoreCase(String codigo);
    Optional<Region> findByNombreIgnoreCase(String nombre);
    boolean existsByCodigoIgnoreCase(String codigo);
    boolean existsByNombreIgnoreCase(String nombre);
}
