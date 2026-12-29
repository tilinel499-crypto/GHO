package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.EscalamientoSla;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Set;

public interface EscalamientoSlaRepository extends JpaRepository<EscalamientoSla, Long> {
    boolean existsByEntidadTipoAndEntidadIdAndFase(String entidadTipo, String entidadId, String fase);
    long countByEntidadTipoAndEntidadId(String entidadTipo, String entidadId);
    List<EscalamientoSla> findAllByOrderByFechaEscalamientoDesc(PageRequest pageRequest);
    List<EscalamientoSla> findAllByTerminalInOrderByFechaEscalamientoDesc(Set<String> terminales,
            PageRequest pageRequest);

    @Query("""
            select e.responsable as tecnico, count(e.id) as escaladasSla
            from EscalamientoSla e
            group by e.responsable
            """)
    List<SlaCargaProjection> resumirEscalamientosPorTecnico();
}
