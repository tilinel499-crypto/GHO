import type { DiskReceptionRecord, DiskRecord, DiskStatus, IncidentPriority, IncidentRecord, IncidentStatus, LifecycleStage, MovementRecord, ReplacementRecord, ReviewRecord, SmartStatus, WorkOrderRecord } from "../context/OperationsContext";

interface ApiDisk {
  id: number | string;
  clave: string;
  marca?: string | null;
  modelo?: string | null;
  capacidadGb?: number | null;
  numeroSerie?: string | null;
  unidad?: string | null;
  terminal?: string | null;
  edificio?: string | null;
  cuarto?: string | null;
  rack?: string | null;
  dvr?: string | null;
  bahia?: string | null;
  fechaCompra?: string | null;
  fechaInstalacion?: string | null;
  fechaGarantia?: string | null;
  vidaUtilAnios?: number | null;
  fechaRetiro?: string | null;
  motivoRetiro?: string | null;
  estado: string;
  temperaturaC?: number | null;
  horasUso?: number | null;
  smart?: string | null;
  sectoresDanados?: number | null;
  ultimaRevision?: string | null;
  proximaRevision?: string | null;
  periodoRevisionDias?: number | null;
  etapaCicloVida?: LifecycleStage | null;
  fechaInicioEtapa?: string | null;
  discoSustitutoId?: number | null;
  responsableRevision?: string | null;
  resultadoRevision?: string | null;
  proveedor?: string | null;
  factura?: string | null;
  costoCompra?: number | null;
}

const apiBaseUrl = (import.meta as ImportMeta & { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL ?? "/api";

function readCsrfCookie() {
  const token = document.cookie.split("; ").find((cookie) => cookie.startsWith("XSRF-TOKEN="))?.slice("XSRF-TOKEN=".length);
  return token ? decodeURIComponent(token) : "";
}

function expireCsrfCookie() {
  document.cookie = "XSRF-TOKEN=; Max-Age=0; Path=/; SameSite=Lax";
}

async function sendRequest(path: string, init: RequestInit | undefined, csrfToken: string) {
  const method = (init?.method ?? "GET").toUpperCase();
  const unsafe = !["GET", "HEAD", "OPTIONS"].includes(method);

  try {
    return await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(init?.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
        ...(unsafe && csrfToken ? { "X-XSRF-TOKEN": csrfToken } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new Error("No se pudo conectar con el backend. Verifica que Spring Boot esté corriendo en http://localhost:8080.");
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const method = (init?.method ?? "GET").toUpperCase();
  const unsafe = !["GET", "HEAD", "OPTIONS"].includes(method);
  let csrfToken = unsafe ? readCsrfCookie() : "";

  if (unsafe && !csrfToken && path !== "/auth/csrf") {
    await apiRequest("/auth/csrf");
    csrfToken = readCsrfCookie();
  }

  if (unsafe && path !== "/auth/csrf" && !csrfToken) {
    throw new Error("El backend no entregó el token de seguridad CSRF. Recarga la página e intenta de nuevo.");
  }

  let response = await sendRequest(path, init, csrfToken);
  if (response.status === 403 && path === "/auth/login") {
    await response.body?.cancel();
    expireCsrfCookie();
    await apiRequest("/auth/csrf");
    csrfToken = readCsrfCookie();
    if (!csrfToken) {
      throw new Error("No se pudo renovar el token de seguridad CSRF. Recarga la página e intenta de nuevo.");
    }
    response = await sendRequest(path, init, csrfToken);
  }

  if (!response.ok) {
    const detail = await response.text();
    if (response.status === 401 && path === "/auth/login") throw new Error("Usuario o contraseña incorrectos. El usuario es carlos; usa la contraseña que configuraste al crear la cuenta.");
    if (response.status === 401) throw new Error("Inicia sesión para continuar.");
    if (response.status === 403) throw new Error("No tienes permiso para realizar esta acción o la sesión CSRF venció.");
    if (response.status === 409 && path.startsWith("/recepciones-discos")) throw new Error("El disco ya tiene una recepción activa o el registro fue concluido.");
    if (response.status === 409 && path.includes("/ciclo-vida")) throw new Error(detail || "La transición de ciclo de vida no está permitida.");
    if (response.status === 409 && path.startsWith("/inventario")) throw new Error(detail || "El movimiento de inventario no se pudo completar.");
    if (response.status === 409) throw new Error("Ya existe un disco con esa clave o número de serie.");
    if (response.status === 400) throw new Error("Los datos enviados no son válidos. Revisa la clave, estado y formato de las fechas.");
    throw new Error(detail || `El backend respondió con el estado ${response.status}.`);
  }

  if (response.status === 204) return undefined as T;

  const body = await response.text();
  return body ? (JSON.parse(body) as T) : (undefined as T);
}

export interface InventoryLocation {
  ubicacion: string;
  total: number;
  disponibles: number;
  asignados: number;
  enRevision: number;
  danados: number;
  enReparacion: number;
  reservados: number;
  dadosDeBaja: number;
  stockMinimo: number;
  stockMaximo: number;
  puntoReorden: number;
  bajoMinimo: boolean;
  requiereReorden: boolean;
}

export interface InventoryReservation {
  id: number;
  discoId: number;
  clave: string;
  ubicacion: string;
  destino: string;
  responsable: string;
  motivo: string;
  estado: string;
  fechaReserva: string;
  fechaVencimiento?: string | null;
}

export interface InventorySummary {
  total: number;
  disponibles: number;
  asignados: number;
  enRevision: number;
  danados: number;
  enReparacion: number;
  reservados: number;
  dadosDeBaja: number;
  ubicaciones: InventoryLocation[];
  reservas: InventoryReservation[];
}

export async function fetchInventorySummary(): Promise<InventorySummary> {
  return apiRequest<InventorySummary>("/inventario/resumen");
}

export async function saveInventoryPolicy(policy: Pick<InventoryLocation, "ubicacion" | "stockMinimo" | "stockMaximo" | "puntoReorden">): Promise<InventoryLocation> {
  return apiRequest<InventoryLocation>("/inventario/politicas", {
    method: "PUT",
    body: JSON.stringify(policy),
  });
}

export async function reserveDisk(diskId: string, destino: string, motivo: string, fechaVencimiento?: string): Promise<InventoryReservation> {
  return apiRequest<InventoryReservation>("/inventario/reservas", {
    method: "POST",
    body: JSON.stringify({ discoId: Number(diskId), destino, motivo, fechaVencimiento: fechaVencimiento || null }),
  });
}

export async function releaseDiskReservation(id: number): Promise<InventoryReservation> {
  return apiRequest<InventoryReservation>(`/inventario/reservas/${id}/liberar`, { method: "PATCH" });
}

function fromApiDisk(disk: ApiDisk): DiskRecord {
  return {
    id: String(disk.id),
    clave: disk.clave,
    marca: disk.marca ?? "",
    modelo: disk.modelo ?? "",
    capacidadGb: disk.capacidadGb ?? 0,
    numeroSerie: disk.numeroSerie ?? "",
    unidad: disk.unidad ?? "",
    terminal: disk.terminal ?? "",
    edificio: disk.edificio ?? "",
    cuarto: disk.cuarto ?? "",
    rack: disk.rack ?? "",
    dvr: disk.dvr ?? "",
    bahia: disk.bahia ?? "",
    fechaCompra: disk.fechaCompra ?? "",
    fechaInstalacion: disk.fechaInstalacion ?? "",
    fechaGarantia: disk.fechaGarantia ?? "",
    vidaUtilAnios: disk.vidaUtilAnios ?? 4,
    fechaRetiro: disk.fechaRetiro ?? "",
    motivoRetiro: disk.motivoRetiro ?? "",
    estado: disk.estado as DiskStatus,
    temperaturaC: disk.temperaturaC ?? 0,
    horasUso: disk.horasUso ?? 0,
    smart: (disk.smart ?? "Bueno") as SmartStatus,
    sectoresDanados: disk.sectoresDanados ?? 0,
    ultimaRevision: disk.ultimaRevision ?? "",
    proximaRevision: disk.proximaRevision ?? "",
    periodoRevisionDias: disk.periodoRevisionDias ?? undefined,
    etapaCicloVida: disk.etapaCicloVida ?? undefined,
    fechaInicioEtapa: disk.fechaInicioEtapa ?? undefined,
    discoSustitutoId: disk.discoSustitutoId == null ? undefined : String(disk.discoSustitutoId),
    responsableRevision: disk.responsableRevision ?? "",
    resultadoRevision: disk.resultadoRevision ?? "",
    proveedor: disk.proveedor ?? "",
    factura: disk.factura ?? "",
    costoCompra: disk.costoCompra ?? 0,
  };
}

function toApiDisk(disk: DiskRecord) {
  return {
    clave: disk.clave.trim(),
    marca: disk.marca || null,
    modelo: disk.modelo || null,
    capacidadGb: disk.capacidadGb || null,
    numeroSerie: disk.numeroSerie || null,
    unidad: disk.unidad || null,
    terminal: disk.terminal || null,
    edificio: disk.edificio || null,
    cuarto: disk.cuarto || null,
    rack: disk.rack || null,
    dvr: disk.dvr || null,
    bahia: disk.bahia || null,
    fechaCompra: disk.fechaCompra || null,
    fechaInstalacion: disk.fechaInstalacion || null,
    fechaGarantia: disk.fechaGarantia || null,
    vidaUtilAnios: disk.vidaUtilAnios || null,
    fechaRetiro: disk.fechaRetiro || null,
    motivoRetiro: disk.motivoRetiro || null,
    estado: disk.estado,
    temperaturaC: disk.temperaturaC,
    horasUso: disk.horasUso,
    smart: disk.smart,
    sectoresDanados: disk.sectoresDanados,
    ultimaRevision: disk.ultimaRevision || null,
    proximaRevision: disk.proximaRevision || null,
    periodoRevisionDias: disk.periodoRevisionDias ?? null,
    responsableRevision: disk.responsableRevision || null,
    resultadoRevision: disk.resultadoRevision || null,
    proveedor: disk.proveedor || null,
    factura: disk.factura || null,
    costoCompra: disk.costoCompra || null,
  };
}

export async function updateDiskLifecycle(id: string, update: {
  etapa: LifecycleStage;
  motivo: string;
  discoSustitutoId?: string;
}): Promise<DiskRecord> {
  const updated = await apiRequest<ApiDisk>(`/discos/${encodeURIComponent(id)}/ciclo-vida`, {
    method: "PATCH",
    body: JSON.stringify({
      etapa: update.etapa,
      motivo: update.motivo,
      discoSustitutoId: update.discoSustitutoId ? Number(update.discoSustitutoId) : null,
    }),
  });
  return fromApiDisk(updated);
}

export async function fetchDisks(): Promise<DiskRecord[]> {
  const disks = await apiRequest<ApiDisk[]>("/discos");
  return disks.map(fromApiDisk);
}

export async function createDisk(disk: DiskRecord): Promise<DiskRecord> {
  const created = await apiRequest<ApiDisk>("/discos", { method: "POST", body: JSON.stringify(toApiDisk(disk)) });
  return fromApiDisk(created);
}

export async function importDisks(disks: DiskRecord[]): Promise<DiskRecord[]> {
  const created = await apiRequest<ApiDisk[]>("/discos/importar", {
    method: "POST",
    body: JSON.stringify(disks.map(toApiDisk)),
  });
  return created.map(fromApiDisk);
}

export async function previewExcelDiskImport(file: File): Promise<string[][]> {
	const formData = new FormData();
	formData.append("file", file);
	return apiRequest<string[][]>("/discos/importar/xlsx/preview", {
		method: "POST",
		body: formData,
	});
}

export async function updateDisk(disk: DiskRecord): Promise<DiskRecord> {
  const updated = await apiRequest<ApiDisk>(`/discos/${encodeURIComponent(disk.id)}`, { method: "PUT", body: JSON.stringify(toApiDisk(disk)) });
  return fromApiDisk(updated);
}

export async function scheduleDiskReview(id: string, schedule: { proximaRevision: string; responsable: string; motivo: string }): Promise<DiskRecord> {
  const updated = await apiRequest<ApiDisk>(`/discos/${encodeURIComponent(id)}/programacion`, {
    method: "PATCH",
    body: JSON.stringify(schedule),
  });
  return fromApiDisk(updated);
}

export interface OperationalEvent {
  id: number;
  entidadTipo: string;
  entidadId: string;
  accion: string;
  usuario: string;
  valorAnterior?: string | null;
  valorNuevo?: string | null;
  nota?: string | null;
  fecha: string;
}

interface ApiReplacement {
  id: number;
  discoRetiradoId: number;
  discoNuevoId?: number | null;
  discoNuevoClave?: string | null;
  etapa: ReplacementRecord["etapa"];
  causa: string;
  responsable: string;
  fechaSolicitud: string;
  fechaCierre?: string | null;
  costoEstimado?: number | null;
  costoReal?: number | null;
}

function fromApiReplacement(replacement: ApiReplacement): ReplacementRecord {
  return {
    id: String(replacement.id),
    discoId: String(replacement.discoRetiradoId),
    discoNuevoId: replacement.discoNuevoId == null ? undefined : String(replacement.discoNuevoId),
    discoNuevoClave: replacement.discoNuevoClave ?? undefined,
    etapa: replacement.etapa,
    causa: replacement.causa,
    responsable: replacement.responsable,
    fecha: replacement.fechaSolicitud.slice(0, 10),
    fechaCierre: replacement.fechaCierre?.slice(0, 10),
    costoEstimado: replacement.costoEstimado ?? undefined,
    costoReal: replacement.costoReal ?? undefined,
  };
}

export async function fetchReplacements(): Promise<ReplacementRecord[]> {
  const replacements = await apiRequest<ApiReplacement[]>("/reemplazos");
  return replacements.map(fromApiReplacement);
}

export async function createReplacement(request: {
  discoRetiradoId: string;
  causa: string;
  responsable: string;
  costoEstimado?: number;
}): Promise<ReplacementRecord> {
  const saved = await apiRequest<ApiReplacement>("/reemplazos", {
    method: "POST",
    body: JSON.stringify({
      discoRetiradoId: Number(request.discoRetiradoId),
      causa: request.causa,
      responsable: request.responsable,
      costoEstimado: request.costoEstimado ?? null,
    }),
  });
  return fromApiReplacement(saved);
}

export async function updateReplacementStage(id: string, update: {
  etapa: ReplacementRecord["etapa"];
  discoNuevoId?: string;
  costoReal?: number;
}): Promise<ReplacementRecord> {
  const saved = await apiRequest<ApiReplacement>(`/reemplazos/${encodeURIComponent(id)}/etapa`, {
    method: "PATCH",
    body: JSON.stringify({
      etapa: update.etapa,
      discoNuevoId: update.discoNuevoId ? Number(update.discoNuevoId) : null,
      costoReal: update.costoReal ?? null,
    }),
  });
  return fromApiReplacement(saved);
}

export async function fetchAuditEvents(filters: {
  entidadTipo?: string;
  usuario?: string;
  desde?: string;
  hasta?: string;
  limite?: number;
} = {}): Promise<OperationalEvent[]> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const search = query.toString();
  return apiRequest<OperationalEvent[]>(`/auditoria${search ? `?${search}` : ""}`);
}

export async function fetchDiskEvents(id: string): Promise<OperationalEvent[]> {
  return apiRequest<OperationalEvent[]>(`/discos/${encodeURIComponent(id)}/eventos`);
}

interface ApiIncident {
  id: number | string;
  discoId?: number | string | null;
  tipo: string;
  descripcion: string;
  prioridad: string;
  estado: string;
  responsable: string;
  fechaReporte: string;
  fechaCierre?: string | null;
  slaHoras?: number | null;
  sintomaObservado?: string | null;
  causaAnalisis?: string | null;
  estadoCausa?: IncidentRecord["estadoCausa"];
  accionCorrectiva?: string | null;
  evidencias?: string[];
  historial?: { fecha: string; usuario: string; despues?: string; nota?: string }[];
}

interface ApiWorkOrder {
  id: number | string;
  titulo: string;
  activo: string;
  terminal: string;
  responsable: string;
  prioridad: string;
  estado: string;
  fecha: string;
  vencimiento: string | null;
  fechaInicio?: string | null;
  fechaCierre?: string | null;
  incidenciaId?: number | string | null;
  actividades?: string | null;
  materiales?: string | null;
  resultadoOperativo?: WorkOrderRecord["resultadoOperativo"] | null;
  historial?: { fecha: string; usuario: string; despues?: string; nota?: string }[];
}

interface ApiDiskReception {
  id: number | string;
  discoId: number | string;
  discoClave: string;
  terminal: string;
  recibidoPor: string;
  condicionLlegada: string;
  estado: DiskReceptionRecord["estado"];
  fechaRecepcion: string;
  fechaSalida?: string | null;
  notaSalida?: string | null;
}

interface ApiRevision {
  id: number | string;
  discoId: number | string;
  discoClave: string;
  fecha: string;
  proximaRevision: string;
  periodoDias?: number | null;
  responsable: string;
  resultado: string;
  observaciones: string;
  medicionesAntes?: string | null;
  medicionesDespues?: string | null;
  incidenciaId?: number | string | null;
  ordenTrabajoId?: number | string | null;
}

function fromApiIncident(incident: ApiIncident): IncidentRecord {
  return {
    id: String(incident.id),
    discoId: incident.discoId == null ? "" : String(incident.discoId),
    tipo: incident.tipo,
    descripcion: incident.descripcion,
    prioridad: incident.prioridad as IncidentPriority,
    estado: incident.estado as IncidentStatus,
    responsable: incident.responsable,
    fecha: incident.fechaReporte,
    fechaCierre: incident.fechaCierre ?? undefined,
    slaHoras: incident.slaHoras ?? undefined,
    sintomaObservado: incident.sintomaObservado ?? undefined,
    causaAnalisis: incident.causaAnalisis ?? undefined,
    estadoCausa: incident.estadoCausa ?? "NO_EVALUADA",
    accionCorrectiva: incident.accionCorrectiva ?? undefined,
    evidencias: incident.evidencias ?? [],
    actualizaciones: (incident.historial ?? []).map((event) => ({
      fecha: event.fecha,
      responsable: event.usuario,
      estado: (event.despues ?? incident.estado) as IncidentStatus,
      nota: event.nota ?? "",
    })),
  };
}

function fromApiWorkOrder(order: ApiWorkOrder): WorkOrderRecord {
  return {
    id: String(order.id),
    titulo: order.titulo,
    activo: order.activo,
    terminal: order.terminal,
    responsable: order.responsable,
    prioridad: order.prioridad as WorkOrderRecord["prioridad"],
    estado: order.estado as WorkOrderRecord["estado"],
    fecha: order.fecha,
    vencimiento: order.vencimiento ?? undefined,
    incidenciaId: order.incidenciaId == null ? undefined : String(order.incidenciaId),
    actividades: order.actividades ?? "",
    materiales: order.materiales ?? "",
    fechaInicio: order.fechaInicio ?? undefined,
    fechaCierre: order.fechaCierre ?? undefined,
    resultadoOperativo: order.resultadoOperativo ?? undefined,
    actualizaciones: (order.historial ?? []).map((event) => ({
      fecha: event.fecha,
      responsable: event.usuario,
      estado: event.despues ?? order.estado,
      nota: event.nota ?? "",
    })),
  };
}

export async function fetchIncidents(): Promise<IncidentRecord[]> {
  const incidents = await apiRequest<ApiIncident[]>("/incidencias");
  return incidents.map(fromApiIncident);
}

export async function createIncident(incident: Omit<IncidentRecord, "id" | "estado" | "actualizaciones">): Promise<IncidentRecord> {
  const created = await apiRequest<ApiIncident>("/incidencias", {
    method: "POST",
    body: JSON.stringify({
      discoId: incident.discoId ? Number(incident.discoId) : null,
      tipo: incident.tipo,
      descripcion: incident.descripcion,
      prioridad: incident.prioridad ?? "Media",
      responsable: incident.responsable,
      fechaReporte: incident.fecha,
      slaHoras: incident.slaHoras,
      evidencias: incident.evidencias ?? [],
    }),
  });
  return fromApiIncident(created);
}

export async function changeIncidentStatus(id: string, estado: IncidentStatus, responsable: string, nota: string): Promise<IncidentRecord> {
  const updated = await apiRequest<ApiIncident>(`/incidencias/${encodeURIComponent(id)}/estado`, {
    method: "PATCH",
    body: JSON.stringify({ estado, responsable, nota }),
  });
  return fromApiIncident(updated);
}

export async function updateIncidentSla(id: string, slaHoras?: number): Promise<IncidentRecord> {
  const updated = await apiRequest<ApiIncident>(`/incidencias/${encodeURIComponent(id)}/sla`, {
    method: "PATCH",
    body: JSON.stringify({ slaHoras: slaHoras ?? null }),
  });
  return fromApiIncident(updated);
}

export async function updateIncidentAnalysis(
  id: string,
  analysis: Pick<IncidentRecord, "sintomaObservado" | "causaAnalisis" | "estadoCausa" | "accionCorrectiva">,
): Promise<IncidentRecord> {
  const updated = await apiRequest<ApiIncident>(`/incidencias/${encodeURIComponent(id)}/analisis`, {
    method: "PATCH",
    body: JSON.stringify(analysis),
  });
  return fromApiIncident(updated);
}

export async function fetchWorkOrders(): Promise<WorkOrderRecord[]> {
  const orders = await apiRequest<ApiWorkOrder[]>("/ordenes-trabajo");
  return orders.map(fromApiWorkOrder);
}

export async function createWorkOrder(order: Omit<WorkOrderRecord, "id" | "estado">): Promise<WorkOrderRecord> {
  const created = await apiRequest<ApiWorkOrder>("/ordenes-trabajo", {
    method: "POST",
    body: JSON.stringify({ ...order, incidenciaId: order.incidenciaId ? Number(order.incidenciaId) : null, activoTipo: "ACTIVO" }),
  });
  return fromApiWorkOrder(created);
}

export async function changeWorkOrderStatus(id: string, estado: WorkOrderRecord["estado"], responsable: string, nota: string, resultado?: WorkOrderRecord["resultadoOperativo"]): Promise<WorkOrderRecord> {
  const updated = await apiRequest<ApiWorkOrder>(`/ordenes-trabajo/${encodeURIComponent(id)}/estado`, {
    method: "PATCH",
    body: JSON.stringify({ estado, responsable, nota, resultado }),
  });
  return fromApiWorkOrder(updated);
}

export async function updateWorkOrderDetails(id: string, responsible: string, activities: string, materials: string): Promise<WorkOrderRecord> {
  const updated = await apiRequest<ApiWorkOrder>(`/ordenes-trabajo/${encodeURIComponent(id)}/detalle`, {
    method: "PATCH",
    body: JSON.stringify({ responsable: responsible, actividades: activities, materiales: materials }),
  });
  return fromApiWorkOrder(updated);
}

function fromApiDiskReception(receipt: ApiDiskReception): DiskReceptionRecord {
  return {
    id: String(receipt.id),
    discoId: String(receipt.discoId),
    discoClave: receipt.discoClave,
    terminal: receipt.terminal,
    recibidoPor: receipt.recibidoPor,
    condicionLlegada: receipt.condicionLlegada,
    estado: receipt.estado,
    fechaRecepcion: receipt.fechaRecepcion,
    fechaSalida: receipt.fechaSalida ?? undefined,
    notaSalida: receipt.notaSalida ?? undefined,
  };
}

export async function fetchDiskReceptions(): Promise<DiskReceptionRecord[]> {
  const receipts = await apiRequest<ApiDiskReception[]>("/recepciones-discos");
  return receipts.map(fromApiDiskReception);
}

export async function createDiskReception(receipt: Omit<DiskReceptionRecord, "id" | "discoClave" | "estado" | "fechaSalida" | "notaSalida">): Promise<DiskReceptionRecord> {
  const created = await apiRequest<ApiDiskReception>("/recepciones-discos", {
    method: "POST",
    body: JSON.stringify({
      discoId: Number(receipt.discoId),
      terminal: receipt.terminal,
      recibidoPor: receipt.recibidoPor,
      condicionLlegada: receipt.condicionLlegada,
      fechaRecepcion: receipt.fechaRecepcion,
    }),
  });
  return fromApiDiskReception(created);
}

export async function changeDiskReceptionStatus(id: string, estado: DiskReceptionRecord["estado"], responsable: string, nota: string): Promise<DiskReceptionRecord> {
  const updated = await apiRequest<ApiDiskReception>(`/recepciones-discos/${encodeURIComponent(id)}/estado`, {
    method: "PATCH",
    body: JSON.stringify({ estado, responsable, nota }),
  });
  return fromApiDiskReception(updated);
}

function fromApiRevision(revision: ApiRevision): ReviewRecord {
  return {
    id: String(revision.id),
    discoId: String(revision.discoId),
    fecha: revision.fecha,
    responsable: revision.responsable,
    resultado: revision.resultado,
    observaciones: revision.observaciones,
    evidencias: [],
    periodoDias: revision.periodoDias ?? undefined,
    incidenciaId: revision.incidenciaId == null ? undefined : String(revision.incidenciaId),
    ordenTrabajoId: revision.ordenTrabajoId == null ? undefined : String(revision.ordenTrabajoId),
    medicionesAntes: parseMeasurements(revision.medicionesAntes),
    medicionesDespues: parseMeasurements(revision.medicionesDespues),
  };
}

function parseMeasurements(value?: string | null): ReviewRecord["medicionesAntes"] {
  if (!value) return undefined;
  const parsed = Object.fromEntries(value.split(";").map((part) => {
    const [key, ...rest] = part.trim().split("=");
    return [key?.trim().toLocaleLowerCase("es-MX"), rest.join("=").trim()];
  }));
  const temperature = Number(parsed.temp);
  const sectors = Number(parsed.sectores);
  const hours = Number(parsed.horas);
  const smart = parsed.smart;
  if (!Number.isFinite(temperature) || !Number.isFinite(sectors) || !Number.isFinite(hours)
    || !["Excelente", "Bueno", "Advertencia", "Critico", "Crítico"].includes(smart ?? "")) return undefined;
  return {
    temperaturaC: temperature,
    sectoresDanados: sectors,
    horasUso: hours,
    smart: (smart === "Crítico" ? "Critico" : smart) as SmartStatus,
  };
}

export async function fetchReviews(diskId?: string): Promise<ReviewRecord[]> {
  const query = diskId ? `?discoId=${encodeURIComponent(diskId)}` : "";
  const reviews = await apiRequest<ApiRevision[]>(`/revisiones${query}`);
  return reviews.map(fromApiRevision);
}

export async function fetchMovements(diskId: string): Promise<MovementRecord[]> {
  const query = new URLSearchParams({ discoId: diskId });
  const movements = await apiRequest<{ id: number | string; discoId: number | string; tipo: string; antes: string; despues: string; responsable: string; motivo: string; fecha: string }[]>(`/movimientos?${query.toString()}`);
  return movements.map((movement) => ({
    id: String(movement.id),
    discoId: String(movement.discoId),
    tipo: movement.tipo,
    antes: movement.antes,
    ahora: movement.despues,
    responsable: movement.responsable,
    motivo: movement.motivo,
    fecha: movement.fecha,
  }));
}

export async function createReview(review: {
  discoId: string;
  fecha: string;
  proximaRevision: string;
  responsable: string;
  resultado: "Conforme" | "Con hallazgos";
  observaciones: string;
  mediciones: { temperaturaC: number; sectoresDanados: number; horasUso: number; smart: SmartStatus };
}): Promise<{ review: ReviewRecord; incidenciaId: string | null; ordenTrabajoId: string | null }> {
  const saved = await apiRequest<ApiRevision>("/revisiones", {
    method: "POST",
    body: JSON.stringify({ ...review, discoId: Number(review.discoId) }),
  });
  return {
    review: fromApiRevision(saved),
    incidenciaId: saved.incidenciaId == null ? null : String(saved.incidenciaId),
    ordenTrabajoId: saved.ordenTrabajoId == null ? null : String(saved.ordenTrabajoId),
  };
}

export interface EvidenceRecord {
  id: number;
  tipoObjetivo: string;
  idObjetivo: string;
  nombre: string;
  tipoContenido: string;
  tamano: number;
  usuario: string;
  fecha: string;
}

export async function fetchEvidence(tipo: string, id: string): Promise<EvidenceRecord[]> {
  const query = new URLSearchParams({ tipo, id });
  return apiRequest<EvidenceRecord[]>(`/evidencias?${query.toString()}`);
}

export async function uploadEvidence(tipo: string, id: string, file: File): Promise<EvidenceRecord> {
  const form = new FormData();
  form.append("tipo", tipo);
  form.append("id", id);
  form.append("archivo", file);
  return apiRequest<EvidenceRecord>("/evidencias", { method: "POST", body: form });
}

export async function downloadEvidence(id: number): Promise<Blob> {
  const response = await sendRequest(`/evidencias/${encodeURIComponent(id)}/contenido`, undefined, "");
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || `No se pudo descargar la evidencia (${response.status}).`);
  }
  return response.blob();
}

export async function deleteEvidence(id: number): Promise<void> {
  await apiRequest<void>(`/evidencias/${encodeURIComponent(id)}`, { method: "DELETE" });
}