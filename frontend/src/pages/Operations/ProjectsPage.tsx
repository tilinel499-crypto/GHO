import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useAuth } from "../../context/AuthContext";
import type { IncidentPriority, WorkOrderRecord } from "../../context/OperationsContext";
import {
  createProject,
  createProjectTask,
  fetchProjectTasks,
  fetchProjects,
  fetchTerminalOptions,
  fetchWorkOrders,
  updateProjectState,
  updateProjectTask,
  updateProjectTaskDependencies,
  type ProjectRecord,
  type ProjectTaskRecord,
  type TerminalOption,
} from "../../services/api";

const taskStates: ProjectTaskRecord["estado"][] = ["Pendiente", "En proceso", "Bloqueada", "Finalizada"];
const priorities: IncidentPriority[] = ["Baja", "Media", "Alta", "Critica"];
const projectStates: ProjectRecord["estado"][] = ["Planeacion", "Activo", "Pausado", "Finalizado"];
const lanes: { state: ProjectTaskRecord["estado"]; label: string; tone: string }[] = [
  { state: "Pendiente", label: "Pendiente", tone: "border-slate-300 bg-slate-50" },
  { state: "En proceso", label: "En proceso", tone: "border-blue-300 bg-blue-50" },
  { state: "Bloqueada", label: "Bloqueada", tone: "border-amber-300 bg-amber-50" },
  { state: "Finalizada", label: "Finalizada", tone: "border-emerald-300 bg-emerald-50" },
];

function isPriority(value: string): value is IncidentPriority {
  return priorities.includes(value as IncidentPriority);
}

function ProjectsPage() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [tasks, setTasks] = useState<ProjectTaskRecord[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrderRecord[]>([]);
  const [terminals, setTerminals] = useState<TerminalOption[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([fetchProjects(), fetchWorkOrders(), fetchTerminalOptions()])
      .then(([loadedProjects, loadedOrders, loadedTerminals]) => {
        if (!active) return;
        setProjects(loadedProjects);
        setWorkOrders(loadedOrders);
        setTerminals(loadedTerminals);
        setSelectedProjectId(loadedProjects[0]?.id ?? null);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los proyectos.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (selectedProjectId === null) {
      setTasks([]);
      return;
    }
    let active = true;
    setTasksLoading(true);
    fetchProjectTasks(selectedProjectId)
      .then((loadedTasks) => { if (active) setTasks(loadedTasks); })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar las tareas.");
      })
      .finally(() => { if (active) setTasksLoading(false); });
    return () => { active = false; };
  }, [selectedProjectId]);

  const selectedProject = projects.find((project) => project.id === selectedProjectId) ?? null;
  const canManage = Boolean(user && user.rol !== "Consulta");
  const linkedOrderIds = useMemo(() => new Set(tasks.map((task) => task.ordenTrabajoId).filter((id): id is number => id !== null && id !== undefined)), [tasks]);
  const availableOrders = workOrders.filter((order) => !linkedOrderIds.has(Number(order.id)));
  const taskMap = useMemo(() => new Map(tasks.map((task) => [task.id, task])), [tasks]);

  async function reloadProjects(preferredId?: number) {
    const loadedProjects = await fetchProjects();
    setProjects(loadedProjects);
    const nextId = preferredId ?? selectedProjectId;
    setSelectedProjectId(nextId && loadedProjects.some((project) => project.id === nextId)
      ? nextId
      : loadedProjects[0]?.id ?? null);
  }

  async function submitProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const created = await createProject({
        nombre: String(form.get("nombre") ?? ""),
        objetivo: String(form.get("objetivo") ?? ""),
        responsable: String(form.get("responsable") ?? ""),
        fechaInicio: String(form.get("fechaInicio") ?? "") || undefined,
        fechaLimite: String(form.get("fechaLimite") ?? "") || undefined,
        terminalId: form.get("terminalId") ? Number(form.get("terminalId")) : user?.terminalId ?? undefined,
      });
      formElement.reset();
      await reloadProjects(created.id);
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo crear el proyecto.");
    } finally {
      setSaving(false);
    }
  }

  async function submitTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProject) return;
    setSaving(true);
    setError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const priority = String(form.get("prioridad") ?? "Media");
    const orderId = String(form.get("ordenTrabajoId") ?? "");
    const parentId = String(form.get("tareaPadreId") ?? "");
    const dependencies = form.getAll("dependencias").map(Number).filter(Number.isFinite);
    try {
      await createProjectTask(selectedProject.id, {
        titulo: String(form.get("titulo") ?? ""),
        descripcion: String(form.get("descripcion") ?? ""),
        responsable: String(form.get("responsable") ?? ""),
        prioridad: isPriority(priority) ? priority : "Media",
        fechaLimite: String(form.get("fechaLimite") ?? "") || undefined,
        tareaPadreId: parentId ? Number(parentId) : undefined,
        ordenTrabajoId: orderId ? Number(orderId) : undefined,
        dependencias: dependencies,
      });
      formElement.reset();
      setTasks(await fetchProjectTasks(selectedProject.id));
      await reloadProjects(selectedProject.id);
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo crear la tarea.");
    } finally {
      setSaving(false);
    }
  }

  async function changeProjectStatus(nextStatus: ProjectRecord["estado"]) {
    if (!selectedProject) return;
    setError("");
    try {
      const updated = await updateProjectState(selectedProject.id, nextStatus);
      setProjects((current) => current.map((project) => project.id === updated.id ? updated : project));
    } catch (updateError: unknown) {
      setError(updateError instanceof Error ? updateError.message : "No se pudo cambiar el estado del proyecto.");
    }
  }

  async function saveTask(event: FormEvent<HTMLFormElement>, task: ProjectTaskRecord) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const priority = String(form.get("prioridad") ?? task.prioridad);
    const nextState = String(form.get("estado") ?? task.estado);
    const orderId = String(form.get("ordenTrabajoId") ?? "");
    setSaving(true);
    setError("");
    try {
      await updateProjectTask(task.id, {
        titulo: String(form.get("titulo") ?? task.titulo),
        descripcion: String(form.get("descripcion") ?? ""),
        responsable: String(form.get("responsable") ?? task.responsable),
        prioridad: isPriority(priority) ? priority : task.prioridad,
        estado: taskStates.includes(nextState as ProjectTaskRecord["estado"]) ? nextState as ProjectTaskRecord["estado"] : task.estado,
        fechaLimite: String(form.get("fechaLimite") ?? "") || undefined,
        ordenTrabajoId: orderId ? Number(orderId) : undefined,
      });
      if (selectedProjectId !== null) {
        setTasks(await fetchProjectTasks(selectedProjectId));
        await reloadProjects(selectedProjectId);
      }
    } catch (updateError: unknown) {
      setError(updateError instanceof Error ? updateError.message : "No se pudo actualizar la tarea.");
    } finally {
      setSaving(false);
    }
  }

  async function moveTask(task: ProjectTaskRecord, estado: ProjectTaskRecord["estado"]) {
    setError("");
    try {
      await updateProjectTask(task.id, {
        titulo: task.titulo,
        descripcion: task.descripcion ?? "",
        responsable: task.responsable,
        prioridad: task.prioridad,
        estado,
        fechaLimite: task.fechaLimite ?? undefined,
        ordenTrabajoId: task.ordenTrabajoId ?? undefined,
      });
      if (selectedProjectId !== null) {
        setTasks(await fetchProjectTasks(selectedProjectId));
        await reloadProjects(selectedProjectId);
      }
    } catch (moveError: unknown) {
      setError(moveError instanceof Error ? moveError.message : "No se pudo mover la tarea.");
    }
  }

  async function saveDependencies(event: FormEvent<HTMLFormElement>, task: ProjectTaskRecord) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    try {
      await updateProjectTaskDependencies(task.id, form.getAll("dependencias").map(Number).filter(Number.isFinite));
      if (selectedProjectId !== null) setTasks(await fetchProjectTasks(selectedProjectId));
    } catch (updateError: unknown) {
      setError(updateError instanceof Error ? updateError.message : "No se pudieron actualizar las dependencias.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="space-y-5 p-4 md:p-7">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Planeación operativa</p>
        <h1 className="mt-1 text-2xl font-black text-slate-950">Proyectos y tareas</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">Organiza iniciativas, responsables, fechas y órdenes de trabajo en un tablero Kanban compartido.</p>
      </header>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}

      <div className="grid items-start gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="space-y-4">
          {canManage && <form onSubmit={submitProject} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="font-bold text-slate-900">Nuevo proyecto</h2>
            <label className="block text-xs font-semibold text-slate-700">Nombre
              <input name="nombre" required maxLength={180} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Renovación de discos" />
            </label>
            <label className="block text-xs font-semibold text-slate-700">Objetivo
              <textarea name="objetivo" maxLength={3000} className="mt-1 min-h-16 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <label className="block text-xs font-semibold text-slate-700">Responsable
              <input name="responsable" required maxLength={100} defaultValue={user?.username ?? ""} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </label>
            <label className="block text-xs font-semibold text-slate-700">Terminal
              <select name="terminalId" required defaultValue={user?.terminalId ? String(user.terminalId) : ""} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="" disabled>Selecciona una terminal</option>
                {terminals.map((terminal) => <option key={terminal.id} value={terminal.id}>{terminal.nombre}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs font-semibold text-slate-700">Inicio<input name="fechaInicio" type="date" className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-xs" /></label>
              <label className="text-xs font-semibold text-slate-700">Fecha límite<input name="fechaLimite" type="date" className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-xs" /></label>
            </div>
            <button disabled={saving} className="w-full rounded-lg bg-blue-700 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">{saving ? "Guardando…" : "Crear proyecto"}</button>
          </form>}

          <section className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <h2 className="px-2 py-1 text-xs font-bold uppercase tracking-wide text-slate-500">Proyectos</h2>
            {loading ? <p className="p-3 text-sm text-slate-500">Cargando…</p>
              : projects.length === 0 ? <p className="p-3 text-sm text-slate-500">Aún no hay proyectos.</p>
                : <div className="mt-2 space-y-1">
                  {projects.map((project) => <button key={project.id} type="button" onClick={() => setSelectedProjectId(project.id)}
                    className={`w-full rounded-xl p-3 text-left ${selectedProjectId === project.id ? "bg-blue-50 ring-1 ring-blue-200" : "hover:bg-slate-50"}`}>
                    <span className="block font-bold text-slate-900">{project.nombre}</span>
                    <span className="mt-1 block text-xs text-slate-500">{project.tareasFinalizadas}/{project.totalTareas} tareas · {project.estado}</span>
                  </button>)}
                </div>}
          </section>
        </aside>

        <section className="min-w-0 space-y-4">
          {selectedProject ? <>
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <h2 className="text-xl font-black text-slate-950">{selectedProject.nombre}</h2>
                <p className="mt-1 text-sm text-slate-600">{selectedProject.objetivo || "Sin objetivo registrado."}</p>
                <p className="mt-2 text-xs text-slate-500">Responsable: {selectedProject.responsable} · {selectedProject.fechaInicio || "Sin inicio"} — {selectedProject.fechaLimite || "Sin fecha límite"}</p>
              </div>
              {canManage && <select aria-label="Estado del proyecto" value={selectedProject.estado} onChange={(event) => void changeProjectStatus(event.target.value as ProjectRecord["estado"])}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">
                {projectStates.map((state) => <option key={state} value={state}>{state}</option>)}
              </select>}
            </div>

            {canManage && selectedProject.estado !== "Finalizado" && <form onSubmit={submitTask} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-2 xl:grid-cols-4">
              <h3 className="text-sm font-bold text-slate-900 md:col-span-2 xl:col-span-4">Agregar tarea o subtarea</h3>
              <input name="titulo" required maxLength={180} placeholder="Título de tarea" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <input name="responsable" required maxLength={100} placeholder="Responsable" defaultValue={user?.username ?? ""} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <select name="prioridad" defaultValue="Media" className="rounded-lg border border-slate-300 px-3 py-2 text-sm">{priorities.map((priority) => <option key={priority}>{priority}</option>)}</select>
              <input name="fechaLimite" type="date" aria-label="Fecha límite de la tarea" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <textarea name="descripcion" maxLength={3000} placeholder="Descripción e instrucciones" className="min-h-16 rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2" />
              <select name="tareaPadreId" defaultValue="" className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Tarea principal</option>
                {tasks.map((task) => <option key={task.id} value={task.id}>Subtarea de: {task.titulo}</option>)}
              </select>
              <select name="ordenTrabajoId" defaultValue="" className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                <option value="">Sin orden vinculada</option>
                {availableOrders.map((order) => <option key={order.id} value={order.id}>#{order.id} · {order.titulo}</option>)}
              </select>
              <select name="dependencias" multiple aria-label="Tareas prerrequisito" className="min-h-20 rounded-lg border border-slate-300 px-3 py-2 text-sm md:col-span-2">
                {tasks.map((task) => <option key={task.id} value={task.id}>Requiere primero: {task.titulo}</option>)}
              </select>
              <button disabled={saving} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Agregar tarea</button>
            </form>}

            {tasksLoading ? <p className="rounded-xl bg-white p-8 text-center text-sm text-slate-500">Cargando tablero…</p>
              : <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-4">
                {lanes.map((lane) => <section key={lane.state} className={`min-h-52 rounded-2xl border p-3 ${lane.tone}`}>
                  <h3 className="mb-3 flex items-center justify-between text-sm font-bold text-slate-800">{lane.label}<span className="rounded-full bg-white/80 px-2 py-0.5 text-xs">{tasks.filter((task) => task.estado === lane.state).length}</span></h3>
                  <div className="space-y-3">
                    {tasks.filter((task) => task.estado === lane.state).map((task) => {
                      const subtasks = tasks.filter((candidate) => candidate.tareaPadreId === task.id);
                      const linkedOrder = task.ordenTrabajoId ? workOrders.find((order) => Number(order.id) === task.ordenTrabajoId) : undefined;
                      const blockedBy = task.dependencias.map((id) => taskMap.get(id)).filter((dependency): dependency is ProjectTaskRecord => dependency !== undefined && dependency.estado !== "Finalizada");
                      return <article key={task.id} className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-bold text-slate-900">{task.titulo}</h4>
                          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold">{task.prioridad}</span>
                        </div>
                        {task.descripcion && <p className="text-xs text-slate-600">{task.descripcion}</p>}
                        <p className="text-xs text-slate-500">{task.responsable} · Límite: {task.fechaLimite || "Sin fecha"}</p>
                        {task.tareaPadreId && <p className="text-[11px] text-slate-500">↳ Subtarea de {taskMap.get(task.tareaPadreId)?.titulo ?? `tarea ${task.tareaPadreId}`}</p>}
                        {subtasks.length > 0 && <p className="text-[11px] text-slate-500">{subtasks.filter((subtask) => subtask.estado === "Finalizada").length}/{subtasks.length} subtareas completadas</p>}
                        {task.dependencias.length > 0 && <p className={`text-[11px] ${blockedBy.length ? "text-amber-700" : "text-emerald-700"}`}>{blockedBy.length ? `Esperando: ${blockedBy.map((dependency) => dependency.titulo).join(", ")}` : `${task.dependencias.length} prerrequisito(s) completado(s)`}</p>}
                        {linkedOrder && <p className="rounded-lg bg-blue-50 p-2 text-[11px] text-blue-800">Orden #{linkedOrder.id} · {linkedOrder.estado} · {linkedOrder.titulo}</p>}
                        {canManage && selectedProject.estado !== "Finalizado" && <select aria-label={`Mover ${task.titulo}`} value={task.estado}
                          onChange={(event) => void moveTask(task, event.target.value as ProjectTaskRecord["estado"])}
                          className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-semibold text-slate-700">
                          {taskStates.map((state) => <option key={state} value={state}>{state}</option>)}
                        </select>}
                        {canManage && <details className="border-t border-slate-100 pt-2">
                          <summary className="cursor-pointer text-xs font-semibold text-blue-700">Editar tarea y dependencias</summary>
                          <form onSubmit={(event) => void saveTask(event, task)} className="mt-2 space-y-2">
                            <input name="titulo" required maxLength={180} defaultValue={task.titulo} aria-label="Título" className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                            <textarea name="descripcion" maxLength={3000} defaultValue={task.descripcion ?? ""} aria-label="Descripción" className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                            <input name="responsable" required maxLength={100} defaultValue={task.responsable} aria-label="Responsable" className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                            <div className="grid grid-cols-2 gap-2">
                              <select name="estado" defaultValue={task.estado} aria-label="Estado" className="rounded border border-slate-300 px-2 py-1.5 text-xs">{taskStates.map((state) => <option key={state}>{state}</option>)}</select>
                              <select name="prioridad" defaultValue={task.prioridad} aria-label="Prioridad" className="rounded border border-slate-300 px-2 py-1.5 text-xs">{priorities.map((priority) => <option key={priority}>{priority}</option>)}</select>
                            </div>
                            <input name="fechaLimite" type="date" defaultValue={task.fechaLimite ?? ""} aria-label="Fecha límite" className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                            <select name="ordenTrabajoId" defaultValue={task.ordenTrabajoId ?? ""} aria-label="Orden vinculada" className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                              <option value="">Sin orden vinculada</option>
                              {linkedOrder && <option value={linkedOrder.id}>#{linkedOrder.id} · {linkedOrder.titulo}</option>}
                              {availableOrders.map((order) => <option key={order.id} value={order.id}>#{order.id} · {order.titulo}</option>)}
                            </select>
                            <button disabled={saving} className="w-full rounded bg-blue-700 px-2 py-1.5 text-xs font-bold text-white">Guardar cambios</button>
                          </form>
                          <form onSubmit={(event) => void saveDependencies(event, task)} className="mt-2 space-y-2">
                            <label className="block text-[11px] font-semibold text-slate-600">Requiere completar antes
                              <select name="dependencias" multiple defaultValue={task.dependencias.map(String)} className="mt-1 min-h-20 w-full rounded border border-slate-300 px-2 py-1 text-xs">
                                {tasks.filter((candidate) => candidate.id !== task.id).map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.titulo}</option>)}
                              </select>
                            </label>
                            <button disabled={saving} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs font-semibold">Guardar dependencias</button>
                          </form>
                        </details>}
                      </article>;
                    })}
                    {tasks.filter((task) => task.estado === lane.state).length === 0 && <p className="rounded-lg border border-dashed border-slate-300 bg-white/60 p-4 text-center text-xs text-slate-500">Sin tareas en esta etapa.</p>}
                  </div>
                </section>)}
              </div>}
          </> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">{loading ? "Cargando proyectos…" : "Crea o selecciona un proyecto para consultar su tablero."}</div>}
        </section>
      </div>
    </main>
  );
}

export default ProjectsPage;
