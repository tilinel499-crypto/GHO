package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.OperacionDiariaTecnica;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface OperacionDiariaTecnicaRepository extends JpaRepository<OperacionDiariaTecnica, Long> {
    List<OperacionDiariaTecnica> findAllByOrderByFechaDescIdDesc();
    List<OperacionDiariaTecnica> findByUnidadTerminalIdOrderByFechaDescIdDesc(Long terminalId);
    List<OperacionDiariaTecnica> findByUnidadTerminalIdInOrderByFechaDescIdDesc(List<Long> terminalIds);
    List<OperacionDiariaTecnica> findTop50ByUnidadTerminalIdInOrderByFechaDescIdDesc(List<Long> terminalIds);
    List<OperacionDiariaTecnica> findTop50ByUnidadTerminalIdInAndResponsableInOrderByFechaDescIdDesc(
            List<Long> terminalIds, List<String> responsibles);
    List<OperacionDiariaTecnica> findByUnidadTerminalIdInAndResponsableInOrderByFechaDescIdDesc(
            List<Long> terminalIds, List<String> responsibles);
    List<OperacionDiariaTecnica> findByFechaGreaterThanEqualAndFechaLessThanOrderByFechaDesc(
            LocalDateTime from, LocalDateTime until);
}
