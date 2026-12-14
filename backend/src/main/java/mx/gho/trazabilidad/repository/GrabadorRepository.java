package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.Grabador;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface GrabadorRepository extends JpaRepository<Grabador, Long> {
    Optional<Grabador> findByTipoAndMarcaAndModelo(String tipo, String marca, String modelo);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select g from Grabador g where g.id = :id")
    Optional<Grabador> findByIdForUpdate(@Param("id") Long id);
    List<Grabador> findByTerminalId(Long terminalId);
    List<Grabador> findByActivoTrue();
    boolean existsByUnidadId(Long unidadId);
    boolean existsByUnidadIdAndIdNot(Long unidadId, Long id);
}
