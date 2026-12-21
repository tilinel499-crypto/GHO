package com.gho.trazabilidad;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RespaldosApiIntegrationTests {
    @Autowired
    private MockMvc mockMvc;

    @Test
        void backupCenterIsRestrictedToNationalAdministrator() throws Exception {
                mockMvc.perform(get("/api/respaldos/estado").header("X-Test-Role", "Supervisor"))
                                .andExpect(status().isForbidden());

                mockMvc.perform(get("/api/respaldos/estado").header("X-Test-Role", "Administrador"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.configurado").value(false));
    }

    @Test
        void backupHistoryIsReadableOnlyByNationalAdministrator() throws Exception {
                mockMvc.perform(get("/api/respaldos").header("X-Test-Role", "Supervisor"))
                                .andExpect(status().isForbidden());

                mockMvc.perform(get("/api/respaldos").header("X-Test-Role", "Administrador"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/respaldos").header("X-Test-Role", "Tecnico"))
                .andExpect(status().isForbidden());
    }

    @Test
    void backupCreationRequiresAdminAndPostgresConfiguration() throws Exception {
        mockMvc.perform(post("/api/respaldos").header("X-Test-Role", "Supervisor"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/respaldos").header("X-Test-Role", "Administrador"))
                .andExpect(status().isServiceUnavailable());
    }

    @Test
    void verifyAndRestoreTestEndpointsRejectUnknownBackupIds() throws Exception {
        mockMvc.perform(post("/api/respaldos/999999/verificar")
                        .header("X-Test-Role", "Administrador"))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/respaldos/999999/pruebas-restauracion")
                        .header("X-Test-Role", "Administrador")
                        .contentType("application/json")
                        .content("""
                                {"destino":"hdo_restore_test","resultado":"EXITOSA","evidencia":"Prueba externa de restauración completada con verificación de tablas."}
                                """))
                .andExpect(status().isNotFound());
    }
}
