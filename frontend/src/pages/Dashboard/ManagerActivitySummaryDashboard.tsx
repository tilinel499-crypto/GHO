import { useCallback, useMemo, useState } from "react";
import { useApiPolling } from "../../hooks/useApiPolling";
import {
  fetchActiveUnits,
  fetchDailyTechnicalOperations,
  fetchDisks,
  fetchIncidents,
  fetchReviews,
  fetchTerminalOptions,
  fetchUsers,
  fetchWorkOrders,
  type ActiveUnitOption,
  type DailyTechnicalOperationRecord,
  type TerminalOption,
  type UsuarioResponse,
} from "../../services/api";
import type { DiskRecord, IncidentRecord, ReviewRecord, WorkOrderRecord } from "../../context/OperationsContext";

interface SummaryData {
  terminals: TerminalOption[];
  users: UsuarioResponse[];
  disks: DiskRecord[];
  incidents: IncidentRecord[];
  reviews: ReviewRecord[];
  orders: WorkOrderRecord[];
  units: ActiveUnitOption[];
  operations: DailyTechnicalOperationRecord[];
}

const emptyData: SummaryData = {
  terminals: [],
  users: [],
  disks: [],
  incidents: [],
  reviews: [],
  orders: [],
  units: [],
  operations: [],
};

const supervisedRoles = new Set(["Jefe", "Gerente", "Coordinador", "Supervisor", "Tecnico", "Auxiliar"]);

export default function ManagerActivitySummaryDashboard() {
  const [data, setData] = useState(emptyData);
  const [period, setPeriod] = useState("Hoy");
  const today = new Date().toISOString().slice(0, 10);

  const refresh = useCallback(async () => {
    const [terminals, users, disks, incidents, reviews, orders, units, operations] = await Promise.all([
      fetchTerminalOptions(),
      fetchUsers(),
      fetchDisks(),
      fetchIncidents(),
      fetchReviews(),
      fetchWorkOrders(),
      fetchActiveUnits(),
      fetchDailyTechnicalOperations(),
    ]);
    setData({ terminals, users, disks, incidents, reviews, orders, units, operations });
  }, []);

  const { lastUpdatedAt, error, isRefreshing, retry } = useApiPolling(refresh);

  const periodStart = useMemo(() => {
    const date = new Date();
    if (period === "Ayer") date.setDate(date.getDate() - 1);
    if (period === "Semana") date.setDate(date.getDate() - 7);
    if (period === "Mes") date.setMonth(date.getMonth() - 1);
    return date.toISOString().slice(0, 10);
  }, [period]);

  const supervisedPeople = data.users.filter((person) =>
    person.activo && supervisedRoles.has(person.rol) && Boolean(person.terminalNombre));
  const supervisedTerminalNames = useMemo(
    () => new Set([
      ...supervisedPeople.map((person) => person.terminalNombre).filter((name): name is string => Boolean(name)),
      ...data.terminals.map((terminal) => terminal.nombre),
    ]),
    [data.terminals, supervisedPeople],
  );
  const visibleTerminals = data.terminals.filter((terminal) => supervisedTerminalNames.has(terminal.nombre));
  const visibleDisks = data.disks.filter((disk) => supervisedTerminalNames.has(disk.terminal));
  const visibleDiskIds = new Set(visibleDisks.map((disk) => disk.id));
  const visibleIncidents = data.incidents.filter((incident) =>
    incident.discoId && visibleDiskIds.has(String(incident.discoId)));
  const visibleReviews = data.reviews.filter((review) =>
    visibleDiskIds.has(review.discoId)
    && (period === "Hoy" ? review.fecha === today : review.fecha >= periodStart));
  const visibleOrders = data.orders.filter((order) => supervisedTerminalNames.has(order.terminal));
  const visibleUnits = data.units.filter((unit) => unit.terminalNombre && supervisedTerminalNames.has(unit.terminalNombre));
  const visibleUnitIds = new Set(visibleUnits.map((unit) => unit.id));
  const visibleOperations = data.operations.filter((operation) =>
    visibleUnitIds.has(operation.unidadId)
    && (period === "Hoy" ? operation.fecha === today : operation.fecha >= periodStart));

  const terminalRows = visibleTerminals.map((terminal) => {
    const personnel = supervisedPeople.filter((person) => person.terminalNombre === terminal.nombre);
    const terminalDiskIds = new Set(visibleDisks.filter((disk) => disk.terminal === terminal.nombre).map((disk) => disk.id));
    const reviews = data.reviews.filter((review) =>
      terminalDiskIds.has(review.discoId)
      && (period === "Hoy" ? review.fecha === today : review.fecha >= periodStart)).length;
    const incidents = data.incidents.filter((incident) =>
      incident.estado !== "Solucionado" && incident.discoId && terminalDiskIds.has(String(incident.discoId))).length;
    const orders = data.orders.filter((order) => order.terminal === terminal.nombre && order.estado !== "Finalizada").length;
    return { terminal, personnel: personnel.length, reviews, incidents, orders };
  }).sort((first, second) => second.incidents - first.incidents || first.terminal.nombre.localeCompare(second.terminal.nombre, "es-MX"));

  const recentActivity = [
    ...visibleReviews.map((review) => ({
      id: `review-${review.id}`,
      date: review.fecha,
      type: "Revisión",
      title: `${review.responsable} · ${review.resultado}`,
      terminal: visibleDisks.find((disk) => disk.id === review.discoId)?.terminal ?? "Sin terminal",
    })),
    ...visibleOperations.map((operation) => ({
      id: `operation-${operation.id}`,
      date: operation.fecha,
      type: "Operación",
      title: `${operation.unidadClave}: ${operation.discoBajaClave} → ${operation.discoSubeClave}`,
      terminal: visibleUnits.find((unit) => unit.id === operation.unidadId)?.terminalNombre ?? "Sin terminal",
    })),
    ...visibleIncidents.map((incident) => ({
      id: `incident-${incident.id}`,
      date: incident.fecha,
      type: "Incidencia",
      title: `${incident.tipo} · ${incident.estado}`,
      terminal: visibleDisks.find((disk) => disk.id === incident.discoId)?.terminal ?? "Sin terminal",
    })),
  ].filter((item) => period === "Hoy" ? item.date === today : item.date >= periodStart)
    .sort((first, second) => second.date.localeCompare(first.date))
    .slice(0, 12);

  return (
    <div className="mx-auto max-w-[1500px]">
      <header className="mb-5 rounded-[24px] bg-slate-950 px-5 py-6 text-white">
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-sky-300">Gerente · Resumen ejecutivo de actividad</p>
        <h1 className="mt-2 text-3xl font-bold">Actividad de las terminales autorizadas</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">
          Vista de solo consulta basada en el personal activo y las terminales a las que pertenece.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {["Hoy", "Ayer", "Semana", "Mes"].map((item) =>
            <button
              key={item}
              type="button"
              aria-pressed={period === item}
              onClick={() => setPeriod(item)}
              className={`rounded-full border px-3 py-2 text-xs font-semibold ${period === item ? "border-sky-300 bg-sky-300/20 text-white" : "border-white/15 text-slate-300"}`}
            >
              {item}
            </button>)}
        </div>
      </header>

      {error && <div role="alert" className="mb-4 flex justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><span>{error}</span><button type="button" onClick={retry} className="font-bold underline">Reintentar</button></div>}

      <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5" aria-label="Resumen ejecutivo">
        <SummaryKpi label="Terminales" value={visibleTerminals.length} />
        <SummaryKpi label="Personal activo" value={supervisedPeople.length} />
        <SummaryKpi label="Revisiones" value={visibleReviews.length} />
        <SummaryKpi label="Incidencias abiertas" value={visibleIncidents.filter((incident) => incident.estado !== "Solucionado").length} tone="red" />
        <SummaryKpi label="Órdenes abiertas" value={visibleOrders.filter((order) => order.estado !== "Finalizada").length} />
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.15fr_.85fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-700">Terminales del personal supervisado</p>
          <h2 className="mt-1 text-lg font-bold text-slate-950">Resumen por terminal</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {terminalRows.map((row) =>
              <article key={row.terminal.id} className="rounded-xl border border-slate-200 p-4">
                <p className="text-sm font-bold text-slate-950">{row.terminal.nombre}</p>
                <p className="mt-1 text-xs text-slate-500">{row.personnel} personas asignadas</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <SummaryStat value={row.reviews} label="Revisiones" />
                  <SummaryStat value={row.incidents} label="Incidencias" />
                  <SummaryStat value={row.orders} label="Órdenes" />
                </div>
              </article>)}
            {!terminalRows.length && <p className="col-span-full py-8 text-center text-sm text-slate-500">No hay terminales derivadas del personal activo.</p>}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-700">Actividad registrada</p>
          <h2 className="mt-1 text-lg font-bold text-slate-950">Resumen reciente</h2>
          <div className="mt-4 space-y-3">
            {recentActivity.map((item) =>
              <div key={item.id} className="border-b border-slate-100 pb-3 last:border-0">
                <p className="text-sm font-semibold text-slate-900">{item.type} · {item.title}</p>
                <p className="mt-1 text-xs text-slate-500">{item.terminal} · {item.date}</p>
              </div>)}
            {!recentActivity.length && <p className="py-8 text-center text-sm text-slate-500">No hay actividad registrada en el periodo.</p>}
          </div>
        </section>
      </div>

      <p className="mt-5 text-right text-[10px] text-slate-400">
        {lastUpdatedAt ? `Datos actualizados ${lastUpdatedAt.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}${isRefreshing ? " · actualizando…" : ""}` : "Cargando resumen…"}
      </p>
    </div>
  );
}

function SummaryKpi({ label, value, tone }: { label: string; value: number; tone?: "red" }) {
  return <article className={`rounded-2xl border p-4 ${tone === "red" ? "border-red-200 bg-red-50" : "border-slate-200 bg-white"}`}><p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{label}</p><p className={`mt-2 text-3xl font-black ${tone === "red" ? "text-red-700" : "text-slate-950"}`}>{value}</p></article>;
}

function SummaryStat({ value, label }: { value: number; label: string }) {
  return <div className="rounded-lg bg-slate-50 p-2"><p className="text-lg font-black text-slate-950">{value}</p><p className="text-[10px] text-slate-500">{label}</p></div>;
}
