package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.PruebaRestauracionRespaldo;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PruebaRestauracionRespaldoRepository extends JpaRepository<PruebaRestauracionRespaldo, Long> {
    List<PruebaRestauracionRespaldo> findByRespaldoIdOrderByFechaPruebaDesc(Long respaldoId);
}
