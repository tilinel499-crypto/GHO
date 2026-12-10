package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.Grabador;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface GrabadorRepository extends JpaRepository<Grabador, Long> {
    Optional<Grabador> findByTipoAndMarcaAndModelo(String tipo, String marca, String modelo);
    List<Grabador> findByTerminalId(Long terminalId);
    List<Grabador> findByActivoTrue();
}
