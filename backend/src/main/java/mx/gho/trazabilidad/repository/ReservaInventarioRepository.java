package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.ReservaInventario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

import java.util.List;
import java.util.Optional;

public interface ReservaInventarioRepository extends JpaRepository<ReservaInventario, Long> {
	@EntityGraph(attributePaths = "disco")
	List<ReservaInventario> findAllByEstadoOrderByFechaReservaDesc(String estado);
	@EntityGraph(attributePaths = "disco")
	Optional<ReservaInventario> findByIdAndEstado(Long id, String estado);
	boolean existsByDiscoIdAndEstado(Long discoId, String estado);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select r from ReservaInventario r where r.disco.id = :discoId and r.estado = 'ACTIVA'")
	Optional<ReservaInventario> findActiveByDiskIdForUpdate(@Param("discoId") Long discoId);
}
