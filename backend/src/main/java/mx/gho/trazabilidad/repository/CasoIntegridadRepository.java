package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.CasoIntegridad;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CasoIntegridadRepository extends JpaRepository<CasoIntegridad, Long> {
    Optional<CasoIntegridad> findFirstByHuellaAndEstadoNotOrderByIdDesc(String huella, String estado);
    List<CasoIntegridad> findAllByOrderByUltimaDeteccionDesc(Pageable pageable);
    List<CasoIntegridad> findByEstadoOrderByUltimaDeteccionDesc(String estado, Pageable pageable);
    List<CasoIntegridad> findByTecnicoAsignadoOrderByUltimaDeteccionDesc(String tecnicoAsignado, Pageable pageable);
    List<CasoIntegridad> findByEstadoAndTecnicoAsignadoOrderByUltimaDeteccionDesc(
            String estado, String tecnicoAsignado, Pageable pageable);
}
