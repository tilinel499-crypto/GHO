package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.ValidacionIdentificadorDisco;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ValidacionIdentificadorDiscoRepository extends JpaRepository<ValidacionIdentificadorDisco, Long> {
    List<ValidacionIdentificadorDisco> findByEstadoOrderByFechaRegistroDesc(String estado);
}
