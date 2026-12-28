package mx.gho.trazabilidad.repository;

import jakarta.persistence.LockModeType;
import mx.gho.trazabilidad.entity.ReservaRefaccion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ReservaRefaccionRepository extends JpaRepository<ReservaRefaccion, Long> {
    @Query("select coalesce(sum(r.cantidadReservada - r.cantidadConsumida), 0) from ReservaRefaccion r "
            + "where r.refaccion.id = :refaccionId and r.estado in ('ACTIVA', 'PARCIAL')")
    Long sumPendingByRefaccionId(@Param("refaccionId") Long refaccionId);

    List<ReservaRefaccion> findByEstadoInOrderByFechaReservaDesc(List<String> states);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from ReservaRefaccion r where r.id = :id")
    Optional<ReservaRefaccion> findByIdForUpdate(@Param("id") Long id);

    boolean existsByOrdenTrabajo_IdAndEstadoIn(Long ordenTrabajoId, List<String> states);
}
