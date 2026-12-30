package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.UsuarioRequest;
import mx.gho.trazabilidad.entity.Rol;
import mx.gho.trazabilidad.entity.Region;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.RolRepository;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UsuarioServiceImplTest {
    @Mock private UsuarioRepository usuarioRepository;
    @Mock private RolRepository rolRepository;
    @Mock private TerminalRepository terminalRepository;
    @Mock private EventoOperativoRepository eventoRepository;
    @Mock private PasswordEncoder passwordEncoder;

    private UsuarioServiceImpl service;
    private Terminal assignedTerminal;
    private Usuario coordinator;

    @BeforeEach
    void setUp() {
        service = new UsuarioServiceImpl(
                usuarioRepository, rolRepository, terminalRepository, eventoRepository, passwordEncoder);

        assignedTerminal = new Terminal();
        assignedTerminal.setId(7L);
        assignedTerminal.setNombre("Terminal Norte");
        assignedTerminal.setActivo(true);

        Rol coordinatorRole = new Rol();
        coordinatorRole.setNombre("Coordinador");
        coordinator = new Usuario();
        coordinator.setUsername("coordinacion");
        coordinator.setRol(coordinatorRole);
        coordinator.setTerminal(assignedTerminal);
        coordinator.setActivo(true);
    }

    @Test
    void coordinatorCreatesAuxiliaryInItsOwnTerminalWithoutSelectingAnotherTerminal() {
        Rol auxiliaryRole = new Rol();
        auxiliaryRole.setNombre("Auxiliar");
        when(usuarioRepository.findByUsername("coordinacion")).thenReturn(Optional.of(coordinator));
        when(usuarioRepository.findByUsername("aux-norte")).thenReturn(Optional.empty());
        when(rolRepository.findByNombre("Auxiliar")).thenReturn(Optional.of(auxiliaryRole));
        when(passwordEncoder.encode("temporary-pass")).thenReturn("encoded");
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Usuario created = service.create(
                new UsuarioRequest("Auxiliar Norte", "aux-norte", "temporary-pass", "Auxiliar", null),
                "coordinacion");

        assertEquals("Auxiliar", created.getRol().getNombre());
        assertEquals(assignedTerminal, created.getTerminal());
        assertEquals("encoded", created.getPassword());
        assertEquals(true, created.isDebeCambiarPassword());
    }

    @Test
    void updatesDisplayNameAndAuditsOnlyTheChangedName() {
        Usuario target = user(31L, "jcruz", "Juan Cruz", "Tecnico");
        when(usuarioRepository.findById(31L)).thenReturn(Optional.of(target));
        when(usuarioRepository.saveAndFlush(target)).thenReturn(target);

        Usuario updated = service.updateName(31L, "Juan Pérez", "admin");

        assertEquals("Juan Pérez", updated.getNombre());
        assertEquals("jcruz", updated.getUsername());
        verify(eventoRepository).save(argThat(event -> event instanceof EventoOperativo recorded
                && "NOMBRE_ACTUALIZADO".equals(recorded.getAccion())
                && "Juan Cruz".equals(recorded.getValorAnterior())
                && "Juan Pérez".equals(recorded.getValorNuevo())
                && "admin".equals(recorded.getUsuario())));
    }

    @Test
    void resetsPasswordToAnEncodedTemporaryValueAndNeverAuditsTheSecret() {
        Usuario target = user(32L, "tecnico", "Técnico", "Tecnico");
        when(usuarioRepository.findById(32L)).thenReturn(Optional.of(target));
        when(passwordEncoder.encode("Temp-Password-2026!")).thenReturn("bcrypt-temp");
        when(usuarioRepository.saveAndFlush(target)).thenReturn(target);

        Usuario updated = service.resetPassword(32L, "Temp-Password-2026!", "admin");

        assertEquals("bcrypt-temp", updated.getPassword());
        assertEquals(true, updated.isDebeCambiarPassword());
        verify(eventoRepository).save(argThat(event -> event instanceof EventoOperativo recorded
                && "PASSWORD_RESTABLECIDA".equals(recorded.getAccion())
                && recorded.getValorAnterior() == null
                && recorded.getValorNuevo() == null
                && !recorded.getNota().contains("Temp-Password-2026!")));
    }

    @Test
    void userCanReplaceTemporaryPasswordAndClearTheRequiredChangeFlag() {
        Usuario target = user(33L, "tecnico-temp", "Técnico", "Tecnico");
        target.setPassword("bcrypt-temp");
        target.setDebeCambiarPassword(true);
        when(usuarioRepository.findByUsername("tecnico-temp")).thenReturn(Optional.of(target));
        when(passwordEncoder.matches("Temp-Password-2026!", "bcrypt-temp")).thenReturn(true);
        when(passwordEncoder.matches("New-Password-2026!!", "bcrypt-temp")).thenReturn(false);
        when(passwordEncoder.encode("New-Password-2026!!")).thenReturn("bcrypt-new");
        when(usuarioRepository.saveAndFlush(target)).thenReturn(target);

        Usuario updated = service.changeOwnPassword(
                "tecnico-temp", "Temp-Password-2026!", "New-Password-2026!!");

        assertEquals("bcrypt-new", updated.getPassword());
        assertEquals(false, updated.isDebeCambiarPassword());
        verify(eventoRepository).save(argThat(event -> event instanceof EventoOperativo recorded
                && "PASSWORD_CAMBIADA".equals(recorded.getAccion())
                && recorded.getValorAnterior() == null
                && recorded.getValorNuevo() == null));
    }

    private Usuario user(Long id, String username, String nombre, String roleName) {
        Rol role = new Rol();
        role.setNombre(roleName);
        Usuario user = new Usuario();
        user.setId(id);
        user.setUsername(username);
        user.setNombre(nombre);
        user.setRol(role);
        user.setActivo(true);
        return user;
    }

    @Test
    void administratorCanSeeCreatableRolesWhenTheyHaveNotBeenSeededYet() {
        Rol administratorRole = new Rol();
        administratorRole.setNombre("Administrador");
        Usuario administrator = new Usuario();
        administrator.setUsername("admin");
        administrator.setRol(administratorRole);
        administrator.setActivo(true);
        when(usuarioRepository.findByUsername("admin")).thenReturn(Optional.of(administrator));

        assertEquals(List.of("Administrador", "Coordinador", "Tecnico", "Auxiliar", "Jefe", "Gerente"),
                service.availableRoles("admin"));
    }

    @Test
    void administratorCannotCreateRetiredSupervisorRole() {
        Rol administratorRole = new Rol();
        administratorRole.setNombre("Administrador");
        Usuario administrator = new Usuario();
        administrator.setUsername("admin");
        administrator.setRol(administratorRole);
        administrator.setActivo(true);
        when(usuarioRepository.findByUsername("admin")).thenReturn(Optional.of(administrator));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class, () -> service.create(
                new UsuarioRequest("Supervisor Norte", "supervisor-norte", "temporary-pass", "Supervisor", 7L),
                "admin"));

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
    }

    @Test
    void administratorMustAssignTerminalToChiefAccount() {
        Rol administratorRole = new Rol();
        administratorRole.setNombre("Administrador");
        Usuario administrator = new Usuario();
        administrator.setUsername("admin");
        administrator.setRol(administratorRole);
        administrator.setActivo(true);
        when(usuarioRepository.findByUsername("admin")).thenReturn(Optional.of(administrator));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class, () -> service.create(
                new UsuarioRequest("Jefe", "jefe", "temporary-pass", "Jefe", null), "admin"));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
    }

    @Test
    void administratorCreatesMissingRoleWhenCreatingAnAccountInFreshDatabase() {
        Rol administratorRole = new Rol();
        administratorRole.setNombre("Administrador");
        Usuario administrator = new Usuario();
        administrator.setUsername("admin");
        administrator.setRol(administratorRole);
        administrator.setActivo(true);
        when(usuarioRepository.findByUsername("admin")).thenReturn(Optional.of(administrator));
        when(usuarioRepository.findByUsername("tech-norte")).thenReturn(Optional.empty());
        when(rolRepository.findByNombre("Tecnico")).thenReturn(Optional.empty());
        when(rolRepository.save(any(Rol.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(terminalRepository.findById(7L)).thenReturn(Optional.of(assignedTerminal));
        when(passwordEncoder.encode("temporary-pass")).thenReturn("encoded");
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Usuario created = service.create(
                new UsuarioRequest("Técnico Norte", "tech-norte", "temporary-pass", "Tecnico", 7L),
                "admin");

        assertEquals("Tecnico", created.getRol().getNombre());
        assertEquals(assignedTerminal, created.getTerminal());
        verify(rolRepository).save(argThat(role -> "Tecnico".equals(role.getNombre())));
    }

    @Test
    void coordinatorCannotCreateAnAdministrator() {
        when(usuarioRepository.findByUsername("coordinacion")).thenReturn(Optional.of(coordinator));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class, () -> service.create(
                new UsuarioRequest("Admin", "new-admin", "temporary-pass", "Administrador", null),
                "coordinacion"));

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
    }

    @Test
    void coordinatorCanOnlyAssignTechnicianAndAuxiliaryRoles() {
        when(usuarioRepository.findByUsername("coordinacion")).thenReturn(Optional.of(coordinator));

        assertEquals(List.of("Tecnico", "Auxiliar"), service.availableRoles("coordinacion"));
    }

    @Test
    void chiefCanAssignAllFourOperationalRoles() {
        Rol chiefRole = new Rol();
        chiefRole.setNombre("Jefe");
        Usuario chief = new Usuario();
        chief.setUsername("jefe-norte");
        chief.setRol(chiefRole);
        chief.setActivo(true);
        when(usuarioRepository.findByUsername("jefe-norte")).thenReturn(Optional.of(chief));

        assertEquals(List.of("Tecnico", "Auxiliar", "Gerente", "Coordinador"),
                service.availableRoles("jefe-norte"));
    }

    @Test
    void coordinatorCannotAssignCreatedUserToAnotherTerminal() {
        when(usuarioRepository.findByUsername("coordinacion")).thenReturn(Optional.of(coordinator));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class, () -> service.create(
                new UsuarioRequest("Auxiliar Norte", "aux-norte", "temporary-pass", "Auxiliar", 8L),
                "coordinacion"));

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
    }

    @Test
    void chiefCanCreateTechnicianAndLinkToSelfForAssignedRegionalTerminal() {
        Rol chiefRole = new Rol();
        chiefRole.setNombre("Jefe");
        Usuario chief = new Usuario();
        chief.setUsername("jefe-norte");
        chief.setRol(chiefRole);
        chief.setActivo(true);
        chief.getTerminalesACargo().add(assignedTerminal);
        Region region = new Region();
        region.setId(3L);
        region.setNombre("Norte");
        assignedTerminal.setRegion(region);
        Rol technicianRole = new Rol();
        technicianRole.setNombre("Tecnico");
        when(usuarioRepository.findByUsername("jefe-norte")).thenReturn(Optional.of(chief));
        when(usuarioRepository.findByUsername("tecnico-norte")).thenReturn(Optional.empty());
        when(rolRepository.findByNombre("Tecnico")).thenReturn(Optional.of(technicianRole));
        when(passwordEncoder.encode("temporary-pass")).thenReturn("encoded");
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Usuario created = service.create(
                new UsuarioRequest("Técnico Norte", "tecnico-norte", "temporary-pass", "Tecnico", 7L),
                "jefe-norte");

        assertEquals(assignedTerminal, created.getTerminal());
        assertEquals(chief, created.getJefe());
        assertEquals("Tecnico", created.getRol().getNombre());
    }

    @ParameterizedTest
    @ValueSource(strings = {"Gerente", "Coordinador"})
    void chiefCanCreateManagerAndCoordinatorForAssignedTerminal(String roleName) {
        Rol chiefRole = new Rol();
        chiefRole.setNombre("Jefe");
        Usuario chief = new Usuario();
        chief.setUsername("jefe-norte");
        chief.setRol(chiefRole);
        chief.setActivo(true);
        chief.getTerminalesACargo().add(assignedTerminal);
        Region region = new Region();
        region.setId(3L);
        region.setNombre("Norte");
        assignedTerminal.setRegion(region);

        Rol requestedRole = new Rol();
        requestedRole.setNombre(roleName);
        String username = roleName.toLowerCase() + "-norte";
        when(usuarioRepository.findByUsername("jefe-norte")).thenReturn(Optional.of(chief));
        when(usuarioRepository.findByUsername(username)).thenReturn(Optional.empty());
        when(rolRepository.findByNombre(roleName)).thenReturn(Optional.of(requestedRole));
        when(passwordEncoder.encode("temporary-pass")).thenReturn("encoded");
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Usuario created = service.create(
                new UsuarioRequest(roleName + " Norte", username, "temporary-pass", roleName, 7L),
                "jefe-norte");

        assertEquals(roleName, created.getRol().getNombre());
        assertEquals(assignedTerminal, created.getTerminal());
        assertEquals(chief, created.getJefe());
    }

    @Test
    void coordinatorCreatedStaffRemainsLinkedToTheAssignedChief() {
        Usuario chief = user(41L, "jefe-norte", "Jefe Norte", "Jefe");
        chief.setTerminal(assignedTerminal);
        Region region = new Region();
        region.setId(3L);
        region.setNombre("Norte");
        assignedTerminal.setRegion(region);
        coordinator.setJefe(chief);
        Rol auxiliaryRole = new Rol();
        auxiliaryRole.setNombre("Auxiliar");
        when(usuarioRepository.findByUsername("coordinacion")).thenReturn(Optional.of(coordinator));
        when(usuarioRepository.findByUsername("aux-norte")).thenReturn(Optional.empty());
        when(usuarioRepository.findById(41L)).thenReturn(Optional.of(chief));
        when(rolRepository.findByNombre("Auxiliar")).thenReturn(Optional.of(auxiliaryRole));
        when(passwordEncoder.encode("temporary-pass")).thenReturn("encoded");
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Usuario created = service.create(
                new UsuarioRequest("Auxiliar Norte", "aux-norte", "temporary-pass", "Auxiliar", null),
                "coordinacion");

        assertEquals(chief, created.getJefe());
    }

    @Test
    void chiefCannotCreateWorkersForTerminalOutsideTheirAssignment() {
        Rol chiefRole = new Rol();
        chiefRole.setNombre("Jefe");
        Usuario chief = new Usuario();
        chief.setUsername("jefe-norte");
        chief.setRol(chiefRole);
        chief.setActivo(true);
        chief.getTerminalesACargo().add(assignedTerminal);
        when(usuarioRepository.findByUsername("jefe-norte")).thenReturn(Optional.of(chief));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class, () -> service.create(
                new UsuarioRequest("Técnico Sur", "tecnico-sur", "temporary-pass", "Tecnico", 8L),
                "jefe-norte"));

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
    }

    @Test
    void chiefCannotCreateOtherRoles() {
        Rol chiefRole = new Rol();
        chiefRole.setNombre("Jefe");
        Usuario chief = new Usuario();
        chief.setUsername("jefe-norte");
        chief.setRol(chiefRole);
        chief.setActivo(true);
        when(usuarioRepository.findByUsername("jefe-norte")).thenReturn(Optional.of(chief));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class, () -> service.create(
                new UsuarioRequest("Otro Jefe", "jefe-sur", "temporary-pass", "Jefe", 7L),
                "jefe-norte"));

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
    }

    @Test
    void chiefSeesOnlyUsersExplicitlyAssignedToTheirTeam() {
        Rol chiefRole = new Rol();
        chiefRole.setNombre("Jefe");
        Usuario chief = new Usuario();
        chief.setId(12L);
        chief.setUsername("jefe-norte");
        chief.setRol(chiefRole);
        chief.setActivo(true);
        Usuario report = new Usuario();
        report.setId(13L);
        report.setUsername("tecnico-norte");
        report.setJefe(chief);
        when(usuarioRepository.findByUsername("jefe-norte")).thenReturn(Optional.of(chief));
        when(usuarioRepository.findAllByJefe_IdOrderByNombreAsc(12L)).thenReturn(List.of(report));

        assertEquals(List.of(report), service.findAll("jefe-norte"));
    }

    @Test
    void managerSeesOnlyUsersInSupervisionHierarchy() {
        Rol managerRole = new Rol();
        managerRole.setNombre("Gerente");
        Usuario manager = new Usuario();
        manager.setId(20L);
        manager.setUsername("gerente");
        manager.setRol(managerRole);
        manager.setActivo(true);
        Usuario chief = new Usuario();
        chief.setId(21L);
        chief.setUsername("jefe");
        Usuario technician = new Usuario();
        technician.setId(22L);
        technician.setUsername("tecnico");
        when(usuarioRepository.findByUsername("gerente")).thenReturn(Optional.of(manager));
        when(usuarioRepository.findAllByJefe_IdOrderByNombreAsc(20L)).thenReturn(List.of(chief));
        when(usuarioRepository.findAllByJefe_IdOrderByNombreAsc(21L)).thenReturn(List.of(technician));

        assertEquals(List.of(chief, technician), service.findAll("gerente"));
    }

    @Test
    void chiefCannotCreateStaffUntilTerminalHasAnAssignedRegion() {
        Rol chiefRole = new Rol();
        chiefRole.setNombre("Jefe");
        Usuario chief = new Usuario();
        chief.setUsername("jefe-norte");
        chief.setRol(chiefRole);
        chief.setActivo(true);
        chief.setTerminal(assignedTerminal);
        when(usuarioRepository.findByUsername("jefe-norte")).thenReturn(Optional.of(chief));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class, () -> service.create(
                new UsuarioRequest("Técnico Norte", "tecnico-norte", "temporary-pass", "Tecnico", 7L),
                "jefe-norte"));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
    }

    @Test
    void administratorCanExplicitlyAssignStaffToJefeForSharedRegionTerminal() {
        Region region = new Region();
        region.setId(3L);
        region.setNombre("Norte");
        assignedTerminal.setRegion(region);

        Rol technicianRole = new Rol();
        technicianRole.setNombre("Tecnico");
        Usuario worker = new Usuario();
        worker.setId(21L);
        worker.setUsername("tecnico-norte");
        worker.setRol(technicianRole);
        worker.setTerminal(assignedTerminal);

        Rol chiefRole = new Rol();
        chiefRole.setNombre("Jefe");
        Usuario chief = new Usuario();
        chief.setId(22L);
        chief.setUsername("jefe-norte");
        chief.setRol(chiefRole);
        chief.setActivo(true);
        chief.setTerminal(assignedTerminal);

        when(usuarioRepository.findById(21L)).thenReturn(Optional.of(worker));
        when(usuarioRepository.findById(22L)).thenReturn(Optional.of(chief));
        when(usuarioRepository.saveAndFlush(any(Usuario.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Usuario updated = service.assignJefe(21L, 22L, "admin");

        assertEquals(chief, updated.getJefe());
    }

    @Test
    void administratorCanCreateGlobalManagerWithoutTerminal() {
        Rol administratorRole = new Rol();
        administratorRole.setNombre("Administrador");
        Usuario administrator = new Usuario();
        administrator.setUsername("admin");
        administrator.setRol(administratorRole);
        administrator.setActivo(true);
        Rol managerRole = new Rol();
        managerRole.setNombre("Gerente");
        when(usuarioRepository.findByUsername("admin")).thenReturn(Optional.of(administrator));
        when(usuarioRepository.findByUsername("gerente")).thenReturn(Optional.empty());
        when(rolRepository.findByNombre("Gerente")).thenReturn(Optional.of(managerRole));
        when(passwordEncoder.encode("temporary-pass")).thenReturn("encoded");
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Usuario created = service.create(
                new UsuarioRequest("Gerente", "gerente", "temporary-pass", "Gerente", null),
                "admin");

        assertEquals("Gerente", created.getRol().getNombre());
        assertNull(created.getTerminal());
    }
}
