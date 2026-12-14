package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.NotificacionMencion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface NotificacionMencionRepository extends JpaRepository<NotificacionMencion, Long> {
	List<NotificacionMencion> findByDestinatarioOrderByFechaDesc(String destinatario);
	Optional<NotificacionMencion> findByIdAndDestinatario(Long id, String destinatario);
}
