import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { DiskRecord, IncidentRecord, ReviewRecord, WorkOrderRecord } from "../../context/OperationsContext";
import {
  fetchActiveUnits,
  fetchDailyTechnicalOperations,
  fetchDisks,
  fetchIncidents,
  fetchReviews,
  fetchTerminalOptions,
  fetchWorkOrders,
  type ActiveUnitOption,
  type DailyTechnicalOperationRecord,
  type TerminalOption,
} from "../../services/api";
import { useApiPolling } from "../../hooks/useApiPolling";
import { downloadReportCsv } from "../../utils/reportCsv";

interface ManagerData {
  terminals: TerminalOption[];
  disks: DiskRecord[];
  incidents: IncidentRecord[];
  orders: WorkOrderRecord[];
  reviews: ReviewRecord[];
  units: ActiveUnitOption[];
  operations: DailyTechnicalOperationRecord[];
}

const emptyData: ManagerData = {
  terminals: [],
  disks: [],
  incidents: [],
  orders: [],
  reviews: [],
  units: [],
  operations: [],
};

function ManagerDashboard() {
  const [data, setData] = useState(emptyData);
  const [terminalFilter, setTerminalFilter] = useState("");
  const [fromDate, setFromDate] = useState(() => startOfMonth(new Date()));
  const [toDate, setToDate] = useState(() => dateKey(new Date()));
  const refreshDashboard = useCallback(async () => {
    const [terminals, disks, incidents, orders, reviews, units, operations] = await Promise.all([
      fetchTerminalOptions(),
      fetchDisks(),
      fetchIncidents(),
      fetchWorkOrders(),
      fetchReviews(),
      fetchActiveUnits(),
      fetchDailyTechnicalOperations(),
    ]);
    setData({ terminals, disks, incidents, orders, reviews, units, operations });
  }, []);
  const { lastUpdatedAt, error, isRefreshing, retry } = useApiPolling(refreshDashboard);

  const today = dateKey(new Date());
  const invalidDateRange = Boolean(fromDate && toDate && fromDate > toDate);
  const unitTerminalById = useMemo(
    () => new Map(data.units.map((unit) => [unit.id, unit.terminalNombre || "Sin base"])),
    [data.units],
  );
  const diskTerminalById = useMemo(
    () => new Map(data.disks.map((disk) => [disk.id, disk.terminal || "Sin base"])),
    [data.disks],
  );
  const terminals = useMemo(() => data.terminals
    .map((terminal) => terminal.nombre)
    .sort((first, second) => first.localeCompare(second, "es-MX")), [data.terminals]);
  const visibleTerminals = useMemo(
    () => terminalFilter ? terminals.filter((terminal) => terminal === terminalFilter) : terminals,
    [terminalFilter, terminals],
  );
  const activeDisks = data.disks.filter(isActiveDisk);
  const openIncidents = data.incidents.filter((incident) => incident.estado !== "Solucionado");
  const openOrders = data.orders.filter((order) => order.estado !== "Finalizada");
  const overdueReviews = activeDisks.filter((disk) => Boolean(disk.proximaRevision && disk.proximaRevision < today));
  const rows = visibleTerminals.map((terminal) => {
    const disks = activeDisks.filter((disk) => (disk.terminal || "Sin base") === terminal);
    const terminalIncidents = openIncidents.filter((incident) => diskTerminalById.get(incident.discoId) === terminal);
    const terminalOrders = openOrders.filter((order) => order.terminal === terminal);
    const terminalOverdueReviews = disks.filter((disk) => disk.proximaRevision && disk.proximaRevision < today);
    const activityCount = countPeriodActivity(terminal, fromDate, toDate, {
      incidents: data.incidents,
      orders: data.orders,
      reviews: data.reviews,
      operations: data.operations,
      diskTerminalById,
      unitTerminalById,
    });
    return {
      terminal,
      activeDisks: disks.length,
      openIncidents: terminalIncidents.length,
      criticalIncidents: terminalIncidents.filter((incident) => incident.prioridad === "Critica").length,
      openOrders: terminalOrders.length,
      overdueOrders: terminalOrders.filter((order) => order.vencimiento && order.vencimiento < today).length,
      overdueReviews: terminalOverdueReviews.length,
      activityCount,
    };
  }).sort((first, second) =>
    (second.criticalIncidents + second.overdueOrders + second.overdueReviews)
      - (first.criticalIncidents + first.overdueOrders + first.overdueReviews)
      || first.terminal.localeCompare(second.terminal, "es-MX"));

  const periodIncidents = data.incidents.filter((incident) =>
    !invalidDateRange
      && inDateRange(incident.fecha, fromDate, toDate)
      && (!terminalFilter || diskTerminalById.get(incident.discoId) === terminalFilter));
  const previousRange = fromDate && toDate && !invalidDateRange ? getPreviousRange(fromDate, toDate) : null;
  const previousIncidents = previousRange ? data.incidents.filter((incident) =>
    inDateRange(incident.fecha, previousRange.from, previousRange.to)
      && (!terminalFilter || diskTerminalById.get(incident.discoId) === terminalFilter))
    : [];
  const recentActivity = [
    ...data.incidents.map((incident) => ({
      id: `incident-${incident.id}`,
      date: incident.fecha,
      type: "Incidencia",
      title: `${incident.tipo} · ${incident.estado}`,
      terminal: diskTerminalById.get(incident.discoId) || "Sin base",
      priority: incident.prioridad === "Critica" || incident.prioridad === "Alta",
    })),
    ...data.orders.map((order) => ({
      id: `order-${order.id}`,
      date: order.fecha,
      type: "Orden",
      title: `${order.id} · ${order.estado}`,
      terminal: order.terminal || "Sin base",
      priority: order.estado !== "Finalizada" && Boolean(order.vencimiento && order.vencimiento < today),
    })),
    ...data.reviews.map((review) => ({
      id: `review-${review.id}`,
      date: review.fecha,
      type: "Revisión",
      title: `Revisión · ${review.resultado}`,
      terminal: diskTerminalById.get(review.discoId) || "Sin base",
      priority: false,
    })),
    ...data.operations.map((operation) => ({
      id: `operation-${operation.id}`,
      date: operation.fecha,
      type: "Cambio de disco",
      title: `${operation.discoBajaClave} → ${operation.discoSubeClave}`,
      terminal: unitTerminalById.get(operation.unidadId) || "Sin base",
      priority: false,
    })),
  ].filter((item) =>
    inDateRange(item.date, fromDate, toDate)
      && (!terminalFilter || item.terminal === terminalFilter))
    .sort((first, second) => second.date.localeCompare(first.date))
    .slice(0, 6);

  function exportReport() {
    const selectedTerminalNames = new Set(visibleTerminals);
    const rows = [
      ...data.incidents
        .filter((incident) => inDateRange(incident.fecha, fromDate, toDate)
          && (!terminalFilter || diskTerminalById.get(incident.discoId) === terminalFilter))
        .map((incident) => [
          incident.fecha, "Incidencia", diskTerminalById.get(incident.discoId) || "Sin base",
          incident.id, incident.tipo, incident.prioridad || "Media", incident.estado, incident.responsable,
        ]),
      ...data.orders
        .filter((order) => inDateRange(order.fecha, fromDate, toDate)
          && (!terminalFilter || order.terminal === terminalFilter))
        .map((order) => [
          order.fecha, "Orden", order.terminal || "Sin base", order.id, order.titulo,
          order.prioridad, order.estado, order.responsable,
        ]),
      ...data.reviews
        .filter((review) => inDateRange(review.fecha, fromDate, toDate)
          && (!terminalFilter || diskTerminalById.get(review.discoId) === terminalFilter))
        .map((review) => [
          review.fecha, "Revisión", diskTerminalById.get(review.discoId) || "Sin base",
          review.id, review.resultado, "", review.observaciones, review.responsable,
        ]),
      ...data.operations
        .filter((operation) => inDateRange(operation.fecha, fromDate, toDate)
          && selectedTerminalNames.has(unitTerminalById.get(operation.unidadId) || "Sin base"))
        .map((operation) => [
          operation.fecha, "Cambio de disco", unitTerminalById.get(operation.unidadId) || "Sin base",
          operation.id, `${operation.discoBajaClave} → ${operation.discoSubeClave}`,
          "", operation.observacion, operation.responsable,
        ]),
    ].sort((first, second) => String(second[0]).localeCompare(String(first[0])));
    downloadReportCsv(
      `resumen-gerencial-${fromDate || "inicio"}-${toDate || "hoy"}.csv`,
      ["Fecha", "Actividad", "Base", "Folio", "Detalle", "Prioridad", "Estado", "Responsable"],
      rows,
    );
  }

  const dataReady = lastUpdatedAt !== null;
  const loadingMessage = error
    ? "No se pudo cargar la información del servidor."
    : "Cargando resumen de todas las bases…";

  return <div className="mx-auto max-w-7xl">
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">GHO · Vista gerencial</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-950">Resumen de operación</h1>
        <p className="mt-2 text-sm text-slate-600">Estado de todas las bases, pendientes y actividad registrada. Indicadores de seguimiento, no telemetría en tiempo real.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={exportReport} disabled={!dataReady || Boolean(error) || invalidDateRange}
          className="border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 disabled:opacity-50">
          Descargar CSV
        </button>
        <Link to="/reportes/ejecutivos" className="bg-blue-700 px-4 py-2.5 text-sm font-bold text-white">Reportes ejecutivos</Link>
      </div>
    </header>

    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-y border-slate-200 bg-white px-4 py-3 text-xs">
      <p className="text-slate-600" aria-live="polite">
        {dataReady
          ? `Datos del servidor · actualizado ${lastUpdatedAt.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}${isRefreshing ? " · actualizando…" : ""}`
          : loadingMessage}
      </p>
      {error && <button type="button" onClick={retry} className="font-semibold text-blue-700 underline">Reintentar</button>}
    </div>
    {error && <p role="alert" className="mb-4 border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{error}{dataReady ? " Se conserva la última información cargada." : ""}</p>}

    <section className="mb-5 grid gap-3 border-y border-slate-200 bg-white p-4 sm:grid-cols-3" aria-label="Filtros gerenciales">
      <label className="text-xs font-semibold text-slate-700">Base
        <select className="input mt-1" value={terminalFilter} onChange={(event) => setTerminalFilter(event.target.value)}>
          <option value="">Todas las bases</option>
          {terminals.map((terminal) => <option key={terminal} value={terminal}>{terminal}</option>)}
        </select>
      </label>
      <label className="text-xs font-semibold text-slate-700">Actividad desde
        <input className="input mt-1" type="date" value={fromDate} max={toDate || undefined} onChange={(event) => setFromDate(event.target.value)} />
      </label>
      <label className="text-xs font-semibold text-slate-700">Actividad hasta
        <input className="input mt-1" type="date" value={toDate} min={fromDate || undefined} onChange={(event) => setToDate(event.target.value)} />
      </label>
      <p className="text-xs text-slate-500 sm:col-span-3" aria-live="polite">
        {invalidDateRange ? "La fecha inicial debe ser anterior o igual a la fecha final." : `${periodIncidents.length} incidencias en ${fromDate && toDate ? "el periodo" : "todo el historial"}${previousRange ? ` · comparación equivalente: ${previousRange.from} a ${previousRange.to}` : ""}.`}
      </p>
    </section>

    <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Indicadores globales">
      <ExecutiveKpi title="Discos activos" value={dataReady ? String(scopedCount(activeDisks, diskTerminalById, terminalFilter, (disk) => disk.id)) : "—"} detail="No incluye retirados ni destruidos" tone="blue" />
      <ExecutiveKpi title="Incidencias abiertas" value={dataReady ? String(scopedCount(openIncidents, diskTerminalById, terminalFilter, (incident) => incident.discoId)) : "—"} detail="Casos que no están solucionados" tone="red" />
      <ExecutiveKpi title="Órdenes vencidas" value={dataReady ? String(openOrders.filter((order) => order.vencimiento && order.vencimiento < today && (!terminalFilter || order.terminal === terminalFilter)).length) : "—"} detail="Pendientes con fecha objetivo vencida" tone="amber" />
      <ExecutiveKpi title="Revisiones vencidas" value={dataReady ? String(overdueReviews.filter((disk) => !terminalFilter || disk.terminal === terminalFilter).length) : "—"} detail="Según próxima revisión capturada" tone="violet" />
    </section>

    <section className="mb-5 grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
      <article className="border-y border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Comparativo entre bases</p><h2 className="mt-1 text-lg font-bold text-slate-950">¿Dónde se concentra el trabajo?</h2></div>
          <span className="text-xs text-slate-500">Conteos de registros actuales</span>
        </div>
        {!dataReady ? <p className="py-8 text-center text-sm text-slate-500">{loadingMessage}</p> : rows.length ? <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead><tr>{["Base", "Discos activos", "Incidencias abiertas", "Órdenes abiertas", "Órdenes vencidas", "Revisiones vencidas", "Actividad del periodo"].map((heading) =>
              <th key={heading} className="border-b border-slate-200 px-3 py-3 text-[10px] font-bold uppercase tracking-wide text-slate-500">{heading}</th>)}</tr></thead>
            <tbody>{rows.map((row) => <tr key={row.terminal} className="border-b border-slate-100 last:border-0">
              <th scope="row" className="px-3 py-3 text-sm font-semibold text-slate-900">{row.terminal}{row.criticalIncidents > 0 && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-800">{row.criticalIncidents} críticas</span>}</th>
              <td className="px-3 py-3 text-sm text-slate-700">{row.activeDisks}</td>
              <td className={`px-3 py-3 text-sm ${row.openIncidents ? "font-semibold text-amber-800" : "text-slate-600"}`}>{row.openIncidents}</td>
              <td className="px-3 py-3 text-sm text-slate-700">{row.openOrders}</td>
              <td className={`px-3 py-3 text-sm ${row.overdueOrders ? "font-semibold text-red-700" : "text-slate-600"}`}>{row.overdueOrders}</td>
              <td className={`px-3 py-3 text-sm ${row.overdueReviews ? "font-semibold text-amber-800" : "text-slate-600"}`}>{row.overdueReviews}</td>
              <td className="px-3 py-3 text-sm text-slate-700">{invalidDateRange ? "—" : row.activityCount}</td>
            </tr>)}</tbody>
          </table>
        </div> : <p className="py-8 text-center text-sm text-slate-500">No hay bases registradas para mostrar.</p>}
        <p className="mt-3 text-xs text-slate-500">Las incidencias se relacionan con una base mediante el disco registrado; los casos sin activo asociado pueden aparecer como “Sin base” y no forman parte del comparativo.</p>
      </article>

      <article className="border-y border-slate-200 bg-white p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Tendencia</p>
        <h2 className="mt-1 text-lg font-bold text-slate-950">Incidencias del periodo</h2>
        <p className="mt-5 text-4xl font-black text-slate-950">{dataReady ? periodIncidents.length : "—"}</p>
        <p className="mt-1 text-sm text-slate-500">{previousRange ? `vs. ${dataReady ? previousIncidents.length : "—"} en el periodo anterior de igual duración` : "Selecciona ambas fechas para ver una comparación equivalente."}</p>
        {dataReady && previousRange && <p className={`mt-4 text-sm font-bold ${periodIncidents.length > previousIncidents.length ? "text-amber-800" : periodIncidents.length < previousIncidents.length ? "text-emerald-800" : "text-slate-600"}`}>
          {periodIncidents.length > previousIncidents.length ? "↑ Más incidencias registradas" : periodIncidents.length < previousIncidents.length ? "↓ Menos incidencias registradas" : "→ Sin cambio en el conteo"}
        </p>}
        <p className="mt-4 text-xs leading-5 text-slate-500">Compara registros por fecha, no una tasa de fallas ni disponibilidad. Un cambio puede deberse al volumen de actividad.</p>
      </article>
    </section>

    <section className="mb-5 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
      <article className="border-y border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Prioridades</p><h2 className="mt-1 text-lg font-bold text-slate-950">Pendientes que requieren atención</h2></div>
        {!dataReady ? <p className="p-5 text-sm text-slate-500">{loadingMessage}</p> : rows.some((row) => row.criticalIncidents || row.overdueOrders || row.overdueReviews)
          ? <ul className="divide-y divide-slate-100">{rows.filter((row) => row.criticalIncidents || row.overdueOrders || row.overdueReviews).slice(0, 6).map((row) =>
            <li key={row.terminal} className="flex flex-wrap items-center gap-2 px-5 py-3">
              <span className="min-w-0 flex-1 text-sm font-semibold text-slate-900">{row.terminal}</span>
              {row.criticalIncidents > 0 && <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-800">{row.criticalIncidents} críticas</span>}
              {row.overdueOrders > 0 && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">{row.overdueOrders} órdenes vencidas</span>}
              {row.overdueReviews > 0 && <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-800">{row.overdueReviews} revisiones vencidas</span>}
            </li>)}</ul>
          : <p className="p-5 text-sm text-slate-500">No hay incidencias críticas, órdenes vencidas ni revisiones vencidas en el alcance seleccionado.</p>}
        <p className="border-t border-slate-200 px-5 py-3 text-xs text-slate-500">Solo se destacan pendientes cuyo estado y fecha objetivo están registrados.</p>
      </article>

      <article className="border-y border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Actividad reciente</p><h2 className="mt-1 text-lg font-bold text-slate-950">Movimientos del periodo</h2></div>
        {!dataReady ? <p className="p-5 text-sm text-slate-500">{loadingMessage}</p> : recentActivity.length
          ? <ol className="divide-y divide-slate-100">{recentActivity.map((item) =>
            <li key={item.id} className="px-5 py-3">
              <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-bold uppercase text-blue-700">{item.type}</span><time className="text-[10px] text-slate-500">{item.date}</time></div>
              <p className="mt-1 text-sm font-semibold text-slate-900">{item.title}</p>
              <p className="mt-1 text-xs text-slate-500">{item.terminal}{item.priority ? " · requiere seguimiento" : ""}</p>
            </li>)}</ol>
          : <p className="p-5 text-sm text-slate-500">No hay actividad registrada con estos filtros.</p>}
      </article>
    </section>

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Reportes gerenciales">
      <ReportLink to="/reportes/ejecutivos" title="Reporte ejecutivo" detail="Pendientes, tendencias y costos registrados" />
      <ReportLink to="/reportes/operativos" title="Corte de actividad" detail="Revisiones, incidencias, órdenes y cambios" />
      <ReportLink to="/reportes/tecnicos" title="Reporte técnico" detail="Seguimiento a revisiones e intervenciones" />
      <ReportLink to="/reportes/semanales" title="Inventario semanal" detail="Cortes semanales guardados en el sistema" />
    </section>
  </div>;
}

function ExecutiveKpi({ title, value, detail, tone }: { title: string; value: string; detail: string; tone: "blue" | "red" | "amber" | "violet" }) {
  const tones = {
    blue: "border-l-blue-600",
    red: "border-l-red-600",
    amber: "border-l-amber-500",
    violet: "border-l-violet-600",
  };
  return <article className={`border-y border-l-4 border-slate-200 bg-white p-4 ${tones[tone]}`}>
    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{title}</p>
    <p className="mt-2 text-3xl font-black text-slate-950">{value}</p>
    <p className="mt-1 text-xs text-slate-500">{detail}</p>
  </article>;
}

function ReportLink({ to, title, detail }: { to: string; title: string; detail: string }) {
  return <Link to={to} className="border-y border-slate-200 bg-white p-4 transition hover:border-blue-300 hover:bg-blue-50">
    <p className="font-bold text-slate-900">{title} <span aria-hidden="true">→</span></p>
    <p className="mt-1 text-xs leading-5 text-slate-600">{detail}</p>
  </Link>;
}

function countPeriodActivity(
  terminal: string,
  from: string,
  to: string,
  sources: {
    incidents: IncidentRecord[];
    orders: WorkOrderRecord[];
    reviews: ReviewRecord[];
    operations: DailyTechnicalOperationRecord[];
    diskTerminalById: Map<string, string>;
    unitTerminalById: Map<string, string>;
  },
) {
  return sources.incidents.filter((incident) =>
    inDateRange(incident.fecha, from, to) && sources.diskTerminalById.get(incident.discoId) === terminal).length
    + sources.orders.filter((order) =>
      inDateRange(order.fecha, from, to) && order.terminal === terminal).length
    + sources.reviews.filter((review) =>
      inDateRange(review.fecha, from, to) && sources.diskTerminalById.get(review.discoId) === terminal).length
    + sources.operations.filter((operation) =>
      inDateRange(operation.fecha, from, to) && sources.unitTerminalById.get(operation.unidadId) === terminal).length;
}

function scopedCount<T>(
  items: T[],
  diskTerminalById: Map<string, string>,
  terminal: string,
  diskId?: (item: T) => string,
) {
  if (!terminal) return items.length;
  if (!diskId) return 0;
  return items.filter((item) => diskTerminalById.get(diskId(item)) === terminal).length;
}

function isActiveDisk(disk: DiskRecord) {
  return disk.activo !== false && disk.estado !== "Retirado" && disk.estado !== "Destruido";
}

function inDateRange(value: string | null | undefined, from: string, to: string) {
  if (!value) return false;
  const date = value.slice(0, 10);
  return (!from || date >= from) && (!to || date <= to);
}

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function startOfMonth(date: Date) {
  return dateKey(new Date(date.getFullYear(), date.getMonth(), 1));
}

function getPreviousRange(from: string, to: string) {
  const start = from ? new Date(`${from}T00:00:00`) : new Date();
  const end = to ? new Date(`${to}T00:00:00`) : new Date();
  const dayCount = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1);
  const previousEnd = new Date(start);
  previousEnd.setDate(previousEnd.getDate() - 1);
  const previousStart = new Date(previousEnd);
  previousStart.setDate(previousStart.getDate() - dayCount + 1);
  return { from: dateKey(previousStart), to: dateKey(previousEnd) };
}

export default ManagerDashboard;
