package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.Incidencia;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface IncidenciaRepository extends JpaRepository<Incidencia, Long> {

    List<Incidencia> findByDiscoIdOrderByFechaReporteDesc(Long discoId);

    List<Incidencia> findAllByOrderByFechaCreacionDesc();

    List<Incidencia> findByActivoTipoAndActivoIdOrderByFechaCreacionDesc(String activoTipo, String activoId);

    List<Incidencia> findByEstado(String estado);

    List<Incidencia> findBySeveridad(String severidad);
}
