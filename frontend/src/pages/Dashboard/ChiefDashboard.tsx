import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useApiPolling } from "../../hooks/useApiPolling";
import {
  fetchActiveUnits,
  fetchDailyTechnicalOperations,
  fetchDisks,
  fetchInterventions,
  fetchIncidents,
  fetchReviews,
  fetchTeamWorkday,
  fetchTerminalOptions,
  fetchUsers,
  fetchWorkOrders,
  fetchSlaEscalations,
  type ActiveUnitOption,
  type DailyTechnicalOperationRecord,
  type InterventionRecord,
  type SlaEscalation,
  type TeamWorkdayRecord,
  type TerminalOption,
  type UsuarioResponse,
} from "../../services/api";
import type { DiskRecord, IncidentRecord, ReviewRecord, WorkOrderRecord } from "../../context/OperationsContext";

interface ChiefData {
  terminals: TerminalOption[];
  disks: DiskRecord[];
  incidents: IncidentRecord[];
  reviews: ReviewRecord[];
  orders: WorkOrderRecord[];
  interventions: InterventionRecord[];
  users: UsuarioResponse[];
  units: ActiveUnitOption[];
  operations: DailyTechnicalOperationRecord[];
  escalations: SlaEscalation[];
}

const emptyData: ChiefData = {
  terminals: [],
  disks: [],
  incidents: [],
  reviews: [],
  orders: [],
  interventions: [],
  users: [],
  units: [],
  operations: [],
  escalations: [],
};

function ChiefDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(emptyData);
  const [teamWorkdays, setTeamWorkdays] = useState<TeamWorkdayRecord[]>([]);
  const [liveOrders, setLiveOrders] = useState<WorkOrderRecord[]>([]);
  const [liveInterventions, setLiveInterventions] = useState<InterventionRecord[]>([]);
  const [terminalFilter, setTerminalFilter] = useState("");
  const [period, setPeriod] = useState("Hoy");
  const today = businessDate(new Date());

  const refresh = useCallback(async () => {
    const [terminals, disks, incidents, reviews, orders, users, units, operations, escalations, interventions] = await Promise.all([
      fetchTerminalOptions(),
      fetchDisks(),
      fetchIncidents(),
      fetchReviews(),
      fetchWorkOrders(),
      fetchUsers(),
      fetchActiveUnits(),
      fetchDailyTechnicalOperations(),
      fetchSlaEscalations(100),
      fetchInterventions({ page: "0", size: "500" }),
    ]);
    setData({ terminals, disks, incidents, reviews, orders, interventions, users, units, operations, escalations });
  }, []);

  const { lastUpdatedAt, error, isRefreshing, retry } = useApiPolling(refresh);
  const dataReady = lastUpdatedAt !== null;
  const refreshTeam = useCallback(async () => {
    const [team, orders, interventions] = await Promise.all([
      fetchTeamWorkday(),
      fetchWorkOrders(),
      fetchInterventions({ estado: "En proceso", page: "0", size: "500" }),
    ]);
    setTeamWorkdays(team);
    setLiveOrders(orders);
    setLiveInterventions(interventions);
  }, []);
  const { error: teamError, isRefreshing: refreshingTeam, lastUpdatedAt: teamUpdatedAt, retry: retryTeam } =
    useApiPolling(refreshTeam, { intervalMs: 30_000 });

  const fromDate = useMemo(() => {
    const date = new Date();
    if (period === "Ayer") date.setDate(date.getDate() - 1);
    if (period === "Semana") date.setDate(date.getDate() - 7);
    if (period === "Mes") date.setMonth(date.getMonth() - 1);
    return businessDate(date);
  }, [period]);

  const visibleTerminals = data.terminals.filter((terminal) =>
    terminal.activo && (!terminalFilter || terminal.id === terminalFilter));
  const visibleDisks = data.disks.filter((disk) =>
    (!terminalFilter || disk.terminal === data.terminals.find((terminal) => terminal.id === terminalFilter)?.nombre));
  const todayReviews = data.reviews.filter((review) =>
    (period === "Hoy" ? review.fecha === today : review.fecha >= fromDate)
    && (!terminalFilter || data.disks.find((disk) => disk.id === review.discoId)?.terminal
      === data.terminals.find((terminal) => terminal.id === terminalFilter)?.nombre));
  const openIncidents = data.incidents.filter((incident) => incident.estado !== "Solucionado");
  const openOrders = data.orders.filter((order) => order.estado !== "Finalizada");
  const overdueReviews = visibleDisks.filter((disk) =>
    disk.proximaRevision && disk.proximaRevision < today && disk.estado !== "Retirado");

  const terminalRows = visibleTerminals.map((terminal) => {
    const terminalDisks = data.disks.filter((disk) => disk.terminal === terminal.nombre);
    const terminalUnits = data.units.filter((unit) => unit.terminalNombre === terminal.nombre);
    const terminalUsers = data.users.filter((item) => item.terminalNombre === terminal.nombre);
    const terminalIncidents = openIncidents.filter((incident) =>
      terminalDisks.some((disk) => disk.id === incident.discoId));
    const terminalReviews = data.reviews.filter((review) =>
      terminalDisks.some((disk) => disk.id === review.discoId)
      && (period === "Hoy" ? review.fecha === today : review.fecha >= fromDate));
    const terminalOrders = openOrders.filter((order) => order.terminal === terminal.nombre);
    const overdue = terminalDisks.filter((disk) =>
      disk.proximaRevision && disk.proximaRevision < today && disk.estado !== "Retirado").length;
    const attention = terminalIncidents.length + overdue + terminalOrders.filter((order) =>
      order.vencimiento && order.vencimiento < today).length;
    return {
      terminal,
      disks: terminalDisks.length,
      units: terminalUnits.length,
      users: terminalUsers.filter((item) => item.activo).length,
      reviews: terminalReviews.length,
      incidents: terminalIncidents.length,
      orders: terminalOrders.length,
      overdue,
      attention,
    };
  }).sort((first, second) =>
    second.attention - first.attention || first.terminal.nombre.localeCompare(second.terminal.nombre, "es-MX"));

  const personnel = teamWorkdays
    .filter((item) => !terminalFilter || item.terminal === data.terminals.find((terminal) => terminal.id === terminalFilter)?.nombre)
    .sort((first, second) => first.nombre.localeCompare(second.nombre, "es-MX"));

  const recentActivity = [
    ...data.reviews.map((review) => ({
      id: `review-${review.id}`,
      date: review.fecha,
      type: "Revisión",
      title: `${review.responsable} · ${review.resultado}`,
      terminal: data.disks.find((disk) => disk.id === review.discoId)?.terminal ?? "Sin terminal",
    })),
    ...data.operations.map((operation) => ({
      id: `operation-${operation.id}`,
      date: operation.fecha,
      type: "Operación diaria",
      title: `${operation.unidadClave}: ${operation.discoBajaClave} → ${operation.discoSubeClave}`,
      terminal: operation.unidadClave ? data.units.find((unit) => unit.id === operation.unidadId)?.terminalNombre ?? "Sin terminal" : "Sin terminal",
    })),
    ...data.interventions.map((intervention) => ({
      id: `intervention-${intervention.id}`,
      date: intervention.fechaInicio,
      type: "Intervención",
      title: `${intervention.tecnico} · ${intervention.actividad} · ${intervention.estado}`,
      terminal: intervention.terminalNombre ?? "Sin terminal",
    })),
    ...data.incidents.map((incident) => ({
      id: `incident-${incident.id}`,
      date: incident.fecha,
      type: "Incidencia",
      title: `${incident.tipo} · ${incident.estado}`,
      terminal: data.disks.find((disk) => disk.id === incident.discoId)?.terminal ?? "Sin terminal",
    })),
  ].filter((item) =>
    (period === "Hoy" ? item.date.slice(0, 10) === today : item.date.slice(0, 10) >= fromDate)
    && (!terminalFilter || item.terminal === data.terminals.find((terminal) => terminal.id === terminalFilter)?.nombre))
    .sort((first, second) => second.date.localeCompare(first.date))
    .slice(0, 8);

  const priorityAlerts = [
    ...openIncidents.map((incident) => {
      const disk = data.disks.find((item) => item.id === incident.discoId);
      return {
        id: `incident-${incident.id}`,
        severity: incident.prioridad === "Critica" ? "Crítica" : "Incidencia",
        title: incident.tipo,
        detail: `${disk?.terminal ?? "Sin terminal"} · ${incident.responsable}`,
        to: "/incidencias",
      };
    }),
    ...overdueReviews.map((disk) => ({
      id: `review-${disk.id}`,
      severity: "Revisión vencida",
      title: disk.clave,
      detail: `${disk.terminal} · ${disk.proximaRevision}`,
      to: `/revisiones/nueva?disk=${disk.id}`,
    })),
    ...data.escalations
      .filter((item) => !terminalFilter || item.terminal === data.terminals.find((terminal) => terminal.id === terminalFilter)?.nombre)
      .map((item) => ({
        id: `sla-${item.id}`,
        severity: `SLA · ${item.fase}`,
        title: `${item.entidadTipo} ${item.entidadId}`,
        detail: `${item.terminal} · ${item.responsable} · ${item.fechaEscalamiento}`,
        to: item.entidadTipo === "INCIDENCIA" ? "/incidencias" : "/ordenes",
      })),
  ].slice(0, 8);

  return (
    <div className="mx-auto max-w-[1500px]">
      <header className="mb-6 rounded-[24px] bg-slate-950 px-5 py-6 text-white shadow-[0_20px_45px_rgba(15,35,56,.16)] sm:px-7">
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-sky-300">Jefe · Centro de mando departamental</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Operación de tus terminales</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">
          Supervisa situación, personal, infraestructura y excepciones dentro del alcance asignado.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <select
            aria-label="Terminal"
            className="input max-w-64 bg-white text-slate-900"
            value={terminalFilter}
            onChange={(event) => setTerminalFilter(event.target.value)}
          >
            <option value="">Todas mis terminales</option>
            {data.terminals.map((terminal) => <option key={terminal.id} value={terminal.id}>{terminal.nombre}</option>)}
          </select>
          {["Hoy", "Ayer", "Semana", "Mes"].map((item) =>
            <button
              key={item}
              type="button"
              aria-pressed={period === item}
              onClick={() => setPeriod(item)}
              className={`rounded-full border px-3 py-2 text-xs font-semibold ${period === item ? "border-sky-300 bg-sky-300/20 text-white" : "border-white/15 text-slate-300 hover:text-white"}`}
            >
              {item}
            </button>)}
        </div>
      </header>

      {error && (
        <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <span>{error}</span>
          <button type="button" onClick={retry} className="font-bold underline">Reintentar</button>
        </div>
      )}

      <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5" aria-label="Resumen ejecutivo">
        <ChiefKpi label="Terminales" value={visibleTerminals.length} detail="En el alcance actual" />
        <ChiefKpi label="Personal en jornada" value={personnel.filter((item) => item.enJornada).length} detail={`${personnel.filter((item) => item.cuentaActiva).length} cuentas habilitadas`} />
        <ChiefKpi label="Discos activos" value={visibleDisks.filter((disk) => disk.estado !== "Retirado").length} detail="En terminales visibles" />
        <ChiefKpi label="Revisiones" value={todayReviews.length} detail={`Periodo: ${period.toLocaleLowerCase("es-MX")}`} />
        <ChiefKpi label="Incidencias abiertas" value={openIncidents.length} detail="Requieren seguimiento" tone="red" />
      </section>

      <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-700">Drill-down por ubicación</p>
            <h2 className="mt-1 text-lg font-bold text-slate-950">Situación operativa por terminal</h2>
          </div>
          <Link to="/terminales" className="text-xs font-bold text-blue-700">Gestionar terminales →</Link>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {terminalRows.map((row) => (
            <article key={row.terminal.id} className={`rounded-2xl border p-4 ${row.attention ? "border-amber-300 bg-amber-50/60" : "border-slate-200 bg-slate-50"}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-950">{row.terminal.nombre}</p>
                  <p className={`mt-1 text-xs font-semibold ${row.attention ? "text-amber-800" : "text-emerald-700"}`}>
                    {row.attention ? "Atención requerida" : "Operación normal"}
                  </p>
                </div>
                <span className="rounded-full bg-white px-2 py-1 text-[10px] font-bold text-slate-600">{row.attention} alertas</span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <TerminalStat value={row.users} label="Personal" />
                <TerminalStat value={row.reviews} label="Revisiones" />
                <TerminalStat value={row.incidents + row.orders + row.overdue} label="Pendientes" />
              </div>
              <Link to={`/terminales/${row.terminal.id}`} className="mt-4 inline-block text-xs font-bold text-blue-700">
                Supervisar terminal →
              </Link>
            </article>
          ))}
          {!terminalRows.length && <p className="col-span-full py-8 text-center text-sm text-slate-500">No hay terminales visibles en el alcance actual.</p>}
        </div>
      </section>

      <div className="mb-5 grid gap-5 xl:grid-cols-[1.15fr_.85fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-700">Jornada y trabajo registrado</p>
              <h2 className="mt-1 text-lg font-bold text-slate-950">Equipo bajo supervisión</h2>
                  <p className="mt-1 text-xs text-slate-500">Jornada iniciada por cada persona y órdenes/intervenciones registradas; sin monitoreo de pantalla o teclado.</p>
            </div>
            <p className="text-xs text-slate-500">
              {teamUpdatedAt ? `Actualizado ${teamUpdatedAt.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}` : "Cargando estado del equipo…"}
              {refreshingTeam ? " · actualizando" : ""}
            </p>
          </div>
          {teamError && <div role="alert" className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            <span>{teamError}</span>
            <button type="button" onClick={retryTeam} className="font-bold underline">Reintentar</button>
          </div>}
          <div className="mt-4 divide-y divide-slate-100">
            {personnel.map((person) => {
              const personActivity = recentActivity.filter((item) =>
                item.title.toLocaleLowerCase("es-MX").includes(person.nombre.toLocaleLowerCase("es-MX")));
              const aliases = new Set([person.nombre, person.username]
                .map((value) => value.toLocaleLowerCase("es-MX").trim()));
              const activeOrder = liveOrders.find((order) =>
                order.estado === "En proceso"
                && aliases.has(order.responsable.toLocaleLowerCase("es-MX").trim()));
              const activeIntervention = liveInterventions.find((intervention) =>
                aliases.has(intervention.tecnico.toLocaleLowerCase("es-MX").trim()));
              const currentWork = [
                activeOrder ? `Orden: ${activeOrder.titulo}` : "",
                activeIntervention ? `Intervención: ${activeIntervention.actividad} · ${activeIntervention.unidadClave}` : "",
              ].filter(Boolean);
              const latestActivity = personActivity[0];
              return (
                <Link key={person.usuarioId} to="/usuarios" className="flex items-center gap-3 py-3">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-black ${person.enJornada ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>
                    {person.nombre.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-sm text-slate-900">{person.nombre}</strong>
                    <span className="text-xs text-slate-500">{person.rol} · {person.terminal ?? "Sin terminal"}</span>
                    <span className="mt-1 block truncate text-xs text-slate-600">
                      {currentWork.length ? currentWork.join(" · ") : latestActivity ? `${latestActivity.type}: ${latestActivity.title}` : "Sin actividad registrada recientemente"}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className={`block text-xs font-bold ${!person.cuentaActiva ? "text-red-700" : person.enJornada ? "text-emerald-700" : "text-slate-500"}`}>
                      {!person.cuentaActiva ? "Cuenta inactiva" : person.enJornada ? "En jornada" : "Fuera de jornada"}
                    </span>
                    <span className="mt-1 block text-xs text-slate-500">{formatWorkMinutes(person.minutosTrabajados)} hoy</span>
                    {personActivity.length > 0 && <span className="mt-1 block text-[10px] text-slate-400">{personActivity.length} eventos</span>}
                  </span>
                </Link>
              );
            })}
            {!personnel.length && <p className="py-8 text-center text-sm text-slate-500">No hay personal visible en el alcance actual.</p>}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-700">Infraestructura visible</p>
          <h2 className="mt-1 text-lg font-bold text-slate-950">Discos, unidades y operaciones</h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <InfrastructureStat value={visibleDisks.length} label="Discos" to="/discos" />
            <InfrastructureStat value={data.units.filter((unit) => !terminalFilter || unit.terminalNombre === data.terminals.find((terminal) => terminal.id === terminalFilter)?.nombre).length} label="Unidades" to="/unidades" />
            <InfrastructureStat value={data.operations.length} label="Operaciones registradas" to="/operacion-diaria" />
            <InfrastructureStat value={openOrders.length} label="Órdenes abiertas" to="/ordenes" />
          </div>
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.15fr_.85fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-700">Actividad departamental</p>
          <h2 className="mt-1 text-lg font-bold text-slate-950">Eventos registrados recientes</h2>
          <div className="mt-4 space-y-3">
            {recentActivity.map((item) =>
              <div key={item.id} className="flex gap-3 border-b border-slate-100 pb-3 last:border-0">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-sky-500" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{item.type} · {item.title}</p>
                  <p className="mt-1 text-xs text-slate-500">{item.terminal} · {item.date}</p>
                </div>
              </div>)}
            {!recentActivity.length && <p className="py-8 text-center text-sm text-slate-500">No hay actividad registrada en el periodo seleccionado.</p>}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-red-700">Excepciones prioritarias</p>
          <h2 className="mt-1 text-lg font-bold text-slate-950">Alertas que requieren seguimiento</h2>
          <div className="mt-4 space-y-2">
            {priorityAlerts.map((alert) =>
              <Link key={alert.id} to={alert.to} className="block rounded-xl border border-red-100 bg-red-50/60 p-3 hover:border-red-200">
                <p className="text-[10px] font-bold uppercase text-red-700">{alert.severity}</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{alert.title}</p>
                <p className="mt-1 text-xs text-slate-500">{alert.detail}</p>
              </Link>)}
            {!priorityAlerts.length && <p className="py-8 text-center text-sm text-slate-500">No hay alertas prioritarias visibles.</p>}
          </div>
        </section>
      </div>

      <p className="mt-5 text-right text-[10px] text-slate-400">
        {dataReady ? "Datos operativos actualizados " + (lastUpdatedAt?.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" }) ?? "") + (isRefreshing ? " · actualizando…" : "") : "Cargando datos del servidor…"}
        {user?.nombre ? ` · ${user.nombre}` : ""}
      </p>
    </div>
  );
}

function formatWorkMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours} h ${String(remainingMinutes).padStart(2, "0")} min`;
}

function businessDate(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function ChiefKpi({ label, value, detail, tone }: { label: string; value: number; detail: string; tone?: "red" }) {
  return (
    <article className={`rounded-2xl border p-4 shadow-sm ${tone === "red" ? "border-red-200 bg-red-50" : "border-slate-200 bg-white"}`}>
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{label}</p>
      <p className={`mt-2 text-3xl font-black ${tone === "red" ? "text-red-700" : "text-slate-950"}`}>{value}</p>
      <p className="mt-1 text-xs text-slate-500">{detail}</p>
    </article>
  );
}

function TerminalStat({ value, label }: { value: number; label: string }) {
  return <div className="rounded-xl bg-white p-2"><p className="text-lg font-black text-slate-950">{value}</p><p className="text-[10px] text-slate-500">{label}</p></div>;
}

function InfrastructureStat({ value, label, to }: { value: number; label: string; to: string }) {
  return <Link to={to} className="rounded-xl border border-slate-200 p-3 hover:border-blue-300 hover:bg-blue-50"><p className="text-2xl font-black text-slate-950">{value}</p><p className="mt-1 text-xs text-slate-500">{label}</p></Link>;
}

export default ChiefDashboard;
