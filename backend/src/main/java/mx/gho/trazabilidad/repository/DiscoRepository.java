package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.Disco;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DiscoRepository extends JpaRepository<Disco, Long> {

    Optional<Disco> findByClave(String clave);

    Optional<Disco> findByClaveIgnoreCase(String clave);

    Optional<Disco> findByNumeroSerie(String numeroSerie);

    Optional<Disco> findByNumeroSerieIgnoreCase(String numeroSerie);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from Disco d where d.id = :id")
    Optional<Disco> findByIdForUpdate(@Param("id") Long id);

    List<Disco> findByActivoTrue();

    List<Disco> findByEstado(String estado);

    List<Disco> findByUnidadActualId(Long unidadId);

    List<Disco> findByTerminalActualId(Long terminalId);
}
