package mx.gho.trazabilidad.repository;

import mx.gho.trazabilidad.entity.PreferenciaUsuario;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PreferenciaUsuarioRepository extends JpaRepository<PreferenciaUsuario, Long> {
	List<PreferenciaUsuario> findByUsuarioOrderByTipoAscClaveAsc(String usuario);
	List<PreferenciaUsuario> findByUsuarioAndTipoOrderByClaveAsc(String usuario, String tipo);
	Optional<PreferenciaUsuario> findByUsuarioAndTipoAndClave(String usuario, String tipo, String clave);
	void deleteByUsuarioAndTipoAndClave(String usuario, String tipo, String clave);
}
