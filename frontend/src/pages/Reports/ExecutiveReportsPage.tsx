import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getDiskRisk, type DiskRecord, type IncidentRecord, type ReplacementRecord, type WorkOrderRecord } from "../../context/OperationsContext";
import { fetchDisks, fetchIncidents, fetchReplacements, fetchWorkOrders } from "../../services/api";
import { downloadReportCsv } from "../../utils/reportCsv";

const monthNames = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

function ExecutiveReportsPage() {
  const { user } = useAuth();
  const isManager = user?.rol === "Gerente";
  const [disks, setDisks] = useState<DiskRecord[]>([]);
  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [replacements, setReplacements] = useState<ReplacementRecord[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [fromDate, setFromDate] = useState(() => initialReportRange().from);
  const [toDate, setToDate] = useState(() => dateKey(new Date()));
  const [terminalFilter, setTerminalFilter] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([fetchDisks(), fetchIncidents(), fetchReplacements(), fetchWorkOrders()])
      .then(([loadedDisks, loadedIncidents, loadedReplacements, loadedOrders]) => {
        if (!active) return;
        setDisks(loadedDisks);
        setIncidents(loadedIncidents);
        setReplacements(loadedReplacements);
        setWorkOrders(loadedOrders);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los datos del reporte.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const today = new Date();
  const year = today.getFullYear();
  const todayKey = dateKey(today);
  const invalidDateRange = Boolean(fromDate && toDate && fromDate > toDate);
  const terminals = useMemo(() => [...new Set(disks.map((disk) => disk.terminal).filter(Boolean))]
    .sort((first, second) => first.localeCompare(second, "es-MX")), [disks]);
  const reportDisks = useMemo(() => disks.filter((disk) => !terminalFilter || disk.terminal === terminalFilter), [disks, terminalFilter]);
  const terminalByDisk = useMemo(() => new Map(reportDisks.map((disk) => [disk.id, disk.terminal || "Sin terminal"])), [reportDisks]);
  const reportIncidents = useMemo(() => invalidDateRange ? [] : incidents.filter((incident) =>
    incident.fecha >= fromDate && incident.fecha <= toDate
    && (!terminalFilter || terminalByDisk.get(incident.discoId) === terminalFilter)),
  [fromDate, incidents, invalidDateRange, terminalByDisk, terminalFilter, toDate]);
  const reportOrders = useMemo(() => invalidDateRange ? [] : workOrders.filter((order) =>
    order.fecha >= fromDate && order.fecha <= toDate
    && (!terminalFilter || order.terminal === terminalFilter)),
  [fromDate, invalidDateRange, terminalFilter, toDate, workOrders]);
  const reportReplacements = useMemo(() => invalidDateRange ? [] : replacements.filter((item) => {
    const diskTerminal = terminalByDisk.get(item.discoId);
    return item.fecha >= fromDate && item.fecha <= toDate && (!terminalFilter || diskTerminal === terminalFilter);
  }), [fromDate, invalidDateRange, replacements, terminalByDisk, terminalFilter, toDate]);
  const closedReplacementCost = reportReplacements.filter((item) => item.etapa === "Cierre").reduce((total, item) => total + (item.costoReal ?? 0), 0);
  const approvedEstimate = reportReplacements.filter((item) => item.etapa !== "Cierre" && item.etapa !== "Solicitud").reduce((total, item) => total + (item.costoEstimado ?? 0), 0);
  const months = Array.from({ length: 6 }, (_, index) => new Date(year, today.getMonth() - 5 + index, 1));
  const monthlyIncidents = months.map((date) => ({ label: monthNames[date.getMonth()], total: reportIncidents.filter((incident) => incident.fecha.startsWith(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`)).length }));
  const maxMonthly = Math.max(1, ...monthlyIncidents.map((item) => item.total));
  const brands = Array.from(new Set(reportDisks.map((disk) => disk.marca))).map((brand) => {
    const brandDisks = reportDisks.filter((disk) => disk.marca === brand);
    const affectedDisks = new Set(reportIncidents.filter((incident) => brandDisks.some((disk) => disk.id === incident.discoId)).map((incident) => incident.discoId)).size;
    return { brand, total: brandDisks.length, failures: reportIncidents.filter((incident) => brandDisks.some((disk) => disk.id === incident.discoId)).length, reliability: Math.max(0, Math.round((1 - affectedDisks / Math.max(1, brandDisks.length)) * 100)) };
  }).sort((a, b) => b.reliability - a.reliability);
  const terminalsWithIncidents = terminals.map((name) => ({
    id: name,
    nombre: name,
    incidents: reportIncidents.filter((incident) => incident.estado !== "Solucionado" && terminalByDisk.get(incident.discoId) === name).length,
  })).sort((a, b) => b.incidents - a.incidents || a.nombre.localeCompare(b.nombre, "es-MX")).slice(0, 5);
  const replacementCandidates = reportDisks.filter((disk) => disk.estado !== "Retirado" && disk.estado !== "Destruido").map((disk) => ({ disk, risk: getDiskRisk(disk, reportIncidents.filter((incident) => incident.discoId === disk.id).length) })).filter((item) => item.risk.label === "Alto").sort((a, b) => b.risk.score - a.risk.score);
  const openOrders = reportOrders.filter((order) => order.estado !== "Finalizada");
  const overdueOrders = openOrders.filter((order) => order.vencimiento && order.vencimiento < todayKey);
  const planCandidates = reportDisks.filter((disk) => disk.estado !== "Retirado" && disk.estado !== "Destruido").map((disk) => ({ disk, risk: getDiskRisk(disk, reportIncidents.filter((incident) => incident.discoId === disk.id).length) }));
  const replacementPlan = [0, 1, 2].map((offset) => {
    const month = new Date(year, today.getMonth() + offset, 1);
    const recommended = planCandidates.filter(({ risk }) => offset === 0 ? risk.score >= 80 : offset === 1 ? risk.score >= 60 && risk.score < 80 : risk.score >= 40 && risk.score < 60);
    return { label: monthNames[month.getMonth()], year: month.getFullYear(), count: recommended.length, capturedCost: recommended.reduce((sum, item) => sum + (item.disk.costoCompra ?? 0), 0), unknownCost: recommended.some((item) => !item.disk.costoCompra) };
  });
  const maxPlanned = Math.max(1, ...replacementPlan.map((item) => item.count));
  const thisMonth = `${year}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const previousMonthDate = new Date(year, today.getMonth() - 1, 1);
  const previousMonth = `${previousMonthDate.getFullYear()}-${String(previousMonthDate.getMonth() + 1).padStart(2, "0")}`;
  const terminalTrends = terminals.map((name) => {
    const current = reportIncidents.filter((incident) => incident.fecha.startsWith(thisMonth) && terminalByDisk.get(incident.discoId) === name).length;
    const previous = reportIncidents.filter((incident) => incident.fecha.startsWith(previousMonth) && terminalByDisk.get(incident.discoId) === name).length;
    return { name, current, previous, trend: current > previous ? "Aumentando" : current < previous ? "Disminuyendo" : "Estable" };
  }).filter((item) => item.current || item.previous).sort((a, b) => b.current - a.current);
  const terminalBacklog = terminals.map((name) => {
    const diskIds = new Set(reportDisks.filter((disk) => disk.terminal === name).map((disk) => disk.id));
    const openIncidents = reportIncidents.filter((incident) => incident.estado !== "Solucionado" && diskIds.has(incident.discoId)).length;
    const openWorkOrders = openOrders.filter((order) => order.terminal === name).length;
    const overdueReviews = reportDisks.filter((disk) => disk.terminal === name && disk.proximaRevision && disk.proximaRevision < todayKey).length;
    return { name, openIncidents, openWorkOrders, overdueReviews, total: openIncidents + openWorkOrders + overdueReviews };
  }).sort((first, second) => second.total - first.total || first.name.localeCompare(second.name, "es-MX"));
  const priorities = ["Crítica", "Alta", "Media", "Baja"].map((priority) => ({
    priority,
    count: reportIncidents.filter((incident) => (incident.prioridad ?? "Media").toLocaleLowerCase("es-MX") === priority.toLocaleLowerCase("es-MX")).length,
  }));
  const hasValidRange = !invalidDateRange;

  function exportReport() {
    downloadReportCsv(
      `reporte-ejecutivo-${fromDate}-${toDate}.csv`,
      ["Tipo", "Folio", "Fecha", "Terminal", "Activo", "Prioridad", "Estado", "Responsable", "Fecha objetivo", "Descripción"],
      [
        ...reportIncidents.map((incident) => [
          "Incidencia", incident.id, incident.fecha, terminalByDisk.get(incident.discoId) ?? "Sin terminal",
          incident.discoId, incident.prioridad, incident.estado, incident.responsable,
          incident.slaHoras ? incidentDeadline(incident) : "", incident.descripcion,
        ]),
        ...reportOrders.map((order) => [
          "Orden", order.id, order.fecha, order.terminal, order.activo, order.prioridad,
          order.estado, order.responsable, order.vencimiento, order.titulo,
        ]),
      ],
    );
  }

  return <div className="mx-auto max-w-7xl">
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">Reportes · Gerencia</p><h1 className="mt-2 text-3xl font-bold text-slate-950">Resumen ejecutivo</h1><p className="mt-2 text-sm text-slate-500">Indicadores calculados con inventario, incidencias, órdenes y reemplazos del backend.</p></div>
      <button type="button" className="bg-blue-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50" onClick={exportReport} disabled={loading || Boolean(error) || !hasValidRange}>Exportar CSV del periodo</button>
    </header>
    {error && <div role="alert" className="mb-5 border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
    <section className="mb-5 grid gap-3 border-y border-slate-200 bg-white p-4 sm:grid-cols-3">
      <label className="text-xs font-semibold text-slate-700">Desde<input className="input mt-1" type="date" value={fromDate} max={toDate || undefined} onChange={(event) => setFromDate(event.target.value)} /></label>
      <label className="text-xs font-semibold text-slate-700">Hasta<input className="input mt-1" type="date" value={toDate} min={fromDate || undefined} onChange={(event) => setToDate(event.target.value)} /></label>
      <label className="text-xs font-semibold text-slate-700">Terminal<select className="input mt-1" value={terminalFilter} onChange={(event) => setTerminalFilter(event.target.value)}><option value="">Todas las terminales</option>{terminals.map((terminal) => <option key={terminal}>{terminal}</option>)}</select></label>
      <p className="text-xs text-slate-500 sm:col-span-3" aria-live="polite">{loading ? "Cargando información del servidor…" : invalidDateRange ? "La fecha inicial debe ser anterior o igual a la fecha final." : `${reportIncidents.length} incidencias · ${reportOrders.length} órdenes en el periodo; datos cargados del servidor.`}</p>
    </section>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Metric title="Costo real cerrado" value={loading ? "…" : closedReplacementCost ? `$${closedReplacementCost.toLocaleString("es-MX")} MXN` : "Sin costos reales"} detail="Reemplazos cerrados en el periodo" href="/reemplazos" readOnly={isManager} />
      <Metric title="Estimado aprobado / en curso" value={approvedEstimate ? `$${approvedEstimate.toLocaleString("es-MX")} MXN` : "Sin estimado"} detail="No equivale a gasto ejercido" href="/reemplazos" readOnly={isManager} />
      <Metric title="Incidencias abiertas" value={loading ? "…" : String(reportIncidents.filter((incident) => incident.estado !== "Solucionado").length)} detail="Casos sin cierre dentro del periodo" href="/incidencias" readOnly={isManager} />
      <Metric title="Órdenes vencidas" value={loading ? "…" : String(overdueOrders.length)} detail="Pendientes con fecha objetivo vencida" href="/ordenes" readOnly={isManager} />
    </section>

    <section className="mt-6 grid gap-6 lg:grid-cols-2">
      <article className="border-y border-slate-200 bg-white p-5"><div className="flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Tendencia de incidencias</p><h2 className="mt-1 text-lg font-bold">Ultimos seis meses</h2></div><span className="text-xs text-slate-400">Conteo de registros</span></div><div className="mt-6 flex h-48 items-end gap-3 border-b border-l border-slate-200 px-3">{monthlyIncidents.map((month) => <div key={`${month.label}-${month.total}`} className="flex h-full flex-1 flex-col items-center justify-end gap-2"><span className="text-xs font-semibold text-slate-600">{month.total}</span><div className="w-full max-w-12 bg-blue-600" style={{ height: `${Math.max(5, month.total / maxMonthly * 100)}%` }} /><span className="mb-2 text-xs text-slate-500">{month.label}</span></div>)}</div><p className="mt-3 text-xs text-slate-400">La tendencia se calcula de las fechas de incidencias guardadas.</p></article>
      <article className="border-y border-slate-200 bg-white p-5"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Confiabilidad observada</p><h2 className="mt-1 text-lg font-bold">Activos sin incidencias por marca</h2><div className="mt-5 space-y-4">{brands.map((brand) => <div key={brand.brand}><div className="mb-1 flex justify-between gap-2 text-sm"><span className="font-semibold">{brand.brand}</span><span className="text-slate-500">{brand.failures} incidencias · {brand.total} discos</span></div><div className="h-2 bg-slate-100"><div className={`h-full ${brand.reliability >= 95 ? "bg-emerald-500" : brand.reliability >= 85 ? "bg-amber-500" : "bg-orange-500"}`} style={{ width: `${brand.reliability}%` }} /></div><p className="mt-1 text-right text-xs font-bold text-slate-600">{brand.reliability}% sin incidencias registradas en el periodo</p></div>)}</div><p className="mt-3 text-xs text-slate-400">Porcentaje basado en activos distintos con incidencia durante el periodo; no es una tasa estadística de falla.</p></article>
    </section>

    <section className="mt-6 grid gap-6 lg:grid-cols-2">
      <article className="border-y border-slate-200 bg-white p-5"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Planeacion presupuestal</p><h2 className="mt-1 text-lg font-bold">Sustituciones recomendadas · 90 dias</h2><div className="mt-5 grid grid-cols-3 gap-3">{replacementPlan.map((month) => <div key={`${month.year}-${month.label}`} className="border border-slate-200 p-3"><p className="text-xs font-bold text-slate-500">{month.label} {month.year}</p><p className="mt-2 text-2xl font-bold">{month.count}</p><p className="text-xs text-slate-500">activos</p><div className="mt-3 h-1.5 bg-slate-100"><div className="h-full bg-orange-500" style={{ width: `${month.count / maxPlanned * 100}%` }} /></div><p className="mt-2 text-xs font-semibold">{month.capturedCost ? `$${month.capturedCost.toLocaleString("es-MX")} MXN capturados` : "Costo por cotizar"}</p>{month.unknownCost && <p className="mt-1 text-[10px] text-amber-700">Algunos activos no tienen costo registrado.</p>}</div>)}</div><p className="mt-3 text-xs text-slate-400">Distribucion heuristica por nivel de riesgo; valida cotizaciones, presupuesto y prioridad con el responsable.</p></article>
      <article className="border-y border-slate-200 bg-white"><div className="border-b border-slate-200 px-5 py-4"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Carga de atención</p><h2 className="mt-1 text-lg font-bold">Pendientes por terminal</h2></div><ol className="divide-y divide-slate-100">{terminalBacklog.map((terminal) => <li key={terminal.name} className="flex items-center gap-3 px-5 py-3"><span className="min-w-0 flex-1 truncate text-sm font-semibold">{terminal.name}</span><span className="text-xs text-slate-500">{terminal.openIncidents} incidencias · {terminal.openWorkOrders} órdenes · {terminal.overdueReviews} revisiones vencidas</span><strong className="w-8 text-right text-slate-900">{terminal.total}</strong></li>)}</ol><p className="border-t border-slate-200 px-5 py-3 text-xs text-slate-500">Conteos basados en registros del periodo y el inventario actual.</p></article>
    </section>

    <section className="mt-6 border-y border-slate-200 bg-white p-5"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Atención por severidad</p><h2 className="mt-1 text-lg font-bold">Incidencias en el periodo</h2><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{priorities.map((item) => <article key={item.priority} className="border border-slate-200 p-3"><p className="text-xs font-semibold text-slate-500">{item.priority}</p><p className="mt-1 text-2xl font-bold text-slate-900">{loading ? "…" : item.count}</p></article>)}</div></section>
    <section className="mt-6 border-y border-slate-200 bg-white p-5"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Tendencia por terminal</p><h2 className="mt-1 text-lg font-bold">Comparativo mensual</h2>{terminalTrends.length ? <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{terminalTrends.map((item) => <article key={item.name} className="border border-slate-200 p-3"><p className="font-semibold">{item.name}</p><p className={`mt-1 text-sm font-bold ${item.trend === "Aumentando" ? "text-red-700" : item.trend === "Disminuyendo" ? "text-emerald-700" : "text-slate-600"}`}>{item.trend === "Aumentando" ? "↑" : item.trend === "Disminuyendo" ? "↓" : "→"} {item.trend}</p><p className="mt-1 text-xs text-slate-500">{item.current} este mes · {item.previous} el anterior</p></article>)}</div> : <p className="mt-3 text-sm text-slate-500">Aún no hay incidencias fechadas en los dos meses para comparar.</p>}<p className="mt-3 text-xs text-slate-400">Comparación calculada solo con los registros actuales; una muestra pequeña puede cambiar la dirección de la tendencia.</p></section>

    <section className="mt-6 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <article className="border-y border-slate-200 bg-white"><div className="border-b border-slate-200 px-5 py-4"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Prioridad operativa</p><h2 className="mt-1 text-lg font-bold">Terminales con incidencias abiertas</h2></div><ol className="divide-y divide-slate-100">{terminalsWithIncidents.map((terminal, index) => <li key={terminal.id} className="flex items-center gap-3 px-5 py-4"><span className="w-6 text-sm font-bold text-slate-400">{index + 1}</span><span className="min-w-0 flex-1 truncate text-sm font-semibold">{terminal.nombre}</span><span className={`text-sm font-bold ${terminal.incidents ? "text-red-700" : "text-slate-500"}`}>{terminal.incidents} abiertas</span></li>)}</ol>{!isManager && <Link to="/terminales" className="block border-t border-slate-200 px-5 py-3 text-sm font-semibold">Ver todas las terminales →</Link>}</article>
      <article className="border-y border-slate-200 bg-white"><div className="border-b border-slate-200 px-5 py-4"><p className="text-xs font-bold uppercase tracking-wider text-orange-700">Decision de mantenimiento</p><h2 className="mt-1 text-lg font-bold">Candidatos a reemplazo preventivo</h2></div>{replacementCandidates.length ? <div className="divide-y divide-slate-100">{replacementCandidates.map(({ disk, risk }) => <div key={disk.id} className="flex flex-col justify-between gap-2 px-5 py-4 sm:flex-row sm:items-center"><div><p className="text-sm font-bold">{disk.clave} · {disk.terminal}</p><p className="mt-1 text-xs text-slate-500">{disk.horasUso.toLocaleString("es-MX")} h · {disk.temperaturaC} °C · {disk.sectoresDanados} sectores</p></div><span className="text-sm font-bold text-red-700">Riesgo {risk.score}/100</span></div>)}</div> : <p className="p-5 text-sm text-slate-500">No hay activos clasificados de alto riesgo con los datos actuales.</p>}<p className="border-t border-slate-200 px-5 py-3 text-xs text-slate-400">Reglas explicables: edad, horas, SMART, temperatura, sectores e incidencias previas. No es una probabilidad de falla.</p></article>
    </section>
  </div>;
}

function Metric({ title, value, detail, href, readOnly }: { title: string; value: string; detail: string; href: string; readOnly: boolean }) {
  const content = <><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p><p className="mt-3 break-words text-2xl font-bold text-slate-950">{value}</p><p className="mt-2 text-xs text-slate-500">{detail}</p></>;
  return readOnly
    ? <article className="border-y border-slate-200 bg-white p-5">{content}</article>
    : <Link to={href} className="border-y border-slate-200 bg-white p-5 hover:bg-slate-50">{content}</Link>;
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function initialReportRange() {
  const start = new Date();
  start.setDate(1);
  start.setMonth(start.getMonth() - 5);
  return { from: dateKey(start) };
}

function incidentDeadline(incident: IncidentRecord) {
  if (!incident.slaHoras) return "";
  const createdAt = new Date(incident.fechaCreacion ?? `${incident.fecha}T00:00:00`);
  if (Number.isNaN(createdAt.getTime())) return "";
  createdAt.setTime(createdAt.getTime() + incident.slaHoras * 3_600_000);
  return dateKey(createdAt);
}

export default ExecutiveReportsPage;
