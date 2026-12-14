package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.OpcionCatalogo;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface OpcionCatalogoRepository extends JpaRepository<OpcionCatalogo, Long> {
	List<OpcionCatalogo> findByCatalogoOrderByValorAsc(String catalogo);
	Optional<OpcionCatalogo> findByCatalogoAndValorNormalizado(String catalogo, String valorNormalizado);
}
