import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useApiPolling } from "../../hooks/useApiPolling";
import {
  fetchMyWorkday,
  fetchProjectTasks,
  fetchProjects,
  fetchWorkOrders,
  finishMyWorkday,
  startMyWorkday,
  type MyWorkdayResponse,
  type ProjectRecord,
  type ProjectTaskRecord,
} from "../../services/api";
import type { WorkOrderRecord } from "../../context/OperationsContext";

export default function MyJourneyPage() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [tasks, setTasks] = useState<ProjectTaskRecord[]>([]);
  const [orders, setOrders] = useState<WorkOrderRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState("Todas");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [workday, setWorkday] = useState<MyWorkdayResponse | null>(null);
  const [savingWorkday, setSavingWorkday] = useState(false);

  const refreshWorkday = useCallback(async () => {
    setWorkday(await fetchMyWorkday());
  }, []);
  const { error: workdayError, isRefreshing: refreshingWorkday, retry: retryWorkday } = useApiPolling(
    refreshWorkday,
    { intervalMs: 60_000 },
  );

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [loadedProjects, loadedOrders] = await Promise.all([fetchProjects(), fetchWorkOrders()]);
        const loadedTasks = (await Promise.all(loadedProjects.map((project) => fetchProjectTasks(project.id))))
          .flat();
        if (!active) return;
        setProjects(loadedProjects);
        setTasks(loadedTasks);
        setOrders(loadedOrders);
        setError("");
      } catch (loadError: unknown) {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudo cargar tu jornada.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  const identityAliases = useMemo(() => {
    const values = [user?.username, user?.nombre].filter((value): value is string => Boolean(value));
    return new Set(values.map((value) => value.toLocaleLowerCase("es-MX").trim()));
  }, [user?.nombre, user?.username]);

  const myTasks = useMemo(() => tasks.filter((task) => {
    const responsible = task.responsable.toLocaleLowerCase("es-MX").trim();
    return identityAliases.has(responsible)
      || [...identityAliases].some((alias) => responsible.includes(alias));
  }), [identityAliases, tasks]);

  const myOrders = useMemo(() => orders.filter((order) =>
    identityAliases.has(order.responsable.toLocaleLowerCase("es-MX").trim())
  ), [identityAliases, orders]);

  const today = new Date();
  const todayDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const visibleTasks = statusFilter === "Todas" ? myTasks : statusFilter === "Vencidas"
    ? myTasks.filter((task) => task.estado !== "Finalizada" && task.fechaLimite && task.fechaLimite < todayDate)
    : myTasks.filter((task) => task.estado === statusFilter);
  const pendingTasks = myTasks.filter((task) => task.estado !== "Finalizada");
  const completedTasks = myTasks.filter((task) => task.estado === "Finalizada");
  const overdueTasks = pendingTasks.filter((task) => task.fechaLimite && task.fechaLimite < todayDate);
  const openOrders = myOrders.filter((order) => order.estado !== "Finalizada");
  const overdueOrders = openOrders.filter((order) => order.vencimiento && order.vencimiento < todayDate);
  const blockedCount = myTasks.filter((task) => task.estado === "Bloqueada").length
    + openOrders.filter((order) => order.estado === "Bloqueada").length;
  const overdueCount = overdueTasks.length + overdueOrders.length;

  async function toggleWorkday() {
    setSavingWorkday(true);
    setError("");
    try {
      setWorkday(workday?.enJornada ? await finishMyWorkday() : await startMyWorkday());
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "No se pudo actualizar tu jornada.");
    } finally {
      setSavingWorkday(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1500px]">
      <header className="mb-5 rounded-[24px] bg-slate-950 px-5 py-6 text-white">
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-sky-300">Mi jornada</p>
        <h1 className="mt-2 text-3xl font-bold">Qué tienes pendiente hoy</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">
          Tareas asignadas y órdenes vinculadas a tu cuenta. Los datos se toman de proyectos y órdenes existentes.
        </p>
      </header>

      {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
      {workdayError && <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        <span>{workdayError}</span>
        <button type="button" onClick={retryWorkday} className="font-bold underline">Reintentar</button>
      </div>}

      <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-label="Registro de jornada">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-700">Control de jornada · Hoy</p>
            <h2 className="mt-1 text-lg font-bold text-slate-950">
              {workday?.enJornada ? "Tu jornada está en curso" : "Registra el inicio de tu jornada"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {workday?.inicioActual
                ? `Inicio ${new Date(workday.inicioActual).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}`
                : "El tiempo se calcula desde tus registros de inicio y fin; no desde el tiempo conectado."}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Horas registradas</p>
              <p className="text-xl font-black text-slate-950">{formatWorkMinutes(workday?.minutosTrabajados ?? 0)}</p>
            </div>
            <button
              type="button"
              onClick={() => void toggleWorkday()}
              disabled={savingWorkday || Boolean(workdayError) || !workday}
              className={`min-h-11 rounded-xl px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${workday?.enJornada ? "bg-amber-700 hover:bg-amber-800" : "bg-emerald-700 hover:bg-emerald-800"}`}
            >
              {savingWorkday ? "Guardando…" : workday?.enJornada ? "Finalizar jornada" : "Iniciar jornada"}
            </button>
          </div>
        </div>
        {workday?.registros.length ? <ul className="mt-4 flex flex-wrap gap-2">
          {workday.registros.map((record) => <li key={record.id} className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            {new Date(record.inicio).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}
            {" – "}
            {record.fin
              ? new Date(record.fin).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })
              : "En curso"}
            {" · "}
            {formatWorkMinutes(record.minutos)}
          </li>)}
        </ul> : null}
        <p className="mt-3 text-right text-[10px] text-slate-400">
          {refreshingWorkday ? "Actualizando…" : "Las horas se actualizan automáticamente cada minuto."}
        </p>
      </section>

      {!loading && (overdueCount > 0 || blockedCount > 0) && <section role="status" className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        <strong>Atención de jornada:</strong>
        {overdueCount > 0 && <span>{overdueCount} trabajo(s) vencido(s).</span>}
        {blockedCount > 0 && <span>{blockedCount} trabajo(s) bloqueado(s).</span>}
      </section>}

      <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5" aria-label="Resumen de jornada">
        <JourneyKpi label="Tareas asignadas" value={myTasks.length} />
        <JourneyKpi label="Trabajo abierto" value={pendingTasks.length + openOrders.length} tone="amber" />
        <JourneyKpi label="Vencidas" value={overdueCount} tone="red" />
        <JourneyKpi label="Bloqueadas" value={blockedCount} tone="amber" />
        <JourneyKpi label="Tareas finalizadas" value={completedTasks.length} tone="green" />
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.25fr_.75fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-700">Mis tareas</p>
              <h2 className="mt-1 text-lg font-bold text-slate-950">Jornada asignada</h2>
            </div>
            <select aria-label="Estado de tareas" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="input max-w-52">
              {["Todas", "Pendiente", "En proceso", "Bloqueada", "Vencidas", "Finalizada"].map((status) => <option key={status}>{status}</option>)}
            </select>
          </div>
          {loading ? <p className="py-10 text-center text-sm text-slate-500">Cargando tu jornada…</p> : (
            <div className="mt-4 space-y-3">
              {visibleTasks.map((task) => {
                const project = projects.find((item) => item.id === task.proyectoId);
                return (
                  <article key={task.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-950">{task.titulo}</p>
                        <p className="mt-1 text-xs text-slate-500">{project?.nombre ?? "Proyecto"} · {task.responsable}</p>
                      </div>
                      <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${task.estado === "Finalizada" ? "bg-emerald-100 text-emerald-800" : task.estado === "Bloqueada" ? "bg-amber-100 text-amber-800" : "bg-blue-100 text-blue-800"}`}>{task.estado}</span>
                    </div>
                    {task.descripcion && <p className="mt-3 text-xs leading-5 text-slate-600">{task.descripcion}</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                      <span className="text-slate-500">Prioridad: <strong>{task.prioridad}</strong></span>
                      <span className={overdueTasks.some((item) => item.id === task.id) ? "font-bold text-red-700" : "text-slate-500"}>Límite: {task.fechaLimite || "Sin fecha"}</span>
                      {task.ordenTrabajoId && <Link to="/ordenes" className="font-bold text-blue-700">Abrir orden #{task.ordenTrabajoId} →</Link>}
                    </div>
                  </article>
                );
              })}
              {!visibleTasks.length && <p className="py-10 text-center text-sm text-slate-500">No tienes tareas que coincidan con este filtro.</p>}
            </div>
          )}
        </section>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-700">Órdenes vinculadas</p>
            <h2 className="mt-1 text-lg font-bold text-slate-950">Trabajo operativo</h2>
            <div className="mt-4 space-y-2">
              {openOrders.slice(0, 8).map((order) => {
                const isOverdue = Boolean(order.vencimiento && order.vencimiento < todayDate);
                return <Link key={order.id} to={`/ordenes?orden=${encodeURIComponent(order.id)}`} className="block min-h-14 rounded-xl border border-slate-200 p-3 hover:border-blue-300">
                  <p className="text-sm font-semibold text-slate-900">{order.titulo}</p>
                  <p className={`mt-1 text-xs ${isOverdue || order.estado === "Bloqueada" ? "font-semibold text-red-700" : "text-slate-500"}`}>{order.estado} · {order.terminal} · Vence {order.vencimiento || "sin fecha"}</p>
                </Link>;
              })}
              {!openOrders.length && <p className="py-8 text-center text-sm text-slate-500">No hay órdenes abiertas asignadas.</p>}
            </div>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-700">Accesos rápidos</p>
            <p className="mt-1 text-xs text-slate-500">Empieza por el activo y continúa en el flujo correspondiente.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
              <Link className="min-h-12 rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white" to="/captura-rapida">Escanear disco o bandeja</Link>
              <Link className="min-h-12 rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold text-slate-800" to="/revisiones/nueva">Registrar revisión</Link>
              <Link className="min-h-12 rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold text-slate-800" to="/operacion-diaria">Registrar cambio D1/D2</Link>
              <Link className="min-h-12 rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold text-slate-800" to="/incidencias?new=1">Reportar incidencia</Link>
              <Link className="min-h-12 rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold text-slate-800" to="/movimientos?new=1">Registrar movimiento</Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

function formatWorkMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours} h ${String(remainingMinutes).padStart(2, "0")} min`;
}

function JourneyKpi({ label, value, tone }: { label: string; value: number; tone?: "red" | "amber" | "green" }) {
  const toneClasses = tone === "red"
    ? "border-red-200 bg-red-50 text-red-700"
    : tone === "amber"
      ? "border-amber-200 bg-amber-50 text-amber-700"
      : tone === "green"
        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
        : "border-slate-200 bg-white text-slate-950";
  return <article className={`rounded-2xl border p-4 shadow-sm ${toneClasses}`}><p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{label}</p><p className="mt-2 text-3xl font-black">{value}</p></article>;
}
