import type { SmartStatus } from "../context/OperationsContext";
import type { PreventivePolicy } from "../services/api";

export interface ReviewMeasurements {
  temperaturaC: number;
  sectoresDanados: number;
  horasUso: number;
  smart: SmartStatus;
}

export function buildReadingWarnings(
  previous: ReviewMeasurements,
  current: ReviewMeasurements,
  policy: PreventivePolicy | null,
) {
  const warnings: string[] = [];
  if (current.sectoresDanados > previous.sectoresDanados) {
    warnings.push(`Los sectores dañados aumentaron de ${previous.sectoresDanados} a ${current.sectoresDanados}.`);
  }
  if (current.horasUso < previous.horasUso) {
    warnings.push(`Las horas de uso disminuyeron de ${previous.horasUso} a ${current.horasUso}; verifica la lectura.`);
  }
  if (policy?.activo) {
    if (policy.temperaturaMaximaC !== null && current.temperaturaC >= policy.temperaturaMaximaC) {
      warnings.push(`La temperatura alcanzó el umbral configurado de ${policy.temperaturaMaximaC} °C.`);
    }
    if (policy.sectoresDanadosDesde !== null && current.sectoresDanados >= policy.sectoresDanadosDesde) {
      warnings.push(`Los sectores dañados alcanzaron el umbral configurado de ${policy.sectoresDanadosDesde}.`);
    }
    if (policy.horasUsoDesde !== null && current.horasUso >= policy.horasUsoDesde) {
      warnings.push(`Las horas de uso alcanzaron el umbral configurado de ${policy.horasUsoDesde.toLocaleString("es-MX")}.`);
    }
  }
  if (current.smart === "Advertencia" || current.smart === "Critico") {
    warnings.push(`SMART está en estado ${current.smart}; clasifica la revisión con hallazgos y justifica la evaluación.`);
  }
  return warnings;
}
