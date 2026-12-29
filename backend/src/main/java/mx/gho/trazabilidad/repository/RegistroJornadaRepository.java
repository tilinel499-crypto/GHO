package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.RegistroJornada;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface RegistroJornadaRepository extends JpaRepository<RegistroJornada, Long> {
    Optional<RegistroJornada> findFirstByUsuario_IdAndFinIsNullOrderByInicioDesc(Long usuarioId);

    @Query("""
            select jornada from RegistroJornada jornada
            where jornada.usuario.id = :usuarioId
              and jornada.inicio < :hasta
              and (jornada.fin is null or jornada.fin > :desde)
            order by jornada.inicio desc
            """)
    List<RegistroJornada> findOverlappingForUser(
            @Param("usuarioId") Long usuarioId,
            @Param("desde") Instant desde,
            @Param("hasta") Instant hasta);

    @Query("""
            select jornada from RegistroJornada jornada
            where jornada.usuario.id in :usuarioIds
              and jornada.inicio < :hasta
              and (jornada.fin is null or jornada.fin > :desde)
            order by jornada.inicio desc
            """)
    List<RegistroJornada> findOverlappingForUsers(
            @Param("usuarioIds") List<Long> usuarioIds,
            @Param("desde") Instant desde,
            @Param("hasta") Instant hasta);
}
