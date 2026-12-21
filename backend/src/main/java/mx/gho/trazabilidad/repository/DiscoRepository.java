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
    @Query("select d from Disco d where d.id = :id and d.eliminado = false")
    Optional<Disco> findByIdForUpdate(@Param("id") Long id);

    Optional<Disco> findByIdAndEliminadoFalse(Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from Disco d where d.id = :id and d.eliminado = false")
    Optional<Disco> findByIdAndEliminadoFalseForUpdate(@Param("id") Long id);

    List<Disco> findByEliminadoFalse();

    List<Disco> findByEliminadoTrueOrderByFechaEliminacionDesc();

    List<Disco> findByActivoTrueAndEliminadoFalse();

    List<Disco> findByEstado(String estado);

    List<Disco> findByEstadoAndEliminadoFalse(String estado);

    List<Disco> findByUnidadActualId(Long unidadId);

    boolean existsByUnidadActualId(Long unidadId);

    boolean existsByUnidadClaveIgnoreCase(String unidadClave);

    List<Disco> findByTerminalActualId(Long terminalId);

    List<Disco> findByUnidadActual_Terminal_Id(Long terminalId);

    List<Disco> findByTerminalNombreIgnoreCase(String terminalNombre);

    boolean existsByGrabadorActualIdAndBahia(Long grabadorId, String bahia);

    boolean existsByGrabadorActualIdAndBahiaAndIdNot(Long grabadorId, String bahia, Long id);

    List<Disco> findByGrabadorActualId(Long grabadorId);

    boolean existsByGrabadorIgnoreCaseAndBahiaIgnoreCase(String grabador, String bahia);

    boolean existsByGrabadorIgnoreCaseAndBahiaIgnoreCaseAndIdNot(String grabador, String bahia, Long id);
}
