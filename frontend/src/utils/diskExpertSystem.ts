import type { DiskRecord, SmartStatus } from "../context/OperationsContext";

export interface DiagnosticInput {
  temperaturaC: number;
  sectoresDanados: number;
  horasUso: number;
  smart: SmartStatus;
  edadAnios: number;
  incidencias: number;
}

export interface Diagnosis {
  severity: "critico" | "alto" | "atencion" | "normal";
  title: string;
  findings: string[];
  actions: string[];
  horizonDays: number | null;
}

export const technicalKnowledge = [
  {
    code: "SMART 05 · Sectores reasignados",
    cause: "El firmware reasigno sectores del medio por errores de lectura o escritura.",
    actions: ["Respaldar las grabaciones que deban preservarse.", "Registrar el contador SMART y compararlo en la siguiente revision.", "Programar reemplazo si el contador aumenta o afecta la retencion."],
  },
  {
    code: "Temperatura superior a 50 °C",
    cause: "Puede deberse a ventilacion insuficiente, ventilador defectuoso, polvo o carga termica alta del grabador.",
    actions: ["Verificar flujo de aire y filtros del rack.", "Inspeccionar ventiladores y limpiar el equipo conforme al procedimiento local.", "Tomar otra medicion despues de estabilizar la ventilacion."],
  },
  {
    code: "SMART · Advertencia o critico",
    cause: "El autodiagnostico reporta atributos fuera del umbral del fabricante; no identifica por si solo una pieza exacta.",
    actions: ["Guardar captura del reporte SMART completo.", "Evitar pruebas destructivas si las grabaciones son evidencia.", "Escalar a revision y respaldar antes de sustituir."],
  },
  {
    code: "Horas de encendido elevadas",
    cause: "El componente tiene uso continuo intensivo; las horas no determinan por si solas que exista una falla.",
    actions: ["Comparar horas con el periodo de garantia y la politica de retencion.", "Revisar temperatura, errores de lectura y sectores reasignados.", "Programar mantenimiento preventivo segun criticidad."],
  },
];

export function diagnoseDisk(input: DiagnosticInput): Diagnosis {
  const findings: string[] = [];
  const actions = new Set<string>();
  let severity: Diagnosis["severity"] = "normal";

  if (input.temperaturaC >= 55) {
    severity = "critico";
    findings.push(`Temperatura de ${input.temperaturaC} °C: supera el umbral de 55 °C configurado para este prototipo.`);
    actions.add("Verificar inmediatamente ventilacion, ventiladores y carga termica del DVR/NVR.");
  } else if (input.temperaturaC > 50) {
    severity = "alto";
    findings.push(`Temperatura elevada: ${input.temperaturaC} °C, por encima de 50 °C.`);
    actions.add("Revisar ventilacion del rack y del grabador; registrar una segunda medicion.");
  } else if (input.temperaturaC >= 42) {
    severity = "atencion";
    findings.push(`Temperatura de ${input.temperaturaC} °C: requiere observar tendencia y ventilacion.`);
  }

  if (input.sectoresDanados >= 20) {
    severity = "critico";
    findings.push(`${input.sectoresDanados} sectores danados: nivel alto de degradacion del medio.`);
    actions.add("Respaldar grabaciones necesarias y programar sustitucion prioritaria.");
  } else if (input.sectoresDanados > 0) {
    if (severity === "normal") severity = "atencion";
    findings.push(`${input.sectoresDanados} sectores danados: vigilar si el contador aumenta.`);
    actions.add("Registrar el valor SMART y comparar con la siguiente revision.");
  }

  if (input.smart === "Critico") {
    severity = "critico";
    findings.push("SMART reporta estado critico; revisar los atributos detallados del fabricante.");
    actions.add("Respaldar informacion y escalar a soporte antes de una prueba destructiva.");
  } else if (input.smart === "Advertencia") {
    if (severity === "normal") severity = "alto";
    findings.push("SMART reporta advertencia; confirmar atributo, umbral y tendencia.");
    actions.add("Adjuntar una captura SMART completa a la revision.");
  }

  if (input.horasUso >= 28_000) {
    if (severity === "normal") severity = "atencion";
    findings.push(`${input.horasUso.toLocaleString("es-MX")} horas de uso: operacion prolongada que conviene considerar junto con SMART y temperatura.`);
  }
  if (input.edadAnios >= 4) {
    if (severity === "normal") severity = "atencion";
    findings.push(`${input.edadAnios.toFixed(1)} anos desde instalacion: revisar garantia, criticidad y politica de vida util.`);
  }
  if (input.incidencias >= 2) {
    if (severity === "normal") severity = "atencion";
    findings.push(`${input.incidencias} incidencias previas asociadas al activo.`);
    actions.add("Revisar recurrencia y causa raiz antes de cerrar el caso.");
  }

  if (!findings.length) findings.push("No se detectaron condiciones de riesgo con los datos ingresados.");
  const horizonDays = severity === "critico" ? 7 : severity === "alto" ? 30 : null;
  if (horizonDays) actions.add(`Solicitar evaluacion tecnica y definir reemplazo en un plazo maximo de ${horizonDays} dias, sujeto a la revision del responsable.`);
  if (severity === "normal") actions.add("Continuar el mantenimiento preventivo y registrar la proxima revision.");

  return {
    severity,
    title: severity === "critico" ? "Riesgo critico de falla" : severity === "alto" ? "Riesgo alto de falla" : severity === "atencion" ? "Requiere seguimiento" : "Sin riesgo detectado por estas reglas",
    findings,
    actions: Array.from(actions),
    horizonDays,
  };
}

export function diskDiagnosticInput(disk: DiskRecord, incidentCount: number): DiagnosticInput {
  const ageYears = disk.fechaInstalacion ? Math.max(0, (Date.now() - new Date(disk.fechaInstalacion).getTime()) / 31_557_600_000) : 0;
  return { temperaturaC: disk.temperaturaC, sectoresDanados: disk.sectoresDanados, horasUso: disk.horasUso, smart: disk.smart, edadAnios: ageYears, incidencias: incidentCount };
}
