import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import type { DiskRecord } from "../../context/OperationsContext";
import {
  fetchActiveUnits,
  fetchDailyTechnicalOperations,
  fetchDisks,
  fetchIncidents,
  fetchReviews,
  fetchShiftHandoffs,
  fetchWorkOrders,
  type DailyTechnicalOperationRecord,
  type ShiftHandoffRecord,
} from "../../services/api";
import { downloadReportCsv } from "../../utils/reportCsv";
import {
  countOperationalReportEntries,
  filterOperationalReportEntries,
  type OperationalActivityType,
  type OperationalReportEntry,
} from "../../utils/operationalReport";

const activityTypes: OperationalActivityType[] = [
  "Revisión",
  "Incidencia",
  "Orden",
  "Operación diaria",
  "Entrega de turno",
];

function OperationalReportsPage() {
  const { user } = useAuth();
  const isManager = user?.rol === "Gerente";
  const [entries, setEntries] = useState<OperationalReportEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [desde, setDesde] = useState(() => localDateKey(new Date()));
  const [hasta, setHasta] = useState(() => localDateKey(new Date()));
  const [terminal, setTerminal] = useState("");
  const [tipo, setTipo] = useState<OperationalActivityType | "">("");
  const [responsable, setResponsable] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchDisks(),
      fetchActiveUnits(),
      fetchReviews(),
      fetchIncidents(),
      fetchWorkOrders(),
      fetchDailyTechnicalOperations(),
      fetchShiftHandoffs(),
    ]).then(([disks, units, reviews, incidents, orders, operations, handoffs]) => {
      if (!active) return;
      setEntries(makeReportEntries(disks, units, reviews, incidents, orders, operations, handoffs));
      setError("");
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : "No se pudo preparar el corte operativo.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const terminals = useMemo(() => [...new Set(entries.map((entry) => entry.terminal).filter((value) => value !== "Sin terminal"))]
    .sort((a, b) => a.localeCompare(b, "es-MX")), [entries]);
  const responsibles = useMemo(() => [...new Set(entries.map((entry) => entry.responsable).filter((value) => value !== "Sin asignar"))]
    .sort((a, b) => a.localeCompare(b, "es-MX")), [entries]);
  const filtered = useMemo(() => filterOperationalReportEntries(entries, {
    desde,
    hasta,
    terminal,
    tipo,
    responsable,
  }).sort((a, b) => b.fecha.localeCompare(a.fecha) || a.tipo.localeCompare(b.tipo, "es-MX")),
  [desde, entries, hasta, responsable, terminal, tipo]);
  const counts = useMemo(() => countOperationalReportEntries(filtered), [filtered]);
  const invalidRange = Boolean(desde && hasta && desde > hasta);

  function exportReport() {
    downloadReportCsv(
      `corte-operativo-${desde || "inicio"}-${hasta || "hoy"}.csv`,
      ["Fecha", "Tipo", "Terminal", "Folio", "Actividad", "Estado", "Responsable", "Detalle"],
      filtered.map((entry) => [
        entry.fecha,
        entry.tipo,
        entry.terminal,
        entry.folio,
        entry.titulo,
        entry.estado,
        entry.responsable,
        entry.detalle,
      ]),
    );
  }

  return <div className="mx-auto max-w-7xl">
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Control y reportes · Operación</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-950">Corte de actividad</h1>
        <p className="mt-2 text-sm text-slate-600">Revisiones, incidencias, órdenes, intercambios y entregas de turno en un solo reporte.</p>
      </div>
      <button type="button" onClick={exportReport} disabled={loading || Boolean(error) || invalidRange} className="bg-blue-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
        Descargar CSV
      </button>
    </header>

    {error && <p role="alert" className="mb-4 border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}

    <section className="mb-5 grid gap-3 border-y border-slate-200 bg-white p-4 sm:grid-cols-2 xl:grid-cols-5" aria-label="Filtros del corte operativo">
      <label className="text-xs font-semibold text-slate-700">Desde<input className="input mt-1" type="date" value={desde} max={hasta || undefined} onChange={(event) => setDesde(event.target.value)} /></label>
      <label className="text-xs font-semibold text-slate-700">Hasta<input className="input mt-1" type="date" value={hasta} min={desde || undefined} onChange={(event) => setHasta(event.target.value)} /></label>
      <label className="text-xs font-semibold text-slate-700">Terminal<select className="input mt-1" value={terminal} onChange={(event) => setTerminal(event.target.value)}><option value="">Todas</option>{terminals.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-700">Actividad<select className="input mt-1" value={tipo} onChange={(event) => setTipo(event.target.value as OperationalActivityType | "")}><option value="">Todas</option>{activityTypes.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-700">Responsable<select className="input mt-1" value={responsable} onChange={(event) => setResponsable(event.target.value)}><option value="">Todo el equipo</option>{responsibles.map((item) => <option key={item}>{item}</option>)}</select></label>
      <p className="text-xs text-slate-500 sm:col-span-2 xl:col-span-5" aria-live="polite">
        {loading ? "Cargando actividad del servidor…" : invalidRange ? "La fecha inicial debe ser anterior o igual a la fecha final." : `${filtered.length} registros · ${desde || "sin fecha inicial"} a ${hasta || "hoy"} · datos guardados en el servidor.`}
      </p>
    </section>

    <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5" aria-label="Conteos del periodo">
      {activityTypes.map((activity) => <article key={activity} className="border-y border-slate-200 bg-white p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{activity}</p>
        <p className="mt-2 text-2xl font-black text-slate-950">{loading ? "…" : counts[activity]}</p>
      </article>)}
    </section>

    <section className="overflow-x-auto border-y border-slate-200 bg-white">
      {loading ? <p role="status" className="p-8 text-center text-sm text-slate-500">Preparando el reporte…</p>
        : filtered.length ? <table className="w-full min-w-[900px] border-collapse text-left">
          <thead><tr>{["Fecha", "Actividad", "Terminal", "Estado", "Responsable", "Detalle"].map((label) => <th key={label} className="border-b border-slate-200 px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-500">{label}</th>)}</tr></thead>
          <tbody>{filtered.slice(0, 250).map((entry) => <tr key={entry.id} className="border-b border-slate-100 last:border-0">
            <td className="px-4 py-3 text-xs text-slate-600">{entry.fecha}</td>
            <td className="px-4 py-3"><span className="block text-[10px] font-bold uppercase text-blue-700">{entry.tipo} · {entry.folio}</span>{isManager ? <span className="mt-1 inline-block text-sm font-semibold text-slate-900">{entry.titulo}</span> : <Link className="mt-1 inline-block text-sm font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2" to={entry.href}>{entry.titulo}</Link>}</td>
            <td className="px-4 py-3 text-sm text-slate-700">{entry.terminal}</td>
            <td className="px-4 py-3 text-sm text-slate-700">{entry.estado}</td>
            <td className="px-4 py-3 text-sm text-slate-700">{entry.responsable}</td>
            <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{entry.detalle || "—"}</td>
          </tr>)}</tbody>
        </table>
          : <p className="p-8 text-center text-sm text-slate-500">{error ? "No se pudo cargar actividad." : "No hay actividad para los filtros seleccionados."}</p>}
      {!loading && filtered.length > 250 && <p className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500">La tabla muestra los primeros 250 registros; el CSV incluye los {filtered.length} del filtro.</p>}
    </section>
  </div>;
}

function makeReportEntries(
  disks: DiskRecord[],
  units: Awaited<ReturnType<typeof fetchActiveUnits>>,
  reviews: Awaited<ReturnType<typeof fetchReviews>>,
  incidents: Awaited<ReturnType<typeof fetchIncidents>>,
  orders: Awaited<ReturnType<typeof fetchWorkOrders>>,
  operations: DailyTechnicalOperationRecord[],
  handoffs: ShiftHandoffRecord[],
): OperationalReportEntry[] {
  const disksById = new Map(disks.map((disk) => [disk.id, disk]));
  const unitsById = new Map(units.map((unit) => [unit.id, unit]));
  const entries: OperationalReportEntry[] = [];

  for (const review of reviews) {
    const disk = disksById.get(review.discoId);
    entries.push({
      id: `REVIEW:${review.id}`,
      fecha: dateOnly(review.fecha),
      tipo: "Revisión",
      terminal: review.terminalCaptura || disk?.terminal || "Sin terminal",
      folio: review.id,
      titulo: disk ? `Revisión de ${disk.clave}` : "Revisión de disco",
      estado: review.resultado,
      responsable: review.responsable || "Sin asignar",
      detalle: review.observaciones,
      href: `/revisiones/nueva?disk=${encodeURIComponent(review.discoId)}`,
    });
  }

  for (const incident of incidents) {
    const disk = disksById.get(incident.discoId);
    const unit = incident.activoTipo === "UNIDAD" && incident.activoId ? unitsById.get(incident.activoId) : undefined;
    const terminal = disk?.terminal || unit?.terminalNombre || "Sin terminal";
    entries.push({
      id: `INCIDENT:${incident.id}`,
      fecha: dateOnly(incident.fecha),
      tipo: "Incidencia",
      terminal,
      folio: incident.id,
      titulo: incident.tipo,
      estado: incident.estado,
      responsable: incident.responsable || "Sin asignar",
      detalle: incident.descripcion,
      href: `/incidencias?incidencia=${encodeURIComponent(incident.id)}`,
    });
  }

  for (const order of orders) {
    entries.push({
      id: `ORDER:${order.id}`,
      fecha: dateOnly(order.fecha),
      tipo: "Orden",
      terminal: order.terminal || "Sin terminal",
      folio: order.id,
      titulo: order.titulo,
      estado: order.estado,
      responsable: order.responsable || "Sin asignar",
      detalle: `${order.activo}${order.vencimiento ? ` · vence ${order.vencimiento}` : ""}`,
      href: `/ordenes?orden=${encodeURIComponent(order.id)}`,
    });
  }

  for (const operation of operations) {
    entries.push({
      id: `OPERATION:${operation.id}`,
      fecha: dateOnly(operation.fecha),
      tipo: "Operación diaria",
      terminal: operation.unidadClave || "Sin terminal",
      folio: operation.id,
      titulo: `${operation.discoBajaClave} → ${operation.discoSubeClave}`,
      estado: "Registrada",
      responsable: operation.responsable || "Sin asignar",
      detalle: `${operation.observacion}${operation.detalleObservacion ? ` · ${operation.detalleObservacion}` : ""}`,
      href: `/operacion-diaria?unidadId=${encodeURIComponent(operation.unidadId)}`,
    });
  }

  for (const handoff of handoffs) {
    entries.push({
      id: `HANDOFF:${handoff.id}`,
      fecha: dateOnly(handoff.fechaCreacion),
      tipo: "Entrega de turno",
      terminal: handoff.terminal,
      folio: String(handoff.id),
      titulo: handoff.nota || `Entrega con ${handoff.pendientes.length} pendiente(s)`,
      estado: handoff.estado,
      responsable: handoff.creadoPor,
      detalle: `${handoff.pendientes.length} pendientes${handoff.recibidoPor ? ` · recibida por ${handoff.recibidoPor}` : ""}`,
      href: "/campo",
    });
  }

  return entries;
}

function dateOnly(value: string) {
  return value.slice(0, 10);
}

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default OperationalReportsPage;
