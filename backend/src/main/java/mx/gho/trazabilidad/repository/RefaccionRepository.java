package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.Refaccion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;

public interface RefaccionRepository extends JpaRepository<Refaccion, Long> {
    List<Refaccion> findByActivoTrueOrderByTerminalAscNombreAsc();
    boolean existsByCodigoIgnoreCase(String codigo);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select part from Refaccion part where part.id = :id and part.activo = true")
    Optional<Refaccion> findActiveByIdForUpdate(@Param("id") Long id);
}
