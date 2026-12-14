package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.VersionDisco;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface VersionDiscoRepository extends JpaRepository<VersionDisco, Long> {
	List<VersionDisco> findByDiscoIdOrderByFechaDesc(Long discoId);
	Optional<VersionDisco> findByIdAndDiscoId(Long id, Long discoId);
}
