package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.RecepcionDisco;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;

public record RecepcionDiscoResponse(
		Long id,
		Long discoId,
		String discoClave,
		String terminal,
		String recibidoPor,
		String condicionLlegada,
		String estado,
		LocalDateTime fechaRecepcion,
		LocalDateTime fechaSalida,
		String notaSalida,
		List<String> checklist
) {
	public static RecepcionDiscoResponse from(RecepcionDisco receipt) {
		return new RecepcionDiscoResponse(receipt.getId(), receipt.getDisco().getId(), receipt.getDisco().getClave(),
				receipt.getTerminal(), receipt.getRecibidoPor(), receipt.getCondicionLlegada(), receipt.getEstado(),
				receipt.getFechaRecepcion(), receipt.getFechaSalida(), receipt.getNotaSalida(),
				receipt.getChecklist() == null || receipt.getChecklist().isBlank() ? List.of()
						: Arrays.stream(receipt.getChecklist().split(",")).toList());
	}
}
