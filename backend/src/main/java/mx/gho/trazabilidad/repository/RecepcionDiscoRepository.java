package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.RecepcionDisco;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

import java.util.List;

public interface RecepcionDiscoRepository extends JpaRepository<RecepcionDisco, Long> {
	List<RecepcionDisco> findAllByOrderByFechaRecepcionDesc();
	boolean existsByDiscoIdAndEstadoIn(Long discoId, List<String> estados);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select r from RecepcionDisco r where r.id = :id")
	java.util.Optional<RecepcionDisco> findByIdForUpdate(@Param("id") Long id);
}
