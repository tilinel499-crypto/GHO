import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  assignIntegrityCase,
  fetchIntegrityTechnicians,
  fetchIntegrityCases,
  scanDataIntegrity,
  startIntegrityCaseReview,
  updateIntegrityCase,
  type IntegrityCase,
  type IntegrityScanResult,
  type IntegrityTechnician,
} from "../../services/api";

const cardClass = "border-y border-slate-200 bg-white p-5";

function IntegrityCenterPage() {
  const { user } = useAuth();
  const [cases, setCases] = useState<IntegrityCase[]>([]);
  const [technicians, setTechnicians] = useState<IntegrityTechnician[]>([]);
  const [filter, setFilter] = useState<"" | IntegrityCase["estado"]>("");
  const [lastScan, setLastScan] = useState<IntegrityScanResult | null>(null);
  const [selectedCase, setSelectedCase] = useState<number | null>(null);
  const [assignmentCase, setAssignmentCase] = useState<number | null>(null);
  const [assignmentTechnician, setAssignmentTechnician] = useState("");
  const [assignmentDate, setAssignmentDate] = useState("");
  const [reviewCase, setReviewCase] = useState<number | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [resolutionNote, setResolutionNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const canManage = user?.rol === "Administrador" || user?.rol === "Supervisor";
  const isTechnician = user?.rol === "Tecnico";

  const loadCases = useCallback(async () => {
    setError("");
    try {
      const [loadedCases, loadedTechnicians] = await Promise.all([
        fetchIntegrityCases(),
        canManage ? fetchIntegrityTechnicians() : Promise.resolve([]),
      ]);
      setCases(loadedCases);
      setTechnicians(loadedTechnicians);
    } catch (loadError: unknown) {
      setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los casos de integridad.");
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    void loadCases();
  }, [loadCases]);

  const visibleCases = useMemo(() => filter ? cases.filter((item) => item.estado === filter) : cases, [cases, filter]);
  const openCount = cases.filter((item) => item.estado !== "RESUELTO").length;
  const criticalCount = cases.filter((item) => item.estado !== "RESUELTO" && item.severidad === "CRITICA").length;

  async function runScan() {
    setWorking(true);
    setError("");
    setNotice("");
    try {
      const result = await scanDataIntegrity();
      setLastScan(result);
      setNotice(`Análisis terminado: ${result.hallazgosDetectados} hallazgos; ${result.casosNuevos} casos nuevos y ${result.casosActualizados} casos ya abiertos actualizados.`);
      await loadCases();
    } catch (scanError: unknown) {
      setError(scanError instanceof Error ? scanError.message : "No se pudo ejecutar el análisis de integridad.");
    } finally {
      setWorking(false);
    }
  }

  async function markInReview(item: IntegrityCase) {
    setWorking(true);
    setError("");
    try {
      await updateIntegrityCase(item.id, "EN_REVISION", "Se inició la revisión del caso.");
      await loadCases();
    } catch (updateError: unknown) {
      setError(updateError instanceof Error ? updateError.message : "No se pudo actualizar el caso.");
    } finally {
      setWorking(false);
    }
  }

  async function assignCase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (assignmentCase === null || !assignmentTechnician || !assignmentDate) return;
    setWorking(true);
    setError("");
    setNotice("");
    try {
      await assignIntegrityCase(assignmentCase, assignmentTechnician, assignmentDate);
      setAssignmentCase(null);
      setAssignmentTechnician("");
      setAssignmentDate("");
      setNotice("Caso asignado y fecha objetivo registrada.");
      await loadCases();
    } catch (assignError: unknown) {
      setError(assignError instanceof Error ? assignError.message : "No se pudo asignar el caso.");
    } finally {
      setWorking(false);
    }
  }

  async function startTechnicianReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reviewCase === null || reviewNote.trim().length < 10) return;
    setWorking(true);
    setError("");
    setNotice("");
    try {
      await startIntegrityCaseReview(reviewCase, reviewNote.trim());
      setReviewCase(null);
      setReviewNote("");
      setNotice("El caso quedó en revisión y la actividad fue registrada.");
      await loadCases();
    } catch (reviewError: unknown) {
      setError(reviewError instanceof Error ? reviewError.message : "No se pudo iniciar la revisión.");
    } finally {
      setWorking(false);
    }
  }

  async function resolve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selectedCase === null) return;
    setWorking(true);
    setError("");
    try {
      await updateIntegrityCase(selectedCase, "RESUELTO", resolutionNote);
      setSelectedCase(null);
      setResolutionNote("");
      setNotice("La resolución quedó registrada; no se modificaron los datos del activo.");
      await loadCases();
    } catch (updateError: unknown) {
      setError(updateError instanceof Error ? updateError.message : "No se pudo resolver el caso.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Gobierno de datos · HDO</p>
          <h1 className="mt-1 text-3xl font-black text-slate-950">Centro de integridad</h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-600">Detecta discrepancias y conviértelas en casos revisables. El análisis no corrige ni reescribe discos, asignaciones o historiales.</p>
        </div>
        {canManage && <button type="button" disabled={working} onClick={() => void runScan()} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50">
          {working ? "Analizando…" : "Analizar ahora"}
        </button>}
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        <Metric label="Casos abiertos" value={String(openCount)} />
        <Metric label="Críticos pendientes" value={String(criticalCount)} />
        <Metric label="Último análisis" value={lastScan ? new Date(lastScan.fecha).toLocaleString("es-MX") : "No ejecutado en esta sesión"} />
      </section>

      {error && <p role="alert" className="border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{notice}</p>}

      <section className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-slate-900">Casos detectados</h2>
            <p className="mt-1 text-xs text-slate-500">Las reglas comparan seriales, estados, ubicaciones, bandejas, cierres de órdenes y consistencia entre discos, unidades y terminales.</p>
          </div>
          <label className="text-xs font-semibold text-slate-600">Estado
            <select className="input ml-2 min-w-40" value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}>
              <option value="">Todos</option>
              <option value="PENDIENTE">Pendiente</option>
              <option value="EN_REVISION">En revisión</option>
              <option value="RESUELTO">Resuelto</option>
            </select>
          </label>
        </div>

        {loading ? <p className="py-8 text-sm text-slate-500">Cargando casos…</p>
          : visibleCases.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">{isTechnician ? "No tienes casos de integridad asignados para este filtro." : "No hay casos para este filtro. Un análisis debe ser ejecutado por Administración o Supervisión."}</p>
            : <div className="mt-4 divide-y divide-slate-200">
              {visibleCases.map((item) => <article key={item.id} className="py-4 first:pt-1">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2 py-1 text-[10px] font-black ${item.severidad === "CRITICA" ? "bg-red-100 text-red-800" : item.severidad === "ALTA" ? "bg-amber-100 text-amber-900" : "bg-blue-100 text-blue-800"}`}>{item.severidad}</span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{item.reglaCodigo}</span>
                      <span className="text-xs text-slate-500">{item.entidadTipo} · {item.entidadId}</span>
                    </div>
                    <h3 className="mt-2 font-semibold text-slate-900">{item.resumen}</h3>
                    {item.evidencia && <pre className="mt-2 whitespace-pre-wrap break-words rounded bg-slate-50 p-2 text-xs text-slate-600">{item.evidencia}</pre>}
                    <p className="mt-2 text-[11px] text-slate-500">Detectado {new Date(item.fechaPrimeraDeteccion).toLocaleString("es-MX")} · última detección {new Date(item.ultimaDeteccion).toLocaleString("es-MX")} · {item.ocurrencias} análisis</p>
                    <p className="mt-1 text-xs text-slate-600">
                      Responsable: {item.tecnicoAsignado || "Sin asignar"}
                      {item.fechaObjetivo && <> · Fecha objetivo: {new Date(`${item.fechaObjetivo}T00:00:00`).toLocaleDateString("es-MX")}</>}
                      {item.asignadoPor && <> · Asignado por: {item.asignadoPor}</>}
                    </p>
                    {item.estado === "RESUELTO" && <p className="mt-1 text-xs text-emerald-800">Resuelto por {item.resueltoPor} el {item.fechaResolucion ? new Date(item.fechaResolucion).toLocaleString("es-MX") : "—"}: {item.notaResolucion}</p>}
                  </div>
                  <span className="shrink-0 rounded border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600">{item.estado.replace("_", " ")}</span>
                </div>
                {canManage && item.estado !== "RESUELTO" && <div className="mt-3 flex flex-wrap gap-2">
                  {item.estado === "PENDIENTE" && <button type="button" disabled={working} onClick={() => void markInReview(item)} className="rounded border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50">Iniciar revisión</button>}
                  <button type="button" disabled={working} onClick={() => {
                    setAssignmentCase(item.id);
                    setAssignmentTechnician(item.tecnicoAsignado ?? "");
                    setAssignmentDate(item.fechaObjetivo ?? "");
                  }} className="rounded border border-blue-700 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-50 disabled:opacity-50">
                    {item.tecnicoAsignado ? "Cambiar asignación" : "Asignar técnico"}
                  </button>
                  <button type="button" disabled={working} onClick={() => { setSelectedCase(item.id); setResolutionNote(""); }} className="rounded border border-emerald-700 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50">Documentar resolución</button>
                </div>}
                {assignmentCase === item.id && canManage && item.estado !== "RESUELTO" && <form className="mt-3 grid gap-2 rounded-lg bg-blue-50 p-3 sm:grid-cols-[1fr_1fr_auto]" onSubmit={assignCase}>
                  <label className="text-xs font-semibold text-slate-700">Técnico responsable
                    <select required className="input mt-1 w-full" value={assignmentTechnician} onChange={(event) => setAssignmentTechnician(event.target.value)}>
                      <option value="">Selecciona un técnico</option>
                      {technicians.map((technician) => <option key={technician.id} value={technician.username}>{technician.nombre} · {technician.username}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-slate-700">Fecha objetivo
                    <input required type="date" className="input mt-1 w-full" value={assignmentDate} onChange={(event) => setAssignmentDate(event.target.value)} />
                  </label>
                  <div className="flex items-end gap-2">
                    <button type="submit" disabled={working || !assignmentTechnician || !assignmentDate} className="rounded bg-blue-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{working ? "Guardando…" : "Guardar asignación"}</button>
                    <button type="button" onClick={() => setAssignmentCase(null)} className="rounded border border-slate-300 px-3 py-2 text-xs font-semibold">Cancelar</button>
                  </div>
                </form>}
                {isTechnician && item.tecnicoAsignado === user?.username && item.estado === "PENDIENTE" && <div className="mt-3">
                  {reviewCase === item.id ? <form className="grid gap-2 rounded-lg bg-slate-50 p-3" onSubmit={startTechnicianReview}>
                    <label className="text-xs font-semibold text-slate-700">Nota de inicio (mínimo 10 caracteres)
                      <textarea autoFocus required minLength={10} maxLength={1000} rows={2} className="input mt-1 w-full" value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} />
                    </label>
                    <div className="flex gap-2">
                      <button type="submit" disabled={working || reviewNote.trim().length < 10} className="rounded bg-blue-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{working ? "Guardando…" : "Iniciar revisión"}</button>
                      <button type="button" onClick={() => setReviewCase(null)} className="rounded border border-slate-300 px-3 py-2 text-xs font-semibold">Cancelar</button>
                    </div>
                  </form> : <button type="button" disabled={working} onClick={() => { setReviewCase(item.id); setReviewNote(""); }} className="rounded border border-blue-700 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-50 disabled:opacity-50">Iniciar revisión</button>}
                </div>}
                {selectedCase === item.id && <form className="mt-3 grid gap-2 rounded-lg bg-slate-50 p-3" onSubmit={resolve}>
                  <label className="text-xs font-semibold text-slate-700">Resolución o justificación (mínimo 10 caracteres)
                    <textarea autoFocus required minLength={10} maxLength={1000} rows={3} className="input mt-1 w-full" value={resolutionNote} onChange={(event) => setResolutionNote(event.target.value)} />
                  </label>
                  <div className="flex gap-2">
                    <button type="submit" disabled={working || resolutionNote.trim().length < 10} className="rounded bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{working ? "Guardando…" : "Guardar resolución"}</button>
                    <button type="button" onClick={() => setSelectedCase(null)} className="rounded border border-slate-300 px-3 py-2 text-xs font-semibold">Cancelar</button>
                  </div>
                </form>}
              </article>)}
            </div>}
      </section>
      <p className="text-xs text-slate-500">Las detecciones son señales para revisión humana, no un diagnóstico definitivo. Resolver un caso registra quién y por qué; no altera el activo asociado.</p>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <article className="border-y border-slate-200 bg-white p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-2 break-words text-xl font-black text-slate-950">{value}</p></article>;
}

export default IntegrityCenterPage;
