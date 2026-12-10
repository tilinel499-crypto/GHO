package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.HistorialTrazabilidad;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface HistorialTrazabilidadRepository extends JpaRepository<HistorialTrazabilidad, Long> {

    List<HistorialTrazabilidad> findByDiscoIdOrderByFechaDesc(Long discoId);

    List<HistorialTrazabilidad> findByUsuario(String usuario);

    List<HistorialTrazabilidad> findByEntidadRelacionada(String entidadRelacionada);
}
