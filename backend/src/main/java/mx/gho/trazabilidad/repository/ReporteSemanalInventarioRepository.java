package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.ReporteSemanalInventario;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface ReporteSemanalInventarioRepository extends JpaRepository<ReporteSemanalInventario, Long> {
	Optional<ReporteSemanalInventario> findBySemanaInicio(LocalDate semanaInicio);
	List<ReporteSemanalInventario> findTop26ByOrderBySemanaInicioDesc();
}
