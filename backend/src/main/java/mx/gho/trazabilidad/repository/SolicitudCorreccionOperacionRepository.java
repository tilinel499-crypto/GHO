package mx.gho.trazabilidad.repository;

import jakarta.persistence.LockModeType;
import mx.gho.trazabilidad.entity.SolicitudCorreccionOperacion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface SolicitudCorreccionOperacionRepository extends JpaRepository<SolicitudCorreccionOperacion, Long> {
    List<SolicitudCorreccionOperacion> findAllByOrderByFechaCreacionDesc();
    List<SolicitudCorreccionOperacion> findBySolicitanteIgnoreCaseOrderByFechaCreacionDesc(String solicitante);
    List<SolicitudCorreccionOperacion> findByOperacion_Unidad_Terminal_IdOrderByFechaCreacionDesc(Long terminalId);
    List<SolicitudCorreccionOperacion> findByOperacion_Unidad_Terminal_IdInOrderByFechaCreacionDesc(List<Long> terminalIds);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from SolicitudCorreccionOperacion s join fetch s.operacion o join fetch o.unidad where s.id = :id")
    Optional<SolicitudCorreccionOperacion> findByIdForUpdate(@Param("id") Long id);
}
