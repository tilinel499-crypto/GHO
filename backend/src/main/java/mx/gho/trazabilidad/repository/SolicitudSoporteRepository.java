package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.SolicitudSoporte;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

import java.util.List;
import java.util.Optional;

public interface SolicitudSoporteRepository extends JpaRepository<SolicitudSoporte, Long> {
	List<SolicitudSoporte> findAllByOrderByFechaCreacionDesc();

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select request from SolicitudSoporte request where request.id = :id")
	Optional<SolicitudSoporte> findByIdForUpdate(@Param("id") Long id);
}
