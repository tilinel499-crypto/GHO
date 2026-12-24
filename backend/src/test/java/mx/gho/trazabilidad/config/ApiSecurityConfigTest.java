package mx.gho.trazabilidad.config;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.junit.jupiter.api.Assertions.assertTrue;

class ApiSecurityConfigTest {
    @Test
    void terminalScopedRolesCanLoadAndCreateSupportRequests() {
        assertTrue(isAllowedForTerminal("GET", "/api/solicitudes"));
        assertTrue(isAllowedForTerminal("GET", "/api/solicitudes/42"));
        assertTrue(isAllowedForTerminal("POST", "/api/solicitudes"));
    }

    @Test
    void coordinatorsCanCreateSupportRequests() {
        MockHttpServletRequest request = request("POST", "/api/solicitudes");

        assertTrue(ApiSecurityConfig.isAllowedForCoordinator(request));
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
