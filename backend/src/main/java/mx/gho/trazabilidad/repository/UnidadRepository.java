package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.Unidad;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UnidadRepository extends JpaRepository<Unidad, Long> {

    Optional<Unidad> findByClave(String clave);
    Optional<Unidad> findByClaveIgnoreCase(String clave);

    List<Unidad> findByActivoTrue();

    List<Unidad> findByActivoTrueOrderByClaveAsc();
    List<Unidad> findByTerminalIdAndActivoTrueOrderByClaveAsc(Long terminalId);
    List<Unidad> findByTerminalIdOrderByClaveAsc(Long terminalId);
    List<Unidad> findByTerminalIdInAndActivoTrueOrderByClaveAsc(List<Long> terminalIds);
    List<Unidad> findByTerminalIdInOrderByClaveAsc(List<Long> terminalIds);

    List<Unidad> findAllByOrderByClaveAsc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from Unidad u where u.id = :id")
    Optional<Unidad> findByIdForUpdate(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from Unidad u where lower(u.clave) = lower(:clave)")
    Optional<Unidad> findByClaveIgnoreCaseForUpdate(@Param("clave") String clave);

    List<Unidad> findByEstado(String estado);

    List<Unidad> findByTerminalId(Long terminalId);
}
