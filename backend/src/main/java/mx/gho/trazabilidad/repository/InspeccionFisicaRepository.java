package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.InspeccionFisica;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface InspeccionFisicaRepository extends JpaRepository<InspeccionFisica, Long> {
    List<InspeccionFisica> findAllByOrderByFechaCreacionDesc();
    List<InspeccionFisica> findByAutorIgnoreCaseOrderByFechaCreacionDesc(String autor);
    List<InspeccionFisica> findByUnidad_Terminal_IdOrderByFechaCreacionDesc(Long terminalId);
    List<InspeccionFisica> findByUnidad_Terminal_IdInOrderByFechaCreacionDesc(List<Long> terminalIds);
}
