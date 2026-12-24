package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.dto.response.CapturaQrAtencionResponse;
import mx.gho.trazabilidad.entity.RegistroCapturaQr;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface RegistroCapturaQrRepository extends JpaRepository<RegistroCapturaQr, Long> {
	Optional<RegistroCapturaQr> findByClaveSincronizacion(String claveSincronizacion);

	List<RegistroCapturaQr> findByDisco_IdOrderByFechaRegistroDesc(Long discoId);

	@Query("""
			select new mx.gho.trazabilidad.dto.response.CapturaQrAtencionResponse(
				c.disco.id, max(c.fechaRegistro))
			from RegistroCapturaQr c
			where c.atendioRevision = true
			group by c.disco.id
			""")
	List<CapturaQrAtencionResponse> findLatestReviewAttentions();
}
