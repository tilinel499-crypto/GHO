package mx.gho.trazabilidad.security;

import org.springframework.security.core.Authentication;

public final class RoleScopeAccess {
    private RoleScopeAccess() {
    }

    public static boolean hasGlobalOperationalAccess(Authentication authentication) {
        if (authentication == null) return false;
        boolean administrator = authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_Administrador".equals(authority.getAuthority()));
        boolean supervisor = authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_Supervisor".equals(authority.getAuthority()));
        boolean chief = authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_Jefe".equals(authority.getAuthority()));
        return administrator || (supervisor && !chief);
    }
}
