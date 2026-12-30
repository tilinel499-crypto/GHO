package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.NotificacionOperativa;
import mx.gho.trazabilidad.entity.Rol;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.NotificacionOperativaRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class NotificacionOperativaServiceTest {
	@Mock private NotificacionOperativaRepository notificationRepository;
	@Mock private UsuarioRepository usuarioRepository;

	private NotificacionOperativaService service;

	@BeforeEach
	void setUp() {
		service = new NotificacionOperativaService(notificationRepository, usuarioRepository);
	}

	@Test
	void diskRegistrationNotifiesGlobalAndSameTerminalManagersAndOnlyChiefsAssignedToItsTerminal() {
		Terminal terminal = new Terminal();
		terminal.setId(7L);
		terminal.setNombre("Terminal Norte");
		Terminal otherTerminal = new Terminal();
		otherTerminal.setId(8L);
		otherTerminal.setNombre("Terminal Sur");
		Disco disk = new Disco();
		disk.setId(23L);
		disk.setClave("GHO-023");
		disk.setTerminalActual(terminal);
		Usuario manager = user("gerente", "Gerente");
		Usuario scopedManager = user("gerente-norte", "Gerente");
		scopedManager.setJefe(user("jefe-norte", "Jefe"));
		scopedManager.setTerminal(terminal);
		Usuario managerOutsideScope = user("gerente-sur", "Gerente");
		managerOutsideScope.setJefe(user("jefe-sur", "Jefe"));
		managerOutsideScope.setTerminal(otherTerminal);
		Usuario chief = user("jefa-norte", "Jefe");
		when(usuarioRepository.findByActivoTrueAndRol_NombreOrderByNombreAsc("Gerente"))
				.thenReturn(List.of(manager, scopedManager, managerOutsideScope));
		when(usuarioRepository.findByActivoTrueAndRol_NombreAndTerminal_IdOrderByNombreAsc("Jefe", 7L))
				.thenReturn(List.of(chief));
		when(usuarioRepository.findDistinctByActivoTrueAndRol_NombreAndTerminalesACargo_IdOrderByNombreAsc(
				"Jefe", 7L)).thenReturn(List.of(chief));
		when(notificationRepository.save(any(NotificacionOperativa.class)))
				.thenAnswer(invocation -> invocation.getArgument(0));

		service.notifyDiskRegistered(disk, 91L, "tecnico");

		ArgumentCaptor<NotificacionOperativa> notifications = ArgumentCaptor.forClass(NotificacionOperativa.class);
		verify(notificationRepository, org.mockito.Mockito.times(3)).save(notifications.capture());
		assertEquals(List.of("gerente", "gerente-norte", "jefa-norte"),
				notifications.getAllValues().stream().map(NotificacionOperativa::getDestinatario).toList());
		assertEquals(91L, notifications.getAllValues().get(0).getEventoId());
		assertEquals(23L, notifications.getAllValues().get(1).getDiscoId());
		assertFalse(notifications.getAllValues().get(1).isLeida());
	}

	@Test
	void notificationCannotBeMarkedReadByAnotherRecipient() {
		when(notificationRepository.findByIdAndDestinatario(8L, "other-user")).thenReturn(Optional.empty());

		ResponseStatusException exception = assertThrows(ResponseStatusException.class,
				() -> service.markRead(8L, "other-user"));

		assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
	}

	private Usuario user(String username, String roleName) {
		Rol role = new Rol();
		role.setNombre(roleName);
		Usuario user = new Usuario();
		user.setUsername(username);
		user.setRol(role);
		user.setActivo(true);
		return user;
	}
}
