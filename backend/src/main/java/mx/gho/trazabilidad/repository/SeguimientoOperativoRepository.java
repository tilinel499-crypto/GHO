package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.SeguimientoOperativo;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SeguimientoOperativoRepository extends JpaRepository<SeguimientoOperativo, Long> {
    List<SeguimientoOperativo> findAllByOrderByActualizadoEnDescIdDesc();

    Optional<SeguimientoOperativo> findByTipoObjetivoAndIdObjetivo(String tipoObjetivo, String idObjetivo);
}
