import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getDiskRisk, useOperations, type IncidentRecord, type ReviewRecord, type WorkOrderRecord } from "../../context/OperationsContext";
import { fetchDisks, fetchIncidents, fetchReviews, fetchWorkOrders } from "../../services/api";
import { useApiPolling } from "../../hooks/useApiPolling";

const patterns = [
  { label: "Grabación / video", terms: ["video", "grabacion", "camara", "imagen", "senal"], recommendation: "Verificar cámara, enlace, grabador y reproducción antes de sustituir hardware." },
  { label: "Disco / almacenamiento", terms: ["disco", "smart", "sector", "hdd", "almacenamiento", "grabador"], recommendation: "Ejecutar diagnóstico SMART, validar respaldo y revisar temperatura y horas de uso." },
  { label: "Energía", terms: ["energia", "ups", "apagado", "voltaje", "alimentacion"], recommendation: "Revisar UPS, alimentación eléctrica, carga y autonomía bajo operación." },
  { label: "Red / conectividad", terms: ["red", "conexion", "conectividad", "ip", "switch", "fibra", "comunicacion"], recommendation: "Probar enlace, puerto, fibra, direccionamiento y pérdida de paquetes en sitio." },
];

function normalize(value: string) {
  return value.toLocaleLowerCase("es-MX").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function classifyIncident(text: string) {
  const normalized = normalize(text);
  const category = patterns.find((pattern) => pattern.terms.some((term) => normalized.includes(term)));
  const priority = /critica|critico|sin grabacion|apagado|caido|perdida total/.test(normalized) ? "Crítica" : /falla|error|alarma|intermitente/.test(normalized) ? "Alta" : "Media";
  return { category: category?.label ?? "Revisión general", priority, recommendation: category?.recommendation ?? "Registrar síntomas, impacto, activo y evidencia; inspeccionar conexiones antes de cambiar componentes." };
}

function OperationalInsightsPage() {
  const { user } = useAuth();
  const canCreateTechnicalRecords = ["Administrador", "Tecnico", "Jefe", "Supervisor"].includes(user?.rol ?? "");
  const { data, setData } = useOperations();
  const [text, setText] = useState("");
  const refreshAnalytics = useCallback(async () => {
    const [discos, incidencias, revisiones, ordenesTrabajo] = await Promise.all([fetchDisks(), fetchIncidents(), fetchReviews(), fetchWorkOrders()]);
    setData((current) => ({ ...current, discos, incidencias, revisiones, ordenesTrabajo }));
  }, [setData]);
  const { lastUpdatedAt, error, isRefreshing, retry } = useApiPolling(refreshAnalytics);
  const hasServerData = lastUpdatedAt !== null;
  const incidents = useMemo(() => hasServerData ? data.incidencias : [], [data.incidencias, hasServerData]);
  const disks = useMemo(() => hasServerData ? data.discos : [], [data.discos, hasServerData]);
  const reviews = useMemo(() => hasServerData ? data.revisiones : [], [data.revisiones, hasServerData]);
  const workOrders = useMemo(() => hasServerData ? data.ordenesTrabajo : [], [data.ordenesTrabajo, hasServerData]);
  const classification = useMemo(() => classifyIncident(text), [text]);
  const recurring = useMemo(() => patterns.map((pattern) => {
    const matches = incidents.filter((incident) => pattern.terms.some((term) => normalize(`${incident.tipo} ${incident.descripcion}`).includes(term)));
    return { ...pattern, count: matches.length, open: matches.filter((incident) => incident.estado !== "Solucionado").length, incidents: matches.slice(0, 4) };
  }).filter((item) => item.count > 0).sort((a, b) => b.count - a.count), [incidents]);
  const highRisk = disks.filter((disk) => disk.estado !== "Retirado" && disk.estado !== "Destruido").map((disk) => ({ disk, risk: getDiskRisk(disk, incidents.filter((incident) => incident.discoId === disk.id).length) })).filter((item) => item.risk.label === "Alto").sort((a, b) => b.risk.score - a.risk.score);
  const incidentCountByDisk = incidents.reduce((counts, incident) => {
    if (incident.discoId) counts.set(incident.discoId, (counts.get(incident.discoId) ?? 0) + 1);
    return counts;
  }, new Map<string, number>());
  const recurrentDiskCount = Array.from(incidentCountByDisk.values()).filter((count) => count >= 2).length;
  const resolvedIncidents = incidents.filter((incident): incident is IncidentRecord & { fechaCierre: string } => Boolean(incident.fechaCierre));
  const averageResolutionHours = resolvedIncidents.length
    ? Math.round(resolvedIncidents.reduce((total, incident) => total + Math.max(0, new Date(incident.fechaCierre).getTime() - new Date(`${incident.fecha}T12:00:00`).getTime()) / 3_600_000, 0) / resolvedIncidents.length)
    : null;
  const closedOrders = workOrders.filter((order): order is WorkOrderRecord & { fechaInicio: string; fechaCierre: string } => Boolean(order.fechaInicio && order.fechaCierre));
  const averageWorkOrderHours = closedOrders.length
    ? Math.round(closedOrders.reduce((sum, order) => sum + Math.max(0, new Date(order.fechaCierre).getTime() - new Date(order.fechaInicio).getTime()) / 3_600_000, 0) / closedOrders.length)
    : null;
  const reviewsByDisk = reviews.reduce((groups, review) => {
    const history = groups.get(review.discoId) ?? [];
    history.push(review);
    groups.set(review.discoId, history);
    return groups;
  }, new Map<string, ReviewRecord[]>());
  const reviewIntervals = [...reviewsByDisk.values()].reduce((result, history) => {
    const ordered = [...history].sort((first, second) => first.fecha.localeCompare(second.fecha));
    for (let index = 1; index < ordered.length; index += 1) {
      const previous = ordered[index - 1];
      const current = ordered[index];
      if (!previous.periodoDias) continue;
      const due = new Date(`${previous.fecha}T00:00:00`);
      due.setDate(due.getDate() + previous.periodoDias);
      result.total += 1;
      if (new Date(`${current.fecha}T00:00:00`) <= due) result.onTime += 1;
    }
    return result;
  }, { total: 0, onTime: 0 });
  const punctuality = reviewIntervals.total ? `${Math.round(reviewIntervals.onTime / reviewIntervals.total * 100)}%` : null;
  const reviewHorizon = new Date();
  reviewHorizon.setDate(reviewHorizon.getDate() + 7);
  const terminalWorkload = [...new Set([
    ...disks.map((disk) => disk.terminal || "Sin terminal"),
    ...workOrders.filter((order) => order.estado !== "Finalizada").map((order) => order.terminal || "Sin terminal"),
  ])].map((terminal) => {
    const terminalDiskIds = disks.filter((disk) => (disk.terminal || "Sin terminal") === terminal).map((disk) => disk.id);
    const openIncidents = incidents.filter((incident) => incident.estado !== "Solucionado" && terminalDiskIds.includes(incident.discoId)).length;
    const openOrders = workOrders.filter((order) => order.estado !== "Finalizada" && (order.terminal || "Sin terminal") === terminal).length;
    const dueReviews = disks.filter((disk) => terminalDiskIds.includes(disk.id) && disk.proximaRevision
      && new Date(`${disk.proximaRevision}T00:00:00`) <= reviewHorizon && disk.estado !== "Retirado" && disk.estado !== "Destruido").length;
    return { terminal, openIncidents, openOrders, dueReviews, total: openIncidents + openOrders + dueReviews };
  }).sort((first, second) => second.total - first.total || first.terminal.localeCompare(second.terminal, "es-MX"));

  return <div className="mx-auto max-w-7xl">
    <header className="mb-7"><p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Automatización · reglas explicables</p><h1 className="mt-2 text-3xl font-bold text-slate-950">Inteligencia operativa</h1><p className="mt-2 text-sm text-slate-500">Clasificación asistida y confiabilidad calculadas con incidencias e inventario del servidor.</p><p className="mt-2 text-xs text-slate-500" aria-live="polite">{hasServerData ? `Datos del servidor sincronizados ${isRefreshing ? "· actualizando…" : `a las ${lastUpdatedAt?.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}`}` : error ? "No se pudieron cargar datos operativos." : "Cargando datos del servidor…"}</p></header>
    {error && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-900"><span>{error}{hasServerData ? " Se conserva la última información cargada." : ""}</span><button type="button" className="font-semibold underline" onClick={retry}>Reintentar</button></div>}
    <div className="mb-5 border-l-4 border-cyan-500 bg-cyan-50 px-4 py-3 text-xs text-cyan-950">Motor heurístico local: no usa un modelo generativo ni sustituye el criterio técnico. La clasificación se puede corregir al registrar la incidencia.</div>
    <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5" aria-label="Indicadores de confiabilidad">
      <InsightValue label="Incidencias registradas" value={hasServerData ? String(incidents.length) : "—"} />
      <InsightValue label="Discos con fallas repetidas" value={hasServerData ? String(recurrentDiskCount) : "—"} />
      <InsightValue label="Tiempo promedio de resolución" value={averageResolutionHours === null ? (hasServerData ? "Sin cierres registrados" : "—") : `${averageResolutionHours} h`} />
      <InsightValue label="Órdenes completadas" value={averageWorkOrderHours === null ? (hasServerData ? "Sin cierres registrados" : "—") : `${averageWorkOrderHours} h promedio`} />
      <InsightValue label="Revisiones a tiempo" value={punctuality ?? (hasServerData ? "Historial insuficiente" : "—")} />
    </section>
    <p className="mb-5 text-xs text-slate-500">Cumplimiento calculado entre revisiones consecutivas registradas; {reviewIntervals.onTime} de {reviewIntervals.total} intervalos con historial comparable.</p>

    <section className="mb-5 border-y border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-5 py-4"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Carga de atención</p><h2 className="mt-1 text-lg font-bold">Pendientes por terminal</h2><p className="mt-1 text-xs text-slate-500">Conteo de incidencias y órdenes abiertas, más revisiones vencidas o con vencimiento dentro de los próximos 7 días.</p></div>
      {terminalWorkload.length ? <div className="grid gap-px bg-slate-200 sm:grid-cols-2 xl:grid-cols-3">{terminalWorkload.map((item) => <article key={item.terminal} className="bg-white p-4"><div className="flex items-center justify-between gap-3"><h3 className="font-semibold text-slate-900">{item.terminal}</h3><span className="text-lg font-bold text-blue-700">{item.total}</span></div><p className="mt-2 text-xs text-slate-500">{item.openIncidents} incidencias · {item.openOrders} órdenes · {item.dueReviews} revisiones próximas</p></article>)}</div> : <p className="p-5 text-sm text-slate-500">{hasServerData ? "No hay pendientes por terminal." : "Cargando datos del servidor…"}</p>}
    </section>

    <div className="grid gap-5 xl:grid-cols-[.9fr_1.1fr]">
      <section className="border-y border-slate-200 bg-white p-5"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Clasificación de texto</p><h2 className="mt-1 text-lg font-bold">Evaluar descripción</h2><label className="mt-4 block text-sm font-semibold">Síntomas observados<textarea className="input mt-2" rows={5} value={text} onChange={(event) => setText(event.target.value)} placeholder="Ej. pérdida de video intermitente en cámara del andén..." /></label><div className="mt-4 grid gap-3 sm:grid-cols-2"><InsightValue label="Categoría sugerida" value={classification.category} /><InsightValue label="Prioridad sugerida" value={classification.priority} /></div><div className="mt-4 border-l-2 border-emerald-500 bg-emerald-50 p-3"><p className="text-xs font-bold text-emerald-900">Acción preventiva</p><p className="mt-1 text-xs leading-5 text-emerald-900">{classification.recommendation}</p></div>{canCreateTechnicalRecords && <Link to="/incidencias?new=1" className="mt-4 inline-flex items-center gap-2 bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">Registrar incidencia <span aria-hidden="true">→</span></Link>}</section>

      <section className="border-y border-slate-200 bg-white"><div className="border-b border-slate-200 px-5 py-4"><p className="text-xs font-bold uppercase tracking-wider text-orange-700">Recurrencia observada</p><h2 className="mt-1 text-lg font-bold">Fallas repetidas por categoría</h2></div><div className="divide-y divide-slate-100">{recurring.map((item) => <article key={item.label} className="p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-bold text-slate-900">{item.label}</h3><p className="mt-1 text-xs text-slate-500">{item.open} abiertas · {item.count} en historial</p></div><span className="text-lg font-bold text-orange-700">{item.count}</span></div><p className="mt-3 text-xs leading-5 text-slate-600">{item.recommendation}</p>{item.incidents.map((incident) => <p key={incident.id} className="mt-2 text-[10px] text-slate-400">{incident.id} · {incident.tipo} · {incident.fecha}</p>)}</article>)}{!recurring.length && <p className="p-8 text-center text-sm text-slate-500">Aún no hay suficientes fallas categorizables.</p>}</div></section>
    </div>

    <section className="mt-5 border-y border-slate-200 bg-white"><div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 px-5 py-4"><div><p className="text-xs font-bold uppercase tracking-wider text-red-700">Mantenimiento predictivo</p><h2 className="mt-1 text-lg font-bold">Activos con riesgo alto</h2></div>{user?.rol === "Gerente" ? <Link to="/reportes/tecnicos" className="text-xs font-semibold text-blue-700">Reporte técnico →</Link> : canCreateTechnicalRecords && <Link to="/riesgos" className="text-xs font-semibold text-blue-700">Matriz de riesgo →</Link>}</div><div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">{highRisk.map(({ disk, risk }) => <article key={disk.id} className="border border-red-200 bg-red-50/50 p-4"><p className="text-xs font-bold text-red-800">{disk.clave} · {disk.terminal}</p><p className="mt-2 text-2xl font-bold text-red-900">{risk.score}/100</p><p className="mt-1 text-xs text-slate-600">SMART {disk.smart} · {disk.horasUso.toLocaleString("es-MX")} h · {disk.temperaturaC} °C</p>{canCreateTechnicalRecords && <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold"><Link to={`/asistente-tecnico?disk=${disk.id}`}>Diagnosticar</Link><Link to={`/revisiones/nueva?disk=${disk.id}`}>Programar revisión</Link></div>}</article>)}{!highRisk.length && <p className="p-6 text-sm text-slate-500">No hay activos clasificados de riesgo alto con las reglas actuales.</p>}</div></section>
  </div>;
}

function InsightValue({ label, value }: { label: string; value: string }) {
  return <div className="border border-slate-200 p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</p><p className="mt-1 text-sm font-bold text-slate-900">{value}</p></div>;
}

export default OperationalInsightsPage;