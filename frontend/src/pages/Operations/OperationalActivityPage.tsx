import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import OperationalCommentsPanel from "../../components/common/OperationalCommentsPanel";
import { useApiPolling } from "../../hooks/useApiPolling";
import { useAuth } from "../../context/AuthContext";
import {
  createOperationalFollowup,
  fetchAllInterventions,
  fetchActiveUnits,
  fetchDiskReceptions,
  fetchDisks,
  fetchDailyTechnicalOperations,
  fetchIncidents,
  fetchMovements,
  fetchOperationalFollowups,
  fetchWorkOrders,
  subscribeToOperationalUpdates,
  updateOperationalFollowup,
  type OperationalFollowupRecord,
  type OperationalFollowupTarget,
} from "../../services/api";

interface ActivityItem {
  key: string;
  tipo: OperationalFollowupTarget;
  id: string;
  title: string;
  detail: string;
  terminal: string;
  category: string;
  priority: string;
  status: string;
  responsible: string;
  date: string;
  href: string;
  immutable: boolean;
}

const categories = [
  "Operación técnica",
  "Incidencia",
  "Mantenimiento",
  "Intervención",
  "Orden de trabajo",
  "Movimiento de activo",
  "Recepción",
  "Seguimiento",
  "Otro",
];
const priorities: OperationalFollowupRecord["prioridad"][] = ["Baja", "Media", "Alta", "Critica"];
const statuses: OperationalFollowupRecord["estado"][] = ["Pendiente", "En proceso", "Bloqueada", "Resuelta"];

function activityTypeLabel(type: OperationalFollowupTarget) {
  const labels: Record<OperationalFollowupTarget, string> = {
    OPERACION_DIARIA: "Operación técnica",
    INCIDENCIA: "Incidencia",
    ORDEN_TRABAJO: "Orden de trabajo",
    INTERVENCION: "Intervención",
    MOVIMIENTO: "Movimiento de activo",
    RECEPCION: "Recepción",
  };
  return labels[type];
}

function observationLabel(value: string) {
  const labels: Record<string, string> = {
    INSTALACION_NORMAL: "Instalación normal",
    REEMPLAZO_POR_FALLA: "Reemplazo por falla",
    MANTENIMIENTO_PREVENTIVO: "Mantenimiento preventivo",
    MANTENIMIENTO_CORRECTIVO: "Mantenimiento correctivo",
    OTRA: "Otra observación",
  };
  return labels[value] ?? value;
}

function buildActivityItems(
  operations: Awaited<ReturnType<typeof fetchDailyTechnicalOperations>>,
  incidents: Awaited<ReturnType<typeof fetchIncidents>>,
  workOrders: Awaited<ReturnType<typeof fetchWorkOrders>>,
  interventions: Awaited<ReturnType<typeof fetchAllInterventions>>,
  movements: Awaited<ReturnType<typeof fetchMovements>>,
  receptions: Awaited<ReturnType<typeof fetchDiskReceptions>>,
  disks: Awaited<ReturnType<typeof fetchDisks>>,
  units: Awaited<ReturnType<typeof fetchActiveUnits>>,
): ActivityItem[] {
  const diskTerminals = new Map(disks.map((disk) => [disk.id, disk.terminal]));
  const unitTerminals = new Map(units.flatMap((unit) => unit.terminalNombre ? [[unit.id, unit.terminalNombre], [unit.clave, unit.terminalNombre]] : []));
  const items: ActivityItem[] = [
    ...operations.map((operation): ActivityItem => ({
      key: `OPERACION_DIARIA:${operation.id}`,
      tipo: "OPERACION_DIARIA",
      id: operation.id,
      title: `Cambio ${operation.posicionDisco} · unidad ${operation.unidadClave}`,
      detail: `${operation.discoBajaClave} → ${operation.discoSubeClave} · ${operation.chofer} · destino: ${operation.destino} · ${observationLabel(operation.observacion)}${operation.detalleObservacion ? ` · ${operation.detalleObservacion}` : ""}`,
      terminal: unitTerminals.get(operation.unidadId) ?? unitTerminals.get(operation.unidadClave) ?? "",
      category: "Operación técnica",
      priority: "",
      status: "Registrada",
      responsible: operation.responsable,
      date: operation.fecha,
      href: "/operacion-diaria",
      immutable: true,
    })),
    ...incidents.map((incident): ActivityItem => ({
      key: `INCIDENCIA:${incident.id}`,
      tipo: "INCIDENCIA",
      id: incident.id,
      title: incident.tipo,
      detail: incident.descripcion,
      terminal: incident.discoId ? diskTerminals.get(incident.discoId) ?? "" : unitTerminals.get(incident.activoId ?? "") ?? "",
      category: incident.tipo,
      priority: incident.prioridad ?? "",
      status: incident.estado,
      responsible: incident.responsable,
      date: incident.fechaCreacion ?? incident.fecha,
      href: "/incidencias",
      immutable: false,
    })),
    ...workOrders.map((order): ActivityItem => ({
      key: `ORDEN_TRABAJO:${order.id}`,
      tipo: "ORDEN_TRABAJO",
      id: order.id,
      title: order.titulo,
      detail: order.actividades || `Activo: ${order.activo}`,
      terminal: order.terminal,
      category: "Orden de trabajo",
      priority: order.prioridad,
      status: order.estado,
      responsible: order.responsable,
      date: order.fechaInicio ?? order.fecha,
      href: "/ordenes",
      immutable: false,
    })),
    ...interventions.map((intervention): ActivityItem => ({
      key: `INTERVENCION:${intervention.id}`,
      tipo: "INTERVENCION",
      id: String(intervention.id),
      title: `${intervention.actividad} · unidad ${intervention.unidadClave}`,
      detail: intervention.motivo,
      terminal: intervention.terminalNombre ?? "",
      category: "Intervención",
      priority: "",
      status: intervention.estado,
      responsible: intervention.tecnico,
      date: intervention.fechaInicio,
      href: "/intervenciones",
      immutable: false,
    })),
    ...movements.map((movement): ActivityItem => ({
      key: `MOVIMIENTO:${movement.id}`,
      tipo: "MOVIMIENTO",
      id: movement.id,
      title: `${movement.tipo ?? "Movimiento"} · disco ${movement.discoId}`,
      detail: `${movement.antes} → ${movement.ahora}${movement.motivo ? ` · ${movement.motivo}` : ""}`,
      terminal: diskTerminals.get(movement.discoId)
        ?? movement.ahora.split(" / ")[1]
        ?? "",
      category: "Movimiento de activo",
      priority: "",
      status: "Registrado",
      responsible: movement.responsable,
      date: movement.fecha,
      href: "/movimientos",
      immutable: true,
    })),
    ...receptions.map((reception): ActivityItem => ({
      key: `RECEPCION:${reception.id}`,
      tipo: "RECEPCION",
      id: reception.id,
      title: `Recepción · disco ${reception.discoClave}`,
      detail: reception.condicionLlegada,
      terminal: reception.terminal,
      category: "Recepción",
      priority: "",
      status: reception.estado,
      responsible: reception.recibidoPor,
      date: reception.fechaRecepcion,
      href: "/recepciones",
      immutable: false,
    })),
  ];

  return items.sort((first, second) => Date.parse(second.date) - Date.parse(first.date));
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("es-MX");
}

export default function OperationalActivityPage() {
  const { user } = useAuth();
  const canManage = user?.rol !== "Consulta";
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [followups, setFollowups] = useState<OperationalFollowupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [expandedKey, setExpandedKey] = useState("");
  const [creatingKey, setCreatingKey] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [terminalFilter, setTerminalFilter] = useState("");
  const [search, setSearch] = useState("");
  const [createError, setCreateError] = useState("");
  const [liveError, setLiveError] = useState("");
  const [createForm, setCreateForm] = useState({ categoria: "Seguimiento", prioridad: "Media" as OperationalFollowupRecord["prioridad"], responsable: user?.username ?? "" });
  const [editForms, setEditForms] = useState<Record<number, { categoria: string; prioridad: OperationalFollowupRecord["prioridad"]; estado: OperationalFollowupRecord["estado"]; responsable: string; nota: string }>>({});
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    try {
      const [operations, incidents, orders, interventions, movements, receptions, loadedFollowups, disks, units] = await Promise.all([
        fetchDailyTechnicalOperations(),
        fetchIncidents(),
        fetchWorkOrders(),
        fetchAllInterventions(),
        fetchMovements(),
        fetchDiskReceptions(),
        fetchOperationalFollowups(),
        fetchDisks(),
        fetchActiveUnits(),
      ]);
      setItems(buildActivityItems(operations, incidents, orders, interventions, movements, receptions, disks, units));
      setFollowups(loadedFollowups);
      setLiveError("");
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, []);

  const polling = useApiPolling(refresh, { intervalMs: 15_000 });

  useEffect(() => subscribeToOperationalUpdates(() => {
    void refresh().catch((error: unknown) => setLiveError(error instanceof Error ? error.message : "No se pudo actualizar la actividad."));
  }), [refresh]);

  const followupByKey = useMemo(() => new Map(
    followups.map((followup) => [`${followup.tipoObjetivo}:${followup.idObjetivo}`, followup]),
  ), [followups]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("es-MX");
    return items.filter((item) => {
      const followup = followupByKey.get(item.key);
      const displayedStatus = followup?.estado ?? item.status;
      const displayedCategory = followup?.categoria ?? item.category;
      const displayedPriority = followup?.prioridad ?? (item.priority || "Sin prioridad");
      const haystack = `${item.title} ${item.detail} ${item.terminal} ${item.responsible} ${displayedCategory} ${displayedStatus} ${displayedPriority}`.toLocaleLowerCase("es-MX");
      return (!categoryFilter || item.tipo === categoryFilter)
        && (!statusFilter || displayedStatus === statusFilter)
        && (!priorityFilter || displayedPriority === priorityFilter)
        && (!terminalFilter || item.terminal.toLocaleLowerCase("es-MX").includes(terminalFilter.trim().toLocaleLowerCase("es-MX")))
        && (!query || haystack.includes(query));
    });
  }, [categoryFilter, followupByKey, items, priorityFilter, search, statusFilter, terminalFilter]);

  async function submitCreate(event: FormEvent<HTMLFormElement>, item: ActivityItem) {
    event.preventDefault();
    setBusyKey(item.key);
    setCreateError("");
    try {
      const created = await createOperationalFollowup({
        tipoObjetivo: item.tipo,
        idObjetivo: item.id,
        categoria: createForm.categoria,
        prioridad: createForm.prioridad,
        responsable: createForm.responsable,
      });
      setFollowups((current) => [created, ...current]);
      setCreatingKey("");
      setExpandedKey(item.key);
      setEditForms((current) => ({
        ...current,
        [created.id]: { categoria: created.categoria, prioridad: created.prioridad, estado: created.estado, responsable: created.responsable, nota: "Seguimiento iniciado" },
      }));
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : "No se pudo iniciar el seguimiento.");
    } finally {
      setBusyKey("");
    }
  }

  async function submitUpdate(event: FormEvent<HTMLFormElement>, followup: OperationalFollowupRecord) {
    event.preventDefault();
    const form = editForms[followup.id] ?? {
      categoria: followup.categoria,
      prioridad: followup.prioridad,
      estado: followup.estado,
      responsable: followup.responsable,
      nota: "",
    };
    setBusyKey(`followup:${followup.id}`);
    setCreateError("");
    try {
      const updated = await updateOperationalFollowup(followup.id, form);
      setFollowups((current) => current.map((item) => item.id === updated.id ? updated : item));
      setEditForms((current) => ({ ...current, [updated.id]: { ...form, nota: "" } }));
      setLiveError("");
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : "No se pudo actualizar el seguimiento.");
    } finally {
      setBusyKey("");
    }
  }

  function updateEditForm(followup: OperationalFollowupRecord, field: keyof NonNullable<typeof editForms[number]>, value: string) {
    setEditForms((current) => ({
      ...current,
      [followup.id]: {
        ...(current[followup.id] ?? {
          categoria: followup.categoria,
          prioridad: followup.prioridad,
          estado: followup.estado,
          responsable: followup.responsable,
          nota: "",
        }),
        [field]: value,
      },
    }));
  }

  return <section className="mx-auto max-w-7xl space-y-5">
    <header className="rounded-3xl border border-sky-200 bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950 p-6 text-white shadow-xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-sky-200">Trabajo compartido</p>
          <h1 className="mt-2 text-3xl font-black">Centro de actividad operativa</h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-300">Operaciones técnicas, incidencias, órdenes, intervenciones, movimientos y recepciones en un mismo flujo. Los registros físicos terminados se conservan; su colaboración ocurre en seguimientos auditados.</p>
        </div>
        <button type="button" className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-bold hover:bg-white/15 disabled:opacity-60" onClick={() => polling.retry()} disabled={loading}>
          {loading ? "Actualizando…" : "Actualizar"}
        </button>
      </div>
      <p className="mt-4 text-xs text-sky-100">Actualización compartida por eventos del servidor y respaldo automático cada 15 segundos.</p>
    </header>

    <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-2 xl:grid-cols-5">
      <input className="input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar operación, disco, responsable…" aria-label="Buscar actividad" />
      <select className="input" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} aria-label="Filtrar por tipo">
        <option value="">Todos los tipos</option>
        {Object.entries({
          OPERACION_DIARIA: "Operación técnica",
          INCIDENCIA: "Incidencias",
          ORDEN_TRABAJO: "Órdenes de trabajo",
          INTERVENCION: "Intervenciones",
          MOVIMIENTO: "Movimientos",
          RECEPCION: "Recepciones",
        }).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <select className="input" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filtrar por estado">
        <option value="">Todos los estados</option>
        {[...new Set(items.map((item) => followupByKey.get(item.key)?.estado ?? item.status))].sort().map((status) => <option key={status} value={status}>{status}</option>)}
      </select>
      <select className="input" value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)} aria-label="Filtrar por prioridad">
        <option value="">Todas las prioridades</option>
        {["Critica", "Alta", "Media", "Baja", "Sin prioridad"].map((priority) => <option key={priority} value={priority}>{priority}</option>)}
      </select>
      <input className="input" value={terminalFilter} onChange={(event) => setTerminalFilter(event.target.value)} placeholder="Terminal" aria-label="Filtrar por terminal" />
    </div>

    {(polling.error || liveError || createError) && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{polling.error || liveError || createError}</p>}
    {loading && !items.length && <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Cargando actividad dentro de tu alcance…</div>}
    {!loading && !filteredItems.length && <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">No hay operaciones que coincidan con los filtros.</div>}

    <div className="space-y-3">
      {filteredItems.map((item) => {
        const followup = followupByKey.get(item.key);
        const expanded = expandedKey === item.key;
        const editForm = followup ? editForms[followup.id] ?? {
          categoria: followup.categoria,
          prioridad: followup.prioridad,
          estado: followup.estado,
          responsable: followup.responsable,
          nota: "",
        } : null;
        const displayedPriority = followup?.prioridad ?? item.priority;
        return <article key={item.key} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4 p-4 sm:p-5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-sky-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-sky-800">{activityTypeLabel(item.tipo)}</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-700">{followup?.estado ?? item.status}</span>
                {displayedPriority && <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${displayedPriority === "Critica" || displayedPriority === "Alta" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800"}`}>{displayedPriority}</span>}
                {item.immutable && <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-semibold text-indigo-700">Registro original protegido</span>}
              </div>
              <h2 className="mt-2 text-base font-bold text-slate-900">{item.title}</h2>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{item.detail}</p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>{item.terminal || "Terminal dentro de tu alcance"}</span>
                <span>{item.responsible || "Sin responsable"}</span>
                <time>{formatDate(item.date)}</time>
                <span>{followup?.categoria ?? item.category}</span>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Link to={item.href} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">Abrir registro</Link>
              <button type="button" className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-700" onClick={() => { setExpandedKey(expanded ? "" : item.key); setCreatingKey(""); }}>
                {expanded ? "Cerrar seguimiento" : followup ? "Ver seguimiento" : "Colaborar"}
              </button>
            </div>
          </div>

          {expanded && <div className="border-t border-slate-200 bg-slate-50 p-4 sm:p-5">
            {followup && editForm ? <>
              {canManage ? <form className="grid gap-3 md:grid-cols-2 xl:grid-cols-5" onSubmit={(event) => void submitUpdate(event, followup)}>
                <label className="text-xs font-semibold text-slate-600">Clasificación
                  <select className="input mt-1" value={editForm.categoria} onChange={(event) => updateEditForm(followup, "categoria", event.target.value)}>
                    {!categories.includes(editForm.categoria) && <option value={editForm.categoria}>{editForm.categoria}</option>}
                    {categories.map((category) => <option key={category} value={category}>{category}</option>)}
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-600">Prioridad
                  <select className="input mt-1" value={editForm.prioridad} onChange={(event) => updateEditForm(followup, "prioridad", event.target.value)}>
                    {priorities.map((priority) => <option key={priority} value={priority}>{priority}</option>)}
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-600">Estado
                  <select className="input mt-1" value={editForm.estado} onChange={(event) => updateEditForm(followup, "estado", event.target.value)}>
                    {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-600">Responsable
                  <input className="input mt-1" required maxLength={100} value={editForm.responsable} onChange={(event) => updateEditForm(followup, "responsable", event.target.value)} />
                </label>
                <label className="text-xs font-semibold text-slate-600">Nota de auditoría
                  <input className="input mt-1" required minLength={5} maxLength={500} value={editForm.nota} onChange={(event) => updateEditForm(followup, "nota", event.target.value)} placeholder="Motivo del cambio" />
                </label>
                <div className="md:col-span-2 xl:col-span-5">
                  <button className="rounded-lg bg-sky-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50" disabled={busyKey === `followup:${followup.id}` || editForm.nota.trim().length < 5}>
                    {busyKey === `followup:${followup.id}` ? "Guardando…" : "Guardar cambios auditados"}
                  </button>
                </div>
              </form> : <p className="text-xs text-slate-600">Seguimiento de {followup.responsable}: {followup.categoria} · prioridad {followup.prioridad}.</p>}
              <p className="mt-3 text-[10px] text-slate-500">Creado por {followup.creadoPor} · actualizado por {followup.actualizadoPor} · {formatDate(followup.actualizadoEn)}</p>
              <OperationalCommentsPanel key={`SEGUIMIENTO_OPERATIVO:${followup.id}`} tipo="SEGUIMIENTO_OPERATIVO" id={String(followup.id)} />
            </> : canManage ? creatingKey === item.key ? <form className="grid gap-3 md:grid-cols-2 xl:grid-cols-4" onSubmit={(event) => void submitCreate(event, item)}>
              <label className="text-xs font-semibold text-slate-600">Clasificación
                <select className="input mt-1" value={createForm.categoria} onChange={(event) => setCreateForm((current) => ({ ...current, categoria: event.target.value }))}>
                  {categories.map((category) => <option key={category} value={category}>{category}</option>)}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-600">Prioridad
                <select className="input mt-1" value={createForm.prioridad} onChange={(event) => setCreateForm((current) => ({ ...current, prioridad: event.target.value as OperationalFollowupRecord["prioridad"] }))}>
                  {priorities.map((priority) => <option key={priority} value={priority}>{priority}</option>)}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-600">Responsable
                <input className="input mt-1" required maxLength={100} value={createForm.responsable} onChange={(event) => setCreateForm((current) => ({ ...current, responsable: event.target.value }))} />
              </label>
              <div className="flex items-end gap-2">
                <button className="rounded-lg bg-sky-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50" disabled={busyKey === item.key || !createForm.responsable.trim()}>
                  {busyKey === item.key ? "Iniciando…" : "Iniciar seguimiento"}
                </button>
                <button type="button" className="px-3 py-2 text-xs font-semibold text-slate-600 underline" onClick={() => setCreatingKey("")}>Cancelar</button>
              </div>
            </form> :             <button type="button" className="rounded-lg bg-sky-700 px-4 py-2 text-xs font-bold text-white" onClick={() => { setCreatingKey(item.key); setCreateError(""); setCreateForm((current) => ({ ...current, categoria: categories.includes(item.category) ? item.category : activityTypeLabel(item.tipo), responsable: item.responsible || user?.username || "" })); }}>Iniciar seguimiento clasificado</button>
              : <p className="text-xs text-slate-600">No hay seguimiento colaborativo para este registro.</p>}
          </div>}
        </article>;
      })}
    </div>
  </section>;
}
