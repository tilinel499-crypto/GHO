package com.gho.trazabilidad;

import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class TerminalApiIntegrationTests {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TerminalRepository terminalRepository;

    @Autowired
    private UnidadRepository unidadRepository;

    @Test
    void terminalEndpointsReturnFiniteResponsesWhenUnitsAreAssociated() throws Exception {
        String terminalName = "Terminal API " + System.nanoTime();
        Terminal terminal = new Terminal();
        terminal.setNombre(terminalName);
        terminal.setEstado("Activa");
        terminal.setActivo(true);
        terminal.setFechaCreacion(LocalDateTime.now());
        terminal = terminalRepository.saveAndFlush(terminal);

        Unidad unit = new Unidad();
        unit.setClave("API-" + System.nanoTime());
        unit.setNombre("Unidad API");
        unit.setEstado("ACTIVA");
        unit.setActivo(true);
        unit.setFechaCreacion(LocalDateTime.now());
        unit.setTerminal(terminal);
        unidadRepository.saveAndFlush(unit);

        mockMvc.perform(get("/api/terminales").param("estado", "Activa"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].nombre", hasItem(terminalName)))
                .andExpect(content().string(not(org.hamcrest.Matchers.containsString("\"unidades\""))));

        mockMvc.perform(get("/api/terminales/{id}", terminal.getId()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nombre").value(terminalName))
                .andExpect(content().string(not(org.hamcrest.Matchers.containsString("\"unidades\""))));
    }
}
