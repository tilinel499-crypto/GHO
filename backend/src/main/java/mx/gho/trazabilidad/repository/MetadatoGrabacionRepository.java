package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.MetadatoGrabacion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface MetadatoGrabacionRepository extends JpaRepository<MetadatoGrabacion, Long> {
    List<MetadatoGrabacion> findAllByOrderByFechaConsultaDescIdDesc();
    List<MetadatoGrabacion> findByDiscoIdOrderByFechaConsultaDescIdDesc(Long discoId);
    List<MetadatoGrabacion> findByFechaConsultaGreaterThanEqualAndFechaConsultaLessThanOrderByFechaConsultaDesc(
            LocalDateTime from, LocalDateTime until);
}
