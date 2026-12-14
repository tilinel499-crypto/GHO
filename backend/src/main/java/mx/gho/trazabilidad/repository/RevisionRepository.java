package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.Revision;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface RevisionRepository extends JpaRepository<Revision, Long> {

    List<Revision> findByDiscoIdOrderByFechaRevisionDesc(Long discoId);

    java.util.Optional<Revision> findBySolicitudId(String solicitudId);

    @Query("""
            select revision
            from Revision revision
            where revision.disco.id in :discoIds
              and not exists (
                  select newer.id
                  from Revision newer
                  where newer.disco.id = revision.disco.id
                    and (newer.fechaRevision > revision.fechaRevision
                         or (newer.fechaRevision = revision.fechaRevision and newer.id > revision.id))
              )
            """)
    List<Revision> findUltimaPorDisco(@Param("discoIds") List<Long> discoIds);

    List<Revision> findByResponsable(String responsable);

    List<Revision> findByResultado(String resultado);
}
