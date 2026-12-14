package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.EventoOperativo;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.time.LocalDateTime;

public interface EventoOperativoRepository extends JpaRepository<EventoOperativo, Long> {
	List<EventoOperativo> findByEntidadTipoAndEntidadIdOrderByFechaDesc(String entidadTipo, String entidadId);

	@Query("""
			select e from EventoOperativo e
			where (:entidadTipo is null or upper(e.entidadTipo) = upper(:entidadTipo))
			  and (:entidadId is null or e.entidadId = :entidadId)
			  and (:accion is null or lower(e.accion) like lower(concat('%', :accion, '%')))
			  and (:usuario is null or lower(e.usuario) like lower(concat('%', :usuario, '%')))
			  and (:desde is null or e.fecha >= :desde)
			  and (:hasta is null or e.fecha <= :hasta)
			order by e.fecha desc, e.id desc
			""")
	Page<EventoOperativo> buscarEventos(@Param("entidadTipo") String entidadTipo,
			@Param("entidadId") String entidadId,
			@Param("accion") String accion,
			@Param("usuario") String usuario,
			@Param("desde") LocalDateTime desde,
			@Param("hasta") LocalDateTime hasta,
			Pageable pageable);
}
