package mx.gho.trazabilidad.controller;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.setup.MockMvcBuilders.standaloneSetup;

class SpaPageControllerTests {
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = standaloneSetup(new SpaPageController()).build();
    }

    @Test
    void forwardsClientRoutesToTheSpaEntryPoint() throws Exception {
        mockMvc.perform(get("/reportes/semanales"))
                .andExpect(status().isOk())
                .andExpect(forwardedUrl("/index.html"));
    }

    @Test
    void doesNotTurnApiOrAssetPathsIntoSpaPages() throws Exception {
        mockMvc.perform(get("/api/unknown"))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/assets/app.js"))
                .andExpect(status().isNotFound());
    }
}
