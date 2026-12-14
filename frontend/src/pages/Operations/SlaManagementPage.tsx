import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  fetchSlaEscalations,
  fetchSlaPolicies,
  fetchTechnicianWorkload,
  updateSlaPolicy,
  type SlaEscalation,
  type SlaPolicy,
  type TechnicianWorkload,
} from "../../services/api";

type PolicyDraft = { respuestaMinutos: string; resolucionMinutos: string; activo: boolean };
type EscalationFilters = { tecnico: string; terminal: string; prioridad: string; fase: string; entidadTipo: string; desde: string; hasta: string };
const priorities = ["Critica", "Alta", "Media", "Baja"];
const cardClass = "border-y border-slate-200 bg-white p-5";
const emptyFilters: EscalationFilters = { tecnico: "", terminal: "", prioridad: "", fase: "", entidadTipo: "", desde: "", hasta: "" };

function toDraft(policy: SlaPolicy): PolicyDraft {
  return {
    respuestaMinutos: policy.respuestaMinutos == null ? "" : String(policy.respuestaMinutos),
    resolucionMinutos: policy.resolucionMinutos == null ? "" : String(policy.resolucionMinutos),
    activo: policy.activo,
  };
}

function SlaManagementPage() {
  const { user } = useAuth();
  const [policies, setPolicies] = useState<SlaPolicy[]>([]);
  const [drafts, setDrafts] = useState<Record<string, PolicyDraft>>({});
  const [escalations, setEscalations] = useState<SlaEscalation[]>([]);
  const [workload, setWorkload] = useState<TechnicianWorkload[]>([]);
  const [filters, setFilters] = useState<EscalationFilters>(emptyFilters);
  const [loading, setLoading] = useState(true);
  const [workingPriority, setWorkingPriority] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const canAdminister = user?.rol === "Administrador";

  const loadData = useCallback(async () => {
    try {
      const [loadedPolicies, loadedEscalations, loadedWorkload] = await Promise.all([
        fetchSlaPolicies(),
        fetchSlaEscalations(200),
        fetchTechnicianWorkload(),
      ]);
      const orderedPolicies = priorities.map((priority) => loadedPolicies.find((item) => item.prioridad.toLocaleLowerCase("es-MX") === priority.toLocaleLowerCase("es-MX"))).filter((item): item is SlaPolicy => Boolean(item));
      setPolicies(orderedPolicies);
      setDrafts(Object.fromEntries(orderedPolicies.map((policy) => [policy.prioridad, toDraft(policy)])));
      setEscalations(loadedEscalations);
      setWorkload(loadedWorkload);
      setError("");
    } catch (loadError: unknown) {
      setError(loadError instanceof Error ? loadError.message : "No se pudo cargar la supervisión SLA.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  const visibleEscalations = useMemo(() => escalations.filter((item) => {
    const date = item.fechaEscalamiento.slice(0, 10);
    return (!filters.tecnico || item.responsable.toLocaleLowerCase("es-MX").includes(filters.tecnico.toLocaleLowerCase("es-MX")))
      && (!filters.terminal || item.terminal.toLocaleLowerCase("es-MX").includes(filters.terminal.toLocaleLowerCase("es-MX")))
      && (!filters.prioridad || item.prioridad.toLocaleLowerCase("es-MX") === filters.prioridad.toLocaleLowerCase("es-MX"))
      && (!filters.fase || item.fase === filters.fase)
      && (!filters.entidadTipo || item.entidadTipo === filters.entidadTipo)
      && (!filters.desde || date >= filters.desde)
      && (!filters.hasta || date <= filters.hasta);
  }), [escalations, filters]);

  async function savePolicy(event: FormEvent<HTMLFormElement>, priority: string) {
    event.preventDefault();
    const draft = drafts[priority];
    if (!draft) return;
    const responseMinutes = draft.respuestaMinutos.trim() ? Number(draft.respuestaMinutos) : null;
    const resolutionMinutes = draft.resolucionMinutos.trim() ? Number(draft.resolucionMinutos) : null;
    if (draft.activo && (responseMinutes == null || resolutionMinutes == null)) {
      setError("Para activar una política, captura ambos tiempos aprobados.");
      return;
    }
    if ([responseMinutes, resolutionMinutes].some((value) => value != null && (!Number.isInteger(value) || value < 1 || value > 525600))) {
      setError("Los tiempos deben ser minutos enteros entre 1 y 525600.");
      return;
    }
    setWorkingPriority(priority);
    setError("");
    setNotice("");
    try {
      await updateSlaPolicy(priority, { respuestaMinutos: responseMinutes, resolucionMinutos: resolutionMinutes, activo: draft.activo });
      setNotice(`Política ${priority} guardada${draft.activo ? " y activada" : " desactivada"}.`);
      await loadData();
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar la política SLA.");
    } finally {
      setWorkingPriority(null);
    }
  }

  function updateDraft(priority: string, field: keyof PolicyDraft, value: string | boolean) {
    setDrafts((current) => ({ ...current, [priority]: { ...current[priority], [field]: value } }));
  }

  const activePolicies = policies.filter((policy) => policy.activo).length;
  const overdueLoads = workload.reduce((total, item) => total + item.vencidas, 0);

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Administración · Supervisión técnica</p>
          <h1 className="mt-1 text-3xl font-black text-slate-950">SLA y escalamientos</h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-600">Define tiempos aprobados por prioridad y revisa incumplimientos de respuesta y resolución. No se asignan tiempos por defecto.</p>
        </div>
        <button type="button" disabled={loading} onClick={() => void loadData()} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">Actualizar datos</button>
      </header>

      {error && <p role="alert" className="border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{notice}</p>}

      <section className="grid gap-3 sm:grid-cols-3">
        <Metric label="Políticas activas" value={`${activePolicies} / ${policies.length}`} />
        <Metric label="Escalamientos cargados" value={String(escalations.length)} />
        <Metric label="Órdenes vencidas" value={String(overdueLoads)} />
      </section>

      <section className={cardClass}>
        <div className="mb-4">
          <h2 className="font-bold text-slate-900">Políticas por prioridad</h2>
          <p className="mt-1 text-xs text-slate-500">Solo Administración puede guardar cambios. Los tiempos se capturan en minutos y comienzan desde la activación para asuntos existentes.</p>
        </div>
        {loading ? <p className="py-5 text-sm text-slate-500">Cargando políticas…</p>
          : <div className="grid gap-4 lg:grid-cols-2">
            {policies.map((policy) => {
              const draft = drafts[policy.prioridad] ?? toDraft(policy);
              return <form key={policy.prioridad} onSubmit={(event) => void savePolicy(event, policy.prioridad)} className="border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-bold text-slate-900">{policy.prioridad}</h3>
                  <span className={`rounded-full px-2 py-1 text-[10px] font-black ${policy.activo ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{policy.activo ? "ACTIVA" : "INACTIVA"}</span>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-slate-700">Tiempo de respuesta (minutos)
                    <input className="input mt-1" type="number" min="1" max="525600" step="1" value={draft.respuestaMinutos} disabled={!canAdminister || loading || workingPriority === policy.prioridad} onChange={(event) => updateDraft(policy.prioridad, "respuestaMinutos", event.target.value)} placeholder="Sin definir" />
                  </label>
                  <label className="text-xs font-semibold text-slate-700">Tiempo de resolución (minutos)
                    <input className="input mt-1" type="number" min="1" max="525600" step="1" value={draft.resolucionMinutos} disabled={!canAdminister || loading || workingPriority === policy.prioridad} onChange={(event) => updateDraft(policy.prioridad, "resolucionMinutos", event.target.value)} placeholder="Sin definir" />
                  </label>
                </div>
                <label className="mt-3 flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={draft.activo} disabled={!canAdminister || loading || workingPriority === policy.prioridad} onChange={(event) => updateDraft(policy.prioridad, "activo", event.target.checked)} />
                  Activar política
                </label>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <span className="text-[10px] text-slate-500">{policy.actualizadoPor ? `Actualizada por ${policy.actualizadoPor}` : "Sin configuración aprobada"}</span>
                  {canAdminister && <button type="submit" disabled={loading || workingPriority !== null} className="rounded bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50">{workingPriority === policy.prioridad ? "Guardando…" : "Guardar política"}</button>}
                </div>
              </form>;
            })}
          </div>}
      </section>

      <section className={cardClass}>
        <div>
          <h2 className="font-bold text-slate-900">Carga de trabajo por técnico</h2>
          <p className="mt-1 text-xs text-slate-500">Incluye órdenes pendientes, en proceso, vencidas y escalamientos registrados.</p>
        </div>
        {loading ? <p className="py-5 text-sm text-slate-500">Cargando carga…</p>
          : workload.length === 0 ? <p className="py-5 text-sm text-slate-500">Todavía no hay órdenes asignadas a técnicos.</p>
            : <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500"><tr><th className="py-2 pr-3">Técnico</th><th className="px-3 py-2">Pendientes</th><th className="px-3 py-2">En proceso</th><th className="px-3 py-2">Vencidas</th><th className="px-3 py-2">Escalamientos SLA</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{workload.map((item) => <tr key={item.tecnico}><th className="py-3 pr-3 font-semibold text-slate-800">{item.tecnico}</th><td className="px-3 py-3">{item.pendientes}</td><td className="px-3 py-3">{item.enProceso}</td><td className="px-3 py-3">{item.vencidas}</td><td className="px-3 py-3">{item.escaladasSla}</td></tr>)}</tbody>
            </table></div>}
      </section>

      <section className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h2 className="font-bold text-slate-900">Historial de escalamientos</h2><p className="mt-1 text-xs text-slate-500">Avisos internos persistentes para Supervisión y Administración; cada fase se registra una sola vez por caso.</p></div>
          <span className="text-xs font-semibold text-slate-500">{visibleEscalations.length} resultados</span>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <FilterInput label="Técnico" value={filters.tecnico} onChange={(value) => setFilters((current) => ({ ...current, tecnico: value }))} />
          <FilterInput label="Terminal" value={filters.terminal} onChange={(value) => setFilters((current) => ({ ...current, terminal: value }))} />
          <FilterSelect label="Prioridad" value={filters.prioridad} options={["Critica", "Alta", "Media", "Baja"]} onChange={(value) => setFilters((current) => ({ ...current, prioridad: value }))} />
          <FilterSelect label="Fase" value={filters.fase} options={["RESPUESTA", "RESOLUCION"]} onChange={(value) => setFilters((current) => ({ ...current, fase: value }))} />
          <FilterSelect label="Tipo" value={filters.entidadTipo} options={["INCIDENCIA", "ORDEN_TRABAJO"]} onChange={(value) => setFilters((current) => ({ ...current, entidadTipo: value }))} />
          <label className="text-[10px] font-semibold text-slate-600">Desde<input className="input mt-1" type="date" value={filters.desde} onChange={(event) => setFilters((current) => ({ ...current, desde: event.target.value }))} /></label>
          <label className="text-[10px] font-semibold text-slate-600">Hasta<input className="input mt-1" type="date" value={filters.hasta} onChange={(event) => setFilters((current) => ({ ...current, hasta: event.target.value }))} /></label>
        </div>
        {loading ? <p className="py-6 text-sm text-slate-500">Cargando historial…</p>
          : visibleEscalations.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">No hay escalamientos para los filtros seleccionados.</p>
            : <div className="mt-4 divide-y divide-slate-200">
              {visibleEscalations.map((item) => <article key={item.id} className="py-4 first:pt-1">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-red-100 px-2 py-1 text-[10px] font-black text-red-800">{item.fase === "RESPUESTA" ? "SIN RESPUESTA" : "SIN RESOLVER"}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-700">{item.prioridad}</span>
                      <span className="text-xs text-slate-500">{item.entidadTipo === "INCIDENCIA" ? "Incidencia" : "Orden"} #{item.entidadId}</span>
                    </div>
                    <p className="mt-2 font-semibold text-slate-900">{item.detalle}</p>
                    <p className="mt-1 text-xs text-slate-500">{item.responsable} · {item.terminal} · objetivo {new Date(item.fechaObjetivo).toLocaleString("es-MX")}</p>
                  </div>
                  <time className="shrink-0 text-xs font-semibold text-slate-600">{new Date(item.fechaEscalamiento).toLocaleString("es-MX")}</time>
                </div>
              </article>)}
            </div>}
      </section>
    </div>
  );
}

function FilterInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="text-[10px] font-semibold text-slate-600">{label}<input className="input mt-1" value={value} onChange={(event) => onChange(event.target.value)} placeholder="Todos" /></label>;
}

function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return <label className="text-[10px] font-semibold text-slate-600">{label}<select className="input mt-1" value={value} onChange={(event) => onChange(event.target.value)}><option value="">Todos</option>{options.map((option) => <option key={option} value={option}>{option.replace("_", " ")}</option>)}</select></label>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <article className="border-y border-slate-200 bg-white p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-2 break-words text-xl font-black text-slate-950">{value}</p></article>;
}

export default SlaManagementPage;
