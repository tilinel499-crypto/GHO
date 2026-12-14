import { createContext, useContext, useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";

export type DiskStatus = "Nuevo" | "Operativo" | "En observacion" | "Proximo a reemplazo" | "Retirado" | "Destruido";
export type LifecycleStage = "Disponible" | "Asignado" | "Pendiente de revisión" | "En revisión" | "Con incidencia" | "En reparación" | "Retirado";
export type SmartStatus = "Excelente" | "Bueno" | "Advertencia" | "Critico";
export type IncidentStatus = "Abierto" | "En proceso" | "Solucionado";
export type IncidentPriority = "Baja" | "Media" | "Alta" | "Critica";
export type ReplacementStage = "Solicitud" | "Aprobacion" | "Asignacion" | "Cambio" | "Cierre";

export interface DiskRecord {
  id: string;
  clave: string;
  marca: string;
  modelo: string;
  capacidadGb: number;
  tipoDisco?: "HDD" | "SSD";
  numeroSerie: string;
  unidad: string;
  terminal: string;
  ubicacionResguardo?: string;
  terminalPropietaria?: string;
  edificio: string;
  cuarto: string;
  rack: string;
  dvr: string;
  bahia: string;
  grabadorId?: string;
  fechaCompra: string;
  fechaInstalacion: string;
  fechaGarantia: string;
  vidaUtilAnios: number;
  fechaRetiro: string;
  motivoRetiro: string;
  estado: DiskStatus;
  activo?: boolean;
  temperaturaC: number;
  horasUso: number;
  smart: SmartStatus;
  sectoresDanados: number;
  ultimaRevision: string;
  proximaRevision: string;
  periodoRevisionDias?: number;
  etapaCicloVida?: LifecycleStage;
  fechaInicioEtapa?: string;
  discoSustitutoId?: string;
  responsableRevision: string;
  resultadoRevision: string;
  proveedor?: string;
  factura?: string;
  costoCompra?: number;
}

export interface ReviewRecord {
  id: string;
  discoId: string;
  fecha: string;
  fechaRegistro?: string;
  terminalCaptura?: string | null;
  responsable: string;
  resultado: string;
  observaciones: string;
  evidencias: string[];
  periodoDias?: number;
  incidenciaId?: string;
  ordenTrabajoId?: string;
  medicionesAntes?: { temperaturaC: number; sectoresDanados: number; horasUso: number; smart: SmartStatus };
  medicionesDespues?: { temperaturaC: number; sectoresDanados: number; horasUso: number; smart: SmartStatus };
}

export interface IncidentRecord {
  id: string;
  discoId: string;
  activoTipo?: string;
  activoId?: string;
  tipo: string;
  descripcion: string;
  responsable: string;
  estado: IncidentStatus;
  fecha: string;
  fechaCreacion?: string;
  fechaPrimeraRespuesta?: string;
  fechaCierre?: string;
  prioridad?: IncidentPriority;
  slaHoras?: number;
  sintomaObservado?: string;
  causaAnalisis?: string;
  estadoCausa?: "NO_EVALUADA" | "SUGERIDA" | "CONFIRMADA";
  accionCorrectiva?: string;
  evidencias?: string[];
  actualizaciones?: { fecha: string; responsable: string; estado: IncidentStatus; nota: string }[];
}

export interface InfrastructureAssetRecord {
  id: string;
  tipo: "UPS" | "Switch" | "Fibra" | "Software";
  nombre: string;
  terminal: string;
  ubicacion: string;
  estado: "Operativo" | "En observacion" | "Fuera de servicio";
  proveedor: string;
  fechaInstalacion: string;
  fechaGarantia: string;
}

export interface TimelineRecord {
  id: string;
  discoId: string;
  fecha: string;
  accion: string;
  usuario: string;
  descripcion: string;
}

export interface ReplacementRecord {
  id: string;
  discoId: string;
  etapa: ReplacementStage;
  responsable: string;
  fecha: string;
  causa?: string;
  discoNuevoId?: string;
  discoNuevoClave?: string;
  fechaCierre?: string;
  costoEstimado?: number;
  costoReal?: number;
}

export interface RecorderRecord {
  id: string;
  tipo: "DVR" | "NVR";
  marca: string;
  modelo: string;
  ip: string;
  terminal: string;
  ubicacion: string;
  camaras: number;
  capacidadMaxima: number;
  discos: string[];
}

export interface RackRecord {
  id: string;
  nombre: string;
  terminal: string;
  edificio: string;
  cuarto: string;
  capacidadUnidades: number;
  grabadores: string[];
}

export interface UserRecord {
  id: string;
  nombre: string;
  usuario: string;
  rol: "Administrador" | "Supervisor" | "Tecnico" | "Consulta" | "Auxiliar" | "Coordinador" | "Jefe" | "Gerente";
  activo: boolean;
}

export interface TerminalRecord {
  id: string;
  nombre: string;
  region: string;
  estado: "Operativa" | "Atencion" | "Critica";
  disponibilidad: number;
  camaras: number;
}

export interface CameraRecord {
  id: string;
  marca: string;
  ubicacion: string;
  estado: "Activa" | "Advertencia" | "Sin grabacion";
  ultimaConexion: string;
  terminal: string;
  grabadorId: string;
}

export interface SparePartRecord {
  id: string;
  nombre: string;
  categoria: string;
  existencia: number;
  minimo: number;
  terminal: string;
}

export interface WorkOrderRecord {
  id: string;
  titulo: string;
  activo: string;
  terminal: string;
  responsable: string;
  prioridad: "Baja" | "Media" | "Alta" | "Critica";
  estado: "Pendiente" | "En proceso" | "Bloqueada" | "Finalizada";
  fecha: string;
  vencimiento?: string;
  incidenciaId?: string;
  actividades?: string;
  materiales?: string;
  fechaInicio?: string;
  fechaCierre?: string;
  resultadoOperativo?: "Volvió a operación" | "Quedó pendiente" | "Fue reemplazado";
  actualizaciones?: { fecha: string; responsable: string; estado: string; nota: string }[];
}

export interface DiskReceptionRecord {
  id: string;
  discoId: string;
  discoClave: string;
  terminal: string;
  recibidoPor: string;
  condicionLlegada: string;
  estado: "Recibido" | "En revisión" | "Devuelto" | "Salida registrada";
  fechaRecepcion: string;
  fechaSalida?: string;
  notaSalida?: string;
  checklist: string[];
}

export interface MovementRecord {
  id: string;
  discoId: string;
  unidadId?: string;
  unidadClave?: string;
  tipo?: string;
  antes: string;
  ahora: string;
  responsable: string;
  motivo?: string;
  fecha: string;
}

export interface AuditRecord {
  id: string;
  usuario: string;
  accion: string;
  activo: string;
  fecha: string;
  antes: string;
  despues: string;
}

export interface ProviderRecord {
  id: string;
  nombre: string;
  tipo: string;
  contacto: string;
  correo: string;
  telefono: string;
  activo: boolean;
}

export interface DocumentRecord {
  id: string;
  titulo: string;
  tipo: "Contrato" | "Factura" | "Evidencia" | "Manual" | "Certificado";
  activo: string;
  fecha: string;
  responsable: string;
  estado: "Activo" | "Archivado";
}

export interface OperationsData {
  discos: DiskRecord[];
  revisiones: ReviewRecord[];
  incidencias: IncidentRecord[];
  historial: TimelineRecord[];
  reemplazos: ReplacementRecord[];
  grabadores: RecorderRecord[];
  racks: RackRecord[];
  usuarios: UserRecord[];
  terminales: TerminalRecord[];
  camaras: CameraRecord[];
  refacciones: SparePartRecord[];
  ordenesTrabajo: WorkOrderRecord[];
  movimientos: MovementRecord[];
  auditoria: AuditRecord[];
  proveedores: ProviderRecord[];
  documentos: DocumentRecord[];
  activosInfraestructura: InfrastructureAssetRecord[];
}

const initialData: OperationsData = {
  discos: [
    { id: "d-001", clave: "GHO-ATL-001", marca: "Seagate", modelo: "SkyHawk", capacidadGb: 4000, numeroSerie: "ZDH91M2A", unidad: "1120", terminal: "Atlacomulco", edificio: "Principal", cuarto: "CCTV", rack: "RACK-02", dvr: "DVR-08", bahia: "Slot 3", fechaCompra: "2023-01-10", fechaInstalacion: "2023-01-15", fechaGarantia: "2027-01-10", vidaUtilAnios: 4, fechaRetiro: "", motivoRetiro: "", estado: "Operativo", temperaturaC: 35, horasUso: 18452, smart: "Bueno", sectoresDanados: 0, ultimaRevision: "2026-10-05", proximaRevision: "2026-11-05", responsableRevision: "Carlos Cruz", resultadoRevision: "Sin fallas", proveedor: "Almacen central", factura: "FAC-TEST-001", costoCompra: 3500 },
  ],
  revisiones: [
    { id: "REV-2026-TEST-001", discoId: "d-001", fecha: "2026-10-05", responsable: "Carlos Cruz", resultado: "Realizada", observaciones: "Revision de prueba, lecturas dentro del rango esperado.", evidencias: [] },
  ],
  incidencias: [
    { id: "INC-2026-TEST-001", discoId: "d-001", tipo: "Revision de prueba", descripcion: "Registro de demostracion para validar el flujo de incidencias.", responsable: "Carlos Cruz", estado: "En proceso", fecha: "2026-10-05" },
  ],
  historial: [
    { id: "evt-test-001", discoId: "d-001", fecha: "2026-10-05", accion: "Revision preventiva", usuario: "Carlos Cruz", descripcion: "Registro de demostracion; temperatura y SMART dentro del rango esperado." },
  ],
  reemplazos: [],
  grabadores: [
    { id: "DVR-08", tipo: "DVR", marca: "Hikvision", modelo: "DS-7732NI", ip: "10.20.8.18", terminal: "Atlacomulco", ubicacion: "Principal / CCTV / RACK-02", camaras: 1, capacidadMaxima: 8, discos: ["d-001"] },
  ],
  racks: [
    { id: "rack-atl-02", nombre: "RACK-02", terminal: "Atlacomulco", edificio: "Principal", cuarto: "CCTV", capacidadUnidades: 42, grabadores: ["DVR-08"] },
  ],
  usuarios: [
    { id: "u-01", nombre: "Carlos Cruz", usuario: "ccruz", rol: "Tecnico", activo: true },
  ],
  terminales: [
    { id: "atl", nombre: "Atlacomulco", region: "Estado de Mexico", estado: "Operativa", disponibilidad: 98.4, camaras: 1 },
  ],
  camaras: [
    { id: "CAM-015", marca: "Dahua", ubicacion: "Anden 6", estado: "Activa", ultimaConexion: "2026-10-05 07:32", terminal: "Atlacomulco", grabadorId: "DVR-08" },
  ],
  refacciones: [
    { id: "REF-TEST-001", nombre: "Disco SkyHawk 4 TB", categoria: "Disco", existencia: 1, minimo: 1, terminal: "Atlacomulco" },
  ],
  ordenesTrabajo: [
    { id: "OT-2026-TEST-001", titulo: "Inspeccion preventiva de prueba", activo: "GHO-ATL-001", terminal: "Atlacomulco", responsable: "Carlos Cruz", prioridad: "Media", estado: "Pendiente", fecha: "2026-10-06", vencimiento: "2026-10-13" },
  ],
  movimientos: [],
  auditoria: [
    { id: "AUD-TEST-001", usuario: "Carlos Cruz", accion: "Revision de prueba registrada", activo: "GHO-ATL-001", fecha: "2026-10-05 10:15", antes: "Pendiente", despues: "Sin fallas" },
  ],
  activosInfraestructura: [
    { id: "UPS-ATL-01", tipo: "UPS", nombre: "UPS CCTV principal", terminal: "Atlacomulco", ubicacion: "Principal / CCTV / RACK-02", estado: "Operativo", proveedor: "Almacen Central", fechaInstalacion: "2024-03-12", fechaGarantia: "2027-03-12" },
    { id: "SW-ATL-01", tipo: "Switch", nombre: "Switch PoE acceso", terminal: "Atlacomulco", ubicacion: "Principal / CCTV / RACK-02", estado: "Operativo", proveedor: "Almacen Central", fechaInstalacion: "2024-03-12", fechaGarantia: "2027-03-12" },
    { id: "FIB-ATL-01", tipo: "Fibra", nombre: "Enlace CCTV edificio principal", terminal: "Atlacomulco", ubicacion: "Principal / CCTV", estado: "Operativo", proveedor: "Almacen Central", fechaInstalacion: "2024-03-12", fechaGarantia: "" },
    { id: "SW-CCTV-01", tipo: "Software", nombre: "VMS de monitoreo", terminal: "Atlacomulco", ubicacion: "Centro de monitoreo", estado: "Operativo", proveedor: "Almacen Central", fechaInstalacion: "2024-03-12", fechaGarantia: "2027-03-12" },
  ],
  proveedores: [
    { id: "PROV-TEST-001", nombre: "Almacen Central", tipo: "Proveedor de infraestructura", contacto: "María López", correo: "almacen@gho.example", telefono: "+52 55 0000 0001", activo: true },
  ],
  documentos: [
    { id: "DOC-TEST-001", titulo: "Contrato de mantenimiento preventivo", tipo: "Contrato", activo: "GHO-ATL-001", fecha: "2026-09-15", responsable: "Carlos Cruz", estado: "Activo" },
  ],
};

interface OperationsContextValue {
  data: OperationsData;
  setData: Dispatch<SetStateAction<OperationsData>>;
}

const OperationsContext = createContext<OperationsContextValue | null>(null);
const storageKey = "gho-trazabilidad-operaciones-demo-v2";

function loadData(): OperationsData {
  try {
    const stored = localStorage.getItem(storageKey);
    if (!stored) return initialData;
    const parsed = JSON.parse(stored) as Partial<Record<keyof OperationsData, unknown>>;
    return Object.fromEntries(Object.entries(initialData).map(([key, fallback]) => {
      const saved = parsed[key as keyof OperationsData];
      return [key, Array.isArray(saved) ? saved : fallback];
    })) as OperationsData;
  } catch {
    return initialData;
  }
}

export function OperationsProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<OperationsData>(loadData);

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(data));
  }, [data]);

  return <OperationsContext.Provider value={{ data, setData }}>{children}</OperationsContext.Provider>;
}

export function useOperations() {
  const context = useContext(OperationsContext);
  if (!context) throw new Error("useOperations debe usarse dentro de OperationsProvider");
  return context;
}

export function getDiskRisk(disk: DiskRecord, priorIncidents = 0) {
  let score = 0;
  const ageYears = disk.fechaInstalacion ? (Date.now() - new Date(disk.fechaInstalacion).getTime()) / 31_557_600_000 : 0;
  if (ageYears > 3) score += 30;
  if (disk.horasUso > 20_000) score += 30;
  if (disk.sectoresDanados > 0) score += 20;
  if (priorIncidents > 0) score += 20;
  if (disk.temperaturaC >= 45 || disk.smart === "Critico") score += 20;
  return { score, label: score >= 60 ? "Alto" : score >= 30 ? "Medio" : "Bajo" };
}
