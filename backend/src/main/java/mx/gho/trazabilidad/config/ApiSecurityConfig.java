package mx.gho.trazabilidad.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.AuthenticationTrustResolver;
import org.springframework.security.authentication.AuthenticationTrustResolverImpl;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.context.SecurityContextHolderFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.csrf.CsrfTokenRequestHandler;
import org.springframework.security.web.csrf.XorCsrfTokenRequestAttributeHandler;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.util.StringUtils;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import mx.gho.trazabilidad.security.PasswordChangeRequiredFilter;

import java.util.List;
import java.util.Set;
import java.util.function.Supplier;

@Configuration
@EnableMethodSecurity
@Profile("!test")
public class ApiSecurityConfig {
    private static final AuthenticationTrustResolver AUTHENTICATION_TRUST_RESOLVER =
            new AuthenticationTrustResolverImpl();

    @Bean
    PasswordChangeRequiredFilter passwordChangeRequiredFilter(UsuarioRepository usuarioRepository) {
        return new PasswordChangeRequiredFilter(usuarioRepository);
    }

    @Bean
    SecurityFilterChain applicationSecurity(HttpSecurity http,
            PasswordChangeRequiredFilter passwordChangeRequiredFilter) throws Exception {
        return http
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .csrf(csrf -> csrf
                        .csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
                        .csrfTokenRequestHandler(new SpaCsrfTokenRequestHandler()))
                .authorizeHttpRequests(authorize -> authorize
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/health").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/auth/me").permitAll()
                        .requestMatchers("/api/auth/csrf", "/api/auth/login", "/api/auth/bootstrap-admin").permitAll()
                    .requestMatchers("/api/**").access((authentication, context) -> {
                        var currentUser = authentication.get();
                        boolean authenticated = currentUser.isAuthenticated()
                                && !AUTHENTICATION_TRUST_RESOLVER.isAnonymous(currentUser);
                        boolean terminalScoped = currentUser.getAuthorities().stream()
                            .anyMatch(authority -> Set.of("ROLE_Supervisor", "ROLE_Tecnico", "ROLE_Auxiliar",
                                "ROLE_Coordinador", "ROLE_Jefe", "ROLE_Gerente", "ROLE_Consulta")
                                .contains(authority.getAuthority()));
                        boolean auxiliary = currentUser.getAuthorities().stream()
                                .anyMatch(authority -> authority.getAuthority().equals("ROLE_Auxiliar"));
                        boolean readOnlyProfile = currentUser.getAuthorities().stream()
                                .anyMatch(authority -> authority.getAuthority().equals("ROLE_Gerente"));
                        boolean legacyConsultation = currentUser.getAuthorities().stream()
                                .anyMatch(authority -> authority.getAuthority().equals("ROLE_Consulta"));
                        boolean coordinator = currentUser.getAuthorities().stream()
                                .anyMatch(authority -> authority.getAuthority().equals("ROLE_Coordinador"));
                        return new AuthorizationDecision(authenticated
                            && (!terminalScoped || isAllowedForTerminal(context.getRequest()))
                                && (!auxiliary || isAllowedForAuxiliary(context.getRequest()))
                                && (!coordinator || isAllowedForCoordinator(context.getRequest()))
                                && (!(readOnlyProfile || legacyConsultation)
                                        || isReadOnlyForManager(context.getRequest())));
                    })
                    .anyRequest().permitAll())
                .sessionManagement(session -> session.sessionFixation(fixation -> fixation.changeSessionId()))
                .addFilterAfter(passwordChangeRequiredFilter, SecurityContextHolderFilter.class)
                .build();
    }

    private static boolean isAllowedForAuxiliary(HttpServletRequest request) {
        String path = request.getServletPath();
        String method = request.getMethod();
        if ("GET".equals(method) && path.startsWith("/api/catalogos/") && path.endsWith("/opciones")) {
            return true;
        }
        if ("GET".equals(method) && Set.of("/api/auth/me", "/api/discos", "/api/discos/ubicaciones", "/api/discos/identificadores/resolver",
                "/api/unidades", "/api/inspecciones-fisicas", "/api/solicitudes-correccion",
                "/api/evidencias",
                "/api/terminales/opciones", "/api/grabadores/opciones", "/api/bandejas",
                "/api/operaciones-diarias", "/api/jornadas/mi-dia").contains(path)) {
            return true;
        }
        if ("POST".equals(method) && Set.of("/api/auth/logout", "/api/auth/change-password", "/api/operaciones-diarias",
                "/api/inspecciones-fisicas", "/api/solicitudes-correccion", "/api/evidencias",
                "/api/jornadas/iniciar", "/api/jornadas/finalizar").contains(path)) {
            return true;
        }
        return "GET".equals(method) && path.startsWith("/api/evidencias/") && path.endsWith("/contenido");
    }

    private static boolean isReadOnlyForManager(HttpServletRequest request) {
        String path = request.getServletPath();
        return "GET".equals(request.getMethod())
                || ("POST".equals(request.getMethod())
                        && Set.of("/api/auth/logout", "/api/auth/change-password").contains(path))
                || ("PATCH".equals(request.getMethod())
                        && path.matches("/api/notificaciones/operativas/\\d+/leida"));
    }

    static boolean isAllowedForCoordinator(HttpServletRequest request) {
        String path = request.getServletPath();
        String method = request.getMethod();
        if ("GET".equals(method)) return isAllowedForTerminal(request);
        if ("POST".equals(method) && Set.of("/api/auth/logout", "/api/auth/change-password", "/api/usuarios", "/api/operaciones-diarias", "/api/solicitudes",
                "/api/ordenes-trabajo", "/api/refacciones", "/api/comentarios", "/api/proyectos",
                "/api/inspecciones-fisicas", "/api/solicitudes-correccion", "/api/movimientos/traslados",
                "/api/jornadas/iniciar", "/api/jornadas/finalizar").contains(path)) {
            return true;
        }
        if ("POST".equals(method) && path.matches("/api/proyectos/\\d+/tareas")) return true;
        if ("POST".equals(method) && path.matches("/api/refacciones/\\d+/(movimientos|reservas)")) return true;
        if ("PATCH".equals(method) && (path.matches("/api/solicitudes-correccion/\\d+/decision")
                || path.matches("/api/movimientos/traslados/\\d+/decision")
                || path.matches("/api/ordenes-trabajo/\\d+/detalle"))) {
            return true;
        }
        if ("PATCH".equals(method) && path.matches("/api/proyectos/tareas/\\d+")) return true;
        if ("PUT".equals(method) && path.matches("/api/proyectos/tareas/\\d+/dependencias")) return true;
        if ("PUT".equals(method) && path.matches("/api/refacciones/\\d+/politica")) return true;
        if ("PATCH".equals(method) && path.matches("/api/refacciones/reservas/\\d+/(consumo|liberar)")) return true;
        return false;
    }

    static boolean isAllowedForTerminal(HttpServletRequest request) {
        String path = request.getServletPath();
        String method = request.getMethod();
        if ("GET".equals(method)) {
            if (Set.of("/api/discos", "/api/discos/ubicaciones", "/api/discos/identificadores/resolver",
                    "/api/unidades", "/api/terminales", "/api/terminales/opciones", "/api/grabadores",
                    "/api/grabadores/opciones", "/api/bandejas", "/api/operaciones-diarias",
                    "/api/inspecciones-fisicas", "/api/solicitudes-correccion", "/api/incidencias",
                    "/api/ordenes-trabajo", "/api/revisiones", "/api/intervenciones", "/api/movimientos",
                    "/api/entregas-turno",
                    "/api/proyectos", "/api/comentarios", "/api/comentarios/notificaciones",
                    "/api/auditoria", "/api/preferencias", "/api/inventario/resumen",
                    "/api/mantenimiento-preventivo/analisis", "/api/mantenimiento-preventivo/politica",
                    "/api/sla/politicas", "/api/sla/escalamientos",
                    "/api/jornadas/mi-dia", "/api/jornadas/equipo",
                    "/api/capturas-qr/atenciones", "/api/metadatos-grabacion",
                    "/api/recepciones-discos",
                    "/api/usuarios", "/api/usuarios/roles-disponibles", "/api/evidencias", "/api/solicitudes",
                    "/api/reemplazos",
                    "/api/notificaciones/operativas", "/api/reportes/inventario-semanal",
                    "/api/reportes/operaciones-semanales/contenido", "/api/refacciones",
                    "/api/refacciones/reservas").contains(path)
                    || Set.of("/api/movimientos/traslados", "/api/movimientos/traslados/terminales-destino").contains(path)
                    || path.matches("/api/refacciones/\\d+/movimientos")
                    || path.matches("/api/reportes/inventario-semanal/\\d+/contenido")) {
                return true;
            }
            return (path.startsWith("/api/catalogos/") && path.endsWith("/opciones"))
                    || path.matches("/api/(discos|terminales|grabadores|bandejas)/\\d+")
                    || path.matches("/api/proyectos/\\d+/(tareas|ordenes-trabajo)")
                    || path.matches("/api/solicitudes/\\d+")
                    || path.matches("/api/terminales/\\d+/(perfil|logo)")
                    || path.equals("/api/terminales/solicitudes")
                    || path.matches("/api/terminales/solicitudes/\\d+/logo")
                    || path.matches("/api/discos/\\d+/eventos")
                    || path.matches("/api/evidencias/\\d+/contenido");
        }
        if ("POST".equals(method)) {
            if (Set.of("/api/discos", "/api/unidades/captura", "/api/inventario/reservas").contains(path)) {
                return true;
            }
            return Set.of("/api/auth/logout", "/api/auth/change-password", "/api/operaciones-diarias", "/api/solicitudes", "/api/inspecciones-fisicas",
                    "/api/solicitudes-correccion", "/api/incidencias", "/api/ordenes-trabajo",
                    "/api/revisiones", "/api/intervenciones", "/api/movimientos", "/api/entregas-turno", "/api/evidencias",
                    "/api/refacciones", "/api/comentarios", "/api/proyectos",
                    "/api/usuarios", "/api/terminales/solicitudes", "/api/movimientos/traslados",
                    "/api/jornadas/iniciar", "/api/jornadas/finalizar").contains(path)
                    || path.matches("/api/refacciones/\\d+/(movimientos|reservas)")
                    || path.matches("/api/proyectos/\\d+/tareas")
                    || path.matches("/api/entregas-turno/\\d+/recibir")
                    || path.matches("/api/terminales/solicitudes/\\d+/(aprobar|rechazar)");
        }
        if ("PATCH".equals(method)) {
            return path.matches("/api/notificaciones/operativas/\\d+/leida")
                || path.matches("/api/proyectos/tareas/\\d+")
                || path.matches("/api/terminales/\\d+/region")
                || path.matches("/api/inventario/reservas/\\d+/liberar")
                || path.matches("/api/refacciones/\\d+/(politica|movimientos)")
                || path.matches("/api/refacciones/reservas/\\d+/(consumo|liberar)")
                || path.matches("/api/discos/\\d+/(programacion|ciclo-vida)")
                || path.matches("/api/solicitudes-correccion/\\d+/decision")
                || path.matches("/api/movimientos/traslados/\\d+/decision")
                    || path.matches("/api/incidencias/\\d+/(estado|sla|analisis)")
                    || path.matches("/api/ordenes-trabajo/\\d+/(estado|detalle)")
                    || path.matches("/api/intervenciones/\\d+/estado");
        }
        if ("PUT".equals(method)) return path.matches("/api/discos/\\d+")
                || path.matches("/api/proyectos/tareas/\\d+/dependencias");
        return false;
    }

    private static final class SpaCsrfTokenRequestHandler implements CsrfTokenRequestHandler {
        private final CsrfTokenRequestHandler plain = new CsrfTokenRequestAttributeHandler();
        private final CsrfTokenRequestHandler xor = new XorCsrfTokenRequestAttributeHandler();

        @Override
        public void handle(HttpServletRequest request, HttpServletResponse response, Supplier<CsrfToken> csrfToken) {
            xor.handle(request, response, csrfToken);
            csrfToken.get();
        }

        @Override
        public String resolveCsrfTokenValue(HttpServletRequest request, CsrfToken csrfToken) {
            String headerValue = request.getHeader(csrfToken.getHeaderName());
            return StringUtils.hasText(headerValue)
                    ? plain.resolveCsrfTokenValue(request, csrfToken)
                    : xor.resolveCsrfTokenValue(request, csrfToken);
        }
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    AuthenticationManager authenticationManager(AuthenticationConfiguration configuration) throws Exception {
        return configuration.getAuthenticationManager();
    }

    @Bean
    SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(List.of("http://localhost:5173", "http://127.0.0.1:5173"));
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(List.of("Content-Type", "Accept", "X-XSRF-TOKEN", "X-Requested-With"));
        configuration.setAllowCredentials(true);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", configuration);
        return source;
    }
}
