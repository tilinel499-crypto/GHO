package com.gho.trazabilidad;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class RefaccionesApiIntegrationTests {
    @Autowired
    private MockMvc mockMvc;

    @Test
    void tracksStockReservationsPartialConsumptionAndReleaseAgainstAnOrder() throws Exception {
        String suffix = Long.toString(System.nanoTime());
        MvcResult partResult = mockMvc.perform(post("/api/refacciones")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"codigo":"REF-%s","nombre":"Fuente de cámara","categoria":"Energía","terminal":"Atlacomulco","unidadMedida":"pieza","proveedor":"Proveedor local","stockInicial":8,"stockMinimo":2,"puntoReorden":4,"stockMaximo":10,"motivo":"Alta inicial con conteo físico"}
                                """.formatted(suffix)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.stockDisponible").value(8))
                .andExpect(jsonPath("$.estadoStock").value("NORMAL"))
                .andReturn();
        long partId = ((Number) JsonPath.read(partResult.getResponse().getContentAsString(), "$.id")).longValue();

        MvcResult orderResult = mockMvc.perform(post("/api/ordenes-trabajo")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"titulo":"Mantenimiento de prueba %s","activo":"CAM-%s","terminal":"Atlacomulco","responsable":"tecnico-prueba","prioridad":"Media","fecha":"%s","vencimiento":"%s"}
                                """.formatted(suffix, suffix, LocalDate.now(), LocalDate.now().plusDays(2))))
                .andExpect(status().isCreated())
                .andReturn();
        long orderId = ((Number) JsonPath.read(orderResult.getResponse().getContentAsString(), "$.id")).longValue();

        MvcResult reservationResult = mockMvc.perform(post("/api/refacciones/{id}/reservas", partId)
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"ordenTrabajoId":%d,"cantidad":5,"motivo":"Material requerido para la orden"}
                                """.formatted(orderId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.cantidadPendiente").value(5))
                .andReturn();
        long reservationId = ((Number) JsonPath.read(
                reservationResult.getResponse().getContentAsString(), "$.id")).longValue();

        mockMvc.perform(patch("/api/ordenes-trabajo/{id}/estado", orderId)
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"Finalizada","responsable":"tecnico-prueba","nota":"Material reservado pendiente de consumo","resultado":"Volvió a operación"}
                                """))
                .andExpect(status().isConflict());

        mockMvc.perform(patch("/api/refacciones/reservas/{id}/consumo", reservationId)
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"cantidad":2,"motivo":"Dos piezas instaladas"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("PARCIAL"))
                .andExpect(jsonPath("$.cantidadConsumida").value(2))
                .andExpect(jsonPath("$.cantidadPendiente").value(3));

        mockMvc.perform(patch("/api/refacciones/reservas/{id}/liberar", reservationId)
                        .header("X-Test-Role", "Administrador"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("LIBERADA"))
                .andExpect(jsonPath("$.cantidadPendiente").value(0));

        MvcResult listResult = mockMvc.perform(get("/api/refacciones").header("X-Test-Role", "Administrador"))
                .andExpect(status().isOk())
                .andReturn();
        List<?> matchingParts = JsonPath.read(listResult.getResponse().getContentAsString(),
                "$[?(@.id == " + partId + ")]");
        assertEquals(1, matchingParts.size());
        Map<?, ?> matchingPart = (Map<?, ?>) matchingParts.get(0);
        assertEquals(6, ((Number) matchingPart.get("stockActual")).intValue());
        assertEquals(6, ((Number) matchingPart.get("stockDisponible")).intValue());

        mockMvc.perform(get("/api/refacciones/{id}/movimientos", partId)
                        .header("X-Test-Role", "Administrador"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(4))
                .andExpect(jsonPath("$[0].tipo").value("LIBERACION"));
    }

    @Test
    void rejectsInvalidThresholdsAndStockMovesThatWouldConsumeReservedQuantity() throws Exception {
        mockMvc.perform(post("/api/refacciones")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"codigo":"REF-INVALID","nombre":"Relevador","categoria":"Control","terminal":"Atlacomulco","stockInicial":1,"stockMinimo":5,"puntoReorden":4,"stockMaximo":8,"motivo":"Alta de prueba"}
                                """))
                .andExpect(status().isBadRequest());

        String suffix = Long.toString(System.nanoTime());
        MvcResult partResult = mockMvc.perform(post("/api/refacciones")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"codigo":"REF-RES-%s","nombre":"Relevador","categoria":"Control","terminal":"Atlacomulco","stockInicial":2,"stockMinimo":0,"puntoReorden":1,"stockMaximo":3,"motivo":"Alta de prueba"}
                                """.formatted(suffix)))
                .andExpect(status().isOk())
                .andReturn();
        long partId = ((Number) JsonPath.read(partResult.getResponse().getContentAsString(), "$.id")).longValue();
        MvcResult orderResult = mockMvc.perform(post("/api/ordenes-trabajo")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"titulo":"Reserva de prueba %s","activo":"ACT-%s","terminal":"Atlacomulco","responsable":"tecnico-prueba","prioridad":"Media","fecha":"%s"}
                                """.formatted(suffix, suffix, LocalDate.now())))
                .andExpect(status().isCreated())
                .andReturn();
        long orderId = ((Number) JsonPath.read(orderResult.getResponse().getContentAsString(), "$.id")).longValue();
        mockMvc.perform(post("/api/refacciones/{id}/reservas", partId)
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"ordenTrabajoId":%d,"cantidad":2,"motivo":"Reservar para la orden"}
                                """.formatted(orderId)))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/refacciones/{id}/movimientos", partId)
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tipo":"SALIDA","cantidad":1,"motivo":"No debe tocar existencias reservadas"}
                                """))
                .andExpect(status().isConflict());
    }
}
