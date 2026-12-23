package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.NotificacionOperativa;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface NotificacionOperativaRepository extends JpaRepository<NotificacionOperativa, Long> {
	List<NotificacionOperativa> findTop100ByDestinatarioOrderByFechaDesc(String destinatario);
	Optional<NotificacionOperativa> findByIdAndDestinatario(Long id, String destinatario);
}
