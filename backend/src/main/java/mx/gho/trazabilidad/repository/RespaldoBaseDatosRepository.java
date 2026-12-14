package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.RespaldoBaseDatos;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RespaldoBaseDatosRepository extends JpaRepository<RespaldoBaseDatos, Long> {
    List<RespaldoBaseDatos> findAllByOrderByFechaInicioDesc(Pageable pageable);
}
