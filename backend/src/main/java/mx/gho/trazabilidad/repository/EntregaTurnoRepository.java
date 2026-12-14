package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.EntregaTurno;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface EntregaTurnoRepository extends JpaRepository<EntregaTurno, Long> {
    List<EntregaTurno> findAllByOrderByFechaCreacionDesc(Pageable pageable);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from EntregaTurno e where e.id = :id")
    Optional<EntregaTurno> findByIdForUpdate(@Param("id") Long id);
}
