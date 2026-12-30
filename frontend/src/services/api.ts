import type { DiskReceptionRecord, DiskRecord, DiskStatus, IncidentPriority, IncidentRecord, IncidentStatus, LifecycleStage, MovementRecord, ReplacementRecord, ReviewRecord, SmartStatus, WorkOrderRecord } from "../context/OperationsContext";

interface ApiDisk {
  id: number | string;
  clave: string;
  marca?: string | null;
  modelo?: string | null;
  capacidadGb?: number | null;
  tipoDisco?: "HDD" | "SSD" | null;
  numeroSerie?: string | null;
  unidad?: string | null;
  terminal?: string | null;
  ubicacionResguardo?: string | null;
  terminalPropietaria?: string | null;
  edificio?: string | null;
  cuarto?: string | null;
  rack?: string | null;
  dvr?: string | null;
  bahia?: string | null;
  grabadorId?: number | string | null;
  fechaCompra?: string | null;
  fechaInstalacion?: string | null;
  fechaGarantia?: string | null;
  vidaUtilAnios?: number | null;
  fechaRetiro?: string | null;
  motivoRetiro?: string | null;
  estado: string;
  activo?: boolean;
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

export type DiskIdentifierType = "QR" | "SERIE_FISICA" | "ETIQUETA" | "OTRO";

export interface DiskIdentifierRecord {
  id: number;
  discoId: number;
  tipo: DiskIdentifierType;
  valorOriginal: string;
  valorNormalizado: string;
  principal: boolean;
  activo: boolean;
  fechaRegistro: string;
  registradoPor: string;
}

interface DiskIdentifierResolution {
  encontrado: boolean;
  disco: ApiDisk | null;
  identificador: DiskIdentifierRecord | null;
}

export interface QuickDiskRegistrationResponse {
  resultado: "CREADO" | "EXISTENTE" | "PENDIENTE_VALIDACION";
  disk: DiskRecord | null;
  validacionId: number | null;
  fechaRegistro: string;
  mensaje: string;
}

export interface QuickDiskRegistrationRequest {
  identificador: string;
  tipoIdentificador?: DiskIdentifierType;
  marca: string;
  modelo: string;
  numeroSerie?: string;
  terminal: string;
  reportarDiscrepancia?: boolean;
}

export class ApiResponseError extends Error {
  readonly status: number;
  readonly path: string;

  constructor(message: string, status: number, path: string) {
    super(message);
    this.name = "ApiResponseError";
    this.status = status;
    this.path = path;
  }
}

export interface IdentifierValidationRecord {
  id: number;
  identificador: string;
  discoExistenteId: number | null;
  claveExistente: string | null;
  marcaPropuesta: string;
  modeloPropuesto: string;
  numeroSeriePropuesto: string | null;
  terminalPropuesta: string;
  reportadoPor: string;
  fechaRegistro: string;
  estado: string;
}

export interface RecorderOption {
  id: string;
  nombre: string;
  terminal: string;
  capacidadMaxima: number;
  activo: boolean;
}

export type SharedCatalogKey =
  | "disco.marca"
  | "disco.modelo"
  | "disco.proveedor"
  | "incidencia.tipo"
  | "incidencia.ubicacion"
  | "intervencion.actividad"
  | "intervencion.resultado"
  | "proveedor.tipo"
  | "infraestructura.proveedor"
  | "infraestructura.ubicacion";

export interface SharedCatalogOption {
  id: number;
  catalogo: SharedCatalogKey;
  valor: string;
  creadaPor: string;
  fechaCreacion: string;
}

export interface PreventivePolicy {
  temperaturaMaximaC: number | null;
  sectoresDanadosDesde: number | null;
  horasUsoDesde: number | null;
  activo: boolean;
  actualizadoPor?: string | null;
  fechaActualizacion?: string | null;
}

export interface PreventiveDiskAnalysis {
  discoId: number;
  clave: string;
  terminal?: string | null;
  estado: string;
  temperaturaC?: number | null;
  sectoresDanados?: number | null;
  horasUso?: number | null;
  smart?: string | null;
  proximaRevision?: string | null;
  nivel: "CRITICO" | "ATENCION" | "SIN_ALERTA";
  alertas: string[];
  tendencias: string[];
  tendenciaDisponible: boolean;
  tendenciaAdversa: boolean;
  recomendacion: string;
}

const apiBaseUrl = (import.meta as ImportMeta & { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL ?? "/api";
const operationalUpdateSubscribers = new Set<() => void>();
let operationalEventSource: EventSource | null = null;
let localOperationalListenerAttached = false;

function notifyOperationalUpdateSubscribers() {
  operationalUpdateSubscribers.forEach((subscriber) => subscriber());
}

function handleLocalOperationalUpdate() {
  notifyOperationalUpdateSubscribers();
}

function readCsrfCookie() {
  const token = document.cookie.split("; ").find((cookie) => cookie.startsWith("XSRF-TOKEN="))?.slice("XSRF-TOKEN=".length);
  return token ? decodeURIComponent(token) : "";
}

export async function fetchRecorderOptions(): Promise<RecorderOption[]> {
  const recorders = await apiRequest<Array<{ id: number | string; nombre: string; terminal: string; capacidadMaxima: number; activo: boolean }>>("/grabadores/opciones");
  return recorders.map((recorder) => ({
    id: String(recorder.id),
    nombre: recorder.nombre,
    terminal: recorder.terminal,
    capacidadMaxima: recorder.capacidadMaxima,
    activo: recorder.activo,
  }));
}

export function fetchSharedCatalogOptions(catalog: SharedCatalogKey): Promise<SharedCatalogOption[]> {
  return apiRequest(`/catalogos/${encodeURIComponent(catalog)}/opciones`);
}

export function saveSharedCatalogOption(catalog: SharedCatalogKey, value: string): Promise<SharedCatalogOption> {
  return apiRequest(`/catalogos/${encodeURIComponent(catalog)}/opciones`, {
    method: "POST",
    body: JSON.stringify({ valor: value }),
  });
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
  if (response.status === 403 && unsafe && path !== "/auth/csrf") {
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
    if (["/discos/registro-rapido", "/intervenciones"].includes(path) && response.status >= 400 && response.status < 500) {
      throw new ApiResponseError(detail || "El registro requiere revisión antes de sincronizar.", response.status, path);
    }
    if (response.status === 401 && path === "/auth/login") throw new Error("No se pudo iniciar sesión. Verifica usuario, contraseña y perfil seleccionado.");
    if (response.status === 401) throw new Error("Inicia sesión para continuar.");
    if (response.status === 403) {
      const serverDetail = detail.toLocaleLowerCase("es-MX");
      if (serverDetail.includes("terminal") || serverDetail.includes("alcance") || serverDetail.includes("asignad")) {
        throw new Error("No tienes acceso a esta terminal o a la información solicitada. Verifica tu terminal asignada con Administración.");
      }
      if (path.startsWith("/mantenimiento-preventivo")) {
        throw new Error(method !== "GET"
          ? "Esta configuración preventiva está restringida a Administración."
          : "Tu perfil no tiene acceso de consulta a este módulo preventivo. Verifica tus permisos o el alcance asignado.");
      }
      throw new Error("Acceso denegado (403). Tu perfil no tiene permiso para esta acción. Si debería tenerlo, cierra sesión y vuelve a entrar; si persiste, solicita a Administración la revisión del permiso.");
    }
    if (response.status === 405 && path === "/unidades/captura") {
      throw new Error("El backend activo no reconoce el registro rápido de autobuses. Reinicia Spring Boot con la versión actualizada y vuelve a intentar.");
    }
    if (path.startsWith("/capturas-qr") && [400, 404, 409].includes(response.status)) {
      let detailMessage = "";
      try {
        const parsed: unknown = JSON.parse(detail);
        if (typeof parsed === "object" && parsed !== null && "detail" in parsed && typeof parsed.detail === "string") {
          detailMessage = parsed.detail;
        }
      } catch { /* Use the raw response when it is not a problem-details document. */ }
      throw new Error(detailMessage || detail || "No se pudo procesar la captura QR.");
    }
    if (response.status === 409 && path.startsWith("/recepciones-discos")) throw new Error("El disco ya tiene una recepción activa o el registro fue concluido.");
    if (response.status === 409 && path.includes("/ciclo-vida")) throw new Error(detail || "La transición de ciclo de vida no está permitida.");
    if (response.status === 409 && path === "/discos/actualizacion-masiva") {
      let conflictMessage = "";
      try {
        const parsed: unknown = JSON.parse(detail);
        if (typeof parsed === "object" && parsed !== null && "detail" in parsed && typeof parsed.detail === "string") {
          conflictMessage = parsed.detail;
        }
      } catch { /* The raw response is shown below when it is not a problem-details document. */ }
      throw new Error(conflictMessage || detail || "La edición masiva entra en conflicto con una reserva o el ciclo de vida de un disco.");
    }
    if (response.status === 409 && path.startsWith("/inventario")) throw new Error(detail || "El movimiento de inventario no se pudo completar.");
    if (response.status === 409 && path.startsWith("/discos")) {
      let conflictMessage = "";
      try {
        const parsed: unknown = JSON.parse(detail);
        if (typeof parsed === "object" && parsed !== null && "detail" in parsed && typeof parsed.detail === "string") {
          conflictMessage = parsed.detail;
        }
      } catch { /* The raw response is shown below when it is not a problem-details document. */ }
      throw new Error(conflictMessage || detail || "El disco entra en conflicto con una asignación existente.");
    }
    if (response.status === 400 && path.startsWith("/discos")) {
      let validationMessage = "";
      try {
        const parsed: unknown = JSON.parse(detail);
        if (typeof parsed === "object" && parsed !== null && "detail" in parsed && typeof parsed.detail === "string") {
          validationMessage = parsed.detail;
        }
      } catch { /* The raw response is shown below when it is not a problem-details document. */ }
      throw new Error(validationMessage || detail || "Los datos del disco no son válidos.");
    }
    if (path.startsWith("/solicitudes") && [400, 409].includes(response.status)) {
      let problemDetail = "";
      try {
        const parsed: unknown = JSON.parse(detail);
        if (typeof parsed === "object" && parsed !== null && "detail" in parsed && typeof parsed.detail === "string") {
          problemDetail = parsed.detail;
        }
      } catch { /* Fall back to the response text when it is not a problem-details document. */ }
      throw new Error(problemDetail || detail || "La solicitud no pudo procesarse.");
    }
    if (response.status === 409) throw new Error("Ya existe un disco con esa clave o número de serie.");
    if (response.status === 400) throw new Error("Los datos enviados no son válidos. Revisa la clave, estado y formato de las fechas.");
    throw new Error(detail || `El backend respondió con el estado ${response.status}.`);
  }

  if (unsafe && typeof window !== "undefined") {
    window.dispatchEvent(new Event("gho:operational-data-changed"));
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

export interface QrCaptureRecord {
  id: number;
  discoId: number;
  discoClave: string;
  numeroUnidad: string;
  terminalOrigen: string;
  destino: string;
  nombreChofer: string;
  tieneIncidencia: boolean;
  atendioRevision: boolean;
  tipoIncidencia?: string | null;
  descripcionIncidencia?: string | null;
  incidenciaId?: number | null;
  capturadoPor: string;
  fechaRegistro: string;
}

export interface QrReviewAttention {
  discoId: number;
  fechaAtencion: string;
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

export interface RefaccionRecord {
  id: number;
  codigo: string;
  nombre: string;
  categoria: string;
  terminal: string;
  unidadMedida: string;
  proveedor: string | null;
  stockActual: number;
  cantidadReservada: number;
  stockDisponible: number;
  stockMinimo: number;
  puntoReorden: number;
  stockMaximo: number;
  cantidadSugeridaReposicion: number;
  estadoStock: "SIN_STOCK" | "BAJO_MINIMO" | "REORDENAR" | "NORMAL";
  fechaActualizacion: string;
}

export interface RefaccionReservation {
  id: number;
  refaccionId: number;
  codigo: string;
  nombre: string;
  terminal: string;
  ordenTrabajoId: number;
  ordenTitulo: string;
  cantidadReservada: number;
  cantidadConsumida: number;
  cantidadPendiente: number;
  estado: "ACTIVA" | "PARCIAL" | "CONSUMIDA" | "LIBERADA";
  motivo: string;
  responsable: string;
  fechaReserva: string;
  fechaCierre: string | null;
}

export interface RefaccionMovement {
  id: number;
  tipo: "ENTRADA" | "SALIDA" | "RESERVA" | "LIBERACION" | "CONSUMO";
  cantidad: number;
  stockAntes: number;
  stockDespues: number;
  disponibleAntes: number;
  disponibleDespues: number;
  ordenTrabajoId: number | null;
  motivo: string;
  responsable: string;
  fecha: string;
}

export async function fetchInventorySummary(): Promise<InventorySummary> {
  return apiRequest<InventorySummary>("/inventario/resumen");
}

export async function fetchRefacciones(): Promise<RefaccionRecord[]> {
  return apiRequest<RefaccionRecord[]>("/refacciones");
}

export async function fetchRefaccionReservations(): Promise<RefaccionReservation[]> {
  return apiRequest<RefaccionReservation[]>("/refacciones/reservas");
}

export async function fetchRefaccionMovements(id: number): Promise<RefaccionMovement[]> {
  return apiRequest<RefaccionMovement[]>(`/refacciones/${encodeURIComponent(id)}/movimientos`);
}

export async function createRefaccion(request: {
  codigo: string;
  nombre: string;
  categoria: string;
  terminal: string;
  unidadMedida: string;
  proveedor: string;
  stockInicial: number;
  stockMinimo: number;
  puntoReorden: number;
  stockMaximo: number;
  motivo: string;
}): Promise<RefaccionRecord> {
  return apiRequest<RefaccionRecord>("/refacciones", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export async function updateRefaccionPolicy(id: number, policy: Pick<RefaccionRecord, "stockMinimo" | "puntoReorden" | "stockMaximo">): Promise<RefaccionRecord> {
  return apiRequest<RefaccionRecord>(`/refacciones/${encodeURIComponent(id)}/politica`, {
    method: "PUT",
    body: JSON.stringify(policy),
  });
}

export async function moveRefaccionStock(id: number, request: {
  tipo: "ENTRADA" | "SALIDA";
  cantidad: number;
  motivo: string;
}): Promise<RefaccionRecord> {
  return apiRequest<RefaccionRecord>(`/refacciones/${encodeURIComponent(id)}/movimientos`, {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export async function reserveRefaccion(id: number, request: {
  ordenTrabajoId: number;
  cantidad: number;
  motivo: string;
}): Promise<RefaccionReservation> {
  return apiRequest<RefaccionReservation>(`/refacciones/${encodeURIComponent(id)}/reservas`, {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export async function consumeRefaccionReservation(id: number, request: {
  cantidad: number;
  motivo?: string;
}): Promise<RefaccionReservation> {
  return apiRequest<RefaccionReservation>(`/refacciones/reservas/${encodeURIComponent(id)}/consumo`, {
    method: "PATCH",
    body: JSON.stringify(request),
  });
}

export async function releaseRefaccionReservation(id: number): Promise<RefaccionReservation> {
  return apiRequest<RefaccionReservation>(`/refacciones/reservas/${encodeURIComponent(id)}/liberar`, {
    method: "PATCH",
  });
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
    tipoDisco: disk.tipoDisco ?? "HDD",
    numeroSerie: disk.numeroSerie ?? "",
    unidad: disk.unidad ?? "",
    terminal: disk.terminal ?? "",
    ubicacionResguardo: disk.ubicacionResguardo ?? "",
    terminalPropietaria: disk.terminalPropietaria ?? "",
    edificio: disk.edificio ?? "",
    cuarto: disk.cuarto ?? "",
    rack: disk.rack ?? "",
    dvr: disk.dvr ?? "",
    bahia: disk.bahia ?? "",
    grabadorId: disk.grabadorId == null ? "" : String(disk.grabadorId),
    fechaCompra: disk.fechaCompra ?? "",
    fechaInstalacion: disk.fechaInstalacion ?? "",
    fechaGarantia: disk.fechaGarantia ?? "",
    vidaUtilAnios: disk.vidaUtilAnios ?? 4,
    fechaRetiro: disk.fechaRetiro ?? "",
    motivoRetiro: disk.motivoRetiro ?? "",
    estado: disk.estado as DiskStatus,
    activo: disk.activo ?? true,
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
    tipoDisco: disk.tipoDisco ?? "HDD",
    numeroSerie: disk.numeroSerie || null,
    unidad: disk.unidad || null,
    terminal: disk.terminal || null,
    edificio: disk.edificio || null,
    cuarto: disk.cuarto || null,
    rack: disk.rack || null,
    dvr: disk.dvr || null,
    bahia: disk.bahia || null,
    grabadorId: disk.grabadorId ? Number(disk.grabadorId) : null,
    fechaCompra: disk.fechaCompra || null,
    fechaInstalacion: disk.fechaInstalacion || null,
    fechaGarantia: disk.fechaGarantia || null,
    vidaUtilAnios: disk.vidaUtilAnios || null,
    ...(disk.ubicacionResguardo === undefined ? {} : { ubicacionResguardo: disk.ubicacionResguardo }),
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

export interface DiskLocationRecord {
  discoId: number;
  discoClave: string;
  terminal: string | null;
  unidadClave: string | null;
  unidadNombre: string | null;
  ubicacion: string | null;
  chofer: string | null;
}

export function fetchDiskLocations(): Promise<DiskLocationRecord[]> {
  return apiRequest<DiskLocationRecord[]>("/discos/ubicaciones");
}

export async function fetchDiskById(id: string): Promise<DiskRecord> {
  const disk = await apiRequest<ApiDisk>(`/discos/${encodeURIComponent(id)}`);
  return fromApiDisk(disk);
}

export async function resolveDiskIdentifier(value: string): Promise<{
  disk: DiskRecord | null;
  identifier: DiskIdentifierRecord | null;
}> {
  const result = await apiRequest<DiskIdentifierResolution>(
    `/discos/identificadores/resolver?valor=${encodeURIComponent(value)}`,
  );
  return {
    disk: result.encontrado && result.disco ? fromApiDisk(result.disco) : null,
    identifier: result.identificador,
  };
}

export async function fetchDiskIdentifiers(diskId: string): Promise<DiskIdentifierRecord[]> {
  return apiRequest<DiskIdentifierRecord[]>(`/discos/${encodeURIComponent(diskId)}/identificadores`);
}

export async function addDiskIdentifier(
  diskId: string,
  type: DiskIdentifierType,
  value: string,
): Promise<DiskIdentifierRecord> {
  return apiRequest<DiskIdentifierRecord>(`/discos/${encodeURIComponent(diskId)}/identificadores`, {
    method: "POST",
    body: JSON.stringify({ tipo: type, valor: value }),
  });
}

export async function fetchQrCaptures(diskId: string): Promise<QrCaptureRecord[]> {
  return apiRequest<QrCaptureRecord[]>(`/capturas-qr?discoId=${encodeURIComponent(diskId)}`);
}

export async function fetchQrReviewAttentions(): Promise<QrReviewAttention[]> {
  return apiRequest<QrReviewAttention[]>("/capturas-qr/atenciones");
}

export async function createQrCapture(request: {
  discoId: string;
  claveSincronizacion: string;
  numeroUnidad: string;
  destino: string;
  nombreChofer: string;
  tieneIncidencia: boolean;
  atendioRevision?: boolean;
  tipoIncidencia?: string;
  descripcionIncidencia?: string;
}): Promise<QrCaptureRecord> {
  return apiRequest<QrCaptureRecord>("/capturas-qr", {
    method: "POST",
    body: JSON.stringify({ ...request, discoId: Number(request.discoId) }),
  });
}

export async function createDisk(disk: DiskRecord): Promise<DiskRecord> {
  const created = await apiRequest<ApiDisk>("/discos", { method: "POST", body: JSON.stringify(toApiDisk(disk)) });
  return fromApiDisk(created);
}

export async function createDiskWithIdentifier(
  disk: DiskRecord,
  type: DiskIdentifierType,
  value: string,
): Promise<DiskRecord> {
  const created = await apiRequest<ApiDisk>("/discos/registrar-con-identificador", {
    method: "POST",
    body: JSON.stringify({
      disco: toApiDisk(disk),
      identificador: { tipo: type, valor: value },
    }),
  });
  return fromApiDisk(created);
}

export async function registerDiskQuick(request: QuickDiskRegistrationRequest): Promise<QuickDiskRegistrationResponse> {
  const result = await apiRequest<{
    resultado: QuickDiskRegistrationResponse["resultado"];
    disco: ApiDisk | null;
    validacionId: number | null;
    fechaRegistro: string;
    mensaje: string;
  }>("/discos/registro-rapido", {
    method: "POST",
    body: JSON.stringify(request),
  });
  return {
    ...result,
    disk: result.disco ? fromApiDisk(result.disco) : null,
  };
}

export async function fetchPendingIdentifierValidations(): Promise<IdentifierValidationRecord[]> {
  return apiRequest<IdentifierValidationRecord[]>("/discos/identificadores/validaciones");
}

export async function importDisks(disks: DiskRecord[]): Promise<DiskRecord[]> {
  const created = await apiRequest<ApiDisk[]>("/discos/importar", {
    method: "POST",
    body: JSON.stringify(disks.map(toApiDisk)),
  });
  return created.map(fromApiDisk);
}

export async function applyComparedDiskImport(
  nuevos: DiskRecord[],
  actualizaciones: { discoId: string; disco: DiskRecord }[],
  motivo: string,
): Promise<DiskRecord[]> {
  const saved = await apiRequest<ApiDisk[]>("/discos/importar/comparar/aplicar", {
    method: "POST",
    body: JSON.stringify({
      nuevos: nuevos.map(toApiDisk),
      actualizaciones: actualizaciones.map(({ discoId, disco }) => ({ discoId: Number(discoId), disco: toApiDisk(disco) })),
      motivo,
    }),
  });
  return saved.map(fromApiDisk);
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

export interface TrashedDisk {
  id: number;
  clave: string;
  numeroSerie?: string | null;
  estado: string;
  fechaEliminacion: string;
  eliminadoPor: string;
  motivo: string;
}

export interface DiskVersion {
  id: number;
  usuario: string;
  motivo: string;
  fecha: string;
  snapshotJson: string;
}

export async function fetchDiskTrash(): Promise<TrashedDisk[]> {
  return apiRequest<TrashedDisk[]>("/discos/papelera");
}

export async function deleteDisk(id: string, motivo: string): Promise<void> {
  await apiRequest<void>(`/discos/${encodeURIComponent(id)}`, {
    method: "DELETE",
    body: JSON.stringify({ motivo }),
  });
}

export async function restoreDiskFromTrash(id: number): Promise<DiskRecord> {
  const restored = await apiRequest<ApiDisk>(`/discos/${encodeURIComponent(id)}/restaurar-papelera`, { method: "POST" });
  return fromApiDisk(restored);
}

export async function fetchDiskVersions(id: string): Promise<DiskVersion[]> {
  return apiRequest<DiskVersion[]>(`/discos/${encodeURIComponent(id)}/versiones`);
}

export async function restoreDiskVersion(id: string, versionId: number, motivo: string): Promise<DiskRecord> {
  const restored = await apiRequest<ApiDisk>(`/discos/${encodeURIComponent(id)}/restaurar`, {
    method: "PUT",
    body: JSON.stringify({ versionId, motivo }),
  });
  return fromApiDisk(restored);
}

export interface UserPreference {
  tipo: "FAVORITO" | "FILTRO" | "EXPORTACION" | "BORRADOR";
  clave: string;
  valor: string;
  actualizado: string;
}

export async function fetchUserPreferences(tipo?: UserPreference["tipo"]): Promise<UserPreference[]> {
  const suffix = tipo ? `?tipo=${encodeURIComponent(tipo)}` : "";
  return apiRequest<UserPreference[]>(`/preferencias${suffix}`);
}

export async function saveUserPreference(preference: Pick<UserPreference, "tipo" | "clave" | "valor">): Promise<UserPreference> {
  return apiRequest<UserPreference>("/preferencias", {
    method: "PUT",
    body: JSON.stringify(preference),
  });
}

export async function deleteUserPreference(tipo: UserPreference["tipo"], clave: string): Promise<void> {
  await apiRequest<void>(`/preferencias/${encodeURIComponent(tipo)}/${encodeURIComponent(clave)}`, { method: "DELETE" });
}

export interface OperationalComment {
  id: number;
  tipo: string;
  idRegistro: string;
  usuario: string;
  contenido: string;
  fecha: string;
  comentarioPadreId: number | null;
  importante: boolean;
  privado: boolean;
}

export interface MentionNotification {
  id: number;
  comentarioId: number;
  tipo: string;
  idRegistro: string;
  autor: string;
  resumen: string;
  fecha: string;
  leida: boolean;
}

export interface OperationalNotification {
  id: number;
  discoId: number;
  clave: string;
  terminal: string;
  autor: string;
  fecha: string;
  leida: boolean;
}

export async function fetchOperationalComments(tipo: string, id: string): Promise<OperationalComment[]> {
  const query = new URLSearchParams({ tipo, id });
  return apiRequest<OperationalComment[]>(`/comentarios?${query.toString()}`);
}

export async function createOperationalComment(
  tipo: string,
  id: string,
  contenido: string,
  options: { comentarioPadreId?: number; importante?: boolean; privado?: boolean } = {},
): Promise<OperationalComment> {
  return apiRequest<OperationalComment>("/comentarios", {
    method: "POST",
    body: JSON.stringify({ tipo, id, contenido, ...options }),
  });
}

export async function fetchMentionNotifications(): Promise<MentionNotification[]> {
  return apiRequest<MentionNotification[]>("/comentarios/notificaciones");
}

export async function markMentionNotificationRead(id: number): Promise<void> {
  await apiRequest<void>(`/comentarios/notificaciones/${encodeURIComponent(id)}/leida`, { method: "PATCH" });
}

export async function fetchOperationalNotifications(): Promise<OperationalNotification[]> {
  return apiRequest<OperationalNotification[]>("/notificaciones/operativas");
}

export async function markOperationalNotificationRead(id: number): Promise<void> {
  await apiRequest<void>(`/notificaciones/operativas/${encodeURIComponent(id)}/leida`, { method: "PATCH" });
}

export interface WeeklyInventoryReport {
  id: number;
  semanaInicio: string;
  generadoEn: string;
  cantidadDiscos: number;
}

export async function fetchWeeklyInventoryReports(): Promise<WeeklyInventoryReport[]> {
  return apiRequest<WeeklyInventoryReport[]>("/reportes/inventario-semanal");
}

export async function generateWeeklyInventoryReport(): Promise<WeeklyInventoryReport> {
  return apiRequest<WeeklyInventoryReport>("/reportes/inventario-semanal/generar", { method: "POST" });
}

export async function downloadWeeklyInventoryReport(id: number): Promise<Blob> {
  const response = await sendRequest(`/reportes/inventario-semanal/${encodeURIComponent(id)}/contenido`, undefined, "");
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || `No se pudo descargar el reporte (${response.status}).`);
  }
  return response.blob();
}

export async function downloadWeeklyOperationsReport(from: string, through: string): Promise<Blob> {
  const query = new URLSearchParams({ desde: from, hasta: through });
  const response = await sendRequest(`/reportes/operaciones-semanales/contenido?${query}`, undefined, "");
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(detail || `No se pudo descargar el reporte (${response.status}).`);
  }
  return response.blob();
}

export interface BulkDiskUpdate {
  discoIds: number[];
  terminal?: string;
  unidad?: string;
  edificio?: string;
  cuarto?: string;
  rack?: string;
  dvr?: string;
  bahia?: string;
  estado?: DiskStatus;
  responsableRevision?: string;
  proveedor?: string;
  factura?: string;
  vidaUtilAnios?: number;
  costoCompra?: number;
  fechaCompra?: string;
  fechaInstalacion?: string;
  fechaGarantia?: string;
  motivo: string;
}

export async function updateDisksInBulk(update: BulkDiskUpdate): Promise<DiskRecord[]> {
  const updated = await apiRequest<ApiDisk[]>("/discos/actualizacion-masiva", {
    method: "POST",
    body: JSON.stringify(update),
  });
  return updated.map(fromApiDisk);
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
  ipOrigen?: string | null;
  agenteUsuario?: string | null;
}

export interface IntegrityCase {
  id: number;
  reglaCodigo: string;
  severidad: "CRITICA" | "ALTA" | "MEDIA";
  entidadTipo: string;
  entidadId: string;
  resumen: string;
  evidencia?: string | null;
  estado: "PENDIENTE" | "EN_REVISION" | "RESUELTO";
  fechaPrimeraDeteccion: string;
  ultimaDeteccion: string;
  ocurrencias: number;
  resueltoPor?: string | null;
  fechaResolucion?: string | null;
  notaResolucion?: string | null;
  tecnicoAsignado?: string | null;
  asignadoPor?: string | null;
  fechaAsignacion?: string | null;
  fechaObjetivo?: string | null;
}

export interface IntegrityTechnician {
  id: number;
  nombre: string;
  username: string;
}

export interface IntegrityScanResult {
  fecha: string;
  hallazgosDetectados: number;
  casosNuevos: number;
  casosActualizados: number;
  casos: IntegrityCase[];
}

export interface BackupRestoreTest {
  id: number;
  destino: string;
  resultado: "EXITOSA" | "FALLIDA";
  evidencia: string;
  verificadoPor: string;
  fechaPrueba: string;
}

export interface DatabaseBackup {
  id: number;
  nombreArchivo: string;
  baseDatos: string;
  estado: "EN_PROCESO" | "VERIFICADO" | "FALLIDO" | "VERIFICACION_FALLIDA";
  tamanoBytes?: number | null;
  sha256?: string | null;
  creadoPor: string;
  fechaInicio: string;
  fechaFin?: string | null;
  fechaVerificacion?: string | null;
  detalle?: string | null;
  pruebasRestauracion: BackupRestoreTest[];
}

export interface BackupCenterStatus {
  configurado: boolean;
  mensaje: string;
}

export interface SlaPolicy {
  prioridad: string;
  respuestaMinutos: number | null;
  resolucionMinutos: number | null;
  activo: boolean;
  fechaActivacion: string | null;
  actualizadoPor: string | null;
  fechaActualizacion: string | null;
}

export interface SlaEscalation {
  id: number;
  entidadTipo: "INCIDENCIA" | "ORDEN_TRABAJO";
  entidadId: string;
  fase: "RESPUESTA" | "RESOLUCION";
  prioridad: string;
  fechaObjetivo: string;
  fechaEscalamiento: string;
  responsable: string;
  terminal: string;
  detalle: string;
}

export interface TechnicianWorkload {
  tecnico: string;
  pendientes: number;
  enProceso: number;
  vencidas: number;
  escaladasSla: number;
}

export async function fetchSlaPolicies(): Promise<SlaPolicy[]> {
  return apiRequest<SlaPolicy[]>("/sla/politicas");
}

export async function updateSlaPolicy(
  priority: string,
  policy: Pick<SlaPolicy, "respuestaMinutos" | "resolucionMinutos" | "activo">,
): Promise<SlaPolicy> {
  return apiRequest<SlaPolicy>(`/sla/politicas/${encodeURIComponent(priority)}`, {
    method: "PUT",
    body: JSON.stringify(policy),
  });
}

export async function fetchSlaEscalations(limit = 100): Promise<SlaEscalation[]> {
  return apiRequest<SlaEscalation[]>(`/sla/escalamientos?limite=${limit}`);
}

export async function fetchTechnicianWorkload(): Promise<TechnicianWorkload[]> {
  return apiRequest<TechnicianWorkload[]>("/ordenes-trabajo/resumen/carga-tecnicos");
}

export async function fetchBackupCenterStatus(): Promise<BackupCenterStatus> {
  return apiRequest<BackupCenterStatus>("/respaldos/estado");
}

export async function fetchDatabaseBackups(): Promise<DatabaseBackup[]> {
  return apiRequest<DatabaseBackup[]>("/respaldos?limite=100");
}

export async function createDatabaseBackup(): Promise<DatabaseBackup> {
  return apiRequest<DatabaseBackup>("/respaldos", { method: "POST" });
}

export async function verifyDatabaseBackup(id: number): Promise<DatabaseBackup> {
  return apiRequest<DatabaseBackup>(`/respaldos/${id}/verificar`, { method: "POST" });
}

export async function documentRestoreTest(id: number, request: {
  destino: string;
  resultado: BackupRestoreTest["resultado"];
  evidencia: string;
}): Promise<DatabaseBackup> {
  return apiRequest<DatabaseBackup>(`/respaldos/${id}/pruebas-restauracion`, {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export async function fetchIntegrityCases(estado?: IntegrityCase["estado"]): Promise<IntegrityCase[]> {
  const query = estado ? `?estado=${encodeURIComponent(estado)}` : "";
  return apiRequest<IntegrityCase[]>(`/integridad/casos${query}`);
}

export async function fetchIntegrityTechnicians(): Promise<IntegrityTechnician[]> {
  return apiRequest<IntegrityTechnician[]>("/integridad/tecnicos");
}

export async function scanDataIntegrity(): Promise<IntegrityScanResult> {
  return apiRequest<IntegrityScanResult>("/integridad/escaneos", { method: "POST" });
}

export async function assignIntegrityCase(
  id: number,
  technicianUsername: string,
  targetDate: string,
): Promise<IntegrityCase> {
  return apiRequest<IntegrityCase>(`/integridad/casos/${id}/asignacion`, {
    method: "PATCH",
    body: JSON.stringify({ tecnicoUsername: technicianUsername, fechaObjetivo: targetDate }),
  });
}

export async function startIntegrityCaseReview(id: number, note: string): Promise<IntegrityCase> {
  return apiRequest<IntegrityCase>(`/integridad/casos/${id}/revision`, {
    method: "PATCH",
    body: JSON.stringify({ nota: note }),
  });
}

export async function updateIntegrityCase(
  id: number,
  estado: "EN_REVISION" | "RESUELTO",
  nota: string,
): Promise<IntegrityCase> {
  return apiRequest<IntegrityCase>(`/integridad/casos/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ estado, nota }),
  });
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
  entidadId?: string;
  accion?: string;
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
  activoTipo?: string | null;
  activoId?: string | null;
  tipo: string;
  descripcion: string;
  prioridad: string;
  estado: string;
  responsable: string;
  fechaReporte: string;
  fechaCreacion?: string | null;
  fechaPrimeraRespuesta?: string | null;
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
  checklist?: string[] | null;
}

interface ApiRevision {
  id: number | string;
  discoId: number | string;
  discoClave: string;
  fecha: string;
  fechaRegistro?: string | null;
  terminalCaptura?: string | null;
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
    activoTipo: incident.activoTipo ?? undefined,
    activoId: incident.activoId ?? undefined,
    tipo: incident.tipo,
    descripcion: incident.descripcion,
    prioridad: incident.prioridad as IncidentPriority,
    estado: incident.estado as IncidentStatus,
    responsable: incident.responsable,
    fecha: incident.fechaReporte,
    fechaCreacion: incident.fechaCreacion ?? undefined,
    fechaPrimeraRespuesta: incident.fechaPrimeraRespuesta ?? undefined,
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
      activoTipo: incident.activoTipo,
      activoId: incident.activoId,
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

export async function updateWorkOrderDetails(
  id: string,
  responsible: string,
  activities: string,
  materials: string,
  dueDate?: string,
): Promise<WorkOrderRecord> {
  const updated = await apiRequest<ApiWorkOrder>(`/ordenes-trabajo/${encodeURIComponent(id)}/detalle`, {
    method: "PATCH",
    body: JSON.stringify({
      responsable: responsible,
      actividades: activities,
      materiales: materials,
      ...(dueDate ? { vencimiento: dueDate } : {}),
    }),
  });
  return fromApiWorkOrder(updated);
}

export interface ProjectRecord {
  id: number;
  nombre: string;
  objetivo?: string | null;
  responsable: string;
  estado: "Planeacion" | "Activo" | "Pausado" | "Finalizado";
  fechaInicio?: string | null;
  fechaLimite?: string | null;
  terminalId?: number | null;
  terminalNombre?: string | null;
  totalTareas: number;
  tareasFinalizadas: number;
  fechaCreacion: string;
  fechaActualizacion: string;
}

export interface ProjectTaskRecord {
  id: number;
  proyectoId: number;
  tareaPadreId?: number | null;
  titulo: string;
  descripcion?: string | null;
  responsable: string;
  prioridad: IncidentPriority;
  estado: WorkOrderRecord["estado"];
  fechaLimite?: string | null;
  ordenTrabajoId?: number | null;
  dependencias: number[];
  fechaCreacion: string;
  fechaActualizacion: string;
}

export async function fetchProjects(): Promise<ProjectRecord[]> {
  return apiRequest<ProjectRecord[]>("/proyectos");
}

export async function createProject(project: {
  nombre: string;
  objetivo: string;
  responsable: string;
  fechaInicio?: string;
  fechaLimite?: string;
  terminalId?: number;
}): Promise<ProjectRecord> {
  return apiRequest<ProjectRecord>("/proyectos", { method: "POST", body: JSON.stringify(project) });
}

export async function updateProjectState(id: number, estado: ProjectRecord["estado"]): Promise<ProjectRecord> {
  return apiRequest<ProjectRecord>(`/proyectos/${id}/estado`, {
    method: "PATCH",
    body: JSON.stringify({ estado }),
  });
}

export async function fetchProjectTasks(projectId: number): Promise<ProjectTaskRecord[]> {
  return apiRequest<ProjectTaskRecord[]>(`/proyectos/${projectId}/tareas`);
}

export async function createProjectTask(projectId: number, task: {
  titulo: string;
  descripcion: string;
  responsable: string;
  prioridad: IncidentPriority;
  fechaLimite?: string;
  tareaPadreId?: number;
  ordenTrabajoId?: number;
  dependencias: number[];
}): Promise<ProjectTaskRecord> {
  return apiRequest<ProjectTaskRecord>(`/proyectos/${projectId}/tareas`, {
    method: "POST",
    body: JSON.stringify(task),
  });
}

export async function updateProjectTask(id: number, task: {
  titulo: string;
  descripcion: string;
  responsable: string;
  prioridad: IncidentPriority;
  estado: WorkOrderRecord["estado"];
  fechaLimite?: string;
  ordenTrabajoId?: number;
}): Promise<ProjectTaskRecord> {
  return apiRequest<ProjectTaskRecord>(`/proyectos/tareas/${id}`, {
    method: "PATCH",
    body: JSON.stringify(task),
  });
}

export async function updateProjectTaskDependencies(id: number, dependencias: number[]): Promise<ProjectTaskRecord> {
  return apiRequest<ProjectTaskRecord>(`/proyectos/tareas/${id}/dependencias`, {
    method: "PUT",
    body: JSON.stringify({ dependencias }),
  });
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
    checklist: receipt.checklist ?? [],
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
      checklist: receipt.checklist,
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

export async function updateDiskReceptionChecklist(id: string, checklist: string[]): Promise<DiskReceptionRecord> {
  const updated = await apiRequest<ApiDiskReception>(`/recepciones-discos/${encodeURIComponent(id)}/checklist`, {
    method: "PATCH",
    body: JSON.stringify({ checklist }),
  });
  return fromApiDiskReception(updated);
}

function fromApiRevision(revision: ApiRevision): ReviewRecord {
  return {
    id: String(revision.id),
    discoId: String(revision.discoId),
    fecha: revision.fecha,
    fechaRegistro: revision.fechaRegistro ?? undefined,
    terminalCaptura: revision.terminalCaptura,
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

export async function fetchPreventivePolicy(): Promise<PreventivePolicy> {
  return apiRequest<PreventivePolicy>("/mantenimiento-preventivo/politica");
}

export async function updatePreventivePolicy(policy: Omit<PreventivePolicy, "actualizadoPor" | "fechaActualizacion">): Promise<PreventivePolicy> {
  return apiRequest<PreventivePolicy>("/mantenimiento-preventivo/politica", {
    method: "PUT",
    body: JSON.stringify(policy),
  });
}

export async function fetchPreventiveAnalysis(): Promise<PreventiveDiskAnalysis[]> {
  return apiRequest<PreventiveDiskAnalysis[]>("/mantenimiento-preventivo/analisis");
}

interface ApiMovement {
  id: number | string;
  discoId: number | string;
  unidadId?: number | string | null;
  unidadClave?: string | null;
  tipo: string;
  antes: string;
  despues: string;
  responsable: string;
  motivo: string;
  fecha: string;
}

function fromApiMovement(movement: ApiMovement): MovementRecord {
  return {
    id: String(movement.id),
    discoId: String(movement.discoId),
    unidadId: movement.unidadId == null ? undefined : String(movement.unidadId),
    unidadClave: movement.unidadClave ?? undefined,
    tipo: movement.tipo,
    antes: movement.antes,
    ahora: movement.despues,
    responsable: movement.responsable,
    motivo: movement.motivo,
    fecha: movement.fecha,
  };
}

export async function fetchMovements(diskId?: string): Promise<MovementRecord[]> {
  const query = diskId ? `?${new URLSearchParams({ discoId: diskId }).toString()}` : "";
  const movements = await apiRequest<ApiMovement[]>(`/movimientos${query}`);
  return movements.map(fromApiMovement);
}

export async function createMovement(movement: {
  discoId: string;
  tipo: "ASIGNACION" | "TRASLADO" | "RETIRO" | "DEVOLUCION" | "SUSTITUCION";
  terminal: string;
  unidad?: string;
  dvr?: string;
  rack?: string;
  bahia?: string;
  ubicacionResguardo?: string;
  motivo: string;
}): Promise<MovementRecord> {
  const created = await apiRequest<ApiMovement>("/movimientos", {
    method: "POST",
    body: JSON.stringify({ ...movement, discoId: Number(movement.discoId) }),
  });
  return fromApiMovement(created);
}

export interface DiskTransferRequestRecord {
  id: string;
  discoId: string;
  discoClave: string;
  terminalOrigenId: string;
  terminalOrigen: string;
  regionOrigen?: string | null;
  terminalDestinoId: string;
  terminalDestino: string;
  regionDestino?: string | null;
  unidadDestinoId?: string | null;
  unidadDestino?: string | null;
  dvrDestino?: string | null;
  rackDestino?: string | null;
  bahiaDestino?: string | null;
  motivo: string;
  estado: "PENDIENTE" | "APROBADA" | "RECHAZADA";
  solicitadoPor: string;
  fechaSolicitud: string;
  revisadoPor?: string | null;
  fechaRevision?: string | null;
  notaRevision?: string | null;
  movimientoId?: string | null;
}

interface ApiDiskTransferRequest extends Omit<DiskTransferRequestRecord,
  "id" | "discoId" | "terminalOrigenId" | "terminalDestinoId" | "unidadDestinoId" | "movimientoId"> {
  id: number | string;
  discoId: number | string;
  terminalOrigenId: number | string;
  terminalDestinoId: number | string;
  unidadDestinoId?: number | string | null;
  movimientoId?: number | string | null;
}

function fromApiDiskTransferRequest(request: ApiDiskTransferRequest): DiskTransferRequestRecord {
  return {
    ...request,
    id: String(request.id),
    discoId: String(request.discoId),
    terminalOrigenId: String(request.terminalOrigenId),
    terminalDestinoId: String(request.terminalDestinoId),
    unidadDestinoId: request.unidadDestinoId == null ? null : String(request.unidadDestinoId),
    movimientoId: request.movimientoId == null ? null : String(request.movimientoId),
  };
}

export async function fetchDiskTransferRequests(): Promise<DiskTransferRequestRecord[]> {
  const requests = await apiRequest<ApiDiskTransferRequest[]>("/movimientos/traslados");
  return requests.map(fromApiDiskTransferRequest);
}

export async function fetchDiskTransferDestinationTerminals(): Promise<TerminalOption[]> {
  const terminals = await apiRequest<Array<{
    id: number | string;
    nombre: string;
    regionId: number | null;
    regionNombre: string;
  }>>("/movimientos/traslados/terminales-destino");
  return terminals.map((terminal) => ({
    id: String(terminal.id),
    nombre: terminal.nombre,
    activo: true,
    regionId: terminal.regionId,
    regionNombre: terminal.regionNombre,
  }));
}

export async function createDiskTransferRequest(request: {
  discoId: string;
  terminalDestinoId: string;
  unidadDestinoId?: string;
  dvrDestino?: string;
  rackDestino?: string;
  bahiaDestino?: string;
  motivo: string;
}): Promise<DiskTransferRequestRecord> {
  const created = await apiRequest<ApiDiskTransferRequest>("/movimientos/traslados", {
    method: "POST",
    body: JSON.stringify({
      ...request,
      discoId: Number(request.discoId),
      terminalDestinoId: Number(request.terminalDestinoId),
      unidadDestinoId: request.unidadDestinoId ? Number(request.unidadDestinoId) : undefined,
    }),
  });
  return fromApiDiskTransferRequest(created);
}

export async function decideDiskTransferRequest(
  id: string,
  decision: "APROBAR" | "RECHAZAR",
  nota?: string,
): Promise<DiskTransferRequestRecord> {
  const updated = await apiRequest<ApiDiskTransferRequest>(`/movimientos/traslados/${encodeURIComponent(id)}/decision`, {
    method: "PATCH",
    body: JSON.stringify({ decision, nota }),
  });
  return fromApiDiskTransferRequest(updated);
}

export interface ActiveUnitOption {
  id: string;
  clave: string;
  nombre: string;
  terminalNombre?: string | null;
  operador?: string | null;
}

export interface ManagedUnitRecord extends ActiveUnitOption {
  estado: string;
  activo: boolean;
  terminalId?: string | null;
  fechaCreacion: string;
}

interface ApiManagedUnit extends Omit<ManagedUnitRecord, "id" | "terminalId"> {
  id: number | string;
  terminalId?: number | string | null;
}

function fromApiManagedUnit(unit: ApiManagedUnit): ManagedUnitRecord {
  return {
    ...unit,
    id: String(unit.id),
    terminalId: unit.terminalId == null ? null : String(unit.terminalId),
  };
}

export interface TerminalOption {
  id: string;
  nombre: string;
  activo: boolean;
  regionId?: number | null;
  regionNombre?: string | null;
}

export interface TerminalRecord extends TerminalOption {
  codigo: string | null;
  ubicacion: string | null;
  estado: string;
  logoUrl: string | null;
}

export interface RegionRecord {
  id: number;
  codigo: string;
  nombre: string;
  activa: boolean;
}

export interface TerminalRequestRecord {
  id: number;
  solicitante: string;
  nombreTerminal: string;
  codigoTerminal: string;
  ubicacion: string | null;
  estado: "PENDIENTE" | "APROBADA" | "RECHAZADA";
  logoUrl: string | null;
  fechaSolicitud: string;
  terminalAprobadaId: number | null;
  revisadaPor: string | null;
  fechaRevision: string | null;
  motivoRevision: string | null;
}

export interface TerminalProfileRecord {
  terminal: TerminalRecord;
  equipo: Array<{
    id: number;
    nombre: string;
    username: string;
    rol: string;
    activo: boolean;
    fechaCreacion: string;
    terminalId: number | null;
    terminalNombre: string | null;
  }>;
  actividades: Array<{
    id: number;
    unidadClave: string;
    unidadNombre: string;
    discoBajaClave: string;
    discoSubeClave: string;
    posicionDisco: string;
    chofer: string;
    destino: string;
    responsable: string;
    fecha: string;
  }>;
}

export async function fetchTerminalDirectory(): Promise<TerminalRecord[]> {
  return apiRequest<TerminalRecord[]>("/terminales");
}

export async function fetchTerminalRequests(): Promise<TerminalRequestRecord[]> {
  return apiRequest<TerminalRequestRecord[]>("/terminales/solicitudes");
}

export function createTerminalRequest(form: FormData): Promise<TerminalRequestRecord> {
  return apiRequest<TerminalRequestRecord>("/terminales/solicitudes", { method: "POST", body: form });
}

export function approveTerminalRequest(id: number, regionId: number): Promise<TerminalRecord> {
  return apiRequest<TerminalRecord>(`/terminales/solicitudes/${id}/aprobar?regionId=${regionId}`, { method: "POST" });
}

export function rejectTerminalRequest(id: number, motivo: string): Promise<TerminalRequestRecord> {
  return apiRequest<TerminalRequestRecord>(`/terminales/solicitudes/${id}/rechazar`, {
    method: "POST",
    body: JSON.stringify({ motivo }),
  });
}

export function fetchTerminalProfile(id: string): Promise<TerminalProfileRecord> {
  return apiRequest<TerminalProfileRecord>(`/terminales/${encodeURIComponent(id)}/perfil`);
}

export async function fetchManagedUnits(): Promise<ManagedUnitRecord[]> {
  const units = await apiRequest<ApiManagedUnit[]>("/unidades/administracion");
  return units.map(fromApiManagedUnit);
}

export async function createUnit(request: {
  clave: string;
  nombre: string;
  terminalId?: string;
  motivo: string;
}): Promise<ManagedUnitRecord> {
  const unit = await apiRequest<ApiManagedUnit>("/unidades", {
    method: "POST",
    body: JSON.stringify({ ...request, terminalId: request.terminalId ? Number(request.terminalId) : null }),
  });
  return fromApiManagedUnit(unit);
}

export async function updateUnit(id: string, request: {
  nombre: string;
  terminalId?: string;
  activo: boolean;
  motivo: string;
}): Promise<ManagedUnitRecord> {
  const unit = await apiRequest<ApiManagedUnit>(`/unidades/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify({ ...request, terminalId: request.terminalId ? Number(request.terminalId) : null }),
  });
  return fromApiManagedUnit(unit);
}

export async function fetchTerminalOptions(): Promise<TerminalOption[]> {
  const terminals = await apiRequest<Array<{
    id: number | string;
    nombre: string;
    activo: boolean;
    regionId?: number | null;
    regionNombre?: string | null;
  }>>("/terminales/opciones");
  return terminals.map((terminal) => ({
    id: String(terminal.id),
    nombre: terminal.nombre,
    activo: terminal.activo,
    regionId: terminal.regionId ?? null,
    regionNombre: terminal.regionNombre ?? null,
  }));
}

export function fetchRegions(): Promise<RegionRecord[]> {
  return apiRequest<RegionRecord[]>("/regiones");
}

export function createRegion(request: { codigo: string; nombre: string }): Promise<RegionRecord> {
  return apiRequest<RegionRecord>("/regiones", { method: "POST", body: JSON.stringify(request) });
}

export function assignTerminalRegion(terminalId: string, regionId: number): Promise<TerminalRecord> {
  return apiRequest<TerminalRecord>(`/terminales/${encodeURIComponent(terminalId)}/region`, {
    method: "PATCH",
    body: JSON.stringify({ regionId }),
  });
}

export type DailyOperationObservation =
  | "INSTALACION_NORMAL"
  | "REEMPLAZO_POR_FALLA"
  | "MANTENIMIENTO_PREVENTIVO"
  | "MANTENIMIENTO_CORRECTIVO"
  | "OTRA";

export interface DailyTechnicalOperationRecord {
  id: string;
  unidadId: string;
  unidadClave: string;
  unidadNombre: string;
  bandejaId?: string | null;
  bandejaCodigoQr?: string | null;
  bandejaPosicion?: string | null;
  discoBajaId: string;
  discoBajaClave: string;
  estadoDiscoBaja: string;
  discoSubeId: string;
  discoSubeClave: string;
  estadoDiscoSube: string;
  posicionDisco: "D1" | "D2";
  placa: string | null;
  discoBajaVerificadoFisicamente: boolean;
  chofer: string;
  destino: string;
  ubicacionResguardo: string | null;
  observacion: DailyOperationObservation;
  detalleObservacion: string | null;
  responsable: string;
  fecha: string;
}

export interface BandejaRecord {
  id: string;
  codigoQr: string;
  posicion: string;
  grabadorId: string;
  unidadId: string | null;
  unidad: string | null;
  discoId: string | null;
  discoClave: string | null;
  activa: boolean;
}

export type HandoffPendingType = "Revision" | "Incidencia" | "Orden";

export interface HandoffPendingItem {
  tipo: HandoffPendingType;
  folio: string;
  titulo: string;
  fechaObjetivo?: string | null;
}

export interface ShiftHandoffRecord {
  id: number;
  terminal: string;
  nota: string | null;
  creadoPor: string;
  fechaCreacion: string;
  estado: "PENDIENTE" | "RECIBIDA";
  recibidoPor: string | null;
  fechaRecepcion: string | null;
  pendientes: HandoffPendingItem[];
}

interface ApiShiftHandoff extends Omit<ShiftHandoffRecord, "id"> {
  id: number | string;
}

export async function fetchShiftHandoffs(): Promise<ShiftHandoffRecord[]> {
  const handoffs = await apiRequest<ApiShiftHandoff[]>("/entregas-turno?limite=20");
  return handoffs.map((handoff) => ({ ...handoff, id: Number(handoff.id) }));
}

export function createShiftHandoff(request: {
  terminal: string;
  nota: string;
  pendientes: HandoffPendingItem[];
}): Promise<ShiftHandoffRecord> {
  return apiRequest<ShiftHandoffRecord>("/entregas-turno", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export function acknowledgeShiftHandoff(id: number): Promise<ShiftHandoffRecord> {
  return apiRequest<ShiftHandoffRecord>(`/entregas-turno/${id}/recibir`, { method: "POST" });
}

interface ApiBandeja extends Omit<BandejaRecord, "id" | "grabadorId" | "unidadId" | "discoId"> {
  id: number | string;
  grabadorId: number | string;
  unidadId: number | string | null;
  discoId: number | string | null;
}

export async function fetchBandejas(): Promise<BandejaRecord[]> {
  const trays = await apiRequest<ApiBandeja[]>("/bandejas");
  return trays.map((tray) => ({
    ...tray,
    id: String(tray.id),
    grabadorId: String(tray.grabadorId),
    unidadId: tray.unidadId == null ? null : String(tray.unidadId),
    discoId: tray.discoId == null ? null : String(tray.discoId),
  }));
}

export async function reconcileBandejaAssignment(
  trayId: string,
  request: { discoId: string; motivo: string },
): Promise<BandejaRecord> {
  const tray = await apiRequest<ApiBandeja>(`/bandejas/${encodeURIComponent(trayId)}/conciliar`, {
    method: "POST",
    body: JSON.stringify({
      discoId: Number(request.discoId),
      motivo: request.motivo,
      confirmacionFisica: true,
    }),
  });
  return {
    ...tray,
    id: String(tray.id),
    grabadorId: String(tray.grabadorId),
    unidadId: tray.unidadId == null ? null : String(tray.unidadId),
    discoId: tray.discoId == null ? null : String(tray.discoId),
  };
}

interface ApiActiveUnitOption {
  id: number | string;
  clave: string;
  nombre: string;
  terminalNombre?: string | null;
  operador?: string | null;
}

interface ApiDailyTechnicalOperation extends Omit<DailyTechnicalOperationRecord,
  "id" | "unidadId" | "bandejaId" | "discoBajaId" | "discoSubeId"> {
  id: number | string;
  unidadId: number | string;
  bandejaId?: number | string | null;
  discoBajaId: number | string;
  discoSubeId: number | string;
}

function fromApiDailyOperation(operation: ApiDailyTechnicalOperation): DailyTechnicalOperationRecord {
  return {
    ...operation,
    id: String(operation.id),
    unidadId: String(operation.unidadId),
    bandejaId: operation.bandejaId == null ? null : String(operation.bandejaId),
    discoBajaId: String(operation.discoBajaId),
    discoSubeId: String(operation.discoSubeId),
  };
}

export async function fetchActiveUnits(): Promise<ActiveUnitOption[]> {
  const units = await apiRequest<ApiActiveUnitOption[]>("/unidades");
  return units.map((unit) => ({ ...unit, id: String(unit.id) }));
}

export async function createCaptureUnit(clave: string, terminalId?: string): Promise<ActiveUnitOption> {
  const unit = await apiRequest<ApiActiveUnitOption>("/unidades/captura", {
    method: "POST",
    body: JSON.stringify({ clave, terminalId: terminalId ? Number(terminalId) : null }),
  });
  return { ...unit, id: String(unit.id) };
}

export async function fetchDailyTechnicalOperations(): Promise<DailyTechnicalOperationRecord[]> {
  const operations = await apiRequest<ApiDailyTechnicalOperation[]>("/operaciones-diarias");
  return operations.map(fromApiDailyOperation);
}

export async function createDailyTechnicalOperation(request: {
  unidadId: string;
  discoBajaId: string;
  discoSubeId: string;
  posicionDisco: "D1" | "D2";
  placa?: string;
  confirmacionFisicaDiscoBaja: boolean;
  chofer: string;
  destino: string;
  ubicacionResguardo: string;
  observacion: DailyOperationObservation;
  detalleObservacion?: string;
  bandejaCodigoQr?: string;
}): Promise<DailyTechnicalOperationRecord> {
  const created = await apiRequest<ApiDailyTechnicalOperation>("/operaciones-diarias", {
    method: "POST",
    body: JSON.stringify({
      ...request,
      unidadId: Number(request.unidadId),
      discoBajaId: Number(request.discoBajaId),
      discoSubeId: Number(request.discoSubeId),
    }),
  });
  return fromApiDailyOperation(created);
}

export async function createReview(review: {
  solicitudId: string;
  discoId: string;
  fecha: string;
  proximaRevision: string;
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

export interface SupportRequestRecord {
  id: number;
  folio: string;
  tipo: string;
  titulo: string;
  descripcion: string;
  prioridad: IncidentPriority;
  estado: "PENDIENTE_APROBACION" | "APROBADA" | "RECHAZADA";
  solicitante: string;
  discoId: number;
  discoClave: string;
  terminal: string;
  aprobador?: string | null;
  responsable?: string | null;
  notaDecision?: string | null;
  ordenTrabajoId?: number | null;
  fechaVencimiento?: string | null;
  fechaDecision?: string | null;
  fechaCreacion: string;
  fechaActualizacion: string;
}

export async function fetchSupportRequests(): Promise<SupportRequestRecord[]> {
  return apiRequest<SupportRequestRecord[]>("/solicitudes");
}

export async function createSupportRequest(request: {
  discoId: string;
  titulo: string;
  descripcion: string;
  prioridad: IncidentPriority;
}): Promise<SupportRequestRecord> {
  return apiRequest<SupportRequestRecord>("/solicitudes", {
    method: "POST",
    body: JSON.stringify({ ...request, discoId: Number(request.discoId) }),
  });
}

export interface InterventionRecord {
  id: number | string;
  unidadId: number | string;
  unidadClave: string;
  terminalId: number | string | null;
  terminalNombre: string | null;
  bandejaId: number | string | null;
  bandejaCodigo: string | null;
  discoRetiradoId: number | string | null;
  discoRetiradoClave: string | null;
  discoInstaladoId: number | string | null;
  discoInstaladoClave: string | null;
  tecnico: string;
  actividad: string;
  motivo: string;
  observaciones: string | null;
  resultado: string;
  estado: "Pendiente" | "En proceso" | "Finalizada" | "Cancelada";
  fechaInicio: string;
  fechaFin: string | null;
  fechaSincronizacion: string | null;
  claveSincronizacion: string | null;
}

function normalizeIntervention(record: InterventionRecord): InterventionRecord {
  return {
    ...record,
    id: String(record.id),
    unidadId: String(record.unidadId),
    bandejaId: record.bandejaId == null ? null : String(record.bandejaId),
    discoRetiradoId: record.discoRetiradoId == null ? null : String(record.discoRetiradoId),
    discoInstaladoId: record.discoInstaladoId == null ? null : String(record.discoInstaladoId),
  };
}

export interface InterventionFilters {
  tecnico?: string;
  terminal?: string;
  unidadId?: string;
  bandejaId?: string;
  discoId?: string;
  actividad?: string;
  estado?: InterventionRecord["estado"];
  desde?: string;
  hasta?: string;
  page?: string;
  size?: string;
}

export async function fetchInterventions(filters: InterventionFilters = {}): Promise<InterventionRecord[]> {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });
  const queryString = query.toString();
  const suffix = queryString ? `?${queryString}` : "";
  const records = await apiRequest<InterventionRecord[]>(`/intervenciones${suffix}`);
  return records.map(normalizeIntervention);
}

export async function fetchAllInterventions(): Promise<InterventionRecord[]> {
  const pageSize = 500;
  const allRecords: InterventionRecord[] = [];
  for (let page = 0; ; page += 1) {
    const records = await fetchInterventions({ page: String(page), size: String(pageSize) });
    allRecords.push(...records);
    if (records.length < pageSize) return allRecords;
  }
}

export async function createIntervention(request: {
  unidadId: string;
  bandejaId?: string;
  discoRetiradoId?: string;
  discoInstaladoId?: string;
  actividad: string;
  motivo: string;
  observaciones?: string;
  estado: "Pendiente" | "En proceso" | "Finalizada";
  resultado: string;
  fechaInicio: string;
  fechaFin?: string;
  claveSincronizacion?: string;
}): Promise<InterventionRecord> {
  const created = await apiRequest<InterventionRecord>("/intervenciones", {
    method: "POST",
    body: JSON.stringify({
      ...request,
      unidadId: Number(request.unidadId),
      bandejaId: request.bandejaId ? Number(request.bandejaId) : undefined,
      discoRetiradoId: request.discoRetiradoId ? Number(request.discoRetiradoId) : undefined,
      discoInstaladoId: request.discoInstaladoId ? Number(request.discoInstaladoId) : undefined,
    }),
  });
  return normalizeIntervention(created);
}

export async function updateInterventionStatus(id: string, request: {
  estado: "Pendiente" | "En proceso" | "Finalizada" | "Cancelada";
  resultado?: string;
  fechaFin?: string;
  observaciones?: string;
}): Promise<InterventionRecord> {
  const updated = await apiRequest<InterventionRecord>(`/intervenciones/${id}/estado`, {
    method: "PATCH",
    body: JSON.stringify(request),
  });
  return normalizeIntervention(updated);
}

export interface RecordingMetadataRecord {
  id: number | string;
  discoId: number | string;
  discoClave: string;
  unidadId: number | string | null;
  unidadClave: string | null;
  revisionId: number | string | null;
  fechaInicio: string | null;
  fechaFin: string | null;
  camarasDetectadas: number;
  espacioOcupadoGb: number | null;
  espacioDisponibleGb: number | null;
  fechaConsulta: string;
  estadoGrabacion: "DISPONIBLE" | "INCOMPLETA" | "SIN_GRABACIONES" | "NO_VERIFICADA";
  observaciones: string | null;
  responsable: string;
}

export async function fetchRecordingMetadata(discoId?: string): Promise<RecordingMetadataRecord[]> {
  const query = discoId ? `?discoId=${encodeURIComponent(discoId)}` : "";
  const records = await apiRequest<RecordingMetadataRecord[]>(`/metadatos-grabacion${query}`);
  return records.map((record) => ({
    ...record,
    id: String(record.id),
    discoId: String(record.discoId),
    unidadId: record.unidadId == null ? null : String(record.unidadId),
    revisionId: record.revisionId == null ? null : String(record.revisionId),
  }));
}

export async function createRecordingMetadata(request: {
  discoId: string;
  unidadId?: string;
  revisionId?: string;
  fechaInicio?: string;
  fechaFin?: string;
  camarasDetectadas: number;
  espacioOcupadoGb?: number;
  espacioDisponibleGb?: number;
  estadoGrabacion: RecordingMetadataRecord["estadoGrabacion"];
  observaciones?: string;
}): Promise<RecordingMetadataRecord> {
  const created = await apiRequest<RecordingMetadataRecord>("/metadatos-grabacion", {
    method: "POST",
    body: JSON.stringify({
      ...request,
      discoId: Number(request.discoId),
      unidadId: request.unidadId ? Number(request.unidadId) : undefined,
      revisionId: request.revisionId ? Number(request.revisionId) : undefined,
    }),
  });
  return {
    ...created,
    id: String(created.id),
    discoId: String(created.discoId),
    unidadId: created.unidadId == null ? null : String(created.unidadId),
    revisionId: created.revisionId == null ? null : String(created.revisionId),
  };
}

export async function decideSupportRequest(id: number, decision: {
  decision: "APROBAR" | "RECHAZAR";
  responsable?: string;
  fechaVencimiento?: string;
  nota?: string;
}): Promise<SupportRequestRecord> {
  return apiRequest<SupportRequestRecord>(`/solicitudes/${id}/decision`, {
    method: "PATCH",
    body: JSON.stringify(decision),
  });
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

export type InspectionCheckState = "BIEN" | "OBSERVACION" | "NO_APLICA";

export interface PhysicalInspectionRecord {
  id: number;
  unidadId: number;
  unidadClave: string;
  discoId: number | null;
  discoClave: string | null;
  bandejaId: number | null;
  bandejaCodigoQr: string | null;
  autor: string;
  resultado: "SIN_HALLAZGOS" | "CON_HALLAZGOS";
  estadoDisco: InspectionCheckState;
  estadoBandeja: InspectionCheckState;
  estadoConexiones: InspectionCheckState;
  estadoGrabador: InspectionCheckState;
  estadoIdentificacion: InspectionCheckState;
  observaciones: string | null;
  fechaCreacion: string;
}

export async function fetchPhysicalInspections(): Promise<PhysicalInspectionRecord[]> {
  return apiRequest<PhysicalInspectionRecord[]>("/inspecciones-fisicas");
}

export async function createPhysicalInspection(request: {
  unidadId: string;
  discoId?: string;
  bandejaId?: string;
  estadoDisco: InspectionCheckState;
  estadoBandeja: InspectionCheckState;
  estadoConexiones: InspectionCheckState;
  estadoGrabador: InspectionCheckState;
  estadoIdentificacion: InspectionCheckState;
  observaciones?: string;
}): Promise<PhysicalInspectionRecord> {
  return apiRequest<PhysicalInspectionRecord>("/inspecciones-fisicas", {
    method: "POST",
    body: JSON.stringify({
      ...request,
      unidadId: Number(request.unidadId),
      discoId: request.discoId ? Number(request.discoId) : null,
      bandejaId: request.bandejaId ? Number(request.bandejaId) : null,
    }),
  });
}

export interface CorrectionRequestRecord {
  id: number;
  operacionId: number;
  unidadClave: string;
  discoBajaClave: string;
  discoSubeClave: string;
  motivo: string;
  correccionPropuesta: string;
  estado: "PENDIENTE_APROBACION" | "APROBADA" | "RECHAZADA";
  solicitante: string;
  aprobador: string | null;
  notaDecision: string | null;
  fechaCreacion: string;
  fechaDecision: string | null;
}

export async function fetchCorrectionRequests(): Promise<CorrectionRequestRecord[]> {
  return apiRequest<CorrectionRequestRecord[]>("/solicitudes-correccion");
}

export async function createCorrectionRequest(request: {
  operacionId: string;
  motivo: string;
  correccionPropuesta: string;
}): Promise<CorrectionRequestRecord> {
  return apiRequest<CorrectionRequestRecord>("/solicitudes-correccion", {
    method: "POST",
    body: JSON.stringify({ ...request, operacionId: Number(request.operacionId) }),
  });
}

export async function decideCorrectionRequest(id: number, decision: {
  decision: "APROBAR" | "RECHAZAR";
  nota?: string;
}): Promise<CorrectionRequestRecord> {
  return apiRequest<CorrectionRequestRecord>(`/solicitudes-correccion/${encodeURIComponent(id)}/decision`, {
    method: "PATCH",
    body: JSON.stringify(decision),
  });
}

export async function deleteEvidence(id: number): Promise<void> {
  await apiRequest<void>(`/evidencias/${encodeURIComponent(id)}`, { method: "DELETE" });
}
export interface UsuarioResponse {
  id: number;
  nombre: string;
  username: string;
  rol: string;
  activo: boolean;
  fechaCreacion: string;
  terminalId: number | null;
  terminalNombre: string | null;
  jefeId?: number | null;
  jefeNombre?: string | null;
  regionId?: number | null;
  regionNombre?: string | null;
  debeCambiarPassword: boolean;
  terminalesACargoIds?: number[];
}

export interface WorkdayRecord {
  id: number;
  inicio: string;
  fin: string | null;
  minutos: number;
}

export interface MyWorkdayResponse {
  fecha: string;
  enJornada: boolean;
  inicioActual: string | null;
  minutosTrabajados: number;
  registros: WorkdayRecord[];
}

export interface TeamWorkdayRecord {
  usuarioId: number;
  nombre: string;
  username: string;
  rol: string;
  terminal: string | null;
  cuentaActiva: boolean;
  enJornada: boolean;
  inicioActual: string | null;
  minutosTrabajados: number;
}

export async function fetchMyWorkday(): Promise<MyWorkdayResponse> {
  return apiRequest<MyWorkdayResponse>("/jornadas/mi-dia");
}

export async function startMyWorkday(): Promise<MyWorkdayResponse> {
  return apiRequest<MyWorkdayResponse>("/jornadas/iniciar", { method: "POST" });
}

export async function finishMyWorkday(): Promise<MyWorkdayResponse> {
  return apiRequest<MyWorkdayResponse>("/jornadas/finalizar", { method: "POST" });
}

export async function fetchTeamWorkday(): Promise<TeamWorkdayRecord[]> {
  return apiRequest<TeamWorkdayRecord[]>("/jornadas/equipo");
}

export async function fetchUsers(): Promise<UsuarioResponse[]> {
  return apiRequest<UsuarioResponse[]>("/usuarios");
}

export async function fetchAvailableUserRoles(): Promise<string[]> {
  return apiRequest<string[]>("/usuarios/roles-disponibles");
}

export async function createUser(user: {
  nombre: string;
  username: string;
  password: string;
  rol: string;
  terminalId?: string;
  jefeId?: string;
}): Promise<UsuarioResponse> {
  return apiRequest<UsuarioResponse>("/usuarios", {
    method: "POST",
    body: JSON.stringify({
      ...user,
      terminalId: user.terminalId ? Number(user.terminalId) : null,
      jefeId: user.jefeId ? Number(user.jefeId) : null,
    }),
  });
}

export async function assignUserJefe(id: number, jefeId: number | null): Promise<UsuarioResponse> {
  return apiRequest<UsuarioResponse>(`/usuarios/${encodeURIComponent(id)}/jefe`, {
    method: "PATCH",
    body: JSON.stringify({ jefeId }),
  });
}

export async function assignUserTerminal(id: number, terminalId: string): Promise<UsuarioResponse> {
  return apiRequest<UsuarioResponse>(`/usuarios/${encodeURIComponent(id)}/terminal`, {
    method: "PATCH",
    body: JSON.stringify({ terminalId: Number(terminalId) }),
  });
}

export async function updateUserName(id: number, nombre: string): Promise<UsuarioResponse> {
  return apiRequest<UsuarioResponse>(`/usuarios/${encodeURIComponent(id)}/nombre`, {
    method: "PATCH",
    body: JSON.stringify({ nombre }),
  });
}

export async function resetUserPassword(id: number, temporaryPassword: string): Promise<UsuarioResponse> {
  return apiRequest<UsuarioResponse>(`/usuarios/${encodeURIComponent(id)}/password`, {
    method: "PATCH",
    body: JSON.stringify({ temporaryPassword }),
  });
}

export type OperationalFollowupTarget =
  | "OPERACION_DIARIA"
  | "INCIDENCIA"
  | "ORDEN_TRABAJO"
  | "INTERVENCION"
  | "MOVIMIENTO"
  | "RECEPCION";

export interface OperationalFollowupRecord {
  id: number;
  tipoObjetivo: OperationalFollowupTarget;
  idObjetivo: string;
  terminal: string;
  categoria: string;
  prioridad: "Baja" | "Media" | "Alta" | "Critica";
  estado: "Pendiente" | "En proceso" | "Bloqueada" | "Resuelta";
  responsable: string;
  creadoPor: string;
  actualizadoPor: string;
  fechaCreacion: string;
  actualizadoEn: string;
}

export async function fetchOperationalFollowups(): Promise<OperationalFollowupRecord[]> {
  return apiRequest<OperationalFollowupRecord[]>("/seguimientos-operativos");
}

export async function createOperationalFollowup(request: {
  tipoObjetivo: OperationalFollowupTarget;
  idObjetivo: string;
  categoria: string;
  prioridad: OperationalFollowupRecord["prioridad"];
  responsable: string;
}): Promise<OperationalFollowupRecord> {
  return apiRequest<OperationalFollowupRecord>("/seguimientos-operativos", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export async function updateOperationalFollowup(
  id: number,
  request: Pick<OperationalFollowupRecord, "categoria" | "prioridad" | "estado" | "responsable"> & { nota: string },
): Promise<OperationalFollowupRecord> {
  return apiRequest<OperationalFollowupRecord>(`/seguimientos-operativos/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(request),
  });
}

export function subscribeToOperationalUpdates(onUpdate: () => void): () => void {
  operationalUpdateSubscribers.add(onUpdate);
  if (typeof window !== "undefined" && !localOperationalListenerAttached) {
    window.addEventListener("gho:operational-data-changed", handleLocalOperationalUpdate);
    localOperationalListenerAttached = true;
  }
  if (typeof window !== "undefined" && !operationalEventSource) {
    operationalEventSource = new EventSource(`${apiBaseUrl}/actividad-operativa/stream`, { withCredentials: true });
    operationalEventSource.onmessage = notifyOperationalUpdateSubscribers;
  }
  return () => {
    operationalUpdateSubscribers.delete(onUpdate);
    if (operationalUpdateSubscribers.size === 0) {
      operationalEventSource?.close();
      operationalEventSource = null;
      if (typeof window !== "undefined" && localOperationalListenerAttached) {
        window.removeEventListener("gho:operational-data-changed", handleLocalOperationalUpdate);
        localOperationalListenerAttached = false;
      }
    }
  };
}