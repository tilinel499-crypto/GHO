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
    List<Usuario> findAll(String requesterUsername);
    List<String> availableRoles(String requesterUsername);
    Usuario create(UsuarioRequest request);
    Usuario create(UsuarioRequest request, String requesterUsername);
    Usuario setActive(Long id, boolean active);
    Usuario assignTerminal(Long id, Long terminalId, String changedBy);
    Usuario assignJefe(Long id, Long jefeId, String changedBy);
    Usuario updateName(Long id, String nombre, String changedBy);
    Usuario resetPassword(Long id, String temporaryPassword, String changedBy);
    Usuario changeOwnPassword(String username, String currentPassword, String newPassword);



}
