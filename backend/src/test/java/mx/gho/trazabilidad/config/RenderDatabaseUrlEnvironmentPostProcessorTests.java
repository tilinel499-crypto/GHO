package mx.gho.trazabilidad.config;

import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.StandardEnvironment;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class RenderDatabaseUrlEnvironmentPostProcessorTests {
    @Test
    void convertsRenderConnectionUrlToJdbcProperties() {
        StandardEnvironment environment = new StandardEnvironment();
        environment.getPropertySources().addFirst(new MapPropertySource("test", Map.of(
                "DATABASE_URL", "postgresql://gho_user:p%40ss%2Bword@db.example:5433/gho_staging?sslmode=require"
        )));

        new RenderDatabaseUrlEnvironmentPostProcessor().postProcessEnvironment(environment, new SpringApplication());

        assertEquals("jdbc:postgresql://db.example:5433/gho_staging?sslmode=require",
                environment.getProperty("spring.datasource.url"));
        assertEquals("gho_user", environment.getProperty("spring.datasource.username"));
        assertEquals("p@ss+word", environment.getProperty("spring.datasource.password"));
    }

    @Test
    void leavesAnExplicitJdbcUrlInControl() {
        StandardEnvironment environment = new StandardEnvironment();
        environment.getPropertySources().addFirst(new MapPropertySource("test", Map.of(
                "DATABASE_URL", "postgresql://render:secret@db.example:5432/gho_staging",
                "DB_URL", "jdbc:postgresql://localhost:5432/gho_pruebas"
        )));

        new RenderDatabaseUrlEnvironmentPostProcessor().postProcessEnvironment(environment, new SpringApplication());

        assertEquals("jdbc:postgresql://localhost:5432/gho_pruebas", environment.getProperty("DB_URL"));
        assertNull(environment.getProperty("spring.datasource.url"));
    }
}
