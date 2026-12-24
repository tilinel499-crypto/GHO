package mx.gho.trazabilidad.config;

import mx.gho.trazabilidad.entity.Rol;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.RolRepository;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import mx.gho.trazabilidad.serviceImpl.TerminalDefaultService;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.filter.OncePerRequestFilter;

import java.util.List;
import java.util.Map;
import java.util.ArrayList;

@Configuration
@EnableMethodSecurity
@Profile("test")
public class TestApiSecurityConfig {
    @Bean
    PasswordEncoder testPasswordEncoder() { return new BCryptPasswordEncoder(); }

    @Bean
    AuthenticationManager testAuthenticationManager(AuthenticationConfiguration configuration) throws Exception {
        return configuration.getAuthenticationManager();
    }

    @Bean
    SecurityContextRepository testSecurityContextRepository() { return new HttpSessionSecurityContextRepository(); }

    @Bean
        SecurityFilterChain testSecurity(HttpSecurity http, UsuarioRepository usuarioRepository,
                RolRepository rolRepository, TerminalRepository terminalRepository,
                TerminalDefaultService terminalDefaultService) throws Exception {
        return http.csrf(csrf -> csrf.disable())
                .authorizeHttpRequests(authorize -> authorize.anyRequest().permitAll())
                .addFilterBefore(new OncePerRequestFilter() {
                    @Override
                    protected void doFilterInternal(jakarta.servlet.http.HttpServletRequest request,
                            jakarta.servlet.http.HttpServletResponse response,
                            jakarta.servlet.FilterChain filterChain) throws jakarta.servlet.ServletException,
                            java.io.IOException {
                        if (!request.getRequestURI().startsWith("/api/auth/")) {
                            String requestedRole = request.getHeader("X-Test-Role");
                            String role = requestedRole == null ? null : Map.of(
                                    "Administrador", "ROLE_Administrador",
                                    "Supervisor", "ROLE_Supervisor",
                                    "Tecnico", "ROLE_Tecnico",
                                    "Consulta", "ROLE_Consulta",
                                    "Coordinador", "ROLE_Coordinador",
                                    "Auxiliar", "ROLE_Auxiliar",
                                    "Jefe", "ROLE_Jefe",
                                    "Gerente", "ROLE_Gerente"
                            ).get(requestedRole);
                            if (role == null) role = "ROLE_Administrador";
                            List<SimpleGrantedAuthority> authorities = new ArrayList<>();
                            authorities.add(new SimpleGrantedAuthority(role));
                            if ("Jefe".equals(requestedRole)) {
                                authorities.add(new SimpleGrantedAuthority("ROLE_Supervisor"));
                                authorities.add(new SimpleGrantedAuthority("ROLE_Tecnico"));
                            } else if ("Coordinador".equals(requestedRole)) {
                                authorities.add(new SimpleGrantedAuthority("ROLE_Tecnico"));
                            } else if ("Gerente".equals(requestedRole)) {
                                authorities.add(new SimpleGrantedAuthority("ROLE_Supervisor"));
                                authorities.add(new SimpleGrantedAuthority("ROLE_Tecnico"));
                                authorities.add(new SimpleGrantedAuthority("ROLE_Consulta"));
                            }
                            String username = request.getHeader("X-Test-User");
                            if (username == null || username.isBlank()) username = "test";
                            if (!"ROLE_Administrador".equals(role)) {
                                String roleName = role.substring("ROLE_".length());
                                String testUsername = username;
                                Rol accountRole = rolRepository.findByNombre(roleName).orElseGet(() -> {
                                    Rol createdRole = new Rol();
                                    createdRole.setNombre(roleName);
                                    return rolRepository.save(createdRole);
                                });
                                Usuario account = usuarioRepository.findByUsername(testUsername).orElseGet(() -> {
                                    Usuario createdUser = new Usuario();
                                    createdUser.setUsername(testUsername);
                                    createdUser.setNombre(testUsername);
                                    createdUser.setPassword("test-only-password");
                                    createdUser.setActivo(true);
                                    createdUser.setFechaCreacion(java.time.LocalDateTime.now());
                                    return createdUser;
                                });
                                account.setRol(accountRole);
                                String requestedTerminal = request.getHeader("X-Test-Terminal");
                                Terminal terminal = requestedTerminal != null && !requestedTerminal.isBlank()
                                    ? terminalRepository.findFirstByNombreIgnoreCaseOrderByIdAsc(requestedTerminal)
                                        .orElseGet(() -> createTestTerminal(requestedTerminal, terminalRepository))
                                    : account.getTerminal() == null
                                        ? terminalDefaultService.requireDefaultTerminal()
                                        : account.getTerminal();
                                account.setTerminal(terminal);
                                usuarioRepository.saveAndFlush(account);
                            }
                            SecurityContextHolder.getContext().setAuthentication(
                                    new UsernamePasswordAuthenticationToken(username,
                                            null, authorities));
                        }
                        filterChain.doFilter(request, response);
                    }
                }, AnonymousAuthenticationFilter.class)
                .build();
    }

    private static Terminal createTestTerminal(String name, TerminalRepository terminalRepository) {
        Terminal terminal = new Terminal();
        terminal.setNombre(name);
        terminal.setUbicacion(name);
        terminal.setEstado("Activa");
        terminal.setActivo(true);
        terminal.setFechaCreacion(java.time.LocalDateTime.now());
        return terminalRepository.saveAndFlush(terminal);
    }
}