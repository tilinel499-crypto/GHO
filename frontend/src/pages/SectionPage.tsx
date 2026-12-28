import { startTransition, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import Button from "../components/ui/Button";
import AssetWorkspaceNav from "../components/common/AssetWorkspaceNav";
import AssetPhotoGallery from "../components/common/AssetPhotoGallery";
import DiskContextPanel from "../components/common/DiskContextPanel";
import SharedCatalogField from "../components/common/SharedCatalogField";
import OperationalCommentsPanel from "../components/common/OperationalCommentsPanel";
import StatusReasonDialog from "../components/common/StatusReasonDialog";
import { useOperations, getDiskRisk, type CameraRecord, type DiskRecord, type IncidentPriority, type IncidentRecord, type IncidentStatus, type InfrastructureAssetRecord, type ReplacementRecord, type ReplacementStage, type ReviewRecord, type SmartStatus, type WorkOrderRecord } from "../context/OperationsContext";
import { useAuth } from "../context/AuthContext";
import { changeIncidentStatus, changeWorkOrderStatus, createDiskTransferRequest, createIncident, createMovement, createReplacement, createWorkOrder, decideDiskTransferRequest, fetchActiveUnits, fetchAuditEvents, fetchDiskTransferDestinationTerminals, fetchDiskTransferRequests, fetchDisks, fetchIncidents, fetchMovements, fetchReplacements, fetchReviews, fetchUsers, fetchWorkOrders, updateIncidentAnalysis, updateIncidentSla, updateReplacementStage, updateWorkOrderDetails, type ActiveUnitOption, type DiskTransferRequestRecord, type TerminalOption, type UsuarioResponse } from "../services/api";
import { useApiPolling } from "../hooks/useApiPolling";
import { downloadAuditCsv } from "../utils/auditCsv";
import { roleRoutes } from "../config/roleAccess";

interface SectionPageProps {
  title: string;
  subtitle: string;
  type: "discos" | "revisiones" | "alertas" | "reportes" | "reportesOperativos" | "exportaciones" | "trazabilidad" | "incidencias" | "reemplazos" | "grabadores" | "usuarios" | "terminales" | "camaras" | "refacciones" | "mantenimiento" | "ordenes" | "movimientos" | "auditoria" | "riesgos" | "roles" | "configuracion" | "activos";
}

const panelClass = "border-y border-slate-200 bg-white";
const thClass = "bg-slate-100 px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500";
const tdClass = "border-t border-slate-200 px-4 py-3 align-top text-sm text-slate-700";
const incidentTypes = ["Falla de disco", "Perdida de video", "DVR apagado", "Camara sin grabacion"];
const incidentStatuses: IncidentStatus[] = ["Abierto", "En proceso", "Solucionado"];
const replacementStages: ReplacementStage[] = ["Solicitud", "Aprobacion", "Asignacion", "Cambio", "Cierre"];
type PendingStatusChange = { kind: "incident"; id: string; status: IncidentStatus } | { kind: "order"; id: string; status: WorkOrderRecord["estado"] };
const roleModuleColumns = [
  { label: "Trabajo", paths: ["/campo", "/operacion-diaria"] },
  { label: "Activos", paths: ["/discos", "/inventario"] },
  { label: "Reportes", paths: ["/reportes/operativos", "/reportes/ejecutivos"] },
  { label: "Gestión", paths: ["/usuarios", "/integridad", "/auditoria"] },
  { label: "Sincronización", paths: ["/sincronizacion"] },
];
const roleDescriptions: Record<string, string> = {
  Administrador: "Gobierno nacional, cuentas, terminales y auditoría.",
  Coordinador: "Operación local, equipo de la terminal y asignación de órdenes a personal activo.",
  Tecnico: "Diagnóstico, revisiones, intervenciones y órdenes de campo.",
  Auxiliar: "Operación diaria, inspecciones físicas y registro de observaciones.",
  Jefe: "Supervisión de terminales asignadas y su equipo vinculado.",
  Gerente: "Indicadores ejecutivos y costos registrados en modo de solo lectura.",
  Supervisor: "Perfil heredado: coordinación de campo y aprobaciones según sus permisos vigentes.",
  Consulta: "Perfil heredado: consulta de activos e historial en modo de solo lectura.",
};
const roleNames = Object.keys(roleDescriptions);

function SectionPage({ title, subtitle, type }: SectionPageProps) {
  const { data, setData } = useOperations();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [incidentForm, setIncidentForm] = useState(false);
  const [workOrderForm, setWorkOrderForm] = useState(false);
  const [movementForm, setMovementForm] = useState(false);
  const [reviewForm, setReviewForm] = useState(false);
  const [infrastructureAssetForm, setInfrastructureAssetForm] = useState(false);
  const [apiError, setApiError] = useState("");
  const [savingOperation, setSavingOperation] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<PendingStatusChange | null>(null);
  const [statusNote, setStatusNote] = useState("");
  const [workOrderResult, setWorkOrderResult] = useState<WorkOrderRecord["resultadoOperativo"]>();
  const [tableQuery, setTableQuery] = useState("");
  const [evidenceRecordId, setEvidenceRecordId] = useState("");
  const [infrastructureAssetDraft, setInfrastructureAssetDraft] = useState({ tipo: "UPS" as InfrastructureAssetRecord["tipo"], nombre: "", terminal: "", ubicacion: "", proveedor: "", fechaInstalacion: "", fechaGarantia: "" });
  const [incidentDraft, setIncidentDraft] = useState({ discoId: data.discos[0]?.id ?? "", tipo: incidentTypes[0], descripcion: "", responsable: "Carlos Cruz" });
  const [workDraft, setWorkDraft] = useState({ titulo: "", activo: data.discos[0]?.clave ?? "", terminal: data.discos[0]?.terminal ?? "", responsable: "Carlos Cruz", prioridad: "Media" as WorkOrderRecord["prioridad"], vencimiento: "", incidenciaId: "", actividades: "", materiales: "" });
  const [movementDraft, setMovementDraft] = useState({ discoId: data.discos[0]?.id ?? "", unidad: data.discos[0]?.unidad ?? "", terminal: data.discos[0]?.terminal ?? "", dvr: data.discos[0]?.dvr ?? "", rack: data.discos[0]?.rack ?? "", bahia: data.discos[0]?.bahia ?? "", motivo: "" });
  const [movementUnits, setMovementUnits] = useState<ActiveUnitOption[]>([]);
  const [terminals, setTerminals] = useState<TerminalOption[]>([]);
  const [orderAssignees, setOrderAssignees] = useState<UsuarioResponse[]>([]);
  const [transferRequests, setTransferRequests] = useState<DiskTransferRequestRecord[]>([]);
  const [transferDecisionNotes, setTransferDecisionNotes] = useState<Record<string, string>>({});
  const [reviewDraft, setReviewDraft] = useState({ discoId: data.discos[0]?.id ?? "", fecha: new Date().toISOString().slice(0, 10), responsable: "Carlos Cruz", observaciones: "", nextDate: "", evidenceNames: "", temperaturaC: data.discos[0]?.temperaturaC ?? 0, sectoresDanados: data.discos[0]?.sectoresDanados ?? 0, horasUso: data.discos[0]?.horasUso ?? 0, smart: (data.discos[0]?.smart ?? "Bueno") as SmartStatus });
  const [diskFilter, setDiskFilter] = useState("Todos");
  const today = new Date().toISOString().slice(0, 10);
  const isAlerts = type === "alertas";
  const isReports = type === "reportes" || type === "reportesOperativos" || type === "exportaciones";
  const isTraceability = type === "trazabilidad";
  const isReviews = type === "revisiones";
  const isIncidents = type === "incidencias";
  const isReplacements = type === "reemplazos";
  const isRecorders = type === "grabadores";
  const isUsers = type === "usuarios";
  const isTerminalList = type === "terminales";
  const isCameras = type === "camaras";
  const isParts = type === "refacciones";
  const isMaintenance = type === "mantenimiento";
  const isWorkOrders = type === "ordenes";
  const isMovements = type === "movimientos";
  const showMovementForm = movementForm || (isMovements && searchParams.get("new") === "1");
  const isAudit = type === "auditoria";
  const isRisk = type === "riesgos";
  const isRoles = type === "roles";
  const isConfiguration = type === "configuracion";
  const isAssets = type === "activos";
  const isCoordinator = user?.rol === "Coordinador";
  const requestedRecordId = isIncidents ? searchParams.get("incidencia") : isWorkOrders ? searchParams.get("orden") : null;
  const searchTerm = (requestedRecordId ?? tableQuery).trim().toLocaleLowerCase("es-MX");
  const assetWorkspace = isAssets || isTerminalList
    ? "sites"
    : isRecorders || isCameras
      ? "inventory"
      : isParts
        ? "warehouse"
        : isMovements || isTraceability
          ? "history"
          : null;
  useEffect(() => {
    if (!isMovements) return;
    let active = true;
    Promise.all([fetchMovements(), fetchActiveUnits(), fetchDiskTransferDestinationTerminals(), fetchDiskTransferRequests()]).then(([movements, units, terminalOptions, transfers]) => {
      if (active) {
        setData((current) => ({ ...current, movimientos: movements }));
        setMovementUnits(units);
        setTerminals(terminalOptions);
        setTransferRequests(transfers);
      }
    }).catch((loadError: unknown) => {
      if (active) setApiError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los movimientos.");
    });
    return () => { active = false; };
  }, [isMovements, setData]);
  const isExport = type === "exportaciones";
  const isOperationalReport = type === "reportesOperativos";
  const evidenceTargetType = isIncidents ? "INCIDENCIA" : isWorkOrders ? "ORDEN_TRABAJO" : "REVISION";
  const evidenceRecords = isIncidents
    ? data.incidencias.map((record) => ({ id: record.id, label: `${record.id} · ${record.tipo}` }))
    : isWorkOrders
      ? data.ordenesTrabajo.map((record) => ({ id: record.id, label: `${record.id} · ${record.titulo}` }))
      : data.revisiones.map((record) => ({ id: record.id, label: `${record.id} · ${record.fecha} · ${record.resultado}` }));
  const commentTargetType = isIncidents ? "INCIDENCIA" : isWorkOrders ? "ORDEN_TRABAJO" : isReviews ? "REVISION" : isReplacements ? "REEMPLAZO" : isMovements ? "MOVIMIENTO" : null;
  const commentTargets = isIncidents
    ? data.incidencias.map((record) => ({ id: record.id, label: `${record.id} · ${record.tipo}` }))
    : isWorkOrders
      ? data.ordenesTrabajo.map((record) => ({ id: record.id, label: `${record.id} · ${record.titulo}` }))
      : isReviews
        ? data.revisiones.map((record) => ({ id: record.id, label: `${record.id} · ${record.fecha}` }))
        : isReplacements
          ? data.reemplazos.map((record) => ({ id: record.id, label: `${record.id} · ${record.etapa}` }))
            : isMovements
              ? data.movimientos.map((record) => ({ id: record.id, label: `${record.id} · ${record.fecha} · ${record.ahora}` }))
            : [];
  const selectedEvidenceRecord = evidenceRecords.find((record) => record.id === evidenceRecordId) ?? evidenceRecords[0];
  const syncEnabled = isAlerts || isIncidents || isWorkOrders || isReviews;
  const loadedRecordTypes = useRef(new Set<string>());
  const requestedRack = searchParams.get("rack");
  const requestedRecorder = searchParams.get("recorder");
  const batchDiskIds = (searchParams.get("batch") ?? "").split(",").filter(Boolean);
  const requestedCamera = searchParams.get("camera");
  const requestedDisk = searchParams.get("disk");
  const contextDisk = data.discos.find((disk) => disk.id === requestedDisk);
  const incidentDisk = data.discos.find((disk) => disk.id === incidentDraft.discoId);
  const workOrderDisk = data.discos.find((disk) => disk.clave === workDraft.activo);
  const movementDisk = data.discos.find((disk) => disk.id === movementDraft.discoId);
  const cameraRecorderId = data.camaras.find((camera) => camera.id === requestedCamera)?.grabadorId;
  const diskRecorderId = data.discos.find((disk) => disk.id === requestedDisk)?.dvr;
  const resolvedRecorderId = requestedRecorder ?? cameraRecorderId ?? diskRecorderId;
  const filteredRacks = data.racks.filter((rack) => (!requestedRack || rack.id === requestedRack) && (!resolvedRecorderId || rack.grabadores.includes(resolvedRecorderId)));
  const availableOrderAssignees = orderAssignees.filter((assignee) =>
    assignee.activo
    && ["Tecnico", "Auxiliar"].includes(assignee.rol)
    && assignee.terminalNombre?.toLocaleLowerCase("es-MX") === workDraft.terminal.trim().toLocaleLowerCase("es-MX"));

  useEffect(() => {
    if (!isWorkOrders || !isCoordinator) return;
    let active = true;
    fetchUsers().then((users) => {
      if (!active) return;
      const staff = users.filter((item) => item.activo && ["Tecnico", "Auxiliar"].includes(item.rol));
      setOrderAssignees(staff);
      setWorkDraft((current) => {
        const terminalStaff = staff.filter((item) =>
          item.terminalNombre?.toLocaleLowerCase("es-MX") === current.terminal.trim().toLocaleLowerCase("es-MX"));
        return terminalStaff.some((item) => item.username === current.responsable)
          ? current
          : { ...current, responsable: terminalStaff[0]?.username ?? "" };
      });
    }).catch((loadError: unknown) => {
      if (active) setApiError(loadError instanceof Error ? loadError.message : "No se pudo cargar el personal asignable de la terminal.");
    });
    return () => { active = false; };
  }, [isCoordinator, isWorkOrders]);

  useEffect(() => {
    if (!isCoordinator || !orderAssignees.length) return;
    setWorkDraft((current) => {
      const terminalStaff = orderAssignees.filter((item) =>
        item.terminalNombre?.toLocaleLowerCase("es-MX") === current.terminal.trim().toLocaleLowerCase("es-MX"));
      return terminalStaff.some((item) => item.username === current.responsable)
        ? current
        : { ...current, responsable: terminalStaff[0]?.username ?? "" };
    });
  }, [isCoordinator, orderAssignees, workDraft.terminal]);

  const refreshSectionRecords = useCallback(async () => {
    const recordType = isAlerts ? "alertas" : isIncidents ? "incidencias" : isWorkOrders ? "ordenesTrabajo" : "revisiones";
    try {
      if (isAlerts) {
        const [disks, incidents] = await Promise.all([fetchDisks(), fetchIncidents()]);
        startTransition(() => {
          setApiError("");
          setData((current) => ({ ...current, discos: disks, incidencias: incidents }));
        });
        loadedRecordTypes.current.add(recordType);
        return;
      }
      const records = isIncidents ? await fetchIncidents() : isWorkOrders ? await fetchWorkOrders() : await fetchReviews();
      startTransition(() => {
        setApiError("");
        if (isIncidents) setData((current) => ({ ...current, incidencias: records as IncidentRecord[] }));
        else if (isWorkOrders) setData((current) => ({ ...current, ordenesTrabajo: records as WorkOrderRecord[] }));
        else setData((current) => ({ ...current, revisiones: records as ReviewRecord[] }));
      });
      loadedRecordTypes.current.add(recordType);
    } catch (error) {
      if (!loadedRecordTypes.current.has(recordType)) {
        startTransition(() => {
          if (isAlerts) setData((current) => ({ ...current, discos: [], incidencias: [] }));
          else if (isIncidents) setData((current) => ({ ...current, incidencias: [] }));
          else if (isWorkOrders) setData((current) => ({ ...current, ordenesTrabajo: [] }));
          else setData((current) => ({ ...current, revisiones: [] }));
        });
      }
      throw error;
    }
  }, [isAlerts, isIncidents, isWorkOrders, setData]);
  const canRefreshSection = useCallback(
    () => !incidentForm && !workOrderForm && !showMovementForm && !reviewForm && !pendingStatus && !savingOperation && !document.activeElement?.closest("form"),
    [incidentForm, pendingStatus, reviewForm, savingOperation, showMovementForm, workOrderForm],
  );
  const { lastUpdatedAt, error: syncError, isRefreshing, retry } = useApiPolling(refreshSectionRecords, {
    enabled: syncEnabled,
    canRefresh: canRefreshSection,
  });
  const apiLoading = syncEnabled && !lastUpdatedAt && !syncError;
  const matchesTableSearch = (...values: (string | undefined)[]) => !searchTerm || values.some((value) => value?.toLocaleLowerCase("es-MX").includes(searchTerm));
  useEffect(() => {
    const diskId = searchParams.get("disk");
    const disk = data.discos.find((item) => item.id === diskId);
    if (disk) {
      setIncidentDraft((current) => ({ ...current, discoId: disk.id }));
      setMovementDraft((current) => ({ ...current, discoId: disk.id, unidad: disk.unidad, terminal: disk.terminal, dvr: disk.dvr, rack: disk.rack, bahia: disk.bahia }));
      setReviewDraft((current) => ({ ...current, discoId: disk.id, temperaturaC: disk.temperaturaC, sectoresDanados: disk.sectoresDanados, horasUso: disk.horasUso, smart: disk.smart }));
      setWorkDraft((current) => ({
        ...current,
        activo: disk.clave,
        terminal: disk.terminal,
        ...(isWorkOrders && searchParams.get("new") === "1" ? {
          titulo: `Revisión programada · ${disk.clave}`,
          vencimiento: "",
        } : {}),
      }));
    }
    if (isIncidents && searchParams.get("new") === "1") setIncidentForm(true);
    if (isWorkOrders && searchParams.get("new") === "1") setWorkOrderForm(true);
    if (isMaintenance && searchParams.get("new") === "1") setReviewForm(true);
  }, [data.discos, isIncidents, isMaintenance, isWorkOrders, searchParams]);
  const alerts = useMemo(() => data.discos.flatMap((disk) => {
    const result: { id: string; diskId: string; level: string; title: string; detail: string }[] = [];
    if (disk.horasUso >= 20_000 && disk.estado !== "Retirado" && disk.estado !== "Destruido") result.push({ id: `${disk.id}-hours`, diskId: disk.id, level: "Amarilla", title: "Horas de uso elevadas", detail: `${disk.horasUso.toLocaleString("es-MX")} h; regla: mas de 20,000 h.` });
    if (disk.fechaGarantia && disk.fechaGarantia <= new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10) && disk.estado !== "Retirado") result.push({ id: `${disk.id}-warranty`, diskId: disk.id, level: "Naranja", title: "Garantia vencida o proxima", detail: `Fecha registrada: ${disk.fechaGarantia}.` });
    if (disk.proximaRevision && disk.proximaRevision < today && disk.estado !== "Retirado") result.push({ id: `${disk.id}-review`, diskId: disk.id, level: "Roja", title: "Revision vencida", detail: `Debio revisarse el ${disk.proximaRevision}.` });
    if (disk.sectoresDanados > 0 || disk.smart === "Critico") result.push({ id: `${disk.id}-smart`, diskId: disk.id, level: "Critica", title: "Sectores danados / SMART critico", detail: `${disk.sectoresDanados} sectores; estado SMART ${disk.smart}.` });
    if (disk.temperaturaC >= 45) result.push({ id: `${disk.id}-temp`, diskId: disk.id, level: "Naranja", title: "Temperatura elevada", detail: `${disk.temperaturaC} °C; revisar ventilacion del grabador.` });
    return result;
  }), [data.discos, today]);

  async function saveIncident(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingOperation(true);
    setApiError("");
    try {
      const saved = await createIncident({ discoId: incidentDraft.discoId, tipo: incidentDraft.tipo, descripcion: incidentDraft.descripcion, responsable: incidentDraft.responsable, fecha: today, prioridad: "Media", evidencias: [] });
      setData((current) => ({ ...current, incidencias: [saved, ...current.incidencias], auditoria: [{ id: crypto.randomUUID(), usuario: saved.responsable, accion: "Incidencia creada", activo: saved.id, fecha: `${today} 12:00`, antes: "—", despues: saved.estado }, ...current.auditoria], historial: [{ id: crypto.randomUUID(), discoId: saved.discoId, fecha: today, accion: "Incidencia reportada", usuario: saved.responsable, descripcion: `${saved.id}: ${saved.descripcion}` }, ...current.historial] }));
      const currentIndex = batchDiskIds.indexOf(saved.discoId);
      const nextDiskId = currentIndex >= 0 ? batchDiskIds[currentIndex + 1] : undefined;
      if (nextDiskId) {
        setIncidentDraft((current) => ({ ...current, discoId: nextDiskId, descripcion: "" }));
        setSearchParams({ new: "1", disk: nextDiskId, batch: batchDiskIds.join(",") }, { replace: true });
      } else {
        setIncidentForm(false);
        if (currentIndex >= 0) setSearchParams({}, { replace: true });
      }
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "No se pudo guardar la incidencia.");
    } finally {
      setSavingOperation(false);
    }
  }

  async function saveWorkOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingOperation(true);
    setApiError("");
    try {
      const order = await createWorkOrder({ titulo: workDraft.titulo, activo: workDraft.activo, terminal: workDraft.terminal, responsable: workDraft.responsable, prioridad: workDraft.prioridad, fecha: today, vencimiento: workDraft.vencimiento || undefined, incidenciaId: workDraft.incidenciaId || undefined, actividades: workDraft.actividades, materiales: workDraft.materiales });
      const relatedDisk = data.discos.find((disk) => disk.clave === order.activo);
      setData((current) => ({
        ...current,
        ordenesTrabajo: [order, ...current.ordenesTrabajo],
        auditoria: [{ id: crypto.randomUUID(), usuario: order.responsable, accion: "Orden de trabajo creada", activo: order.id, fecha: `${today} 12:00`, antes: "—", despues: order.estado }, ...current.auditoria],
        historial: relatedDisk ? [{ id: crypto.randomUUID(), discoId: relatedDisk.id, fecha: today, accion: "Orden de trabajo creada", usuario: order.responsable, descripcion: `${order.id}: ${order.titulo}` }, ...current.historial] : current.historial,
      }));
      setWorkOrderForm(false);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "No se pudo guardar la orden de trabajo.");
    } finally {
      setSavingOperation(false);
    }
  }

  async function saveWorkOrderStatus(id: string, estado: WorkOrderRecord["estado"], nota: string, resultado?: WorkOrderRecord["resultadoOperativo"]) {
    const order = data.ordenesTrabajo.find((item) => item.id === id);
    if (!order || order.estado === estado) return true;
    setApiError("");
    setSavingOperation(true);
    try {
      const saved = await changeWorkOrderStatus(id, estado, order.responsable, nota, resultado);
      setData((current) => ({
        ...current,
        ordenesTrabajo: current.ordenesTrabajo.map((item) => item.id === id ? saved : item),
        auditoria: [{ id: crypto.randomUUID(), usuario: order.responsable, accion: "Estado de orden actualizado", activo: id, fecha: `${today} 12:00`, antes: order.estado, despues: estado }, ...current.auditoria],
      }));
      return true;
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "No se pudo actualizar la orden.");
      return false;
    } finally {
      setSavingOperation(false);
    }

  }

  function updateWorkOrder(id: string, estado: WorkOrderRecord["estado"]) {
    const order = data.ordenesTrabajo.find((item) => item.id === id);
    if (!order || order.estado === estado) return;
    if (estado === "Finalizada" || estado === "Bloqueada" || order.estado === "Finalizada" || order.estado === "Bloqueada") {
      setStatusNote("");
      setWorkOrderResult(undefined);
      setPendingStatus({ kind: "order", id, status: estado });
      return;
    }
    void saveWorkOrderStatus(id, estado, `Estado actualizado a ${estado}`);
  }

  async function saveMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const disk = data.discos.find((item) => item.id === movementDraft.discoId);
    if (!disk) return;
    setSavingOperation(true);
    setApiError("");
    try {
      const sourceTerminal = terminals.find((terminal) => terminal.nombre.toLocaleLowerCase("es-MX") === disk.terminal.toLocaleLowerCase("es-MX"));
      const destinationTerminal = terminals.find((terminal) => terminal.nombre.toLocaleLowerCase("es-MX") === movementDraft.terminal.toLocaleLowerCase("es-MX"));
      if (sourceTerminal && destinationTerminal && sourceTerminal.regionId !== destinationTerminal.regionId) {
        const destinationUnit = movementUnits.find((unit) => unit.clave === movementDraft.unidad
          && unit.terminalNombre?.toLocaleLowerCase("es-MX") === destinationTerminal.nombre.toLocaleLowerCase("es-MX"));
        const transfer = await createDiskTransferRequest({
          discoId: disk.id,
          terminalDestinoId: destinationTerminal.id,
          unidadDestinoId: destinationUnit?.id,
          dvrDestino: movementDraft.dvr,
          rackDestino: movementDraft.rack,
          bahiaDestino: movementDraft.bahia,
          motivo: movementDraft.motivo.trim(),
        });
        setTransferRequests((current) => [transfer, ...current]);
        closeMovementForm();
        return;
      }
      await createMovement({
        discoId: disk.id,
        tipo: "TRASLADO",
        terminal: movementDraft.terminal,
        unidad: movementDraft.unidad,
        dvr: movementDraft.dvr,
        rack: movementDraft.rack,
        bahia: movementDraft.bahia,
        motivo: movementDraft.motivo.trim(),
      });
      const [disks, movements] = await Promise.all([fetchDisks(), fetchMovements()]);
      setData((current) => ({ ...current, discos: disks, movimientos: movements }));
      const currentIndex = batchDiskIds.indexOf(disk.id);
      const nextDiskId = currentIndex >= 0 ? batchDiskIds[currentIndex + 1] : undefined;
      if (nextDiskId) {
        setSearchParams({ new: "1", disk: nextDiskId, batch: batchDiskIds.join(",") }, { replace: true });
      } else {
        closeMovementForm();
        setMovementDraft((current) => ({ ...current, motivo: "" }));
        if (currentIndex >= 0) setSearchParams({}, { replace: true });
      }
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "No se pudo registrar el movimiento.");
    } finally {
      setSavingOperation(false);
    }
  }

  async function decideTransfer(request: DiskTransferRequestRecord, decision: "APROBAR" | "RECHAZAR") {
    const note = transferDecisionNotes[request.id]?.trim();
    if (decision === "RECHAZAR" && !note) {
      setApiError("Escribe el motivo del rechazo del traslado.");
      return;
    }
    setSavingOperation(true);
    setApiError("");
    try {
      const updated = await decideDiskTransferRequest(request.id, decision, note || undefined);
      setTransferRequests((current) => current.map((item) => item.id === updated.id ? updated : item));
      if (updated.estado === "APROBADA") {
        const [movements, disks] = await Promise.all([fetchMovements(), fetchDisks()]);
        setData((current) => ({ ...current, movimientos: movements, discos: disks }));
      }
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "No se pudo resolver el traslado.");
    } finally {
      setSavingOperation(false);
    }
  }

  function closeMovementForm() {
    setMovementForm(false);
    if (searchParams.get("new") === "1") {
      const next = new URLSearchParams(searchParams);
      next.delete("new");
      setSearchParams(next, { replace: true });
    }
  }

  function saveReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const disk = data.discos.find((item) => item.id === reviewDraft.discoId);
    if (!disk) return;
    const before = { temperaturaC: disk.temperaturaC, sectoresDanados: disk.sectoresDanados, horasUso: disk.horasUso, smart: disk.smart };
    const after = { temperaturaC: reviewDraft.temperaturaC, sectoresDanados: reviewDraft.sectoresDanados, horasUso: reviewDraft.horasUso, smart: reviewDraft.smart };
    const review: ReviewRecord = { id: `REV-${new Date().getFullYear()}-${String(data.revisiones.length + 95).padStart(3, "0")}`, discoId: disk.id, fecha: reviewDraft.fecha, responsable: reviewDraft.responsable, resultado: "Realizada", observaciones: reviewDraft.observaciones, evidencias: reviewDraft.evidenceNames.split(",").map((name) => name.trim()).filter(Boolean), medicionesAntes: before, medicionesDespues: after };
    const delta = `Antes ${before.temperaturaC} C / ${before.sectoresDanados} sectores / ${before.horasUso} h / SMART ${before.smart}; despues ${after.temperaturaC} C / ${after.sectoresDanados} sectores / ${after.horasUso} h / SMART ${after.smart}.`;
    setData((current) => ({
      ...current,
      revisiones: [review, ...current.revisiones],
      discos: current.discos.map((item) => item.id === disk.id ? { ...item, temperaturaC: after.temperaturaC, sectoresDanados: after.sectoresDanados, horasUso: after.horasUso, smart: after.smart, ultimaRevision: review.fecha, proximaRevision: reviewDraft.nextDate, responsableRevision: review.responsable, resultadoRevision: review.observaciones } : item),
      auditoria: [{ id: crypto.randomUUID(), usuario: review.responsable, accion: "Revision registrada", activo: disk.clave, fecha: `${today} 12:00`, antes: disk.resultadoRevision, despues: `${review.observaciones} ${delta}` }, ...current.auditoria],
      historial: [{ id: crypto.randomUUID(), discoId: disk.id, fecha: review.fecha, accion: "Revision preventiva", usuario: review.responsable, descripcion: `${review.observaciones || "Revision preventiva completada."} ${delta}` }, ...current.historial],
    }));
    setReviewForm(false);
  }

  function adjustStock(id: string, amount: number) {
    setData((current) => ({
      ...current,
      refacciones: current.refacciones.map((part) => part.id === id ? { ...part, existencia: Math.max(0, part.existencia + amount) } : part),
      auditoria: [{ id: crypto.randomUUID(), usuario: "Ricardo Gonzalez", accion: "Ajuste de inventario", activo: id, fecha: `${today} 12:00`, antes: String(data.refacciones.find((part) => part.id === id)?.existencia ?? 0), despues: String(Math.max(0, (data.refacciones.find((part) => part.id === id)?.existencia ?? 0) + amount)) }, ...current.auditoria],
    }));
  }

  async function saveIncidentStatus(id: string, estado: IncidentStatus, nota: string) {
    const incident = data.incidencias.find((item) => item.id === id);
    if (!incident || incident.estado === estado) return true;
    setApiError("");
    setSavingOperation(true);
    try {
      const saved = await changeIncidentStatus(id, estado, incident.responsable, nota);
      setData((current) => ({
        ...current,
        incidencias: current.incidencias.map((item) => item.id === id ? saved : item),
        auditoria: [{ id: crypto.randomUUID(), usuario: incident.responsable, accion: "Estado de incidencia actualizado", activo: id, fecha: `${today} 12:00`, antes: incident.estado, despues: estado }, ...current.auditoria],
        historial: [{ id: crypto.randomUUID(), discoId: incident.discoId, fecha: today, accion: `Incidencia ${estado.toLowerCase()}`, usuario: incident.responsable, descripcion: `${incident.id} cambio de estado a ${estado}.` }, ...current.historial],
      }));
      return true;
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "No se pudo actualizar la incidencia.");
      return false;
    } finally {
      setSavingOperation(false);
    }
  }

  function updateIncidentStatus(id: string, estado: IncidentStatus) {
    const incident = data.incidencias.find((item) => item.id === id);
    if (!incident || incident.estado === estado) return;
    if (estado === "Solucionado" || incident.estado === "Solucionado") {
      setStatusNote("");
      setPendingStatus({ kind: "incident", id, status: estado });
      return;
    }
    void saveIncidentStatus(id, estado, `Estado actualizado de ${incident.estado} a ${estado}`);
  }

  async function saveStatusReason(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pendingStatus) return;
    const saved = pendingStatus.kind === "incident"
      ? await saveIncidentStatus(pendingStatus.id, pendingStatus.status, statusNote.trim())
      : await saveWorkOrderStatus(pendingStatus.id, pendingStatus.status, statusNote.trim(), workOrderResult);
    if (saved) {
      setPendingStatus(null);
      setWorkOrderResult(undefined);
    }
  }

  async function advanceReplacement(id: string) {
    const request = data.reemplazos.find((item) => item.id === id);
    if (!request) return;
    const nextStage = replacementStages[replacementStages.indexOf(request.etapa) + 1];
    if (!nextStage) return;
    const saved = await updateReplacementStage(id, { etapa: nextStage });
    setData((current) => ({ ...current, reemplazos: current.reemplazos.map((item) => item.id === saved.id ? saved : item) }));
  }

  function exportCsv(dataset: "discos" | "incidencias") {
    const rows = dataset === "discos" ? data.discos.map((disk) => [disk.clave, disk.terminal, disk.rack, disk.dvr, disk.bahia, disk.estado, disk.smart, disk.horasUso, disk.sectoresDanados, disk.proximaRevision]) : data.incidencias.map((incident) => [incident.id, incident.tipo, incident.estado, incident.responsable, incident.fecha]);
    const headers = dataset === "discos" ? ["Clave", "Terminal", "Rack", "DVR", "Bahia", "Estado", "SMART", "Horas", "Sectores danados", "Proxima revision"] : ["Folio", "Tipo", "Estado", "Responsable", "Fecha"];
    const csv = [headers, ...rows].map((row) => row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = dataset === "discos" ? "inventario-activos-gho.csv" : "incidencias-gho.csv"; link.click(); URL.revokeObjectURL(url);
  }

  function printReport() { window.print(); }

  function saveInfrastructureAsset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const asset: InfrastructureAssetRecord = { id: `${infrastructureAssetDraft.tipo.toUpperCase()}-${Date.now()}`, ...infrastructureAssetDraft, estado: "Operativo" };
    setData((current) => ({ ...current, activosInfraestructura: [asset, ...current.activosInfraestructura] }));
    setInfrastructureAssetForm(false);
    setInfrastructureAssetDraft({ tipo: "UPS", nombre: "", terminal: "", ubicacion: "", proveedor: "", fechaInstalacion: "", fechaGarantia: "" });
  }

  const pageActions = isIncidents ? <Button icon="+" data-shortcut-new onClick={() => setIncidentForm(true)}>Nueva incidencia</Button> : isWorkOrders ? <Button icon="+" data-shortcut-new onClick={() => setWorkOrderForm(true)}>Nueva orden</Button> : isMovements ? <Button icon="⇄" data-shortcut-new onClick={() => setMovementForm(true)}>Registrar movimiento o traslado</Button> : isMaintenance ? <Link className="inline-flex items-center gap-2 bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800" to="/revisiones/nueva">Capturar revision completa</Link> : null;

  if (isReplacements || isAudit) return <div className="mx-auto max-w-7xl">
    <header className="mb-7"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">Operacion · GHO</p><h1 className="mt-2 text-3xl font-bold text-slate-950">{title}</h1><p className="mt-2 text-sm text-slate-500">{subtitle}</p></header>
    {isReplacements ? <><ReplacementControls /><SectionComments tipo="REEMPLAZO" records={commentTargets} /></> : <AuditControls />}
  </div>;

  return <div className="mx-auto max-w-7xl">
    <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">Operacion · GHO</p><h1 className="mt-2 text-3xl font-bold text-slate-950">{title}</h1><p className="mt-2 text-sm text-slate-500">{subtitle}</p></div>{pageActions}</header>

    {assetWorkspace && <AssetWorkspaceNav workspace={assetWorkspace} />}
    {contextDisk && (isIncidents || isWorkOrders || isMovements || isMaintenance) && <DiskContextPanel disk={contextDisk} className="mb-5" />}

    {pendingStatus && <StatusReasonDialog
      title={pendingStatus.status === "Bloqueada" ? "Documentar bloqueo" : pendingStatus.status === "Solucionado" || pendingStatus.status === "Finalizada" ? "Documentar cierre" : "Justificar cambio de estado"}
      description={pendingStatus.kind === "incident" ? `Incidencia ${pendingStatus.id}` : `Orden de trabajo ${pendingStatus.id}`}
      submitLabel={pendingStatus.status === "Bloqueada" ? "Guardar bloqueo" : pendingStatus.status === "Solucionado" || pendingStatus.status === "Finalizada" ? "Guardar cierre" : "Guardar cambio"}
      note={statusNote}
      onNoteChange={setStatusNote}
      result={workOrderResult}
      onResultChange={(value) => setWorkOrderResult(value as WorkOrderRecord["resultadoOperativo"])}
      requireResult={pendingStatus.kind === "order" && pendingStatus.status === "Finalizada"}
      onCancel={() => setPendingStatus(null)}
      onSubmit={saveStatusReason}
      saving={savingOperation}
    />}

    {(apiLoading || apiError || syncError || savingOperation) && <div role={apiError || syncError ? "alert" : "status"} className={`mb-5 border-l-4 px-4 py-3 text-sm ${apiError || syncError ? "border-red-500 bg-red-50 text-red-800" : "border-blue-500 bg-blue-50 text-blue-800"}`}>
      {apiError || syncError || (savingOperation ? "Guardando cambios en el servidor…" : isRefreshing ? "Actualizando registros del servidor…" : "Cargando registros del servidor…")}
      {syncError && <button type="button" className="ml-3 font-semibold underline" onClick={retry}>Reintentar</button>}
    </div>}
    {syncEnabled && lastUpdatedAt && <p className="mb-3 text-right text-xs text-slate-500" aria-live="polite">{isRefreshing ? "Actualizando registros…" : `Última sincronización: ${lastUpdatedAt.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}`}</p>}
    {(isIncidents || isWorkOrders || isReviews) && <div className="mb-4"><label className="sr-only" htmlFor="section-record-search">Buscar en los registros</label><input id="section-record-search" data-shortcut-search className="input w-full max-w-md" value={requestedRecordId ?? tableQuery} onChange={(event) => { setTableQuery(event.target.value); if (requestedRecordId) { const next = new URLSearchParams(searchParams); next.delete("incidencia"); next.delete("orden"); setSearchParams(next, { replace: true }); } }} placeholder={`Buscar ${isIncidents ? "incidencias" : isWorkOrders ? "órdenes" : "revisiones"}… · /`} /></div>}
    {(isIncidents || isWorkOrders || isReviews) && lastUpdatedAt && <section className="mb-5 border-y border-slate-200 bg-white p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><h2 className="text-sm font-bold text-slate-900">Evidencia del registro</h2><p className="mt-1 text-xs text-slate-500">Los archivos se guardan en el servidor y quedan vinculados a este registro.</p></div><label className="block text-xs font-semibold text-slate-600">Registro<select className="input mt-1 min-w-64" value={selectedEvidenceRecord?.id ?? ""} onChange={(event) => setEvidenceRecordId(event.target.value)}><option value="" disabled>Selecciona un registro</option>{evidenceRecords.map((record) => <option key={record.id} value={record.id}>{record.label}</option>)}</select></label></div>
      {selectedEvidenceRecord ? <AssetPhotoGallery assetId={`${evidenceTargetType.toLocaleLowerCase("es-MX")}:${selectedEvidenceRecord.id}`} assetLabel={selectedEvidenceRecord.label} /> : <p className="mt-3 text-sm text-slate-500">Crea o carga un registro antes de adjuntar evidencia.</p>}
    </section>}
    {commentTargetType && !isReplacements && <SectionComments tipo={commentTargetType} records={commentTargets} />}


    {isIncidents && <IncidentControls />}

    {isReplacements && data.reemplazos.some((request) => request.etapa === "Cierre") && <section className="border-y border-slate-200 bg-white p-5"><h2 className="font-bold">Costos reales de reemplazos cerrados</h2><p className="mt-1 text-xs text-slate-500">Captura el importe ejercido al cerrar cada solicitud; no se rellena con el costo estimado.</p><div className="mt-4 space-y-3">{data.reemplazos.filter((request) => request.etapa === "Cierre").map((request) => <label key={request.id} className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-3 text-sm sm:flex-row sm:items-center"><span><strong>{request.id}</strong> · {data.discos.find((disk) => disk.id === request.discoId)?.clave}<span className="mt-1 block text-xs text-slate-500">Estimado: {request.costoEstimado ? `$${request.costoEstimado.toLocaleString("es-MX")} MXN` : "Sin estimado"}</span></span><span className="flex items-center gap-2">Costo real MXN<input className="input max-w-40" type="number" min="0" value={request.costoReal ?? ""} onChange={(event) => setData((current) => ({ ...current, reemplazos: current.reemplazos.map((item) => item.id === request.id ? { ...item, costoReal: Number(event.target.value) || undefined } : item) }))} /></span></label>)}</div></section>}

    {isRecorders && <section className="mb-5 grid gap-3 sm:grid-cols-3">{data.grabadores.map((recorder) => <article key={recorder.id} className="flex items-center gap-3 border-y border-slate-200 bg-white p-3"><QRCodeSVG value={`${window.location.origin}/activos?recorder=${encodeURIComponent(recorder.id)}`} size={64} /><div><p className="text-xs text-slate-500">Etiqueta QR · {recorder.tipo}</p><p className="mt-1 font-bold">{recorder.id}</p><p className="text-xs text-slate-500">{recorder.terminal}</p></div></article>)}</section>}

    {isAssets && <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3"><p className="text-sm text-slate-500">Terminal <span className="px-2 text-slate-300">↓</span> Rack <span className="px-2 text-slate-300">↓</span> DVR / NVR <span className="px-2 text-slate-300">↓</span> Disco <span className="px-2 text-slate-300">↓</span> Camara</p>{(requestedRack || resolvedRecorderId || requestedCamera) && <button className="text-sm font-semibold text-blue-700" onClick={() => setSearchParams({})}>Ver todos los activos</button>}</div>
      <section className="border-y border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Infraestructura complementaria</p><h2 className="mt-1 text-lg font-bold">UPS, switches, fibra y software</h2></div><div className="flex items-center gap-3"><span className="text-xs text-slate-500">{data.activosInfraestructura.length} activos</span><Button variant="secondary" onClick={() => setInfrastructureAssetForm((open) => !open)}>{infrastructureAssetForm ? "Cerrar" : "Agregar activo"}</Button></div></div>
        {infrastructureAssetForm && <form onSubmit={saveInfrastructureAsset} className="mt-4 grid gap-3 border-y border-slate-100 py-4 sm:grid-cols-2 xl:grid-cols-4">
          <label className="text-xs font-semibold">Tipo<select className="input mt-1" value={infrastructureAssetDraft.tipo} onChange={(event) => setInfrastructureAssetDraft({ ...infrastructureAssetDraft, tipo: event.target.value as InfrastructureAssetRecord["tipo"] })}>{["UPS", "Switch", "Fibra", "Software"].map((item) => <option key={item}>{item}</option>)}</select></label>
          {(["nombre", "terminal", "ubicacion", "proveedor", "fechaInstalacion", "fechaGarantia"] as const).map((field) => {
            const label = { nombre: "Nombre", terminal: "Terminal", ubicacion: "Ubicación", proveedor: "Proveedor", fechaInstalacion: "Instalación", fechaGarantia: "Garantía" }[field];
            if (field === "ubicacion" || field === "proveedor") {
              const catalog = field === "ubicacion" ? "infraestructura.ubicacion" : "infraestructura.proveedor";
              const suggestions = data.activosInfraestructura.map((asset) => asset[field]).filter(Boolean);
              return <SharedCatalogField
                key={field}
                id={`infrastructure-${field}`}
                label={label}
                catalog={catalog}
                value={infrastructureAssetDraft[field]}
                suggestions={suggestions}
                onChange={(value) => setInfrastructureAssetDraft((current) => ({ ...current, [field]: value }))}
              />;
            }
            return <label key={field} className="text-xs font-semibold">{label}<input className="input mt-1" type={field.startsWith("fecha") ? "date" : "text"} required={field === "nombre" || field === "terminal"} value={infrastructureAssetDraft[field]} onChange={(event) => setInfrastructureAssetDraft({ ...infrastructureAssetDraft, [field]: event.target.value })} /></label>;
          })}
          <div className="flex items-end"><Button type="submit">Guardar activo</Button></div>
        </form>}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{data.activosInfraestructura.map((asset) => <article key={asset.id} className="border border-slate-200 p-4"><div className="flex items-start justify-between gap-2"><div><p className="text-[10px] font-bold uppercase tracking-wider text-blue-700">{asset.tipo} · {asset.id}</p><h3 className="mt-1 text-sm font-bold text-slate-900">{asset.nombre}</h3></div><HealthBadge health={asset.estado === "Operativo" ? "Excelente" : asset.estado === "En observacion" ? "Atención" : "Crítico"} /></div><p className="mt-3 text-xs text-slate-500">{asset.terminal} · {asset.ubicacion}</p><dl className="mt-3 border-t border-slate-100 pt-3 text-[10px]"><div className="flex justify-between gap-2"><dt className="text-slate-400">Proveedor</dt><dd className="font-semibold text-slate-700">{asset.proveedor || "Sin asignar"}</dd></div><div className="mt-1 flex justify-between gap-2"><dt className="text-slate-400">Garantía</dt><dd className="font-semibold text-slate-700">{asset.fechaGarantia || "No registrada"}</dd></div></dl></article>)}</div>
      </section>
      {filteredRacks.map((rack) => {
        const recorders = data.grabadores.filter((recorder) => rack.grabadores.includes(recorder.id));
        const rackDisks = data.discos.filter((disk) => disk.rack === rack.nombre && disk.terminal === rack.terminal);
        const rackCameras = data.camaras.filter((camera) => camera.terminal === rack.terminal && recorders.some((recorder) => recorder.id === camera.grabadorId));
        const rackHealth = resolveHealth(rackDisks, rackCameras);
        return <article key={rack.id} className="border-y border-slate-200 bg-white">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center"><div className="flex items-center gap-4"><QRCodeSVG value={`${window.location.origin}/activos?rack=${encodeURIComponent(rack.id)}`} size={72} /><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">{rack.terminal} · {rack.edificio} · {rack.cuarto}</p><h2 className="mt-1 text-xl font-bold">{rack.nombre}</h2><p className="mt-1 text-xs text-slate-500">Rack · {rack.capacidadUnidades} U · {recorders.length} grabador(es)</p></div></div><HealthBadge health={rackHealth} /></div>
          <div className="p-5"><AssetPhotoGallery assetId={`rack:${rack.id}`} assetLabel={rack.nombre} /></div>
          <div className="space-y-4 border-t border-slate-200 p-5">{recorders.map((recorder) => {
            const recorderDisks = data.discos.filter((disk) => recorder.discos.includes(disk.id));
            const recorderCameras = data.camaras.filter((camera) => camera.grabadorId === recorder.id);
            const recorderHealth = resolveHealth(recorderDisks, recorderCameras);
            return <section key={recorder.id} className="border-l-2 border-blue-200 pl-4 sm:pl-6">
              <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-3 sm:flex-row sm:items-center"><div className="flex items-center gap-3"><QRCodeSVG value={`${window.location.origin}/activos?recorder=${encodeURIComponent(recorder.id)}`} size={56} /><div><p className="text-xs font-bold uppercase tracking-wider text-slate-500">{recorder.tipo}</p><h3 className="text-base font-bold">{recorder.id} · {recorder.marca} {recorder.modelo}</h3><p className="text-xs text-slate-500">IP {recorder.ip} · {recorder.camaras} cámaras</p></div></div><HealthBadge health={recorderHealth} /></div>
              <div className="py-3"><AssetPhotoGallery assetId={`recorder:${recorder.id}`} assetLabel={recorder.id} /></div>
              <div className="grid gap-4 pt-2 xl:grid-cols-2">
                <div><h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Discos instalados</h4><div className="space-y-2">{recorderDisks.map((disk) => { const risk = getDiskRisk(disk, data.incidencias.filter((incident) => incident.discoId === disk.id).length); return <div key={disk.id} className="border border-slate-200 px-3 py-2"><div className="flex flex-wrap items-center justify-between gap-2"><Link to={`/discos?disk=${encodeURIComponent(disk.id)}`} className="text-sm font-bold">{disk.clave}</Link><span className="text-xs text-slate-500">{disk.bahia} · {disk.horasUso.toLocaleString("es-MX")} h · SMART {disk.smart}</span><HealthBadge health={risk.label === "Alto" ? "Crítico" : risk.label === "Medio" ? "Atención" : "Excelente"} /></div><div className="mt-2 flex flex-wrap gap-3 text-xs"><Link to={`/asistente-tecnico?disk=${disk.id}`} className="font-semibold">Diagnosticar</Link><Link to={`/revisiones/nueva?disk=${disk.id}`} className="font-semibold">Registrar revisión</Link><Link to={`/incidencias?new=1&disk=${disk.id}`} className="font-semibold">Abrir incidencia</Link></div></div>; })}{!recorderDisks.length && <p className="text-xs text-slate-500">Sin discos registrados.</p>}</div></div>
                <div><h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Cámaras conectadas</h4><div className="space-y-2">{recorderCameras.map((camera) => { const linkedDisk = recorderDisks[0]; return <div key={camera.id} className="border border-slate-200 px-3 py-2"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-bold">{camera.id}</p><p className="text-xs text-slate-500">{camera.ubicacion}</p></div><span className="text-xs text-slate-500">{camera.ultimaConexion}</span><HealthBadge health={camera.estado === "Sin grabacion" ? "Crítico" : camera.estado === "Advertencia" ? "Atención" : "Excelente"} /></div><div className="mt-2 flex flex-wrap gap-3 text-xs"><Link to={`/activos?camera=${camera.id}`} className="font-semibold">Ficha 360°</Link>{linkedDisk && <Link to={`/incidencias?new=1&disk=${linkedDisk.id}`} className="font-semibold">Abrir incidencia</Link>}<Link to="/ordenes" className="font-semibold">Ver órdenes</Link></div><div className="mt-3"><AssetPhotoGallery assetId={`camera:${camera.id}`} assetLabel={camera.id} /></div></div>; })}{!recorderCameras.length && <p className="text-xs text-slate-500">Sin cámaras registradas.</p>}</div></div>
              </div>
            </section>;
          })}</div>
        </article>;
      })}
      {!filteredRacks.length && <EmptyState title="No se encontro el activo" detail="El QR o identificador no coincide con un rack o grabador registrado." />}
    </div>}

    {(isExport || isOperationalReport) && <div className="mb-4 flex flex-wrap gap-2 border-b border-slate-200 pb-3">{[["Operativos", "/reportes/operativos"], ["Ejecutivos", "/reportes/ejecutivos"], ["Exportaciones", "/reportes/exportaciones"]].map(([label, path]) => <a key={path} href={path} className={`px-3 py-2 text-sm font-semibold ${path === (isExport ? "/reportes/exportaciones" : "/reportes/operativos") ? "border-b-2 border-blue-700 text-blue-800" : "text-slate-500"}`}>{label}</a>)}</div>}

    {isAlerts && <div className="space-y-4"><div className="flex flex-wrap gap-2 border-b border-slate-200 pb-4">{["20,000+ horas", "Garantia < 30 dias", "Revision vencida", "SMART / sectores", "Temperatura >= 45 C"].map((rule) => <span key={rule} className="border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600">Regla: {rule}</span>)}</div>{alerts.length ? <div className="overflow-x-auto"><table className="w-full min-w-[720px] border-collapse text-left"><thead><tr><th className={thClass}>Nivel</th><th className={thClass}>Alerta</th><th className={thClass}>Disco</th><th className={thClass}>Detalle</th><th className={thClass}>Riesgo</th></tr></thead><tbody>{alerts.map((alert) => <tr key={alert.id}><td className={tdClass}><span className={`font-bold ${alert.level === "Critica" ? "text-red-700" : alert.level === "Roja" ? "text-rose-700" : alert.level === "Naranja" ? "text-orange-700" : "text-amber-700"}`}>{alert.level}</span></td><td className={`${tdClass} font-semibold`}>{alert.title}</td><td className={tdClass}><button className="text-blue-700 underline" onClick={() => { setDiskFilter(alert.diskId); setSearchParams({ disk: alert.diskId }); }}>{data.discos.find((disk) => disk.id === alert.diskId)?.clave}</button></td><td className={tdClass}>{alert.detail}</td><td className={tdClass}>{getDiskRisk(data.discos.find((disk) => disk.id === alert.diskId)!).label}</td></tr>)}</tbody></table></div> : <EmptyState title="Sin alertas activas" detail="Las reglas automaticas no detectan condiciones que requieran atencion." />}</div>}

    {isReviews && <section className={panelClass}><div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-semibold text-slate-900">Programa de mantenimiento</h2><p className="mt-1 text-xs text-slate-500">{data.revisiones.filter((review) => review.fecha <= today && review.resultado !== "Realizada").length} revisiones pendientes o vencidas</p></div><select className="input sm:max-w-xs" aria-label="Filtrar revisiones por disco" value={diskFilter} onChange={(event) => setDiskFilter(event.target.value)}><option value="Todos">Todos los discos</option>{data.discos.map((disk) => <option key={disk.id} value={disk.id}>{disk.clave}</option>)}</select></div><div className="overflow-x-auto"><table className="w-full min-w-[900px] border-collapse text-left"><thead><tr><th className={thClass}>Fecha</th><th className={thClass}>Disco</th><th className={thClass}>Terminal al revisar</th><th className={thClass}>Responsable</th><th className={thClass}>Resultado / tarea</th><th className={thClass}>Estado</th></tr></thead><tbody>{data.revisiones.filter((review) => { const disk = data.discos.find((item) => item.id === review.discoId); return (diskFilter === "Todos" || review.discoId === diskFilter) && matchesTableSearch(review.fecha, review.responsable, review.observaciones, review.resultado, review.terminalCaptura ?? undefined, disk?.clave, disk?.terminal); }).sort((a, b) => a.fecha.localeCompare(b.fecha)).map((review) => { const disk = data.discos.find((item) => item.id === review.discoId); return <tr key={review.id}><td className={tdClass}>{review.fecha}{review.fechaRegistro && <span className="block text-xs text-slate-500">{new Date(review.fechaRegistro).toLocaleString("es-MX")}</span>}</td><td className={`${tdClass} font-semibold`}>{disk?.clave}</td><td className={tdClass}>{review.terminalCaptura ?? disk?.terminal ?? "Sin terminal registrada"}</td><td className={tdClass}>{review.responsable}</td><td className={tdClass}>{review.observaciones}</td><td className={tdClass}><span className={review.fecha < today && review.resultado !== "Realizada" ? "font-bold text-red-700" : "font-semibold text-amber-700"}>{review.resultado}</span></td></tr>; })}</tbody></table></div></section>}

    {isTraceability && <div className="space-y-5"><div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row"><label className="sr-only" htmlFor="trace-disk">Elegir disco</label><select id="trace-disk" className="input sm:max-w-sm" value={diskFilter} onChange={(event) => setDiskFilter(event.target.value)}><option value="Todos">Todos los discos</option>{data.discos.map((disk) => <option key={disk.id} value={disk.id}>{disk.clave}</option>)}</select><span className="self-center text-xs text-slate-500">{data.historial.filter((event) => diskFilter === "Todos" || event.discoId === diskFilter).length} eventos registrados</span></div><div className="border-l-2 border-blue-200 pl-6">{data.historial.filter((event) => diskFilter === "Todos" || event.discoId === diskFilter).sort((a, b) => b.fecha.localeCompare(a.fecha)).map((event) => <article key={event.id} className="relative mb-7 last:mb-0"><span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-white bg-blue-700 ring-2 ring-blue-100" /><p className="text-xs font-semibold text-blue-700">{event.fecha} · {event.usuario}</p><h2 className="mt-1 font-bold text-slate-900">{event.accion}</h2><p className="mt-1 text-sm text-slate-600">{event.descripcion}</p><p className="mt-1 text-xs text-slate-400">{data.discos.find((disk) => disk.id === event.discoId)?.clave}</p></article>)}</div></div>}

    {isIncidents && <div className={panelClass}><div className="overflow-x-auto"><table className="w-full min-w-[850px] border-collapse text-left"><thead><tr><th className={thClass}>Folio / fecha</th><th className={thClass}>Disco / terminal</th><th className={thClass}>Tipo y descripcion</th><th className={thClass}>Responsable</th><th className={thClass}>Estado</th></tr></thead><tbody>{data.incidencias.filter((incident) => { const disk = data.discos.find((item) => item.id === incident.discoId); return matchesTableSearch(incident.id, incident.fecha, incident.tipo, incident.descripcion, incident.responsable, disk?.clave, disk?.terminal); }).map((incident) => { const disk = data.discos.find((item) => item.id === incident.discoId); return <tr key={incident.id}><td className={tdClass}><strong>{incident.id}</strong><span className="mt-1 block text-xs text-slate-500">{incident.fecha}</span></td><td className={tdClass}>{disk?.clave}<span className="mt-1 block text-xs text-slate-500">{disk?.terminal}</span></td><td className={tdClass}><strong>{incident.tipo}</strong><span className="mt-1 block max-w-md text-xs text-slate-500">{incident.descripcion}</span></td><td className={tdClass}>{incident.responsable}</td><td className={tdClass}><select className="input min-w-36" aria-label={`Cambiar estado de incidencia ${incident.id}`} value={incident.estado} onChange={(event) => updateIncidentStatus(incident.id, event.target.value as IncidentStatus)}>{incidentStatuses.map((status) => <option key={status}>{status}</option>)}</select></td></tr>; })}</tbody></table></div></div>}

    {isReplacements && <section className="space-y-3">{data.reemplazos.map((request) => { const disk = data.discos.find((item) => item.id === request.discoId); const stage = replacementStages.indexOf(request.etapa); return <article key={request.id} className="border-y border-slate-200 bg-white p-4"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><p className="text-xs font-semibold uppercase tracking-wider text-blue-700">{request.id} · {request.fecha}</p><h2 className="mt-1 font-bold text-slate-900">{disk?.clave} · {disk?.terminal}</h2><p className="mt-1 text-sm text-slate-500">Responsable: {request.responsable}</p></div><div className="flex gap-2"><Button variant="secondary" onClick={() => { const text = `Solicitud de reemplazo ${request.id} para ${disk?.clave}`; setData((current) => ({ ...current, historial: [{ id: crypto.randomUUID(), discoId: request.discoId, fecha: today, accion: "Aprobacion registrada", usuario: request.responsable, descripcion: text }, ...current.historial] })); advanceReplacement(request.id); }}>Aprobar / avanzar</Button></div></div><ol className="mt-5 grid grid-cols-5 gap-1">{replacementStages.map((item, index) => <li key={item} className="text-center"><div className={`h-1 ${index <= stage ? "bg-emerald-500" : "bg-slate-200"}`} /><p className={`mt-2 text-[10px] sm:text-xs ${index === stage ? "font-bold text-slate-900" : "text-slate-500"}`}>{item}</p></li>)}</ol><AssetPhotoGallery assetId={`reemplazo:${request.id}`} assetLabel={`reemplazo ${request.id}`} /></article>; })}{!data.reemplazos.length && <EmptyState title="No hay reemplazos en curso" detail="Las solicitudes nuevas apareceran en esta vista." />}</section>}

    {isRecorders && <div className="grid gap-5">{data.grabadores.map((recorder) => <article key={recorder.id} className="border-y border-slate-200 bg-white"><div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center"><div><p className="text-xs font-semibold uppercase tracking-wider text-blue-700">{recorder.tipo} · {recorder.id}</p><h2 className="mt-1 text-lg font-bold text-slate-900">{recorder.marca} {recorder.modelo}</h2><p className="mt-1 text-sm text-slate-500">{recorder.terminal} · {recorder.ubicacion}</p></div><span className="text-sm text-slate-600">{recorder.camaras} camaras · {recorder.discos.length}/{recorder.capacidadMaxima} bahias</span></div><div className="grid gap-3 p-5 sm:grid-cols-3"><Info label="Direccion IP" value={recorder.ip} /><Info label="Discos asignados" value={String(recorder.discos.length)} /><Info label="Capacidad maxima" value={`${recorder.capacidadMaxima} discos`} /></div><div className="flex flex-wrap gap-2 border-t border-slate-100 px-5 py-3">{recorder.discos.map((diskId) => { const disk = data.discos.find((item) => item.id === diskId); return <a key={diskId} href={`/discos?disk=${encodeURIComponent(diskId)}`} className="text-sm font-semibold">{disk?.clave ?? "Disco no registrado"}</a>; })}</div></article>)}</div>}

    {isTerminalList && <div className="space-y-5">
      <section className="border-y border-slate-200 bg-white p-5"><div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Cobertura operativa · Vista esquematica</p><h2 className="mt-1 text-lg font-bold">Terminales por region</h2></div><p className="text-xs text-slate-500">Estado derivado de incidencias demo; no es telemetria en tiempo real.</p></div><div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{data.terminales.map((terminal) => { const terminalDisks = data.discos.filter((disk) => disk.terminal === terminal.nombre && disk.estado !== "Retirado"); const openIncidents = data.incidencias.filter((incident) => incident.estado !== "Solucionado" && data.discos.find((disk) => disk.id === incident.discoId)?.terminal === terminal.nombre).length; return <article key={terminal.id} className="border border-slate-200 p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="font-bold text-slate-900">{terminal.nombre}</h3><p className="mt-1 text-xs text-slate-500">{terminal.region}</p></div><span className={`rounded px-2 py-1 text-xs font-bold ${terminal.estado === "Critica" ? "bg-red-100 text-red-800" : terminal.estado === "Atencion" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>{terminal.estado}</span></div><div className="mt-4 grid grid-cols-3 gap-2 text-center"><Info label="Discos" value={String(terminalDisks.length)} /><Info label="Camaras" value={String(terminal.camaras)} /><Info label="Incidencias" value={String(openIncidents)} /></div><div className="mt-4 flex items-center justify-between text-xs"><span className="text-slate-500">Disponibilidad de referencia</span><strong>{terminal.disponibilidad}%</strong></div><div className="mt-2 h-1.5 overflow-hidden bg-slate-100"><div className={`h-full ${terminal.disponibilidad < 96 ? "bg-red-500" : terminal.disponibilidad < 99 ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${terminal.disponibilidad}%` }} /></div></article>; })}</div></section>
      <section className="border-y border-slate-200 bg-white"><h2 className="border-b border-slate-200 px-5 py-4 font-bold">Terminales con incidencias abiertas</h2><div className="divide-y divide-slate-100">{[...data.terminales].map((terminal) => ({ ...terminal, total: data.incidencias.filter((incident) => incident.estado !== "Solucionado" && data.discos.find((disk) => disk.id === incident.discoId)?.terminal === terminal.nombre).length })).sort((a, b) => b.total - a.total).slice(0, 5).map((terminal, index) => <div key={terminal.id} className="flex items-center gap-3 px-5 py-3"><span className="w-7 font-bold text-slate-400">{index + 1}</span><span className="flex-1 text-sm font-semibold">{terminal.nombre}</span><span className="text-sm text-slate-500">{terminal.total} abiertas</span></div>)}</div></section>
    </div>}

    {isCameras && <div className="grid gap-4 xl:grid-cols-2">{data.camaras.map((camera) => { const recorder = data.grabadores.find((item) => item.id === camera.grabadorId); const statusClass = camera.estado === "Activa" ? "text-emerald-700" : camera.estado === "Advertencia" ? "text-amber-700" : "text-red-700"; return <article key={camera.id} className="border-y border-slate-200 bg-white p-5"><div className="flex flex-col gap-4 sm:flex-row sm:items-start"><div className="flex-1"><div className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${camera.estado === "Activa" ? "bg-emerald-500" : camera.estado === "Advertencia" ? "bg-amber-500" : "bg-red-500"}`} /><h2 className="font-bold">{camera.id}</h2><span className={`text-xs font-bold ${statusClass}`}>{camera.estado}</span></div><p className="mt-2 text-sm text-slate-600">{camera.marca} · {camera.ubicacion} · {camera.terminal}</p><p className="mt-1 text-xs text-slate-500">Ultima conexion: {camera.ultimaConexion}</p></div><QRCodeSVG value={`${window.location.origin}/activos?camera=${encodeURIComponent(camera.id)}`} size={76} /></div><div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-center"><Info label="Camara" value={camera.id} /><Info label="Grabador" value={camera.grabadorId} /><Info label="Discos" value={String(recorder?.discos.length ?? 0)} /></div><p className="mt-3 text-xs text-slate-500">Relaciones: camara → {camera.grabadorId} → {recorder?.discos.map((id) => data.discos.find((disk) => disk.id === id)?.clave).join(", ") || "sin discos"}</p><div className="mt-4"><AssetPhotoGallery assetId={`camera:${camera.id}`} assetLabel={camera.id} /></div></article>; })}</div>}

    {isParts && <div className="overflow-x-auto border-y border-slate-200 bg-white"><table className="w-full min-w-[680px] border-collapse text-left"><thead><tr><th className={thClass}>Clave / articulo</th><th className={thClass}>Categoria</th><th className={thClass}>Terminal</th><th className={thClass}>Existencia</th><th className={thClass}>Minimo</th><th className={thClass}>Ajuste</th></tr></thead><tbody>{data.refacciones.map((part) => <tr key={part.id}><td className={`${tdClass} font-semibold`}>{part.id}<span className="mt-1 block text-xs font-normal text-slate-500">{part.nombre}</span></td><td className={tdClass}>{part.categoria}</td><td className={tdClass}>{part.terminal}</td><td className={`${tdClass} font-bold ${part.existencia <= part.minimo ? "text-amber-700" : "text-slate-900"}`}>{part.existencia} {part.existencia <= part.minimo && "· Reponer"}</td><td className={tdClass}>{part.minimo}</td><td className={tdClass}><div className="flex gap-2"><button className="border border-slate-300 px-3 py-1" aria-label={`Quitar una unidad de ${part.nombre}`} onClick={() => adjustStock(part.id, -1)}>−</button><button className="border border-slate-300 px-3 py-1" aria-label={`Agregar una unidad de ${part.nombre}`} onClick={() => adjustStock(part.id, 1)}>+</button></div></td></tr>)}</tbody></table><p className="p-4 text-xs text-slate-400">Los ajustes quedan anotados en la bitacora local de auditoria.</p></div>}

    {isMaintenance && <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]"><section className="border-y border-slate-200 bg-white p-4"><div className="flex items-center justify-between border-b border-slate-200 pb-3"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">{new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric" }).format(new Date())}</p><h2 className="mt-1 font-bold">Calendario preventivo</h2></div><span className="text-xs text-slate-500">Cada fecha usa la proxima revision de inventario</span></div><div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase text-slate-400">{["L", "M", "X", "J", "V", "S", "D"].map((day) => <span key={day} className="py-2">{day}</span>)}</div><div className="grid grid-cols-7 gap-1">{Array.from({ length: 35 }, (_, index) => { const now = new Date(); const first = new Date(now.getFullYear(), now.getMonth(), 1); const firstDay = (first.getDay() + 6) % 7; const day = index - firstDay + 1; const valid = day > 0 && day <= new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(); const date = valid ? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}` : ""; const count = date ? data.discos.filter((disk) => disk.proximaRevision === date).length : 0; return <div key={index} className={`min-h-14 border p-1 text-left text-xs ${valid ? "border-slate-200" : "border-transparent text-slate-300"}`}><span>{valid ? day : ""}</span>{count > 0 && <span className="mt-1 block bg-amber-100 px-1 py-0.5 font-semibold text-amber-800">{count} disco(s)</span>}</div>; })}</div></section><section className="border-y border-slate-200 bg-white"><h2 className="border-b border-slate-200 px-4 py-4 font-bold">Agenda proxima</h2>{data.discos.filter((disk) => disk.proximaRevision).sort((a, b) => a.proximaRevision.localeCompare(b.proximaRevision)).map((disk) => <div key={disk.id} className="flex justify-between gap-3 border-b border-slate-100 px-4 py-3"><div><p className="text-sm font-semibold">{disk.clave}</p><p className="text-xs text-slate-500">{disk.responsableRevision || "Responsable pendiente"}</p></div><time className="text-sm text-slate-600">{disk.proximaRevision}</time></div>)}</section></div>}

    {isWorkOrders && <div className="space-y-3">{data.ordenesTrabajo.filter((order) => matchesTableSearch(order.id, order.fecha, order.titulo, order.activo, order.terminal, order.responsable, order.prioridad, order.estado, order.vencimiento)).map((order) => { const overdue = order.estado !== "Finalizada" && !!order.vencimiento && order.vencimiento < today; return <article key={order.id} className="border-y border-slate-200 bg-white p-4"><div className="flex flex-col gap-4 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">{order.id} · {order.fecha}</p><h2 className="mt-1 font-bold">{order.titulo}</h2><p className="mt-1 text-sm text-slate-500">{order.activo} · {order.terminal} · {order.responsable}</p></div><div><p className="text-xs text-slate-500">Prioridad</p><p className={`mt-1 text-sm font-bold ${order.prioridad === "Critica" ? "text-red-700" : order.prioridad === "Alta" ? "text-orange-700" : "text-slate-700"}`}>{order.prioridad}</p></div><div><p className="text-xs text-slate-500">Fecha objetivo</p><p className={`mt-1 text-sm font-bold ${overdue ? "text-red-700" : "text-slate-700"}`}>{order.vencimiento || "Sin objetivo registrado"}{overdue && " · Vencida"}</p></div>{user?.rol !== "Coordinador" && <label className="text-xs font-semibold text-slate-500">Estado<select className="input mt-1 min-w-36" value={order.estado} onChange={(event) => updateWorkOrder(order.id, event.target.value as WorkOrderRecord["estado"])}>{["Pendiente", "En proceso", "Bloqueada", "Finalizada"].map((status) => <option key={status}>{status}</option>)}</select></label>}</div><div className="mt-4 grid gap-3 border-t border-slate-100 pt-3 text-xs sm:grid-cols-2"><p><strong>Actividades:</strong> {order.actividades || "Sin actividades registradas."}</p><p><strong>Materiales:</strong> {order.materiales || "Sin materiales registrados."}</p>{order.incidenciaId && <p><strong>Incidencia relacionada:</strong> {order.incidenciaId}</p>}{order.resultadoOperativo && <p><strong>Resultado final:</strong> {order.resultadoOperativo}</p>}{order.fechaInicio && <p><strong>Inicio:</strong> {new Date(order.fechaInicio).toLocaleString("es-MX")}</p>}{order.fechaCierre && <p><strong>Cierre:</strong> {new Date(order.fechaCierre).toLocaleString("es-MX")}</p>}</div><AssetPhotoGallery assetId={`orden_trabajo:${order.id}`} assetLabel={`orden ${order.id}`} /></article>; })}{!data.ordenesTrabajo.some((order) => matchesTableSearch(order.id, order.fecha, order.titulo, order.activo, order.terminal, order.responsable, order.prioridad, order.estado, order.vencimiento)) && <EmptyState title={searchTerm ? "Sin resultados" : "Sin ordenes activas"} detail={searchTerm ? "Prueba con otro término de búsqueda." : "Crea una orden para programar una intervencion."} />}</div>}

    {isWorkOrders && <WorkOrderDetailsControls />}

    {isMovements && <section className="mb-5 space-y-3">
      <div><h2 className="text-lg font-bold text-slate-950">Traslados entre regiones</h2><p className="mt-1 text-sm text-slate-600">El disco conserva su ubicación de origen hasta que el coordinador de la terminal destino autorice la recepción.</p></div>
      {transferRequests.map((request) => <article key={request.id} className="border-y border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Solicitud #{request.id} · {request.estado}</p><h3 className="mt-1 font-bold"><Link className="text-blue-800 underline" to={`/discos?disk=${encodeURIComponent(request.discoId)}`}>{request.discoClave}</Link></h3><p className="mt-1 text-sm text-slate-700">{request.terminalOrigen} ({request.regionOrigen ?? "sin región"}) → {request.terminalDestino} ({request.regionDestino ?? "sin región"})</p><p className="mt-1 text-xs text-slate-500">Solicitó {request.solicitadoPor} · {new Date(request.fechaSolicitud).toLocaleString("es-MX")}</p></div>
          <span className={`px-2.5 py-1 text-xs font-bold ${request.estado === "PENDIENTE" ? "bg-amber-100 text-amber-900" : request.estado === "APROBADA" ? "bg-emerald-100 text-emerald-900" : "bg-red-100 text-red-900"}`}>{request.estado}</span>
        </div>
        <p className="mt-3 text-sm text-slate-700"><strong>Motivo:</strong> {request.motivo}</p>
        {(request.unidadDestino || request.dvrDestino || request.rackDestino || request.bahiaDestino) && <p className="mt-1 text-xs text-slate-600">Recepción: {[request.unidadDestino, request.dvrDestino, request.rackDestino, request.bahiaDestino].filter(Boolean).join(" · ")}</p>}
        {request.revisadoPor && <p className="mt-2 text-xs text-slate-600">Revisó {request.revisadoPor}{request.notaRevision ? ` · ${request.notaRevision}` : ""}</p>}
        {user?.rol === "Coordinador" && request.estado === "PENDIENTE" && <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          <label className="min-w-60 flex-1 text-xs font-semibold text-slate-600">Nota de rechazo (obligatoria para rechazar)<input className="input mt-1" maxLength={500} value={transferDecisionNotes[request.id] ?? ""} onChange={(event) => setTransferDecisionNotes((current) => ({ ...current, [request.id]: event.target.value }))} /></label>
          <div className="flex items-end gap-2"><Button disabled={savingOperation} onClick={() => void decideTransfer(request, "APROBAR")}>Autorizar y recibir</Button><Button variant="secondary" disabled={savingOperation || !(transferDecisionNotes[request.id] ?? "").trim()} onClick={() => void decideTransfer(request, "RECHAZAR")}>Rechazar</Button></div>
        </div>}
      </article>)}
      {!transferRequests.length && <p className="border-y border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">{user?.rol === "Coordinador" ? "No hay traslados pendientes para tu terminal." : "No tienes solicitudes de traslado interregional."}</p>}
    </section>}

    {isMovements && <div className="overflow-x-auto border-y border-slate-200 bg-white"><table className="w-full min-w-[1250px] border-collapse text-left"><thead><tr><th className={thClass}>Fecha</th><th className={thClass}>Tipo</th><th className={thClass}>Disco / artículo</th><th className={thClass}>Unidad vinculada</th><th className={thClass}>Ubicación anterior</th><th className={thClass}>Nueva ubicación</th><th className={thClass}>Motivo</th><th className={thClass}>Responsable autenticado</th><th className={thClass}>Documentos</th></tr></thead><tbody>{data.movimientos.map((movement) => { const disk = data.discos.find((item) => item.id === movement.discoId); return <tr key={movement.id}><td className={tdClass}>{movement.fecha}</td><td className={`${tdClass} font-semibold`}>{movement.tipo ?? "—"}</td><td className={tdClass}>{disk ? <Link className="font-semibold text-blue-700 underline" to={`/discos?disk=${encodeURIComponent(disk.id)}`}>{disk.clave}</Link> : movement.discoId}</td><td className={tdClass}>{movement.unidadId && movement.unidadClave ? <Link className="text-blue-700 underline" to={`/unidades?unit=${encodeURIComponent(movement.unidadId)}`}>{movement.unidadClave}</Link> : "Sin unidad vinculada"}</td><td className={tdClass}>{movement.antes}</td><td className={tdClass}>{movement.ahora}</td><td className={tdClass}>{movement.motivo ?? "—"}</td><td className={tdClass}>{movement.responsable}</td><td className={tdClass}><AssetPhotoGallery assetId={`movimiento:${movement.id}`} assetLabel={`movimiento ${movement.id}`} /></td></tr>; })}</tbody></table>{!data.movimientos.length && <p className="p-5 text-sm text-slate-500">Aún no hay movimientos registrados.</p>}</div>}

    {isAudit && <div className="overflow-x-auto border-y border-slate-200 bg-white"><table className="w-full min-w-[800px] border-collapse text-left"><thead><tr><th className={thClass}>Fecha</th><th className={thClass}>Usuario</th><th className={thClass}>Accion</th><th className={thClass}>Activo</th><th className={thClass}>Antes</th><th className={thClass}>Despues</th></tr></thead><tbody>{data.auditoria.map((entry) => <tr key={entry.id}><td className={tdClass}>{entry.fecha}</td><td className={tdClass}>{entry.usuario}</td><td className={`${tdClass} font-semibold`}>{entry.accion}</td><td className={tdClass}>{entry.activo}</td><td className={tdClass}>{entry.antes}</td><td className={tdClass}>{entry.despues}</td></tr>)}</tbody></table><p className="p-4 text-xs text-slate-400">Bitacora de demostracion en el navegador; para auditoria inmutable se requiere almacenamiento append-only en backend.</p></div>}

    {isRisk && <div className="space-y-5"><section className="grid gap-3 sm:grid-cols-3"><Info label="Discos con alto riesgo" value={String(data.discos.filter((disk) => getDiskRisk(disk, data.incidencias.filter((incident) => incident.discoId === disk.id).length).label === "Alto").length)} /><Info label="Garantias por vencer (30 dias)" value={String(data.discos.filter((disk) => disk.fechaGarantia && disk.fechaGarantia >= today && disk.fechaGarantia <= new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10)).length)} /><Info label="Revisiones vencidas" value={String(data.discos.filter((disk) => disk.proximaRevision && disk.proximaRevision < today).length)} /></section><div className="overflow-x-auto border-y border-slate-200 bg-white"><table className="w-full min-w-[900px] border-collapse text-left"><thead><tr><th className={thClass}>Disco</th><th className={thClass}>Edad / uso</th><th className={thClass}>Incidencias previas</th><th className={thClass}>Temperatura</th><th className={thClass}>Puntaje de riesgo</th><th className={thClass}>Recomendacion</th></tr></thead><tbody>{data.discos.filter((disk) => disk.estado !== "Retirado" && disk.estado !== "Destruido").map((disk) => { const count = data.incidencias.filter((incident) => incident.discoId === disk.id).length; const risk = getDiskRisk(disk, count); return <tr key={disk.id}><td className={`${tdClass} font-semibold`}>{disk.clave}</td><td className={tdClass}>{disk.horasUso.toLocaleString("es-MX")} h<span className="mt-1 block text-xs text-slate-500">Instalado: {disk.fechaInstalacion || "Sin fecha"}</span></td><td className={tdClass}>{count}</td><td className={tdClass}>{disk.temperaturaC} °C</td><td className={tdClass}><strong className={risk.label === "Alto" ? "text-red-700" : risk.label === "Medio" ? "text-amber-700" : "text-emerald-700"}>{risk.score}/100 · {risk.label}</strong><div className="mt-2 h-1.5 w-36 bg-slate-100"><div className={`h-full ${risk.label === "Alto" ? "bg-red-500" : risk.label === "Medio" ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${risk.score}%` }} /></div></td><td className={tdClass}>{risk.label === "Alto" ? "Programar evaluacion de reemplazo" : risk.label === "Medio" ? "Aumentar frecuencia de revision" : "Continuar mantenimiento preventivo"}</td></tr>; })}</tbody></table></div><p className="text-xs text-slate-500">El puntaje es una regla preventiva transparente (edad, horas, sectores, temperatura y antecedentes); no representa una probabilidad estadistica de falla.</p></div>}

    {isRoles && <section className="border-y border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse text-left">
          <thead><tr><th className={thClass}>Perfil</th><th className={thClass}>Alcance</th>{roleModuleColumns.map((column) => <th key={column.label} className={thClass}>{column.label}</th>)}<th className={thClass}>Usuarios</th></tr></thead>
          <tbody>{roleNames.map((role) => {
            const allowed = roleRoutes[role];
            return <tr key={role}>
              <td className={`${tdClass} font-semibold`}>{role}</td>
              <td className={tdClass}>{roleDescriptions[role]}</td>
              {roleModuleColumns.map((column) => {
                const hasAccess = role === "Administrador" || column.paths.some((path) => allowed?.has(path));
                return <td key={column.label} className={`${tdClass} text-center`} aria-label={`${role}: ${column.label} ${hasAccess ? "disponible" : "no disponible"}`}>
                  <span className={hasAccess ? "font-bold text-emerald-700" : "text-slate-300"} aria-hidden="true">{hasAccess ? "Sí" : "—"}</span>
                </td>;
              })}
              <td className={tdClass}>{data.usuarios.filter((account) => account.rol === role).length}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      <p className="p-4 text-xs text-slate-500">La matriz refleja módulos de navegación del frontend. El backend vuelve a validar cada acción y el alcance por terminal; el acceso a un módulo no implica permiso para modificar todos sus registros. Supervisor y Consulta son perfiles heredados y no se ofrecen para cuentas nuevas.</p>
    </section>}

    {isConfiguration && <div className="grid gap-5 md:grid-cols-2">    <section className="border-y border-slate-200 bg-white p-5"><h2 className="font-bold">Reglas de alertas</h2><dl className="mt-4 divide-y divide-slate-100">{[["Umbrales de mantenimiento", "Se administran en Mantenimiento preventivo y requieren activación explícita"], ["Garantía próxima", "30 días"], ["Revisión vencida", "Después de la fecha programada"], ["SMART crítico", "SMART crítico"]].map(([label, value]) => <div key={label} className="flex justify-between gap-4 py-3 text-sm"><dt className="text-slate-600">{label}</dt><dd className="font-semibold text-slate-900">{value}</dd></div>)}</dl><Link to="/riesgos" className="mt-4 inline-block text-sm font-semibold text-blue-700">Configurar mantenimiento preventivo →</Link></section><section className="border-y border-slate-200 bg-white p-5"><h2 className="font-bold">Catalogos operativos</h2><dl className="mt-4 space-y-4 text-sm"><div><dt className="font-semibold">Estado de disco</dt><dd className="mt-1 text-slate-500">Nuevo · Operativo · En observacion · Proximo a reemplazo · Retirado · Destruido</dd></div><div><dt className="font-semibold">Prioridad</dt><dd className="mt-1 text-slate-500">Baja · Media · Alta · Critica</dd></div><div><dt className="font-semibold">Políticas SLA</dt><dd className="mt-1 text-slate-500">Sin tiempos predeterminados. Administración configura y activa los objetivos aprobados desde SLA y escalamientos.</dd></div></dl></section></div>}

    {isUsers && <div className="overflow-x-auto border-y border-slate-200 bg-white"><table className="w-full min-w-[680px] border-collapse text-left"><thead><tr><th className={thClass}>Nombre</th><th className={thClass}>Usuario</th><th className={thClass}>Rol</th><th className={thClass}>Permisos principales</th><th className={thClass}>Estado</th></tr></thead><tbody>{data.usuarios.map((user) => <tr key={user.id}><td className={`${tdClass} font-semibold`}>{user.nombre}</td><td className={tdClass}>{user.usuario}</td><td className={tdClass}>{user.rol}</td><td className={tdClass}>{user.rol === "Administrador" ? "Administracion completa" : user.rol === "Supervisor" ? "Reportes y seguimiento" : user.rol === "Tecnico" ? "Revisiones e incidencias" : "Solo lectura"}</td><td className={tdClass}><span className={user.activo ? "text-emerald-700" : "text-slate-400"}>{user.activo ? "Activo" : "Inactivo"}</span></td></tr>)}</tbody></table><p className="p-4 text-xs text-slate-400">Vista demostrativa de roles. La autenticacion y autorizacion efectiva requieren integracion con el backend.</p></div>}

    {isReports && (isExport ? <div className="grid gap-5 md:grid-cols-2"><section className="border-y border-slate-200 bg-white p-5"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Inventario</p><h2 className="mt-1 text-lg font-bold">Activos y ubicaciones</h2><p className="mt-2 text-sm text-slate-500">Incluye terminal, rack, DVR, bahia, estado SMART y mantenimiento.</p><Button className="mt-5" icon="↓" onClick={() => exportCsv("discos")}>Descargar CSV de activos</Button></section><section className="border-y border-slate-200 bg-white p-5"><p className="text-xs font-bold uppercase tracking-wider text-orange-700">Operación</p><h2 className="mt-1 text-lg font-bold">Incidencias registradas</h2><p className="mt-2 text-sm text-slate-500">Folios, tipo, estado, responsable y fecha de registro.</p><Button className="mt-5" icon="↓" onClick={() => exportCsv("incidencias")}>Descargar CSV de incidencias</Button></section><button type="button" onClick={printReport} className="border-y border-slate-200 bg-white p-5 text-left"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Documento</p><h2 className="mt-1 text-lg font-bold">Imprimir resumen / guardar PDF</h2><p className="mt-2 text-sm text-slate-500">Abre el dialogo de impresion del navegador.</p></button></div> : <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]"><section className="space-y-0 border-y border-slate-200 bg-white"><h2 className="border-b border-slate-200 px-5 py-4 font-bold text-slate-900">Informes operativos</h2>{["Inventario por terminal", "Discos retirados", "Incidencias abiertas", "Revisiones vencidas", "Salud y riesgo de inventario"].map((report) => <div key={report} className="flex items-center gap-3 border-b border-slate-100 px-5 py-4 text-sm text-slate-700"><span className="h-2 w-2 rounded-full bg-blue-600" />{report}</div>)}<div className="flex flex-wrap gap-2 p-5"><Button onClick={() => exportCsv("discos")} icon="↓">Exportar inventario</Button><Button variant="secondary" onClick={() => exportCsv("incidencias")} icon="↓">Exportar incidencias</Button></div></section><section className="border-y border-slate-200 bg-white"><h2 className="border-b border-slate-200 px-5 py-4 font-bold text-slate-900">Resumen operativo</h2><div className="grid gap-4 p-5 sm:grid-cols-2"><Info label="Activos registrados" value={String(data.discos.length + data.grabadores.length + data.camaras.length)} /><Info label="Discos operativos" value={String(data.discos.filter((disk) => disk.estado === "Operativo").length)} /><Info label="Incidencias abiertas" value={String(data.incidencias.filter((incident) => incident.estado !== "Solucionado").length)} /><Info label="Alertas activas" value={String(alerts.length)} /></div><div className="overflow-x-auto px-5 pb-5"><table className="w-full border-collapse text-left"><thead><tr><th className={thClass}>Terminal</th><th className={thClass}>Discos</th><th className={thClass}>Riesgo alto</th></tr></thead><tbody>{Array.from(new Set(data.discos.map((disk) => disk.terminal))).map((terminal) => { const terminalDisks = data.discos.filter((disk) => disk.terminal === terminal); return <tr key={terminal}><td className={tdClass}>{terminal}</td><td className={tdClass}>{terminalDisks.length}</td><td className={tdClass}>{terminalDisks.filter((disk) => getDiskRisk(disk).label === "Alto").length}</td></tr>; })}</tbody></table></div></section></div>)}

    {incidentForm && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setIncidentForm(false); }}>
      <form onSubmit={saveIncident} className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto bg-white p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="incident-title">
        <div className="flex justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Seguimiento tecnico</p><h2 id="incident-title" className="mt-1 text-xl font-bold">Nueva incidencia</h2>{batchDiskIds.length > 1 && <p className="mt-1 text-xs text-slate-500">Tanda: disco {batchDiskIds.indexOf(incidentDraft.discoId) + 1} de {batchDiskIds.length}. Tipo y responsable se conservan; describe cada caso por separado.</p>}</div><button type="button" onClick={() => setIncidentForm(false)} aria-label="Cerrar">✕</button></div>
        <label className="block text-sm font-semibold">Disco<select className="input mt-1" value={incidentDraft.discoId} onChange={(event) => setIncidentDraft({ ...incidentDraft, discoId: event.target.value })}>{data.discos.map((disk) => <option key={disk.id} value={disk.id}>{disk.clave} · {disk.terminal}</option>)}</select></label>
        {incidentDisk && <DiskContextPanel disk={incidentDisk} />}
        <SharedCatalogField id="incident-type" label="Tipo" catalog="incidencia.tipo" value={incidentDraft.tipo} suggestions={incidentTypes} required onChange={(value) => setIncidentDraft((current) => ({ ...current, tipo: value }))} />
        <label className="block text-sm font-semibold">Descripcion<textarea className="input mt-1" rows={4} required value={incidentDraft.descripcion} onChange={(event) => setIncidentDraft({ ...incidentDraft, descripcion: event.target.value })} placeholder="Describe lo observado y el impacto..." /></label>
        <label className="block text-sm font-semibold">Responsable<input className="input mt-1" required value={incidentDraft.responsable} onChange={(event) => setIncidentDraft({ ...incidentDraft, responsable: event.target.value })} /></label>
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4"><Button type="button" variant="secondary" onClick={() => setIncidentForm(false)}>Cancelar</Button><Button type="submit">Crear incidencia</Button></div>
      </form>
    </div>}
    {workOrderForm && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setWorkOrderForm(false); }}>
      <form onSubmit={saveWorkOrder} className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto bg-white p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="work-order-title">
        <div className="flex justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Operacion</p><h2 id="work-order-title" className="mt-1 text-xl font-bold">Nueva orden de trabajo</h2></div><button type="button" onClick={() => setWorkOrderForm(false)} aria-label="Cerrar">✕</button></div>
        <label className="block text-sm font-semibold">Trabajo requerido<input className="input mt-1" required value={workDraft.titulo} onChange={(event) => setWorkDraft({ ...workDraft, titulo: event.target.value })} placeholder="Ej. Cambio de disco" /></label>
        <label className="block text-sm font-semibold">Activo<select className="input mt-1" value={workDraft.activo} onChange={(event) => { const value = event.target.value; const disk = data.discos.find((item) => item.clave === value); const camera = data.camaras.find((item) => item.id === value); setWorkDraft({ ...workDraft, activo: value, terminal: disk?.terminal ?? camera?.terminal ?? workDraft.terminal }); }}><optgroup label="Discos">{data.discos.map((disk) => <option key={disk.id}>{disk.clave}</option>)}</optgroup><optgroup label="Camaras">{data.camaras.map((camera) => <option key={camera.id}>{camera.id}</option>)}</optgroup></select></label>
        {workOrderDisk && <DiskContextPanel disk={workOrderDisk} />}
        <label className="block text-sm font-semibold">Incidencia relacionada<select className="input mt-1" value={workDraft.incidenciaId} onChange={(event) => setWorkDraft({ ...workDraft, incidenciaId: event.target.value })}><option value="">Sin incidencia</option>{data.incidencias.filter((incident) => !incident.discoId || data.discos.find((disk) => disk.id === incident.discoId)?.clave === workDraft.activo).map((incident) => <option key={incident.id} value={incident.id}>{incident.id} · {incident.tipo}</option>)}</select></label>
        <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-semibold">Terminal<input className="input mt-1" required value={workDraft.terminal} onChange={(event) => setWorkDraft({ ...workDraft, terminal: event.target.value })} /></label>{isCoordinator ? <label className="block text-sm font-semibold">Personal asignable<select className="input mt-1" required value={workDraft.responsable} onChange={(event) => setWorkDraft({ ...workDraft, responsable: event.target.value })} disabled={!availableOrderAssignees.length}><option value="">Selecciona personal activo de esta terminal</option>{availableOrderAssignees.map((assignee) => <option key={assignee.id} value={assignee.username}>{assignee.nombre} · {assignee.rol}</option>)}</select>{availableOrderAssignees.length === 0 && <span className="mt-1 block text-xs font-normal text-amber-800">No hay personal Técnico o Auxiliar activo disponible para la terminal elegida.</span>}</label> : <label className="block text-sm font-semibold">Responsable<input className="input mt-1" required value={workDraft.responsable} onChange={(event) => setWorkDraft({ ...workDraft, responsable: event.target.value })} /></label>}<label className="block text-sm font-semibold">Prioridad<select className="input mt-1" value={workDraft.prioridad} onChange={(event) => setWorkDraft({ ...workDraft, prioridad: event.target.value as WorkOrderRecord["prioridad"] })}>{["Baja", "Media", "Alta", "Critica"].map((priority) => <option key={priority}>{priority}</option>)}</select></label><label className="block text-sm font-semibold">Fecha objetivo opcional<input className="input mt-1" type="date" value={workDraft.vencimiento} onChange={(event) => setWorkDraft({ ...workDraft, vencimiento: event.target.value })} /><span className="mt-1 block text-xs font-normal text-slate-500">Sin fecha límite automática; establece una cuando haya sido acordada.</span></label></div>
        <label className="block text-sm font-semibold">Actividades previstas<textarea className="input mt-1" rows={3} maxLength={5000} value={workDraft.actividades} onChange={(event) => setWorkDraft({ ...workDraft, actividades: event.target.value })} /></label>
        <label className="block text-sm font-semibold">Materiales utilizados (descripción y cantidad)<textarea className="input mt-1" rows={2} maxLength={5000} value={workDraft.materiales} onChange={(event) => setWorkDraft({ ...workDraft, materiales: event.target.value })} placeholder="Ej. Cable SATA × 1; tornillos × 4" /></label>
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4"><Button type="button" variant="secondary" onClick={() => setWorkOrderForm(false)}>Cancelar</Button><Button type="submit" disabled={isCoordinator && !availableOrderAssignees.some((assignee) => assignee.username === workDraft.responsable)}>Crear orden</Button></div>
      </form>
    </div>}

    {showMovementForm && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeMovementForm(); }}>
      <form onSubmit={saveMovement} className="w-full max-w-xl space-y-4 bg-white p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="movement-title">
        <div className="flex justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Trazabilidad</p><h2 id="movement-title" className="mt-1 text-xl font-bold">Registrar cambio de ubicación</h2>{batchDiskIds.length > 1 && <p className="mt-1 text-xs text-slate-500">Tanda: disco {batchDiskIds.indexOf(movementDraft.discoId) + 1} de {batchDiskIds.length}. El motivo se conserva para el siguiente disco.</p>}</div><button type="button" onClick={closeMovementForm} aria-label="Cerrar">✕</button></div>
        <label className="block text-sm font-semibold">Disco / artículo<select className="input mt-1" value={movementDraft.discoId} onChange={(event) => { const disk = data.discos.find((item) => item.id === event.target.value); setMovementDraft({ ...movementDraft, discoId: event.target.value, unidad: disk?.unidad ?? "", terminal: disk?.terminal ?? "", dvr: disk?.dvr ?? "", rack: disk?.rack ?? "", bahia: disk?.bahia ?? "" }); }}>{data.discos.filter((disk) => disk.estado !== "Retirado" && disk.estado !== "Destruido").map((disk) => <option key={disk.id} value={disk.id}>{disk.clave} · {disk.terminal}</option>)}</select></label>
        {movementDisk && <DiskContextPanel disk={movementDisk} />}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">Nueva terminal<select className="input mt-1" required value={movementDraft.terminal} onChange={(event) => setMovementDraft({ ...movementDraft, terminal: event.target.value, unidad: movementUnits.find((unit) => unit.clave === movementDraft.unidad)?.terminalNombre === event.target.value ? movementDraft.unidad : "" })}><option value="" disabled>Selecciona terminal destino</option>{movementDraft.terminal && !terminals.some((terminal) => terminal.nombre === movementDraft.terminal) && <option value={movementDraft.terminal}>{movementDraft.terminal} · región pendiente</option>}{terminals.filter((terminal) => terminal.activo).map((terminal) => <option key={terminal.id} value={terminal.nombre}>{terminal.nombre}{terminal.regionNombre ? ` · ${terminal.regionNombre}` : " · sin región"}</option>)}</select></label>
          <label className="block text-sm font-semibold">Unidad vinculada<select className="input mt-1" value={movementDraft.unidad} onChange={(event) => { const unit = movementUnits.find((item) => item.clave === event.target.value); setMovementDraft({ ...movementDraft, unidad: event.target.value, terminal: unit?.terminalNombre ?? movementDraft.terminal }); }}><option value="">Sin unidad</option>{movementUnits.map((unit) => <option key={unit.id} value={unit.clave}>{unit.clave} · {unit.nombre}</option>)}</select></label>
          <label className="block text-sm font-semibold">DVR / NVR<input className="input mt-1" maxLength={80} value={movementDraft.dvr} onChange={(event) => setMovementDraft({ ...movementDraft, dvr: event.target.value })} /></label>
          <label className="block text-sm font-semibold">Rack<input className="input mt-1" maxLength={80} value={movementDraft.rack} onChange={(event) => setMovementDraft({ ...movementDraft, rack: event.target.value })} /></label>
          <label className="block text-sm font-semibold">Bahía<input className="input mt-1" maxLength={40} value={movementDraft.bahia} onChange={(event) => setMovementDraft({ ...movementDraft, bahia: event.target.value })} /></label>
          <label className="block text-sm font-semibold sm:col-span-2">Motivo del traslado<textarea className="input mt-1" required minLength={10} maxLength={500} rows={3} value={movementDraft.motivo} onChange={(event) => setMovementDraft({ ...movementDraft, motivo: event.target.value })} placeholder="Explica por qué se traslada el disco." /></label>
        </div>
        <p className="text-xs text-slate-500">La fecha y el responsable se toman del servidor y la sesión autenticada. Si el destino pertenece a otra región, se crea una solicitud y el disco no cambia de ubicación hasta la autorización del coordinador destino.</p>
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4"><Button type="button" variant="secondary" disabled={savingOperation} onClick={closeMovementForm}>Cancelar</Button><Button type="submit" disabled={savingOperation || movementDraft.motivo.trim().length < 10}>{savingOperation ? "Guardando…" : "Guardar movimiento o solicitar traslado"}</Button></div>
      </form>
    </div>}
    {reviewForm && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setReviewForm(false); }}><form onSubmit={saveReview} className="w-full max-w-xl space-y-4 bg-white p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="review-title"><div className="flex justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Mantenimiento preventivo</p><h2 id="review-title" className="mt-1 text-xl font-bold">Registrar revision</h2></div><button type="button" onClick={() => setReviewForm(false)} aria-label="Cerrar">✕</button></div><label className="block text-sm font-semibold">Disco<select className="input mt-1" value={reviewDraft.discoId} onChange={(event) => setReviewDraft({ ...reviewDraft, discoId: event.target.value })}>{data.discos.filter((disk) => disk.estado !== "Retirado" && disk.estado !== "Destruido").map((disk) => <option key={disk.id} value={disk.id}>{disk.clave} · {disk.terminal}</option>)}</select></label><div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-semibold">Fecha realizada<input className="input mt-1" type="date" required value={reviewDraft.fecha} onChange={(event) => setReviewDraft({ ...reviewDraft, fecha: event.target.value })} /></label><label className="block text-sm font-semibold">Proxima revision<input className="input mt-1" type="date" required value={reviewDraft.nextDate} onChange={(event) => setReviewDraft({ ...reviewDraft, nextDate: event.target.value })} /></label></div><label className="block text-sm font-semibold">Tecnico responsable<input className="input mt-1" required value={reviewDraft.responsable} onChange={(event) => setReviewDraft({ ...reviewDraft, responsable: event.target.value })} /></label><label className="block text-sm font-semibold">Resultado y observaciones<textarea className="input mt-1" required rows={3} value={reviewDraft.observaciones} onChange={(event) => setReviewDraft({ ...reviewDraft, observaciones: event.target.value })} /></label><label className="block text-sm font-semibold">Evidencias fotograficas<input className="input mt-1" type="file" accept="image/*" multiple onChange={(event) => setReviewDraft({ ...reviewDraft, evidenceNames: Array.from(event.target.files ?? []).map((file) => file.name).join(", ") })} /></label><p className="text-xs text-slate-500">Se guardan los nombres de archivo en este prototipo; los binarios requieren almacenamiento backend.</p><div className="flex justify-end gap-2 border-t border-slate-200 pt-4"><Button type="button" variant="secondary" onClick={() => setReviewForm(false)}>Cancelar</Button><Button type="submit">Guardar revision</Button></div></form></div>}
  </div>;
}

function Info({ label, value }: { label: string; value: string }) { return <div className="min-w-0 border-l-2 border-slate-200 pl-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 truncate text-sm font-semibold text-slate-900">{value || "—"}</p></div>; }
function resolveHealth(disks: DiskRecord[], cameras: CameraRecord[]) {
  if (cameras.some((camera) => camera.estado === "Sin grabacion") || disks.some((disk) => disk.smart === "Critico" || disk.sectoresDanados > 10)) return "Crítico";
  if (cameras.some((camera) => camera.estado === "Advertencia") || disks.some((disk) => disk.smart === "Advertencia" || disk.sectoresDanados > 0 || disk.temperaturaC >= 42)) return "Atención";
  return "Excelente";
}
function HealthBadge({ health }: { health: string }) {
  const style = health === "Crítico" ? "bg-red-100 text-red-800" : health === "Atención" ? "bg-amber-100 text-amber-800" : health === "Bueno" ? "bg-lime-100 text-lime-800" : "bg-emerald-100 text-emerald-800";
  return <span className={`inline-flex w-fit items-center gap-2 px-2.5 py-1 text-xs font-bold ${style}`}><span className="h-2 w-2 rounded-full bg-current" />{health}</span>;
}
function EmptyState({ title, detail }: { title: string; detail: string }) { return <div className="border-y border-dashed border-slate-300 px-6 py-12 text-center"><h2 className="text-lg font-bold text-slate-900">{title}</h2><p className="mt-2 text-sm text-slate-500">{detail}</p></div>; }

function ReplacementControls() {
  const { data, setData } = useOperations();
  const [records, setRecords] = useState<ReplacementRecord[]>([]);
  const [draft, setDraft] = useState({ diskId: "", cause: "", responsible: "", estimatedCost: "" });
  const [newDiskIds, setNewDiskIds] = useState<Record<string, string>>({});
  const [actualCosts, setActualCosts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchReplacements().then((items) => {
      if (!active) return;
      setRecords(items);
      setData((current) => ({ ...current, reemplazos: items }));
      setError("");
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar las solicitudes de reemplazo.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [setData]);

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const created = await createReplacement({
        discoRetiradoId: draft.diskId,
        causa: draft.cause.trim(),
        responsable: draft.responsible.trim(),
        costoEstimado: draft.estimatedCost ? Number(draft.estimatedCost) : undefined,
      });
      setRecords((current) => [created, ...current]);
      setData((current) => ({ ...current, reemplazos: [created, ...current.reemplazos] }));
      setDraft({ diskId: "", cause: "", responsible: "", estimatedCost: "" });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo crear la solicitud.");
    } finally {
      setSaving(false);
    }
  }

  async function advance(request: ReplacementRecord) {
    const currentStage = replacementStages.indexOf(request.etapa);
    const nextStage = replacementStages[currentStage + 1];
    if (!nextStage) return;
    const replacementDiskId = newDiskIds[request.id];
    if (nextStage === "Cambio" && !replacementDiskId) {
      setError("Selecciona el disco nuevo antes de registrar el cambio.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const updated = await updateReplacementStage(request.id, {
        etapa: nextStage,
        ...(nextStage === "Cambio" ? { discoNuevoId: replacementDiskId } : {}),
        ...(actualCosts[request.id] ? { costoReal: Number(actualCosts[request.id]) } : {}),
      });
      setRecords((current) => current.map((item) => item.id === updated.id ? updated : item));
      setData((current) => ({ ...current, reemplazos: current.reemplazos.map((item) => item.id === updated.id ? updated : item) }));
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo actualizar la solicitud.");
    } finally {
      setSaving(false);
    }
  }

  return <div className="space-y-5">
    <form onSubmit={submitRequest} className="grid gap-3 border-y border-slate-200 bg-white p-5 md:grid-cols-2">
      <div className="md:col-span-2"><h2 className="font-bold">Registrar reemplazo</h2><p className="mt-1 text-xs text-slate-500">La solicitud y la relación disco retirado → disco nuevo se guardan en el servidor.</p></div>
      <label className="text-xs font-semibold text-slate-600">Disco por retirar<select required className="input mt-1" value={draft.diskId} onChange={(event) => setDraft((current) => ({ ...current, diskId: event.target.value }))}><option value="">Selecciona un disco</option>{data.discos.filter((disk) => disk.estado !== "Retirado" && disk.estado !== "Destruido").map((disk) => <option key={disk.id} value={disk.id}>{disk.clave} · {disk.terminal}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-600">Responsable<input required maxLength={100} className="input mt-1" value={draft.responsible} onChange={(event) => setDraft((current) => ({ ...current, responsible: event.target.value }))} /></label>
      <label className="text-xs font-semibold text-slate-600 md:col-span-2">Causa del reemplazo<textarea required maxLength={1000} rows={2} className="input mt-1" value={draft.cause} onChange={(event) => setDraft((current) => ({ ...current, cause: event.target.value }))} /></label>
      <label className="text-xs font-semibold text-slate-600">Costo estimado (MXN)<input min="0" step="0.01" type="number" className="input mt-1" value={draft.estimatedCost} onChange={(event) => setDraft((current) => ({ ...current, estimatedCost: event.target.value }))} /></label>
      <div className="self-end"><Button type="submit" disabled={saving || !data.discos.length}>{saving ? "Guardando…" : "Crear solicitud"}</Button></div>
    </form>
    {error && <p role="alert" className="border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
    {loading ? <p role="status" className="text-sm text-slate-500">Cargando historial de reemplazos…</p> : records.length ? records.map((request) => {
      const disk = data.discos.find((item) => item.id === request.discoId);
      const stage = replacementStages.indexOf(request.etapa);
      const nextStage = replacementStages[stage + 1];
      return <article key={request.id} className="border-y border-slate-200 bg-white p-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div><p className="text-xs font-semibold uppercase tracking-wider text-blue-700">REP-{request.id} · {request.fecha}</p><h2 className="mt-1 font-bold text-slate-900">{disk?.clave ?? request.discoId} · {disk?.terminal ?? "Ubicación no disponible"}</h2><p className="mt-1 text-sm text-slate-600">{request.causa || "Sin causa documentada"}</p><p className="mt-1 text-xs text-slate-500">Responsable: {request.responsable}{request.discoNuevoClave ? ` · Reemplazado por ${request.discoNuevoClave}` : ""}{request.fechaCierre ? ` · Cerrado ${request.fechaCierre}` : ""}</p><p className="mt-1 text-xs text-slate-500">Estimado: {request.costoEstimado == null ? "—" : `$${request.costoEstimado.toLocaleString("es-MX")} MXN`} · Real: {request.costoReal == null ? "Pendiente" : `$${request.costoReal.toLocaleString("es-MX")} MXN`}</p></div>
          {nextStage && <div className="grid gap-2 sm:min-w-64"><label className="text-xs font-semibold text-slate-600">Siguiente etapa: {nextStage}{nextStage === "Cambio" && <select className="input mt-1" value={newDiskIds[request.id] ?? ""} onChange={(event) => setNewDiskIds((current) => ({ ...current, [request.id]: event.target.value }))}><option value="">Selecciona el disco nuevo</option>{data.discos.filter((item) => item.id !== request.discoId && item.estado !== "Retirado" && item.estado !== "Destruido").map((item) => <option key={item.id} value={item.id}>{item.clave}</option>)}</select>}{nextStage === "Cierre" && <input aria-label="Costo real MXN" className="input mt-1" type="number" min="0" step="0.01" placeholder="Costo real MXN (opcional)" value={actualCosts[request.id] ?? ""} onChange={(event) => setActualCosts((current) => ({ ...current, [request.id]: event.target.value }))} />}</label><Button type="button" variant="secondary" disabled={saving} onClick={() => void advance(request)}>Avanzar a {nextStage}</Button></div>}
        </div>
        <ol className="mt-5 grid grid-cols-5 gap-1">{replacementStages.map((item, index) => <li key={item} className="text-center"><div className={`h-1 ${index <= stage ? "bg-emerald-500" : "bg-slate-200"}`} /><p className={`mt-2 text-[10px] sm:text-xs ${index === stage ? "font-bold text-slate-900" : "text-slate-500"}`}>{item}</p></li>)}</ol>
      </article>;
    }) : <EmptyState title="No hay reemplazos registrados" detail="Crea una solicitud para conservar la causa, responsables y relación entre el disco retirado y el nuevo." />}
  </div>;
}

function AuditControls() {
  const [events, setEvents] = useState<Awaited<ReturnType<typeof fetchAuditEvents>>>([]);
  const [filters, setFilters] = useState({ entidadTipo: "", entidadId: "", accion: "", usuario: "", desde: "", hasta: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function loadEvents(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setLoading(true);
    setError("");
    try {
      const records = await fetchAuditEvents({
        entidadTipo: filters.entidadTipo || undefined,
        entidadId: filters.entidadId.trim() || undefined,
        accion: filters.accion.trim() || undefined,
        usuario: filters.usuario.trim() || undefined,
        desde: filters.desde ? `${filters.desde}T00:00:00` : undefined,
        hasta: filters.hasta ? `${filters.hasta}T23:59:59` : undefined,
        limite: 500,
      });
      setEvents(records);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudo consultar la bitácora.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetchAuditEvents({ limite: 500 }).then((records) => {
      if (active) setEvents(records);
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : "No se pudo consultar la bitácora.");
    });
    return () => { active = false; };
  }, []);

  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-slate-500">Se exportan los eventos que coinciden con la consulta actual (máximo 500).</p>
      <Button type="button" disabled={!events.length || loading} onClick={() => downloadAuditCsv(events, `hdo-auditoria-${new Date().toISOString().slice(0, 10)}.csv`)}>Exportar CSV</Button>
    </div>
    <form onSubmit={loadEvents} className="grid gap-3 border-y border-slate-200 bg-white p-4 sm:grid-cols-2 xl:grid-cols-7">
      <label className="text-xs font-semibold text-slate-600">Tipo de registro<select className="input mt-1" value={filters.entidadTipo} onChange={(event) => setFilters((current) => ({ ...current, entidadTipo: event.target.value }))}><option value="">Todos</option>{["DISCO", "UNIDAD", "REVISION", "INCIDENCIA", "ORDEN_TRABAJO", "TERMINAL", "GRABADOR", "CAMARA", "RACK"].map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-600">ID del registro<input className="input mt-1" value={filters.entidadId} onChange={(event) => setFilters((current) => ({ ...current, entidadId: event.target.value }))} /></label>
      <label className="text-xs font-semibold text-slate-600">Acción<input className="input mt-1" value={filters.accion} onChange={(event) => setFilters((current) => ({ ...current, accion: event.target.value }))} placeholder="Ej. TRASLADO" /></label>
      <label className="text-xs font-semibold text-slate-600">Usuario<input className="input mt-1" value={filters.usuario} onChange={(event) => setFilters((current) => ({ ...current, usuario: event.target.value }))} /></label>
      <label className="text-xs font-semibold text-slate-600">Desde<input className="input mt-1" type="date" value={filters.desde} onChange={(event) => setFilters((current) => ({ ...current, desde: event.target.value }))} /></label>
      <label className="text-xs font-semibold text-slate-600">Hasta<input className="input mt-1" type="date" value={filters.hasta} onChange={(event) => setFilters((current) => ({ ...current, hasta: event.target.value }))} /></label>
      <div className="self-end"><Button type="submit" disabled={loading}>{loading ? "Consultando…" : "Aplicar filtros"}</Button></div>
    </form>
    {error && <p role="alert" className="border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
    <div className="overflow-x-auto border-y border-slate-200 bg-white"><table className="w-full min-w-[1200px] border-collapse text-left"><thead><tr><th className={thClass}>Fecha</th><th className={thClass}>Usuario</th><th className={thClass}>Acción</th><th className={thClass}>Registro</th><th className={thClass}>Antes</th><th className={thClass}>Después / detalle</th><th className={thClass}>IP origen</th><th className={thClass}>Cliente</th></tr></thead><tbody>{events.map((event) => <tr key={event.id}><td className={tdClass}>{new Date(event.fecha).toLocaleString("es-MX")}</td><td className={tdClass}>{event.usuario}</td><td className={`${tdClass} font-semibold`}>{event.accion}</td><td className={tdClass}>{event.entidadTipo} · {event.entidadId}</td><td className={tdClass}>{event.valorAnterior ?? "—"}</td><td className={tdClass}>{event.valorNuevo ?? event.nota ?? "—"}{event.valorNuevo && event.nota && <span className="mt-1 block text-xs text-slate-500">{event.nota}</span>}</td><td className={tdClass}>{event.ipOrigen ?? "No capturada"}</td><td className={`${tdClass} max-w-64 truncate`} title={event.agenteUsuario ?? undefined}>{event.agenteUsuario ?? "No capturado"}</td></tr>)}</tbody></table>
      {!loading && events.length === 0 && <p className="p-5 text-sm text-slate-500">No hay eventos que coincidan con los filtros.</p>}
      {events.length === 500 && <p className="border-t border-slate-100 p-3 text-xs text-slate-500">Se muestran hasta 500 eventos. Agrega filtros para acotar la consulta.</p>}
    </div>
    <p className="text-xs text-slate-500">Consulta los eventos que las operaciones registran en el servidor; el historial y los movimientos conservan su propio propósito.</p>
  </section>;
}

function WorkOrderDetailsControls() {
  const { data, setData } = useOperations();
  const [orderId, setOrderId] = useState("");
  const selectedOrder = data.ordenesTrabajo.find((order) => order.id === orderId) ?? data.ordenesTrabajo[0];
  const [draft, setDraft] = useState({ orderId: "", activities: "", materials: "" });
  const activities = draft.orderId === selectedOrder?.id ? draft.activities : selectedOrder?.actividades ?? "";
  const materials = draft.orderId === selectedOrder?.id ? draft.materials : selectedOrder?.materiales ?? "";
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedOrder) return;
    setSaving(true);
    setError("");
    try {
      const saved = await updateWorkOrderDetails(selectedOrder.id, selectedOrder.responsable, activities, materials);
      setData((current) => ({ ...current, ordenesTrabajo: current.ordenesTrabajo.map((order) => order.id === saved.id ? saved : order) }));
      setDraft({ orderId: saved.id, activities: saved.actividades ?? "", materials: saved.materiales ?? "" });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudieron guardar las actividades y materiales.");
    } finally {
      setSaving(false);
    }
  }

  return <section className="border-y border-slate-200 bg-white p-5">
    <div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Ejecución</p><h2 className="mt-1 text-lg font-bold">Registrar actividades y materiales</h2><p className="mt-1 text-xs text-slate-500">El registro conserva descripción y cantidad; no modifica existencias del almacén.</p></div>
    {!selectedOrder ? <p className="mt-4 text-sm text-slate-500">Crea una orden para documentar su ejecución.</p> : <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={saveDetails}>
      <label className="text-xs font-semibold text-slate-600 md:col-span-2">Orden<select className="input mt-1" value={selectedOrder.id} onChange={(event) => { setOrderId(event.target.value); setDraft({ orderId: event.target.value, activities: data.ordenesTrabajo.find((order) => order.id === event.target.value)?.actividades ?? "", materials: data.ordenesTrabajo.find((order) => order.id === event.target.value)?.materiales ?? "" }); }}>{data.ordenesTrabajo.map((order) => <option key={order.id} value={order.id}>{order.id} · {order.titulo}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-600">Actividades realizadas<textarea className="input mt-1" rows={4} maxLength={5000} value={activities} onChange={(event) => setDraft({ orderId: selectedOrder.id, activities: event.target.value, materials })} placeholder="Describe pruebas, acciones y resultado observado." /></label>
      <label className="text-xs font-semibold text-slate-600">Materiales utilizados · descripción y cantidad<textarea className="input mt-1" rows={4} maxLength={5000} value={materials} onChange={(event) => setDraft({ orderId: selectedOrder.id, activities, materials: event.target.value })} placeholder="Ej. Cable SATA × 1; tornillos × 4." /></label>
      {error && <p role="alert" className="text-sm text-red-700 md:col-span-2">{error}</p>}
      <div className="md:col-span-2"><Button type="submit" disabled={saving}>{saving ? "Guardando…" : "Guardar detalle de ejecución"}</Button></div>
    </form>}
  </section>;
}

function IncidentControls() {
  const { data, setData } = useOperations();
  const [incidentId, setIncidentId] = useState(data.incidencias[0]?.id ?? "");
  const incident = data.incidencias.find((item) => item.id === incidentId);
  const [priority, setPriority] = useState<IncidentPriority>(incident?.prioridad ?? "Media");
  const [slaHours, setSlaHours] = useState(incident?.slaHoras?.toString() ?? "");
  const [evidenceNames, setEvidenceNames] = useState((incident?.evidencias ?? []).join(", "));
  const [savingSla, setSavingSla] = useState(false);
  const [slaError, setSlaError] = useState("");
  const [symptom, setSymptom] = useState(incident?.sintomaObservado ?? "");
  const [cause, setCause] = useState(incident?.causaAnalisis ?? "");
  const [causeStatus, setCauseStatus] = useState<NonNullable<IncidentRecord["estadoCausa"]>>(incident?.estadoCausa ?? "NO_EVALUADA");
  const [correctiveAction, setCorrectiveAction] = useState(incident?.accionCorrectiva ?? "");
  const [savingAnalysis, setSavingAnalysis] = useState(false);
  const [analysisError, setAnalysisError] = useState("");

  useEffect(() => {
    setPriority(incident?.prioridad ?? "Media");
    setSlaHours(incident?.slaHoras?.toString() ?? "");
    setEvidenceNames((incident?.evidencias ?? []).join(", "));
    setSymptom(incident?.sintomaObservado ?? "");
    setCause(incident?.causaAnalisis ?? "");
    setCauseStatus(incident?.estadoCausa ?? "NO_EVALUADA");
    setCorrectiveAction(incident?.accionCorrectiva ?? "");
  }, [incidentId, incident?.accionCorrectiva, incident?.causaAnalisis, incident?.estadoCausa, incident?.evidencias, incident?.prioridad, incident?.slaHoras, incident?.sintomaObservado]);

  async function updateIncident(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!incident || savingSla) return;
    const evidence = evidenceNames.split(",").map((name) => name.trim()).filter(Boolean);
    const configuredSla = slaHours.trim() ? Number(slaHours) : undefined;
    const note = `Prioridad ${priority}; SLA ${configuredSla ? `${configuredSla} h configuradas` : "no definido"}; evidencia: ${evidence.join(", ") || "sin evidencia referenciada"}`;
    const timestamp = `${new Date().toISOString().slice(0, 10)} ${new Date().toTimeString().slice(0, 5)}`;
    setSavingSla(true);
    setSlaError("");
    try {
      const saved = await updateIncidentSla(incident.id, configuredSla);
      setData((current) => ({
        ...current,
        incidencias: current.incidencias.map((item) => item.id === incident.id ? {
          ...saved,
          prioridad: priority,
          evidencias: evidence,
          actualizaciones: [...(saved.actualizaciones ?? []), { fecha: timestamp, responsable: saved.responsable, estado: saved.estado, nota: note }],
        } : item),
        auditoria: [{ id: crypto.randomUUID(), usuario: incident.responsable, accion: "Incidencia actualizada", activo: incident.id, fecha: timestamp, antes: `${incident.prioridad ?? "Media"} / ${incident.slaHoras ? `${incident.slaHoras} h` : "sin SLA"}`, despues: `${priority} / ${configuredSla ? `${configuredSla} h` : "sin SLA"} · ${evidence.length} evidencia(s)` }, ...current.auditoria],
      }));
    } catch (error) {
      setSlaError(error instanceof Error ? error.message : "No se pudo guardar el objetivo SLA.");
    } finally {
      setSavingSla(false);
    }
  }

  async function updateCauseAnalysis(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!incident || savingAnalysis) return;
    setSavingAnalysis(true);
    setAnalysisError("");
    try {
      const saved = await updateIncidentAnalysis(incident.id, {
        sintomaObservado: symptom,
        causaAnalisis: cause,
        estadoCausa: causeStatus,
        accionCorrectiva: correctiveAction,
      });
      setData((current) => ({
        ...current,
        incidencias: current.incidencias.map((item) => item.id === saved.id ? saved : item),
      }));
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : "No se pudo guardar el análisis de causa.");
    } finally {
      setSavingAnalysis(false);
    }
  }

  return <>
    <section className="mb-5 grid gap-5 border-y border-slate-200 bg-white p-5 xl:grid-cols-[.8fr_1.2fr]">
    <form onSubmit={updateIncident} className="space-y-3">
      <div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">SLA y seguimiento</p><h2 className="mt-1 font-bold">Prioridad y evidencias</h2></div>
      <label className="block text-xs font-semibold">Incidencia<select className="input mt-1" value={incidentId} onChange={(event) => setIncidentId(event.target.value)}>{data.incidencias.map((item) => <option key={item.id} value={item.id}>{item.id} · {item.tipo}</option>)}</select></label>
      {incident ? <>
        <div className="grid gap-3 sm:grid-cols-2"><label className="block text-xs font-semibold">Prioridad<select className="input mt-1" value={priority} onChange={(event) => setPriority(event.target.value as IncidentPriority)}>{["Baja", "Media", "Alta", "Critica"].map((item) => <option key={item}>{item}</option>)}</select></label><label className="block text-xs font-semibold">Objetivo SLA individual opcional (horas)<input className="input mt-1" type="number" min="1" max="8760" value={slaHours} onChange={(event) => setSlaHours(event.target.value)} placeholder="Sin objetivo individual" /><span className="mt-1 block font-normal text-slate-400">Este objetivo solo aplica a esta incidencia. Las políticas globales aprobadas por prioridad se administran en SLA y escalamientos.</span></label></div>
        <label className="block text-xs font-semibold">Referencias de evidencia<input className="input mt-1" value={evidenceNames} onChange={(event) => setEvidenceNames(event.target.value)} placeholder="Folio, nombre de archivo o enlace" /><span className="mt-1 block font-normal text-slate-400">Metadatos locales; la carga y almacenamiento de archivos requiere backend.</span></label>
        {slaError && <p role="alert" className="text-sm text-red-700">{slaError}</p>}
        <Button type="submit" disabled={savingSla}>{savingSla ? "Guardando…" : "Guardar seguimiento"}</Button>
      </> : <p className="text-sm text-slate-500">Registra una incidencia para asignar prioridad, SLA y referencias de evidencia.</p>}
    </form>
    <div><h3 className="text-sm font-bold">Historial de seguimiento</h3><div className="mt-3 max-h-56 space-y-3 overflow-y-auto border-l-2 border-blue-100 pl-4">{(incident?.actualizaciones ?? []).slice().reverse().map((update, index) => <article key={`${update.fecha}-${index}`} className="relative"><span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-blue-600" /><p className="text-xs font-semibold text-slate-800">{update.estado} · {update.responsable}</p><p className="mt-1 text-xs text-slate-500">{update.nota}</p><p className="mt-1 text-[10px] text-slate-400">{update.fecha}</p></article>)}{!incident?.actualizaciones?.length && <p className="text-xs text-slate-500">Aún no hay actualizaciones de seguimiento.</p>}</div></div>
    </section>
    <section className="mb-5 border-y border-slate-200 bg-white p-5">
      <div><p className="text-xs font-bold uppercase tracking-wider text-orange-700">Análisis técnico</p><h2 className="mt-1 font-bold">Síntomas, causa y acción correctiva</h2><p className="mt-1 text-xs text-slate-500">La causa se registra como valoración del técnico; el sistema no la infiere ni la presenta como diagnóstico automático.</p></div>
      {incident ? <form onSubmit={updateCauseAnalysis} className="mt-4 grid gap-3 md:grid-cols-2">
        <label className="block text-xs font-semibold">Síntoma observado<textarea className="input mt-1" rows={3} maxLength={1000} value={symptom} onChange={(event) => setSymptom(event.target.value)} placeholder="Describe lo observado, sin asumir la causa." /></label>
        <label className="block text-xs font-semibold">Clasificación de causa<select className="input mt-1" value={causeStatus} onChange={(event) => setCauseStatus(event.target.value as NonNullable<IncidentRecord["estadoCausa"]>)}><option value="NO_EVALUADA">Sin evaluar</option><option value="SUGERIDA">Posible causa (por confirmar)</option><option value="CONFIRMADA">Causa confirmada</option></select></label>
        <label className="block text-xs font-semibold">Causa técnica<textarea className="input mt-1" rows={3} maxLength={1000} required={causeStatus !== "NO_EVALUADA"} value={cause} onChange={(event) => setCause(event.target.value)} placeholder="Documenta la causa observada o confirmada." /></label>
        <label className="block text-xs font-semibold">Acción correctiva<textarea className="input mt-1" rows={3} maxLength={1000} value={correctiveAction} onChange={(event) => setCorrectiveAction(event.target.value)} placeholder="Describe la medida tomada o recomendada." /></label>
        {analysisError && <p role="alert" className="text-sm text-red-700 md:col-span-2">{analysisError}</p>}
        <div className="md:col-span-2"><Button type="submit" disabled={savingAnalysis}>{savingAnalysis ? "Guardando…" : "Guardar análisis técnico"}</Button></div>
      </form> : <p className="mt-4 text-sm text-slate-500">Registra una incidencia para documentar su análisis técnico.</p>}
    </section>
  </>;
}

export default SectionPage;

function SectionComments({ tipo, records }: { tipo: string; records: Array<{ id: string; label: string }> }) {
  const [selectedId, setSelectedId] = useState("");
  const activeId = records.some((record) => record.id === selectedId) ? selectedId : records[0]?.id ?? "";
  if (!records.length) {
    return <section className="mb-5 border-y border-slate-200 bg-white p-4"><h2 className="text-sm font-bold text-slate-900">Comentarios internos</h2><p className="mt-1 text-xs text-slate-500">Registra primero un elemento para agregar comentarios.</p></section>;
  }
  return <section className="mb-5 border-y border-slate-200 bg-white p-4">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div><h2 className="text-sm font-bold text-slate-900">Comentarios internos</h2><p className="mt-1 text-xs text-slate-500">Las notas quedan asociadas al registro seleccionado.</p></div>
      <label className="block text-xs font-semibold text-slate-600">Registro
        <select className="input mt-1 min-w-64" value={activeId} onChange={(event) => setSelectedId(event.target.value)}>
          {records.map((record) => <option key={record.id} value={record.id}>{record.label}</option>)}
        </select>
      </label>
    </div>
    <OperationalCommentsPanel key={`${tipo}:${activeId}`} tipo={tipo} id={activeId} />
  </section>;



}
