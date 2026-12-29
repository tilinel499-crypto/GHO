package mx.gho.trazabilidad.config;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertFalse;

class ApiSecurityConfigTest {
    @Test
    void terminalScopedRolesCanLoadAndCreateSupportRequests() {
        assertTrue(isAllowedForTerminal("GET", "/api/solicitudes"));
        assertTrue(isAllowedForTerminal("GET", "/api/solicitudes/42"));
        assertTrue(isAllowedForTerminal("GET", "/api/proyectos"));
        assertTrue(isAllowedForTerminal("GET", "/api/proyectos/42/tareas"));
        assertTrue(isAllowedForTerminal("GET", "/api/comentarios"));
        assertTrue(isAllowedForTerminal("GET", "/api/auditoria"));
        assertTrue(isAllowedForTerminal("GET", "/api/mantenimiento-preventivo/analisis"));
        assertTrue(isAllowedForTerminal("POST", "/api/solicitudes"));
        assertTrue(isAllowedForTerminal("POST", "/api/ordenes-trabajo"));
    }

    @Test
    void coordinatorsCanCreateSupportRequests() {
        MockHttpServletRequest request = request("POST", "/api/solicitudes");

        assertTrue(ApiSecurityConfig.isAllowedForCoordinator(request));
    }

    @Test
    void coordinatorsCanCreateAndScheduleOrdersButCannotChangeOrderStatus() {
        assertTrue(ApiSecurityConfig.isAllowedForCoordinator(request("POST", "/api/ordenes-trabajo")));
        assertTrue(ApiSecurityConfig.isAllowedForCoordinator(request("POST", "/api/auth/change-password")));
        assertTrue(ApiSecurityConfig.isAllowedForCoordinator(request("PATCH", "/api/ordenes-trabajo/42/detalle")));
        org.junit.jupiter.api.Assertions.assertFalse(
                ApiSecurityConfig.isAllowedForCoordinator(request("PATCH", "/api/ordenes-trabajo/42/estado")));
    }

    @Test
    void temporaryPasswordUsersCanReachOnlyPasswordChangeAndSessionEndpoints() {
        assertTrue(isAllowedForTerminal("POST", "/api/auth/change-password"));
        assertFalse(isAllowedForTerminal("PATCH", "/api/usuarios/42/password"));
    }

    @Test
    void coordinatorsCanManageTerminalScopedPartsAndReserveThemForWork() {
        assertTrue(ApiSecurityConfig.isAllowedForCoordinator(request("GET", "/api/refacciones")));
        assertTrue(ApiSecurityConfig.isAllowedForCoordinator(request("POST", "/api/refacciones")));
        assertTrue(ApiSecurityConfig.isAllowedForCoordinator(request("PUT", "/api/refacciones/42/politica")));
        assertTrue(ApiSecurityConfig.isAllowedForCoordinator(request("POST", "/api/refacciones/42/reservas")));
        assertTrue(ApiSecurityConfig.isAllowedForCoordinator(
                request("PATCH", "/api/refacciones/reservas/42/consumo")));
    }

    @Test
    void terminalScopedRolesCanAcknowledgeAWorkShiftHandoff() {
        assertTrue(isAllowedForTerminal("POST", "/api/entregas-turno/42/recibir"));
    }

    @Test
    void terminalScopedRolesCanManageTheirOwnWorkdayAndJefesCanLoadTeamStatus() {
        assertTrue(isAllowedForTerminal("GET", "/api/jornadas/mi-dia"));
        assertTrue(isAllowedForTerminal("GET", "/api/jornadas/equipo"));
        assertTrue(isAllowedForTerminal("POST", "/api/jornadas/iniciar"));
        assertTrue(isAllowedForTerminal("POST", "/api/jornadas/finalizar"));
        assertTrue(ApiSecurityConfig.isAllowedForCoordinator(request("POST", "/api/jornadas/iniciar")));
        assertTrue(ApiSecurityConfig.isAllowedForCoordinator(request("POST", "/api/jornadas/finalizar")));
    }

    private static boolean isAllowedForTerminal(String method, String path) {
        return ApiSecurityConfig.isAllowedForTerminal(request(method, path));
    }

    private static MockHttpServletRequest request(String method, String path) {
        MockHttpServletRequest request = new MockHttpServletRequest(method, path);
        request.setServletPath(path);
        return request;
    }
}
