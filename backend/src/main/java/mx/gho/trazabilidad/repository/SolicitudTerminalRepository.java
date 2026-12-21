package mx.gho.trazabilidad.repository;

import jakarta.persistence.LockModeType;
import mx.gho.trazabilidad.entity.SolicitudTerminal;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface SolicitudTerminalRepository extends JpaRepository<SolicitudTerminal, Long> {
    List<SolicitudTerminal> findAllByOrderByFechaSolicitudDesc();
    List<SolicitudTerminal> findBySolicitante_UsernameOrderByFechaSolicitudDesc(String username);
    boolean existsByCodigoTerminalIgnoreCaseAndEstado(String codigoTerminal, String estado);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from SolicitudTerminal s where s.id = :id")
    Optional<SolicitudTerminal> findByIdForUpdate(@Param("id") Long id);
}
