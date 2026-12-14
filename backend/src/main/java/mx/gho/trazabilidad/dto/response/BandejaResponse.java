package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.AsignacionDiscoActual;
import mx.gho.trazabilidad.entity.Bandeja;

public record BandejaResponse(
        Long id,
        String codigoQr,
        String posicion,
        Long grabadorId,
        Long unidadId,
        String unidad,
        Long terminalId,
        String terminalCodigo,
        Long discoId,
        String discoClave,
        boolean activa
) {
    public static BandejaResponse from(Bandeja bandeja) {
        var grabador = bandeja.getGrabador();
        var unidad = grabador.getUnidad();
        var terminal = grabador.getTerminal() == null && unidad != null
                ? unidad.getTerminal()
                : grabador.getTerminal();
        AsignacionDiscoActual asignacion = bandeja.getAsignacionActual();

        return new BandejaResponse(
                bandeja.getId(),
                bandeja.getCodigoQr(),
                bandeja.getPosicion(),
                grabador.getId(),
                unidad == null ? null : unidad.getId(),
                unidad == null ? null : unidad.getClave(),
                terminal == null ? null : terminal.getId(),
                terminal == null ? null : terminal.getCodigo(),
                asignacion == null ? null : asignacion.getDisco().getId(),
                asignacion == null ? null : asignacion.getDisco().getClave(),
                bandeja.isActiva()
        );
    }
}
