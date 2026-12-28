package mx.gho.trazabilidad.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;

@Component
@Profile("!test")
public class UserDirectorySchemaInitializer implements ApplicationRunner {

    private static final Logger logger = LoggerFactory.getLogger(UserDirectorySchemaInitializer.class);

    private final JdbcTemplate jdbcTemplate;
    private final DataSource dataSource;

    public UserDirectorySchemaInitializer(JdbcTemplate jdbcTemplate, DataSource dataSource) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataSource = dataSource;
    }

    @Override
    public void run(ApplicationArguments args) {
        final String databaseProductName;
        try (Connection connection = dataSource.getConnection()) {
            databaseProductName = connection.getMetaData().getDatabaseProductName();
        } catch (Exception exception) {
            logger.warn("No fue posible identificar el motor de base de datos; se omitió la migración del directorio.", exception);
            return;
        }

        if (!"PostgreSQL".equalsIgnoreCase(databaseProductName)) {
            logger.debug("La migración automática del directorio solo aplica a PostgreSQL; motor actual: {}", databaseProductName);
            return;
        }

        Boolean usersTableExists = jdbcTemplate.queryForObject(
                "SELECT to_regclass('usuarios') IS NOT NULL",
                Boolean.class);

        if (!Boolean.TRUE.equals(usersTableExists)) {
            logger.warn("No se encontró la tabla usuarios durante el arranque; se omitió la migración del directorio.");
            return;
        }

        jdbcTemplate.execute(
                "ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS debe_cambiar_password BOOLEAN NOT NULL DEFAULT FALSE");
        logger.info("Se verificó la columna usuarios.debe_cambiar_password.");
    }
}
