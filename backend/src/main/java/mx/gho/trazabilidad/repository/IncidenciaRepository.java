package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.Incidencia;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@Repository
public interface IncidenciaRepository extends JpaRepository<Incidencia, Long> {

    List<Incidencia> findByDiscoIdOrderByFechaReporteDesc(Long discoId);

    List<Incidencia> findAllByOrderByFechaCreacionDesc();

    List<Incidencia> findByFechaReporteGreaterThanEqualAndFechaReporteLessThanOrderByFechaReporteDesc(
            LocalDate from, LocalDate until);

    List<Incidencia> findByActivoTipoAndActivoIdOrderByFechaCreacionDesc(String activoTipo, String activoId);

    List<Incidencia> findByEstado(String estado);

    List<Incidencia> findBySeveridad(String severidad);
    List<Incidencia> findByEstadoIn(Set<String> estados);
}
