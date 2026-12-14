package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.Bandeja;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface BandejaRepository extends JpaRepository<Bandeja, Long> {

    Optional<Bandeja> findByCodigoQr(String codigoQr);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Bandeja b where b.id = :id")
    Optional<Bandeja> findByIdForUpdate(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Bandeja b where upper(b.codigoQr) = upper(:codigoQr)")
    Optional<Bandeja> findByCodigoQrForUpdate(@Param("codigoQr") String codigoQr);

    @Query("""
            select b from Bandeja b
            join fetch b.grabador g
            left join fetch g.terminal
            left join fetch g.unidad u
            left join fetch u.terminal
            left join fetch b.asignacionActual a
            left join fetch a.disco
            where b.id = :id
            """)
    Optional<Bandeja> buscarPorId(@Param("id") Long id);

    boolean existsByGrabadorIdAndPosicion(Long grabadorId, String posicion);

    List<Bandeja> findAllByGrabadorId(Long grabadorId);

    boolean existsByGrabador_Terminal_Id(Long terminalId);

    boolean existsByGrabadorId(Long grabadorId);

    boolean existsByGrabador_Unidad_Id(Long unidadId);

    @Query("""
            select b from Bandeja b
            join fetch b.grabador g
            left join fetch g.terminal
            left join fetch g.unidad u
            left join fetch u.terminal
            left join fetch b.asignacionActual a
            left join fetch a.disco
            where (:grabadorId is null or g.id = :grabadorId)
            order by g.id, b.posicion
            """)
    List<Bandeja> buscarCatalogo(@Param("grabadorId") Long grabadorId);
}
