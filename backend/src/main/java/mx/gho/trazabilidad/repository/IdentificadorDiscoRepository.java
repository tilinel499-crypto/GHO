package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.IdentificadorDisco;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface IdentificadorDiscoRepository extends JpaRepository<IdentificadorDisco, Long> {
    Optional<IdentificadorDisco> findByValorNormalizadoAndActivoTrue(String valorNormalizado);

    Optional<IdentificadorDisco> findByValorNormalizado(String valorNormalizado);

    List<IdentificadorDisco> findByDiscoIdAndActivoTrueOrderByPrincipalDescTipoAsc(Long discoId);
}
