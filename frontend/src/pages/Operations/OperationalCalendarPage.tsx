import { useEffect, useMemo, useState } from "react";
import { fetchProjects, fetchProjectTasks, fetchReviews, fetchWorkOrders } from "../../services/api";

interface CalendarEntry {
  id: string;
  date: string;
  title: string;
  detail: string;
  type: "Revisión" | "Tarea" | "Orden";
  terminal?: string;
}

export default function OperationalCalendarPage() {
  const [entries, setEntries] = useState<CalendarEntry[]>([]);
  const [typeFilter, setTypeFilter] = useState("Todos");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([fetchReviews(), fetchWorkOrders(), fetchProjects()])
      .then(async ([reviews, orders, projects]) => {
        const projectTasks = (await Promise.all(projects.map((project) => fetchProjectTasks(project.id)))).flat();
        if (!active) return;
        const reviewEntries: CalendarEntry[] = reviews
          .filter((review) => review.fecha)
          .map((review) => ({ id: `review-${review.id}`, date: review.fecha, title: `Revisión ${review.resultado}`, detail: `${review.responsable} · disco ${review.discoId}`, type: "Revisión" }));
        const taskEntries: CalendarEntry[] = projectTasks
          .filter((task) => task.fechaLimite)
          .map((task) => ({ id: `task-${task.id}`, date: task.fechaLimite!, title: task.titulo, detail: `${task.responsable} · ${task.estado}`, type: "Tarea" }));
        const orderEntries: CalendarEntry[] = orders
          .filter((order) => order.vencimiento)
          .map((order) => ({ id: `order-${order.id}`, date: order.vencimiento!, title: order.titulo, detail: `${order.responsable} · ${order.estado}`, terminal: order.terminal, type: "Orden" }));
        setEntries([...reviewEntries, ...taskEntries, ...orderEntries].sort((a, b) => a.date.localeCompare(b.date)));
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudo cargar el calendario.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const visibleEntries = useMemo(
    () => typeFilter === "Todos" ? entries : entries.filter((entry) => entry.type === typeFilter),
    [entries, typeFilter],
  );
  const grouped = useMemo(() => {
    const groups = new Map<string, CalendarEntry[]>();
    visibleEntries.forEach((entry) => groups.set(entry.date, [...(groups.get(entry.date) ?? []), entry]));
    return [...groups.entries()];
  }, [visibleEntries]);

  return (
    <div className="mx-auto max-w-[1500px]">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Planificación operativa</p><h1 className="mt-2 text-3xl font-bold text-slate-950">Calendario HDO</h1><p className="mt-2 text-sm text-slate-600">Revisiones, vencimientos de tareas y órdenes en una sola vista.</p></div>
        <select aria-label="Tipo de calendario" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className="input max-w-52">
          {["Todos", "Revisión", "Tarea", "Orden"].map((type) => <option key={type}>{type}</option>)}
        </select>
      </header>
      {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
      {loading ? <p className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Cargando calendario…</p> : (
        <div className="space-y-4">
          {grouped.map(([date, items]) =>
            <section key={date} className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-bold text-slate-950">{new Date(`${date}T12:00:00`).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h2>
              <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {items.map((item) =>
                  <article key={item.id} className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700">{item.type}</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">{item.title}</p>
                    <p className="mt-1 text-xs text-slate-500">{item.detail}{item.terminal ? ` · ${item.terminal}` : ""}</p>
                  </article>)}
              </div>
            </section>)}
          {!grouped.length && <p className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">No hay eventos en este filtro.</p>}
        </div>
      )}
    </div>
  );
}
