package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.Terminal;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TerminalRepository extends JpaRepository<Terminal, Long> {

    Optional<Terminal> findByNombre(String nombre);

    List<Terminal> findAllByRegion_IdOrderByNombreAsc(Long regionId);

    Optional<Terminal> findFirstByNombreIgnoreCaseOrderByIdAsc(String nombre);

    List<Terminal> findByActivoTrue();

    List<Terminal> findByEstado(String estado);

    boolean existsByCodigoIgnoreCase(String codigo);

    boolean existsByCodigoIgnoreCaseAndIdNot(String codigo, Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from Terminal t where t.id = :id")
    Optional<Terminal> findByIdForUpdate(@Param("id") Long id);
}
