import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  fetchProjectTasks,
  fetchProjects,
  fetchWorkOrders,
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

  const visibleTasks = statusFilter === "Todas" ? myTasks : myTasks.filter((task) => task.estado === statusFilter);
  const pendingTasks = myTasks.filter((task) => task.estado !== "Finalizada");
  const completedTasks = myTasks.filter((task) => task.estado === "Finalizada");
  const overdueTasks = pendingTasks.filter((task) => task.fechaLimite && task.fechaLimite < new Date().toISOString().slice(0, 10));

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

      <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumen de jornada">
        <JourneyKpi label="Asignadas" value={myTasks.length} />
        <JourneyKpi label="Pendientes" value={pendingTasks.length} tone="amber" />
        <JourneyKpi label="Vencidas" value={overdueTasks.length} tone="red" />
        <JourneyKpi label="Finalizadas" value={completedTasks.length} tone="green" />
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.25fr_.75fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-700">Mis tareas</p>
              <h2 className="mt-1 text-lg font-bold text-slate-950">Jornada asignada</h2>
            </div>
            <select aria-label="Estado de tareas" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="input max-w-52">
              {["Todas", "Pendiente", "En proceso", "Bloqueada", "Finalizada"].map((status) => <option key={status}>{status}</option>)}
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
              {myOrders.filter((order) => order.estado !== "Finalizada").slice(0, 8).map((order) =>
                <Link key={order.id} to="/ordenes" className="block rounded-xl border border-slate-200 p-3 hover:border-blue-300">
                  <p className="text-sm font-semibold text-slate-900">{order.titulo}</p>
                  <p className="mt-1 text-xs text-slate-500">{order.estado} · {order.terminal}</p>
                </Link>)}
              {!myOrders.filter((order) => order.estado !== "Finalizada").length && <p className="py-8 text-center text-sm text-slate-500">No hay órdenes abiertas asignadas.</p>}
            </div>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-700">Accesos rápidos</p>
            <p className="mt-1 text-xs text-slate-500">Empieza por el activo y continúa en el flujo correspondiente.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
              <Link className="rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white" to="/captura-rapida">Escanear disco o bandeja</Link>
              <Link className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold text-slate-800" to="/revisiones/nueva">Registrar revisión</Link>
              <Link className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold text-slate-800" to="/operacion-diaria">Registrar cambio D1/D2</Link>
              <Link className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold text-slate-800" to="/incidencias?new=1">Reportar incidencia</Link>
              <Link className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold text-slate-800" to="/movimientos?new=1">Registrar movimiento</Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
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
