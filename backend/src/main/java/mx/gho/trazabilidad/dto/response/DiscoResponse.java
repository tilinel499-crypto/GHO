package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.Disco;

public record DiscoResponse(
		Long id,
		String clave,
		String marca,
		String modelo,
		Integer capacidadGb,
		String tipoDisco,
		String numeroSerie,
		String unidad,
		String terminal,
		String terminalPropietaria,
		String edificio,
		String cuarto,
		String rack,
		String dvr,
		String bahia,
		Long grabadorId,
		java.time.LocalDate fechaCompra,
		java.time.LocalDate fechaInstalacion,
		java.time.LocalDate fechaGarantia,
		Integer vidaUtilAnios,
		java.time.LocalDate fechaRetiro,
		String motivoRetiro,
		String estado,
		boolean activo,
		Integer temperaturaC,
		Long horasUso,
		String smart,
		Integer sectoresDanados,
		java.time.LocalDate ultimaRevision,
		java.time.LocalDate proximaRevision,
		Integer periodoRevisionDias,
		String responsableRevision,
		String resultadoRevision,
		String proveedor,
		String factura,
		java.math.BigDecimal costoCompra,
		String observaciones,
		String etapaCicloVida,
		java.time.LocalDateTime fechaInicioEtapa,
		Long discoSustitutoId,
		String ubicacionResguardo
) {
	public static DiscoResponse from(Disco disco) {
		String lifecycleStage = disco.getEtapaCicloVida();
		if (lifecycleStage == null) {
			if ("Retirado".equalsIgnoreCase(disco.getEstado()) || "Destruido".equalsIgnoreCase(disco.getEstado())) {
				lifecycleStage = "Retirado";
			} else if (disco.getUnidadClave() != null || disco.getTerminalNombre() != null) {
				lifecycleStage = "Asignado";
			} else {
				lifecycleStage = "Disponible";
			}
		}
		return new DiscoResponse(
				disco.getId(), disco.getClave(), disco.getMarca(), disco.getModelo(), disco.getCapacidadGb(),
				disco.getTipoDisco(),
				disco.getNumeroSerie(), disco.getUnidadClave(), disco.getTerminalNombre(),
				disco.getTerminalPropietaria(), disco.getEdificio(), disco.getCuarto(), disco.getRack(), disco.getGrabador(), disco.getBahia(),
				disco.getGrabadorActual() == null ? null : disco.getGrabadorActual().getId(),
				disco.getFechaCompra(), disco.getFechaInstalacion(), disco.getFechaGarantia(), disco.getVidaUtilAnios(),
				disco.getFechaRetiro(), disco.getMotivoRetiro(), disco.getEstado(), disco.isActivo(), disco.getTemperaturaC(),
				disco.getHorasUso(), disco.getEstadoSmart(), disco.getSectoresDanados(), disco.getFechaUltimaRevision(),
				disco.getFechaProximaRevision(), disco.getPeriodoRevisionDias(), disco.getResponsableRevision(), disco.getResultadoRevision(),
				disco.getProveedor(), disco.getFactura(), disco.getCostoCompra(), disco.getObservaciones(),
				lifecycleStage, disco.getFechaInicioEtapa(), disco.getDiscoSustitutoId(), disco.getUbicacionResguardo());
	}

}
