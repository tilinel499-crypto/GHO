package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UsuarioRepository extends JpaRepository<Usuario, Long> {

    Optional<Usuario> findByUsername(String username);

    List<Usuario> findByActivoTrue();

    List<Usuario> findByActivoTrueAndRol_NombreOrderByNombreAsc(String rolNombre);
    List<Usuario> findByActivoTrueAndRol_NombreAndTerminal_IdOrderByNombreAsc(String rolNombre, Long terminalId);
    List<Usuario> findDistinctByActivoTrueAndRol_NombreAndTerminalesACargo_IdOrderByNombreAsc(
            String rolNombre, Long terminalId);

    List<Usuario> findByRolId(Long rolId);

    List<Usuario> findAllByTerminal_IdOrderByNombreAsc(Long terminalId);
    List<Usuario> findAllByTerminal_IdInOrderByNombreAsc(List<Long> terminalIds);

    List<Usuario> findAllByTerminalesACargo_IdOrderByNombreAsc(Long terminalId);

    List<Usuario> findAllByJefe_IdOrderByNombreAsc(Long jefeId);
}
