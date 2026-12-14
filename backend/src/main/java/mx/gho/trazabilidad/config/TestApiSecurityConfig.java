package mx.gho.trazabilidad.config;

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
    SecurityFilterChain testSecurity(HttpSecurity http) throws Exception {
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
                            if (role == null) role = "ROLE_Supervisor";
                            List<SimpleGrantedAuthority> authorities = new ArrayList<>();
                            authorities.add(new SimpleGrantedAuthority(role));
                            if ("Jefe".equals(requestedRole)) {
                                authorities.add(new SimpleGrantedAuthority("ROLE_Supervisor"));
                                authorities.add(new SimpleGrantedAuthority("ROLE_Tecnico"));
                            } else if ("Coordinador".equals(requestedRole)) {
                                authorities.add(new SimpleGrantedAuthority("ROLE_Tecnico"));
                            } else if ("Gerente".equals(requestedRole)) {
                                authorities.add(new SimpleGrantedAuthority("ROLE_Consulta"));
                            }
                            String username = request.getHeader("X-Test-User");
                            if (username == null || username.isBlank()) username = "test";
                            SecurityContextHolder.getContext().setAuthentication(
                                    new UsernamePasswordAuthenticationToken(username,
                                            null, authorities));
                        }
                        filterChain.doFilter(request, response);
                    }
                }, AnonymousAuthenticationFilter.class)
                .build();
    }
}