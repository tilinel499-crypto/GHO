package mx.gho.trazabilidad.service;


import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.dto.request.UsuarioRequest;
import java.util.List;


public interface UsuarioService {

    List<Usuario> findAll();
    Usuario findById(Long id);
    Usuario save(Usuario usuario);
    Usuario update(Long id, Usuario usuario);
    void delete(Long id);
    Usuario findByUsername(String username);
    Usuario create(UsuarioRequest request);
    Usuario setActive(Long id, boolean active);



}
