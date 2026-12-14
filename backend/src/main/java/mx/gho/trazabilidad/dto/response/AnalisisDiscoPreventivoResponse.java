package mx.gho.trazabilidad.dto.response;

import java.time.LocalDate;
import java.util.List;

public record AnalisisDiscoPreventivoResponse(
        Long discoId,
        String clave,
        String terminal,
        String estado,
        Integer temperaturaC,
        Integer sectoresDanados,
        Long horasUso,
        String smart,
        LocalDate proximaRevision,
        String nivel,
        List<String> alertas,
        List<String> tendencias,
        boolean tendenciaDisponible,
        boolean tendenciaAdversa,
        String recomendacion
) { }
