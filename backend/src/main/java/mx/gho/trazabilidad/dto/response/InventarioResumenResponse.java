package mx.gho.trazabilidad.dto.response;

import java.util.List;

public record InventarioResumenResponse(
		int total,
		int disponibles,
		int asignados,
		int enRevision,
		int danados,
		int enReparacion,
		int reservados,
		int dadosDeBaja,
		List<UbicacionStock> ubicaciones,
		List<Reserva> reservas
) {
	public record UbicacionStock(
			String ubicacion,
			int total,
			int disponibles,
			int asignados,
			int enRevision,
			int danados,
			int enReparacion,
			int reservados,
			int dadosDeBaja,
			int stockMinimo,
			int stockMaximo,
			int puntoReorden,
			boolean bajoMinimo,
			boolean requiereReorden
	) { }

	public record Reserva(
			Long id,
			Long discoId,
			String clave,
			String ubicacion,
			String destino,
			String responsable,
			String motivo,
			String estado,
			java.time.LocalDateTime fechaReserva,
			java.time.LocalDate fechaVencimiento
	) { }
}
