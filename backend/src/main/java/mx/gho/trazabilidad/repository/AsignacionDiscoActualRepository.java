package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.AsignacionDiscoActual;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface AsignacionDiscoActualRepository extends JpaRepository<AsignacionDiscoActual, Long> {

    Optional<AsignacionDiscoActual> findByBandejaId(Long bandejaId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from AsignacionDiscoActual a where a.bandeja.id = :bandejaId")
    Optional<AsignacionDiscoActual> findByBandejaIdForUpdate(@Param("bandejaId") Long bandejaId);

    @Query("""
            select a from AsignacionDiscoActual a
            join fetch a.bandeja b
            join fetch b.grabador g
            join fetch a.disco d
            """)
    java.util.List<AsignacionDiscoActual> findAllConRelaciones();

    Optional<AsignacionDiscoActual> findByDiscoId(Long discoId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from AsignacionDiscoActual a where a.disco.id = :discoId")
    Optional<AsignacionDiscoActual> findByDiscoIdForUpdate(@Param("discoId") Long discoId);

    boolean existsByDiscoId(Long discoId);
}
