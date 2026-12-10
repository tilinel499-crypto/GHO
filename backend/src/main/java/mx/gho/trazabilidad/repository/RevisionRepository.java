package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.Revision;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface RevisionRepository extends JpaRepository<Revision, Long> {

    List<Revision> findByDiscoIdOrderByFechaRevisionDesc(Long discoId);

    List<Revision> findByResponsable(String responsable);

    List<Revision> findByResultado(String resultado);
}
