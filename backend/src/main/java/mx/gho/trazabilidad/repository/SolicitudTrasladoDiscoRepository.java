package mx.gho.trazabilidad.repository;

import jakarta.persistence.LockModeType;
import mx.gho.trazabilidad.entity.SolicitudTrasladoDisco;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface SolicitudTrasladoDiscoRepository extends JpaRepository<SolicitudTrasladoDisco, Long> {
    boolean existsByDisco_IdAndEstado(Long discoId, String estado);
    List<SolicitudTrasladoDisco> findAllByOrderByFechaSolicitudDesc();
    List<SolicitudTrasladoDisco> findByTerminalDestino_IdOrderByFechaSolicitudDesc(Long terminalId);
    List<SolicitudTrasladoDisco> findBySolicitadoPorOrderByFechaSolicitudDesc(String username);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from SolicitudTrasladoDisco s where s.id = :id")
    Optional<SolicitudTrasladoDisco> findByIdForUpdate(@Param("id") Long id);
}
