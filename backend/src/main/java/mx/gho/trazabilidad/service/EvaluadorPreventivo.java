package mx.gho.trazabilidad.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import org.springframework.stereotype.Component;

@Component
public class EvaluadorPreventivo {

    public record LecturaDisco(
            double temperaturaC,
            int sectoresDanados,
            long horasUso,
            boolean smartCritico
    ) { }

    public record Umbrales(
            double temperaturaMaximaC,
            int sectoresDanadosDesde,
            long horasUsoDesde
    ) {
        public Umbrales {
            if (temperaturaMaximaC <= 0 || sectoresDanadosDesde < 1 || horasUsoDesde < 1) {
                throw new IllegalArgumentException("Los umbrales deben ser positivos");
            }
        }
    }

    public List<String> evaluar(LecturaDisco lectura, Umbrales umbrales) {
        Objects.requireNonNull(lectura);
        List<String> alertas = new ArrayList<>();

        if (lectura.smartCritico()) {
            alertas.add("SMART critico");
        }
        if (umbrales != null) {
            if (lectura.sectoresDanados() >= umbrales.sectoresDanadosDesde()) {
                alertas.add("Sectores dañados");
            }
            if (lectura.temperaturaC() >= umbrales.temperaturaMaximaC()) {
                alertas.add("Temperatura elevada");
            }
            if (lectura.horasUso() >= umbrales.horasUsoDesde()) {
                alertas.add("Horas de uso excedidas");
            }
        }

        return List.copyOf(alertas);
    }
}
