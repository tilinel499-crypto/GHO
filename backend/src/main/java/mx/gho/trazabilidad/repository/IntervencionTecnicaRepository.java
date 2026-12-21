package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.IntervencionTecnica;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface IntervencionTecnicaRepository extends JpaRepository<IntervencionTecnica, Long> {
    Optional<IntervencionTecnica> findByClaveSincronizacion(String claveSincronizacion);
    List<IntervencionTecnica> findByFechaInicioGreaterThanEqualAndFechaInicioLessThanOrderByFechaInicioDesc(
            LocalDateTime from, LocalDateTime until);

    @Query("""
            select intervention from IntervencionTecnica intervention
            join intervention.unidad unit
            left join unit.terminal terminal
            left join intervention.bandeja tray
            where (:technician is null or lower(intervention.tecnico) = lower(:technician))
              and (:terminal is null or lower(coalesce(terminal.nombre, '')) like lower(concat('%', :terminal, '%')))
              and (:unitId is null or unit.id = :unitId)
              and (:trayId is null or tray.id = :trayId)
              and (:diskId is null or intervention.discoRetirado.id = :diskId
                   or intervention.discoInstalado.id = :diskId)
              and (:activity is null or lower(intervention.actividad) = lower(:activity))
              and (:status is null or lower(intervention.estado) = lower(:status))
              and (:fromDate is null or intervention.fechaInicio >= :fromDate)
              and (:untilDate is null or intervention.fechaInicio < :untilDate)
            order by intervention.fechaInicio desc, intervention.id desc
            """)
    List<IntervencionTecnica> search(
            @Param("technician") String technician,
            @Param("terminal") String terminal,
            @Param("unitId") Long unitId,
            @Param("trayId") Long trayId,
            @Param("diskId") Long diskId,
            @Param("activity") String activity,
            @Param("status") String status,
            @Param("fromDate") LocalDateTime fromDate,
            @Param("untilDate") LocalDateTime untilDate,
            Pageable pageable);

    @Query("""
            select intervention from IntervencionTecnica intervention
            join intervention.unidad unit
            left join unit.terminal terminal
            left join intervention.bandeja tray
            where lower(terminal.nombre) in :terminals
              and (:technician is null or lower(intervention.tecnico) = lower(:technician))
              and (:unitId is null or unit.id = :unitId)
              and (:trayId is null or tray.id = :trayId)
              and (:diskId is null or intervention.discoRetirado.id = :diskId
                   or intervention.discoInstalado.id = :diskId)
              and (:activity is null or lower(intervention.actividad) = lower(:activity))
              and (:status is null or lower(intervention.estado) = lower(:status))
              and (:fromDate is null or intervention.fechaInicio >= :fromDate)
              and (:untilDate is null or intervention.fechaInicio < :untilDate)
            order by intervention.fechaInicio desc, intervention.id desc
            """)
    List<IntervencionTecnica> searchWithinTerminals(
            @Param("technician") String technician,
            @Param("terminals") Collection<String> terminals,
            @Param("unitId") Long unitId,
            @Param("trayId") Long trayId,
            @Param("diskId") Long diskId,
            @Param("activity") String activity,
            @Param("status") String status,
            @Param("fromDate") LocalDateTime fromDate,
            @Param("untilDate") LocalDateTime untilDate,
            Pageable pageable);
}
