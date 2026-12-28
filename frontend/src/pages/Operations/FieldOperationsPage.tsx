import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useOperations, type IncidentRecord, type IncidentStatus, type WorkOrderRecord } from "../../context/OperationsContext";
import { changeIncidentStatus, changeWorkOrderStatus, fetchDisks, fetchIncidents, fetchReviews, fetchSupportRequests, fetchWorkOrders, updateWorkOrderDetails, type SupportRequestRecord } from "../../services/api";
import StatusReasonDialog from "../../components/common/StatusReasonDialog";
import ShiftHandoffPanel, { type HandoffWorkItem } from "./ShiftHandoffPanel";
import { isAssignedToUser, normalizeWorkResponsible } from "../../utils/workQueue";

type WorkType = "Revisión" | "Incidencia" | "Orden" | "Aprobación";
type TypeFilter = "Todas" | WorkType;
type QuickFilter = "Todas" | "Mías" | "Vencidas" | "Sin responsable";

interface WorkItem {
  id: string;
  type: WorkType;
  title: string;
  detail: string;
  responsible: string;
  terminal: string;
  dueDate?: string;
  status: string;
  priority: string;
  href: string;
  recordId: string;
  diskId?: string;
  incident?: IncidentRecord;
  order?: WorkOrderRecord;
}

type PendingStatusChange =
  | { kind: "incident"; record: IncidentRecord; status: IncidentStatus }
  | { kind: "order"; record: WorkOrderRecord; status: WorkOrderRecord["estado"] };

const emptyMessage = "No hay tareas que coincidan con los filtros.";

function FieldOperationsPage() {
  const { data, setData } = useOperations();
  const { user } = useAuth();
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("Todas");
  const [quickFilter, setQuickFilter] = useState<QuickFilter>(() => user?.rol === "Tecnico" ? "Mías" : "Todas");
  const [priorityFilter, setPriorityFilter] = useState("Todas");
  const [terminalFilter, setTerminalFilter] = useState("Todas");
  const [responsibleFilter, setResponsibleFilter] = useState("Todos");
  const [dueBefore, setDueBefore] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState("");
  const [apiError, setApiError] = useState("");
  const [supportRequests, setSupportRequests] = useState<SupportRequestRecord[]>([]);
  const [pendingStatus, setPendingStatus] = useState<PendingStatusChange | null>(null);
  const [statusNote, setStatusNote] = useState("");
  const [workOrderResult, setWorkOrderResult] = useState<WorkOrderRecord["resultadoOperativo"]>();
  const [editingOrderId, setEditingOrderId] = useState("");
  const [orderResponsibleDraft, setOrderResponsibleDraft] = useState("");
  const [orderDueDateDraft, setOrderDueDateDraft] = useState("");
  const today = toLocalDateKey(new Date());
  const reviewHorizon = addDays(today, 7);

  useEffect(() => {
    let active = true;
    Promise.all([fetchDisks(), fetchReviews(), fetchIncidents(), fetchWorkOrders(), fetchSupportRequests()]).then(([disks, reviews, incidents, orders, requests]) => {
      if (!active) return;
      setData((current) => ({ ...current, discos: disks, revisiones: reviews, incidencias: incidents, ordenesTrabajo: orders }));
      setSupportRequests(requests);
      setApiError("");
    }).catch((error: unknown) => {
      if (!active) return;
      setData((current) => ({ ...current, discos: [], revisiones: [], incidencias: [], ordenesTrabajo: [] }));
      setSupportRequests([]);
      setApiError(error instanceof Error ? error.message : "No se pudo cargar la bandeja de trabajo.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [setData]);

  const workItems = useMemo(() => {
    const reviews: WorkItem[] = data.discos.filter((disk) => disk.estado !== "Retirado" && disk.estado !== "Destruido"
      && disk.proximaRevision && disk.proximaRevision <= reviewHorizon)
      .filter((disk) => !data.ordenesTrabajo.some((order) => order.activo === disk.clave && order.estado !== "Finalizada" && /revisi[oó]n/i.test(order.titulo)))
      .map((disk) => ({
        id: `review-${disk.id}`,
        type: "Revisión",
        title: `Revisar ${disk.clave}`,
        detail: `${disk.terminal || "Terminal sin registrar"} · ${disk.dvr || "Sin grabador"}`,
        responsible: normalizeWorkResponsible(disk.responsableRevision),
        terminal: disk.terminal || "Sin terminal",
        dueDate: disk.proximaRevision ?? "",
        status: disk.proximaRevision && disk.proximaRevision < today ? "Vencida" : "Programada",
        priority: disk.proximaRevision && disk.proximaRevision < today ? "Alta" : "Media",
        href: `/revisiones/nueva?disk=${encodeURIComponent(disk.id)}`,
        recordId: disk.id,
        diskId: disk.id,
      }));

    const incidents: WorkItem[] = data.incidencias.filter((incident) => incident.estado !== "Solucionado")
      .map((incident) => ({
        id: `incident-${incident.id}`,
        type: "Incidencia",
        title: `${incident.id} · ${incident.tipo}`,
        detail: incident.descripcion,
        responsible: normalizeWorkResponsible(incident.responsable),
        terminal: data.discos.find((disk) => disk.id === incident.discoId)?.terminal || "Sin terminal",
        dueDate: incidentDeadline(incident),
        status: incident.slaHoras ? incident.estado : `${incident.estado} · sin SLA`,
        priority: incident.prioridad ?? "Media",
        href: `/incidencias?incidencia=${encodeURIComponent(incident.id)}`,
        recordId: incident.id,
        incident,
      }));

    const orders: WorkItem[] = data.ordenesTrabajo.filter((order) => order.estado !== "Finalizada")
      .map((order) => ({
        id: `order-${order.id}`,
        type: "Orden",
        title: `${order.id} · ${order.titulo}`,
        detail: `${order.activo} · ${order.terminal}`,
        responsible: normalizeWorkResponsible(order.responsable),
        terminal: order.terminal,
        dueDate: order.vencimiento,
        status: order.estado,
        priority: order.prioridad,
        href: `/ordenes?orden=${encodeURIComponent(order.id)}`,
        recordId: order.id,
        order,
      }));

    const approvals: WorkItem[] = supportRequests.filter((request) =>
      (user?.rol === "Administrador" || user?.rol === "Supervisor")
      && request.estado === "PENDIENTE_APROBACION")
      .map((request) => ({
        id: `approval-${request.id}`,
        type: "Aprobación",
        title: `${request.folio} · ${request.titulo}`,
        detail: `${request.tipo} · Disco ${request.discoClave} · Solicitó ${request.solicitante}`,
        responsible: normalizeWorkResponsible(request.aprobador),
        terminal: request.terminal || "Sin terminal",
        dueDate: request.fechaVencimiento?.slice(0, 10),
        status: request.estado.replaceAll("_", " "),
        priority: request.prioridad,
        href: `/solicitudes?solicitud=${encodeURIComponent(request.id)}`,
        recordId: String(request.id),
      }));

    return [...reviews, ...incidents, ...orders, ...approvals].sort((first, second) => {
      const firstLate = first.dueDate && first.dueDate < today ? 0 : 1;
      const secondLate = second.dueDate && second.dueDate < today ? 0 : 1;
      return firstLate - secondLate || priorityRank(first.priority) - priorityRank(second.priority) || (first.dueDate ?? "9999").localeCompare(second.dueDate ?? "9999");
    });
  }, [data.discos, data.incidencias, data.ordenesTrabajo, reviewHorizon, supportRequests, today, user?.rol]);

  const terminals = [...new Set(workItems.map((item) => item.terminal).filter((terminal) => terminal !== "Sin terminal"))].sort((first, second) => first.localeCompare(second, "es-MX"));
  const priorities = [...new Set(workItems.map((item) => item.priority))].sort((first, second) => priorityRank(first) - priorityRank(second));
  const responsibles = [...new Set(workItems.map((item) => item.responsible).filter((responsible) => responsible !== "Sin asignar"))].sort((first, second) => first.localeCompare(second, "es-MX"));
  const visibleItems = workItems.filter((item) => (typeFilter === "Todas" || item.type === typeFilter)
    && (quickFilter === "Todas"
      || (quickFilter === "Mías" && user !== null && isAssignedToUser(item.responsible, user))
      || (quickFilter === "Vencidas" && item.dueDate !== undefined && item.dueDate < today)
      || (quickFilter === "Sin responsable" && item.responsible === "Sin asignar"))
    && (priorityFilter === "Todas" || item.priority === priorityFilter)
    && (terminalFilter === "Todas" || item.terminal === terminalFilter)
    && (responsibleFilter === "Todos" || item.responsible === responsibleFilter)
    && (!dueBefore || (item.dueDate !== undefined && item.dueDate <= dueBefore))
    && `${item.title} ${item.detail} ${item.responsible} ${item.status}`.toLocaleLowerCase("es-MX").includes(query.trim().toLocaleLowerCase("es-MX")));
  const overdueCount = workItems.filter((item) => item.dueDate !== undefined && item.dueDate < today).length;
  const unassignedCount = workItems.filter((item) => item.responsible === "Sin asignar").length;
  const assignedToMeCount = user ? workItems.filter((item) => isAssignedToUser(item.responsible, user)).length : 0;
  const reminderHorizon = addDays(today, 2);
  const dueSoonCount = workItems.filter((item) => item.dueDate !== undefined && item.dueDate >= today && item.dueDate <= reminderHorizon).length;
  const routeStops = useMemo(() => {
    const groups = new Map<string, WorkItem[]>();
    for (const item of visibleItems) {
      const current = groups.get(item.terminal) ?? [];
      current.push(item);
      groups.set(item.terminal, current);
    }
    return [...groups.entries()]
      .map(([terminal, items]) => ({
        terminal,
        items: items.sort((first, second) =>
          (first.dueDate ?? "9999").localeCompare(second.dueDate ?? "9999")
          || priorityRank(first.priority) - priorityRank(second.priority)),
      }))
      .sort((first, second) => first.terminal.localeCompare(second.terminal, "es-MX"));
  }, [visibleItems]);
  const handoffItems: HandoffWorkItem[] = workItems
    .filter((item): item is WorkItem & { type: Exclude<WorkType, "Aprobación"> } => item.type !== "Aprobación")
    .map((item) => ({
    id: item.id,
    tipo: item.type,
    folio: item.recordId,
    titulo: item.title,
    terminal: item.terminal,
    fechaObjetivo: item.dueDate,
    }));
  const canManageHandoffs = ["Administrador", "Supervisor", "Tecnico"].includes(user?.rol ?? "");
  const canApproveRequests = user?.rol === "Administrador" || user?.rol === "Supervisor";

  async function updateIncident(incident: IncidentRecord, status: IncidentStatus, note: string) {
    setUpdatingId(`incident-${incident.id}`);
    setApiError("");
    try {
      const saved = await changeIncidentStatus(incident.id, status, incident.responsable, note);
      setData((current) => ({ ...current, incidencias: current.incidencias.map((item) => item.id === saved.id ? saved : item) }));
      return true;
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "No se pudo actualizar la incidencia.");
      return false;
    } finally {
      setUpdatingId("");
    }
  }

  async function updateOrder(order: WorkOrderRecord, status: WorkOrderRecord["estado"], note: string, result?: WorkOrderRecord["resultadoOperativo"]) {
    setUpdatingId(`order-${order.id}`);
    setApiError("");
    try {
      const saved = await changeWorkOrderStatus(order.id, status, order.responsable, note, result);
      setData((current) => ({ ...current, ordenesTrabajo: current.ordenesTrabajo.map((item) => item.id === saved.id ? saved : item) }));
      return true;
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "No se pudo actualizar la orden.");
      return false;
    } finally {
      setUpdatingId("");
    }
  }

  async function saveOrderAssignment(event: React.FormEvent<HTMLFormElement>, order: WorkOrderRecord) {
    event.preventDefault();
    setUpdatingId(`order-${order.id}`);
    setApiError("");
    try {
      const saved = await updateWorkOrderDetails(
        order.id,
        orderResponsibleDraft.trim(),
        order.actividades ?? "",
        order.materiales ?? "",
        orderDueDateDraft,
      );
      setData((current) => ({ ...current, ordenesTrabajo: current.ordenesTrabajo.map((item) => item.id === saved.id ? saved : item) }));
      setEditingOrderId("");
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "No se pudo asignar o programar la orden.");
    } finally {
      setUpdatingId("");
    }
  }

  function requestIncidentStatus(incident: IncidentRecord, status: IncidentStatus) {
    const needsReason = status === "Solucionado" || incident.estado === "Solucionado";
    if (needsReason) {
      setStatusNote("");
      setPendingStatus({ kind: "incident", record: incident, status });
      return;
    }
    void updateIncident(incident, status, `Estado actualizado a ${status} desde Mi trabajo`);
  }

  function requestOrderStatus(order: WorkOrderRecord, status: WorkOrderRecord["estado"]) {
    const needsReason = status === "Finalizada" || status === "Bloqueada" || order.estado === "Finalizada" || order.estado === "Bloqueada";
    if (needsReason) {
      setStatusNote("");
      setWorkOrderResult(undefined);
      setPendingStatus({ kind: "order", record: order, status });
      return;
    }
    void updateOrder(order, status, `Estado actualizado a ${status} desde Mi trabajo`);
  }

  async function saveStatusReason(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pendingStatus) return;
    const saved = pendingStatus.kind === "incident"
      ? await updateIncident(pendingStatus.record, pendingStatus.status, statusNote.trim())
      : await updateOrder(pendingStatus.record, pendingStatus.status, statusNote.trim(), workOrderResult);
    if (saved) {
      setPendingStatus(null);
      setWorkOrderResult(undefined);
    }
  }

  return <div className="mx-auto max-w-6xl">
    <header className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Operación en sitio</p><h1 className="mt-2 text-3xl font-bold text-slate-950">Mi trabajo</h1><p className="mt-2 text-sm text-slate-500">{user?.rol === "Tecnico" ? "Tus asignaciones aparecen primero; usa los filtros para encontrar urgencias y trabajo pendiente del equipo." : user?.rol === "Coordinador" ? "Prioriza vencimientos y localiza rápidamente el trabajo que requiere asignación." : user?.rol === "Jefe" ? "Supervisa pendientes, responsables y vencimientos de las terminales asignadas." : "Revisiones, incidencias y órdenes de tu alcance, ordenadas por vencimiento y prioridad."}</p></div>
      <Link className="inline-flex w-fit items-center gap-2 bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800" to="/revisiones/nueva">＋ Nueva revisión</Link>
    </header>

    {apiError && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-900"><span>{apiError}</span><button type="button" className="font-semibold underline" onClick={() => window.location.reload()}>Reintentar</button></div>}

    {pendingStatus && <StatusReasonDialog
      title={pendingStatus.status === "Bloqueada" ? "Documentar bloqueo" : pendingStatus.status === "Solucionado" || pendingStatus.status === "Finalizada" ? "Documentar cierre" : "Justificar cambio de estado"}
      description={pendingStatus.kind === "incident" ? `${pendingStatus.record.id} · ${pendingStatus.record.tipo}` : `${pendingStatus.record.id} · ${pendingStatus.record.titulo}`}
      submitLabel={pendingStatus.status === "Bloqueada" ? "Guardar bloqueo" : pendingStatus.status === "Solucionado" || pendingStatus.status === "Finalizada" ? "Guardar cierre" : "Guardar cambio"}
      note={statusNote}
      onNoteChange={setStatusNote}
      result={workOrderResult}
      onResultChange={(value) => setWorkOrderResult(value as WorkOrderRecord["resultadoOperativo"])}
      requireResult={pendingStatus.kind === "order" && pendingStatus.status === "Finalizada"}
      onCancel={() => setPendingStatus(null)}
      onSubmit={saveStatusReason}
      saving={Boolean(updatingId)}
    />}

    <ShiftHandoffPanel
      items={handoffItems}
      terminals={terminals}
      canManage={canManageHandoffs}
    />

    <section className="mb-6 grid gap-3 sm:grid-cols-4" aria-label="Resumen de pendientes">
      <Metric label="Pendientes" value={String(workItems.length)} detail="Revisiones, incidencias, órdenes y aprobaciones" />
      <Metric label="Vencidas" value={String(overdueCount)} detail="Requieren atención prioritaria" tone={overdueCount ? "text-red-700" : "text-slate-950"} />
      <Metric label="Próximas (48 h)" value={String(dueSoonCount)} detail="Recordatorios en esta bandeja" tone={dueSoonCount ? "text-amber-700" : "text-slate-950"} />
      <Metric label="Sin responsable" value={String(unassignedCount)} detail="Necesitan asignación" tone={unassignedCount ? "text-amber-700" : "text-slate-950"} />
    </section>

    {(overdueCount > 0 || dueSoonCount > 0) && <section className="mb-5 border-l-4 border-amber-500 bg-amber-50 p-4" aria-label="Recordatorios operativos">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="font-bold text-amber-950">Recordatorios operativos</h2><p className="mt-1 text-xs text-amber-900">{overdueCount} vencidas · {dueSoonCount} vencen hoy o dentro de 48 horas.</p></div>
        <Link className="text-xs font-bold text-amber-950 underline" to="/sla">Ver políticas y escalamientos SLA</Link>
      </div>
    </section>}

    <div className="mb-3 flex flex-wrap gap-2" aria-label="Vistas rápidas del trabajo">
      {(["Todas", "Mías", "Vencidas", "Sin responsable"] as const).map((filter) => <button
        key={filter}
        type="button"
        aria-pressed={quickFilter === filter}
        onClick={() => setQuickFilter(filter)}
        className={`border px-3 py-2 text-xs font-semibold ${quickFilter === filter ? "border-blue-700 bg-blue-50 text-blue-800" : "border-slate-300 text-slate-600 hover:bg-slate-50"}`}
      >{filter === "Todas" ? "Todo el trabajo" : filter === "Mías" ? `Asignadas a mí (${assignedToMeCount})` : filter === "Vencidas" ? `Vencidas (${overdueCount})` : `Sin responsable (${unassignedCount})`}</button>)}
    </div>
    <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_12rem_12rem_12rem_12rem_12rem]">
      <label className="sr-only" htmlFor="work-search">Buscar tareas</label>
      <input id="work-search" className="input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar folio, disco, terminal o responsable" />
      <label className="sr-only" htmlFor="work-type">Filtrar tipo de tarea</label>
      <select id="work-type" className="input" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as TypeFilter)}><option value="Todas">Todos los tipos</option><option>Revisión</option><option>Incidencia</option><option>Orden</option><option>Aprobación</option></select>
      <label className="sr-only" htmlFor="work-terminal">Filtrar terminal</label>
      <select id="work-terminal" className="input" value={terminalFilter} onChange={(event) => setTerminalFilter(event.target.value)}><option value="Todas">Todas las terminales</option>{terminals.map((terminal) => <option key={terminal}>{terminal}</option>)}</select>
      <label className="sr-only" htmlFor="work-responsible">Filtrar responsable</label>
      <select id="work-responsible" className="input" value={responsibleFilter} onChange={(event) => setResponsibleFilter(event.target.value)}><option value="Todos">Todo el equipo</option>{responsibles.map((responsible) => <option key={responsible}>{responsible}</option>)}</select>
      <label className="sr-only" htmlFor="work-priority">Filtrar prioridad</label>
      <select id="work-priority" className="input" value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)}><option value="Todas">Todas las prioridades</option>{priorities.map((priority) => <option key={priority}>{priority}</option>)}</select>
      <label className="block text-xs font-semibold text-slate-600">Vence hasta<input id="work-due-before" className="input mt-1" type="date" value={dueBefore} onChange={(event) => setDueBefore(event.target.value)} /></label>
    </div>

    {!loading && routeStops.length > 0 && <section className="mb-5 border-y border-slate-200 bg-white" aria-label="Itinerario agrupado por terminal">
      <div className="border-b border-slate-200 px-4 py-3"><h2 className="font-bold text-slate-900">Plan de visitas por terminal</h2><p className="mt-1 text-xs text-slate-500">Agrupado por sitio y ordenado por vencimiento/prioridad; no calcula distancias porque el catálogo no guarda coordenadas.</p></div>
      <div className="grid gap-px bg-slate-200 sm:grid-cols-2 xl:grid-cols-3">{routeStops.map((stop) => <article key={stop.terminal} className="bg-white p-4">
        <h3 className="font-bold text-slate-900">{stop.terminal}</h3>
        <p className="mt-1 text-xs text-slate-500">{stop.items.length} pendientes · {new Set(stop.items.map((item) => item.responsible)).size} responsables</p>
        <ul className="mt-3 space-y-2">{stop.items.slice(0, 4).map((item) => <li key={item.id} className="text-xs"><Link className="font-semibold text-blue-700 underline" to={item.href}>{item.title}</Link><span className="ml-1 text-slate-500">· {item.dueDate || "Sin fecha"}</span></li>)}</ul>
        {stop.items.length > 4 && <p className="mt-2 text-[10px] text-slate-500">y {stop.items.length - 4} más en la bandeja</p>}
      </article>)}</div>
    </section>}

    <section className="border-y border-slate-200 bg-white" aria-label="Tareas pendientes">
      {loading ? <p role="status" className="p-8 text-center text-sm text-slate-500">Cargando trabajo desde el servidor…</p>
        : visibleItems.length ? <div className="divide-y divide-slate-200">{visibleItems.map((item) => <article key={item.id} className="p-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">{item.type}</span><span className={`text-[10px] font-bold uppercase ${item.dueDate && item.dueDate < today ? "text-red-700" : "text-slate-500"}`}>{item.status}</span></div><h2 className="mt-1 font-bold text-slate-900">{item.title}</h2><p className="mt-1 text-sm text-slate-600">{item.detail}</p><p className="mt-1 text-xs text-slate-500">Responsable: {item.responsible}</p></div>
            <div className="shrink-0 sm:w-32"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{item.dueDate ? "Vence" : "Objetivo"}</p><p className={`mt-1 text-sm font-semibold ${item.dueDate && item.dueDate < today ? "text-red-700" : "text-slate-800"}`}>{item.dueDate ?? (item.type === "Incidencia" ? "Sin SLA definido" : "Sin fecha objetivo")}</p><p className="mt-1 text-xs text-slate-500">Prioridad {item.priority}</p></div>
            <div className="flex flex-wrap items-center gap-2 sm:w-64 sm:justify-end">
              {item.incident && user?.rol !== "Coordinador" && <select className="input min-w-36 flex-1" aria-label={`Estado de ${item.incident.id}`} value={item.incident.estado} disabled={updatingId === item.id} onChange={(event) => requestIncidentStatus(item.incident!, event.target.value as IncidentStatus)}>{["Abierto", "En proceso", "Solucionado"].map((status) => <option key={status}>{status}</option>)}</select>}
              {item.order && user?.rol !== "Coordinador" && <select className="input min-w-36 flex-1" aria-label={`Estado de ${item.order.id}`} value={item.order.estado} disabled={updatingId === item.id} onChange={(event) => requestOrderStatus(item.order!, event.target.value as WorkOrderRecord["estado"])}>{["Pendiente", "En proceso", "Bloqueada", "Finalizada"].map((status) => <option key={status}>{status}</option>)}</select>}
              {item.order && <button type="button" className="border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-semibold text-orange-900 hover:bg-orange-100" onClick={() => {
                setEditingOrderId((current) => current === item.order!.id ? "" : item.order!.id);
                setOrderResponsibleDraft(item.order!.responsable);
                setOrderDueDateDraft(item.order!.vencimiento ?? "");
              }}>Asignar / programar</button>}
              {item.diskId && user?.rol !== "Coordinador" && <Link className="border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100" to={`/ordenes?new=1&disk=${encodeURIComponent(item.diskId)}`}>Asignar tarea</Link>}
              {item.type === "Aprobación" && canApproveRequests && <Link className="border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100" to={item.href}>Revisar solicitud</Link>}
              <Link className="border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50" to={item.href}>{item.type === "Revisión" ? "Atender" : "Abrir"}</Link>
            </div>
          </div>
          {item.order && editingOrderId === item.order.id && <form className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-[1fr_12rem_auto]" onSubmit={(event) => void saveOrderAssignment(event, item.order!)}>
            <label className="text-xs font-semibold text-slate-600">Técnico responsable<input className="input mt-1" required maxLength={100} value={orderResponsibleDraft} onChange={(event) => setOrderResponsibleDraft(event.target.value)} /></label>
            <label className="text-xs font-semibold text-slate-600">Fecha objetivo<input className="input mt-1" type="date" min={item.order.fecha} required value={orderDueDateDraft} onChange={(event) => setOrderDueDateDraft(event.target.value)} /></label>
            <button type="submit" className="self-end bg-blue-700 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50" disabled={updatingId === item.id}>{updatingId === item.id ? "Guardando…" : "Guardar asignación"}</button>
          </form>}
        </article>)}</div>
        : <p className="p-8 text-center text-sm text-slate-500">{apiError ? "No hay datos del servidor para mostrar." : quickFilter === "Mías" ? "No hay tareas asignadas a tu usuario con estos filtros." : emptyMessage}</p>}
    </section>
  </div>;
}

function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function toLocalDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function incidentDeadline(incident: IncidentRecord) {
  if (!incident.slaHoras) return undefined;
  const createdAt = incident.fechaCreacion ? new Date(incident.fechaCreacion) : new Date(`${incident.fecha}T00:00:00`);
  if (Number.isNaN(createdAt.getTime())) return undefined;
  createdAt.setTime(createdAt.getTime() + incident.slaHoras * 3_600_000);
  return toLocalDateKey(createdAt);
}

function priorityRank(priority: string) {
  return priority === "Critica" || priority === "Crítica" ? 0 : priority === "Alta" ? 1 : priority === "Media" ? 2 : 3;
}

function Metric({ label, value, detail, tone = "text-slate-950" }: { label: string; value: string; detail: string; tone?: string }) {
  return <article className="border-y border-slate-200 bg-white px-4 py-3"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p><p className={`mt-1 text-2xl font-bold ${tone}`}>{value}</p><p className="mt-1 text-xs text-slate-500">{detail}</p></article>;
}

export default FieldOperationsPage;