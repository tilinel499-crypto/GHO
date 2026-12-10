package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.PoliticaInventario;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface PoliticaInventarioRepository extends JpaRepository<PoliticaInventario, Long> {
	Optional<PoliticaInventario> findByUbicacionIgnoreCase(String ubicacion);
}
