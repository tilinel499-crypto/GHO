package mx.gho.trazabilidad.service;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class EvaluadorPreventivoTest {

    @Test
    void debeGenerarAlertaCuandoTemperaturaEsIgualAlLimite() {
        EvaluadorPreventivo evaluador = new EvaluadorPreventivo();

        var lectura = new EvaluadorPreventivo.LecturaDisco(60.0, 0, 1000, false);
        var umbrales = new EvaluadorPreventivo.Umbrales(60.0, 10, 5000);
        List<String> alertas = evaluador.evaluar(lectura, umbrales);

        assertEquals(List.of("Temperatura elevada"), alertas);
    }

    @Test
    void noDebeGenerarAlertasCuandoTodoEstaDentroDelosLimites() {
        EvaluadorPreventivo evaluador = new EvaluadorPreventivo();
        var lectura = new EvaluadorPreventivo.LecturaDisco(35.0, 0, 1000, false);
        var umbrales = new EvaluadorPreventivo.Umbrales(60.0, 10, 5000);
        List<String> alertas = evaluador.evaluar(lectura, umbrales);

        assertTrue(alertas.isEmpty());
    }

    @Test
    void noAplicaUmbralesNumericosSiLaPoliticaNoEstaConfigurada() {
        EvaluadorPreventivo evaluador = new EvaluadorPreventivo();
        var lectura = new EvaluadorPreventivo.LecturaDisco(60.0, 10, 20000, false);

        assertTrue(evaluador.evaluar(lectura, null).isEmpty());
    }

    @Test
    void conservaAlertaSmartCriticoAunqueNoHayaPoliticaActiva() {
        EvaluadorPreventivo evaluador = new EvaluadorPreventivo();
        var lectura = new EvaluadorPreventivo.LecturaDisco(35.0, 0, 1000, true);

        assertEquals(List.of("SMART critico"), evaluador.evaluar(lectura, null));
    }
}
