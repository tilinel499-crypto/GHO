import type {
  DiskRecord,
  IncidentRecord,
  MovementRecord,
  ReviewRecord,
  WorkOrderRecord,
} from "../context/OperationsContext";
import type {
  DailyTechnicalOperationRecord,
  DiskVersion,
  OperationalComment,
  OperationalEvent,
} from "../services/api";

export type ActivityPeriodKind = "week" | "month";

export interface ActivityPeriod {
  start: number;
  end: number;
  startDate: string;
  endDate: string;
  label: string;
}

export interface DiskActivityItem {
  key: string;
  date: string;
  category: string;
  title: string;
  detail: string;
  actor: string;
  unit: string;
  previousValue: string;
  newValue: string;
}

export interface UnitUsageEstimate {
  unit: string;
  hours: number;
}

export interface UnitUsageResult {
  estimates: UnitUsageEstimate[];
  measurementCount: number;
  intervals: number;
  counterResets: number;
}

export interface DiskActivitySources {
  reviews: ReviewRecord[];
  incidents: IncidentRecord[];
  orders: WorkOrderRecord[];
  movements: MovementRecord[];
  events: OperationalEvent[];
  dailyOperations: DailyTechnicalOperationRecord[];
  comments: OperationalComment[];
  versions: DiskVersion[];
}

const DAY_MS = 24 * 60 * 60 * 1000;
const UNKNOWN_UNIT = "Unidad no determinada";

function isoDate(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

export function parseActivityTimestamp(value: string): number | undefined {
  const normalized = value.trim();
  if (!normalized) return undefined;
  const timestamp = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(normalized)
    ? `${normalized}T00:00:00.000Z`
    : /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(normalized)
      ? normalized
      : /^\d{4}-\d{2}-\d{2}T/.test(normalized)
        ? `${normalized}Z`
        : normalized);
  return Number.isFinite(timestamp) ? timestamp : undefined;
}

function mondayOfIsoWeek(year: number): number {
  const januaryFourth = Date.UTC(year, 0, 4);
  const weekday = (new Date(januaryFourth).getUTCDay() + 6) % 7;
  return januaryFourth - weekday * DAY_MS;
}

export function currentMonthValue(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function currentIsoWeekValue(date = new Date()): string {
  const utcDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const weekday = (utcDate.getUTCDay() + 6) % 7;
  const monday = utcDate.getTime() - weekday * DAY_MS;
  const thursday = monday + 3 * DAY_MS;
  const weekYear = new Date(thursday).getUTCFullYear();
  const week = Math.floor((monday - mondayOfIsoWeek(weekYear)) / (7 * DAY_MS)) + 1;
  return `${weekYear}-W${String(week).padStart(2, "0")}`;
}

export function getActivityPeriod(kind: ActivityPeriodKind, value: string): ActivityPeriod {
  if (kind === "month") {
    const match = /^(\d{4})-(\d{2})$/.exec(value);
    if (!match) throw new RangeError("El mes debe tener formato YYYY-MM.");
    const year = Number(match[1]);
    const month = Number(match[2]);
    if (month < 1 || month > 12) throw new RangeError("El mes indicado no es válido.");
    const start = Date.UTC(year, month - 1, 1);
    const end = Date.UTC(year, month, 1);
    const label = new Intl.DateTimeFormat("es-MX", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(start));
    return {
      start,
      end,
      startDate: isoDate(start),
      endDate: isoDate(end - DAY_MS),
      label: label.charAt(0).toLocaleUpperCase("es-MX") + label.slice(1),
    };
  }

  const match = /^(\d{4})-W(\d{2})$/.exec(value);
  if (!match) throw new RangeError("La semana debe tener formato YYYY-Www.");
  const year = Number(match[1]);
  const week = Number(match[2]);
  const start = mondayOfIsoWeek(year) + (week - 1) * 7 * DAY_MS;
  const nextWeek = mondayOfIsoWeek(year) + week * 7 * DAY_MS;
  if (week < 1 || nextWeek - start !== 7 * DAY_MS
    || new Date(start + 3 * DAY_MS).getUTCFullYear() !== year) {
    throw new RangeError("La semana ISO indicada no existe.");
  }
  const end = start + 7 * DAY_MS;
  return {
    start,
    end,
    startDate: isoDate(start),
    endDate: isoDate(end - DAY_MS),
    label: `Semana ${String(week).padStart(2, "0")} (${isoDate(start)} a ${isoDate(end - DAY_MS)})`,
  };
}

function measurementSummary(review: ReviewRecord): string {
  const measurements = review.medicionesDespues;
  if (!measurements) return review.observaciones || "Sin mediciones SMART registradas.";
  return [
    `SMART ${measurements.smart}`,
    `${measurements.horasUso.toLocaleString("es-MX")} h`,
    `${measurements.sectoresDanados} sectores dañados`,
    `${measurements.temperaturaC} °C`,
    review.observaciones,
  ].filter(Boolean).join(" · ");
}

export function buildDiskActivityItems(sources: DiskActivitySources, diskId: string): DiskActivityItem[] {
  const reviews = sources.reviews.map((review): DiskActivityItem => ({
    key: `review-${review.id}`,
    date: review.fechaRegistro || review.fecha,
    category: "Revisión",
    title: `Revisión ${review.resultado}`,
    detail: measurementSummary(review),
    actor: review.responsable,
    unit: review.terminalCaptura || "",
    previousValue: review.medicionesAntes ? `${review.medicionesAntes.horasUso} h` : "",
    newValue: review.medicionesDespues ? `${review.medicionesDespues.horasUso} h` : "",
  }));
  const incidents = sources.incidents.flatMap((incident) => (
    incident.actualizaciones?.length
      ? incident.actualizaciones
      : [{
        fecha: incident.fecha,
        responsable: incident.responsable,
        estado: incident.estado,
        nota: incident.descripcion,
      }]
  ).map((update, index): DiskActivityItem => ({
    key: `incident-${incident.id}-${index}`,
    date: update.fecha,
    category: "Incidencia",
    title: `${incident.id} · ${update.estado}`,
    detail: `${incident.tipo}: ${update.nota || incident.descripcion}`,
    actor: update.responsable,
    unit: "",
    previousValue: "",
    newValue: update.estado,
  })));
  const orders = sources.orders.flatMap((order) => (
    order.actualizaciones?.length
      ? order.actualizaciones
      : [{
        fecha: order.fecha,
        responsable: order.responsable,
        estado: order.estado,
        nota: order.titulo,
      }]
  ).map((update, index): DiskActivityItem => ({
    key: `order-${order.id}-${index}`,
    date: update.fecha,
    category: "Orden de trabajo",
    title: `${order.id} · ${update.estado}`,
    detail: `${order.titulo}: ${update.nota || order.actividades || "Sin detalle"}`,
    actor: update.responsable,
    unit: order.terminal,
    previousValue: "",
    newValue: update.estado,
  })));
  const movements = sources.movements.map((movement): DiskActivityItem => ({
    key: `movement-${movement.id}`,
    date: movement.fecha,
    category: "Movimiento",
    title: `Movimiento ${movement.tipo || "de inventario"}`,
    detail: `${movement.antes} → ${movement.ahora}${movement.motivo ? ` · ${movement.motivo}` : ""}`,
    actor: movement.responsable,
    unit: movement.unidadClave || "",
    previousValue: movement.antes,
    newValue: movement.ahora,
  }));
  const dailyOperations = sources.dailyOperations.flatMap((operation) => {
    const events: DiskActivityItem[] = [];
    if (operation.discoBajaId === diskId) {
      events.push({
        key: `daily-down-${operation.id}`,
        date: operation.fecha,
        category: "Operación diaria",
        title: `Retiro de ${operation.discoBajaClave} de la unidad ${operation.unidadClave}`,
        detail: [
          operation.observacion,
          operation.detalleObservacion,
          `Estado al bajar: ${operation.estadoDiscoBaja}`,
          `Destino del autobús: ${operation.destino}`,
          `Posición: ${operation.posicionDisco}`,
          `Chofer: ${operation.chofer}`,
          `Resguardo físico: ${operation.ubicacionResguardo || "Sin registrar"}`,
        ].filter(Boolean).join(" · "),
        actor: operation.responsable,
        unit: operation.unidadClave,
        previousValue: operation.discoBajaClave,
        newValue: "",
      });
    }
    if (operation.discoSubeId === diskId) {
      events.push({
        key: `daily-up-${operation.id}`,
        date: operation.fecha,
        category: "Operación diaria",
        title: `Instalación de ${operation.discoSubeClave} en la unidad ${operation.unidadClave}`,
        detail: [
          operation.observacion,
          operation.detalleObservacion,
          `Estado al subir: ${operation.estadoDiscoSube}`,
          `Destino del autobús: ${operation.destino}`,
          `Posición: ${operation.posicionDisco}`,
          `Chofer: ${operation.chofer}`,
        ].filter(Boolean).join(" · "),
        actor: operation.responsable,
        unit: operation.unidadClave,
        previousValue: "",
        newValue: operation.discoSubeClave,
      });
    }
    return events;
  });
  const operationalEvents = sources.events.map((event): DiskActivityItem => ({
    key: `event-${event.id}`,
    date: event.fecha,
    category: "Auditoría",
    title: event.accion.replaceAll("_", " "),
    detail: [
      event.nota,
      event.valorAnterior != null || event.valorNuevo != null
        ? `${event.valorAnterior || "Sin valor"} → ${event.valorNuevo || "Sin valor"}`
        : "",
    ].filter(Boolean).join(" · "),
    actor: event.usuario,
    unit: event.nota?.toLocaleLowerCase("es-MX").includes("unidad") ? event.valorNuevo || "" : "",
    previousValue: event.valorAnterior || "",
    newValue: event.valorNuevo || "",
  }));
  const comments = sources.comments.filter((comment) => !comment.privado).map((comment): DiskActivityItem => ({
    key: `comment-${comment.id}`,
    date: comment.fecha,
    category: "Comentario interno",
    title: comment.importante ? "Comentario importante" : "Comentario",
    detail: comment.contenido,
    actor: comment.usuario,
    unit: "",
    previousValue: "",
    newValue: "",
  }));
  const versions = sources.versions.map((version): DiskActivityItem => ({
    key: `version-${version.id}`,
    date: version.fecha,
    category: "Versión administrativa",
    title: "Versión de ficha guardada",
    detail: version.motivo,
    actor: version.usuario,
    unit: "",
    previousValue: "",
    newValue: "",
  }));

  return [
    ...reviews,
    ...incidents,
    ...orders,
    ...movements,
    ...dailyOperations,
    ...operationalEvents,
    ...comments,
    ...versions,
  ].filter((item) => parseActivityTimestamp(item.date) !== undefined)
    .sort((first, second) => second.date.localeCompare(first.date));
}

interface AssignmentChange {
  at: number;
  before?: string | null;
  after: string | null;
}

function unitFromLocation(location: string): string | null {
  const value = location.split(/\s+\/\s+/)[0]?.trim() ?? "";
  if (!value || ["—", "sin asignar", "retirado"].includes(value.toLocaleLowerCase("es-MX"))) return null;
  return value;
}

function unitFromAudit(value?: string | null): string | null {
  return value?.trim() || null;
}

function isUnitFieldEvent(event: OperationalEvent): boolean {
  const action = event.accion.toLocaleUpperCase("es-MX");
  const note = event.nota?.toLocaleLowerCase("es-MX") ?? "";
  return (action === "CAMPO_ACTUALIZADO" && note.trim() === "unidad")
    || (action === "EDICION_MASIVA" && /campo:\s*unidad\s*$/i.test(note));
}

function assignmentChanges(
  disk: DiskRecord,
  movements: MovementRecord[],
  events: OperationalEvent[],
  dailyOperations: DailyTechnicalOperationRecord[],
): AssignmentChange[] {
  const changes: AssignmentChange[] = [];
  for (const movement of movements) {
    const at = parseActivityTimestamp(movement.fecha);
    if (at === undefined) continue;
    changes.push({
      at,
      before: unitFromLocation(movement.antes),
      after: movement.tipo?.toLocaleUpperCase("es-MX") === "RETIRO" ? null : unitFromLocation(movement.ahora),
    });
  }
  for (const event of events) {
    if (!isUnitFieldEvent(event)) continue;
    const at = parseActivityTimestamp(event.fecha);
    if (at === undefined) continue;
    changes.push({
      at,
      before: unitFromAudit(event.valorAnterior),
      after: unitFromAudit(event.valorNuevo),
    });
  }
  for (const operation of dailyOperations) {
    const at = parseActivityTimestamp(operation.fecha);
    if (at === undefined) continue;
    if (operation.discoBajaId === disk.id) {
      changes.push({ at, before: operation.unidadClave, after: null });
    }
    if (operation.discoSubeId === disk.id) {
      changes.push({ at, before: null, after: operation.unidadClave });
    }
  }
  const unique = new Map<string, AssignmentChange>();
  for (const change of changes.sort((first, second) => first.at - second.at)) {
    unique.set(`${change.at}:${change.after ?? ""}`, change);
  }
  return [...unique.values()].sort((first, second) => first.at - second.at);
}

function assignmentForInterval(
  start: number,
  end: number,
  changes: AssignmentChange[],
): Array<{ start: number; end: number; unit: string }> {
  const firstKnownBefore = changes.find((change) => change.before !== undefined);
  let state: string | null | undefined = firstKnownBefore?.before;
  let cursor = start;
  const segments: Array<{ start: number; end: number; unit: string }> = [];
  const labelForState = () => state === undefined
    ? UNKNOWN_UNIT
    : state === null
      ? "Sin unidad asignada"
      : state;
  for (const change of changes) {
    if (change.at <= start) {
      state = change.after;
      continue;
    }
    if (change.at >= end) break;
    if (change.at > cursor) {
      segments.push({ start: cursor, end: change.at, unit: labelForState() });
    }
    cursor = change.at;
    state = change.after;
  }
  if (cursor < end) segments.push({ start: cursor, end, unit: labelForState() });
  return segments;
}

export function estimateUsageByUnit(
  disk: DiskRecord,
  reviews: ReviewRecord[],
  movements: MovementRecord[],
  events: OperationalEvent[],
  dailyOperations: DailyTechnicalOperationRecord[],
  period: ActivityPeriod,
): UnitUsageResult {
  const readings = reviews
    .filter((review) => review.medicionesDespues && Number.isFinite(review.medicionesDespues.horasUso))
    .map((review) => ({
      at: parseActivityTimestamp(review.fechaRegistro || review.fecha),
      hours: review.medicionesDespues?.horasUso ?? 0,
    }))
    .filter((reading): reading is { at: number; hours: number } => reading.at !== undefined)
    .sort((first, second) => first.at - second.at);
  const changes = assignmentChanges(disk, movements, events, dailyOperations);
  const totals = new Map<string, number>();
  let intervals = 0;
  let counterResets = 0;

  for (let index = 1; index < readings.length; index += 1) {
    const previous = readings[index - 1];
    const current = readings[index];
    if (current.hours < previous.hours) {
      counterResets += 1;
      continue;
    }
    const elapsed = current.at - previous.at;
    if (elapsed <= 0) continue;
    const start = Math.max(previous.at, period.start);
    const end = Math.min(current.at, period.end);
    if (end <= start) continue;
    intervals += 1;
    const delta = current.hours - previous.hours;
    for (const segment of assignmentForInterval(start, end, changes)) {
      const hours = delta * ((segment.end - segment.start) / elapsed);
      totals.set(segment.unit, (totals.get(segment.unit) ?? 0) + hours);
    }
  }

  return {
    estimates: [...totals.entries()]
      .map(([unit, hours]) => ({ unit, hours }))
      .sort((first, second) => second.hours - first.hours),
    measurementCount: readings.length,
    intervals,
    counterResets,
  };
}

function csvCell(value: string): string {
  const normalized = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${normalized.replaceAll('"', '""').replaceAll("\r", " ").replaceAll("\n", " ")}"`;
}

export function createDiskActivityCsv(
  activities: DiskActivityItem[],
  estimates: UnitUsageEstimate[],
): string {
  const rows = [
    ["Fecha", "Tipo", "Actividad", "Responsable", "Unidad", "Detalles", "Valor anterior", "Valor nuevo"],
    ...activities.map((item) => [
      item.date,
      item.category,
      item.title,
      item.actor,
      item.unit,
      item.detail,
      item.previousValue,
      item.newValue,
    ]),
    ...estimates.map((estimate) => [
      "",
      "Estimación de horas",
      "Horas estimadas en la unidad",
      "",
      estimate.unit,
      "Estimación calculada entre lecturas SMART y asignaciones registradas.",
      "",
      `${estimate.hours.toFixed(2)} h`,
    ]),
  ];
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}
