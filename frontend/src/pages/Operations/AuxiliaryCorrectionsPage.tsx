import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  createCorrectionRequest,
  decideCorrectionRequest,
  fetchCorrectionRequests,
  fetchDailyTechnicalOperations,
  type CorrectionRequestRecord,
  type DailyTechnicalOperationRecord,
} from "../../services/api";

function AuxiliaryCorrectionsPage({ approvals = false }: { approvals?: boolean }) {
  const { user } = useAuth();
  const [requests, setRequests] = useState<CorrectionRequestRecord[]>([]);
  const [operations, setOperations] = useState<DailyTechnicalOperationRecord[]>([]);
  const [operationId, setOperationId] = useState("");
  const [reason, setReason] = useState("");
  const [proposal, setProposal] = useState("");
  const [decisionNotes, setDecisionNotes] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const isAuxiliary = user?.rol === "Auxiliar";

  async function refresh() {
    const [loadedRequests, loadedOperations] = await Promise.all([
      fetchCorrectionRequests(),
      fetchDailyTechnicalOperations(),
    ]);
    setRequests(loadedRequests);
    setOperations(loadedOperations);
  }

  useEffect(() => {
    let active = true;
    Promise.all([fetchCorrectionRequests(), fetchDailyTechnicalOperations()])
      .then(([loadedRequests, loadedOperations]) => {
        if (!active) return;
        const username = user?.username.toLocaleLowerCase("es-MX") ?? "";
        setRequests(isAuxiliary
          ? loadedRequests.filter((item) => item.solicitante.toLocaleLowerCase("es-MX") === username)
          : loadedRequests);
        setOperations(isAuxiliary
          ? loadedOperations.filter((item) => item.responsable.toLocaleLowerCase("es-MX") === username)
          : loadedOperations);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar las solicitudes.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [isAuxiliary, user?.username]);

  const pendingOperationIds = useMemo(() => new Set(
    requests.filter((item) => item.estado === "PENDIENTE_APROBACION").map((item) => item.operacionId),
  ), [requests]);
  const availableOperations = operations.filter((item) => !pendingOperationIds.has(Number(item.id)));

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await createCorrectionRequest({
        operacionId: operationId,
        motivo: reason.trim(),
        correccionPropuesta: proposal.trim(),
      });
      await refresh();
      setOperationId("");
      setReason("");
      setProposal("");
      setNotice("Solicitud enviada. La operación original permanece intacta mientras se revisa.");
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo enviar la solicitud.");
    } finally {
      setSaving(false);
    }
  }

  async function submitDecision(request: CorrectionRequestRecord, decision: "APROBAR" | "RECHAZAR") {
    const nota = decisionNotes[request.id]?.trim() ?? "";
    if (decision === "RECHAZAR" && nota.length < 10) {
      setError("Para rechazar, documenta al menos 10 caracteres.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await decideCorrectionRequest(request.id, { decision, nota });
      await refresh();
      setDecisionNotes((current) => ({ ...current, [request.id]: "" }));
      setNotice(decision === "APROBAR"
        ? "Solicitud autorizada y auditada. La operación original no fue modificada."
        : "Solicitud rechazada con el motivo registrado.");
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo resolver la solicitud.");
    } finally {
      setSaving(false);
    }
  }

  return <div className="mx-auto max-w-5xl space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-orange-700">{approvals ? "Autorización de operaciones" : "Seguimiento de operación"}</p>
        <h1 className="mt-1 text-3xl font-black text-slate-950">{approvals ? "Solicitudes de corrección" : "Solicitar corrección"}</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600">{approvals
          ? "Revisa las solicitudes de tu terminal y deja una resolución documentada."
          : "Si capturaste mal una operación, selecciona el registro y explica el dato que debería corregirse."}</p>
      </div>
      {isAuxiliary && <Link to="/auxiliar" className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-800">Mi espacio</Link>}
    </header>

    <aside className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-950">
      Una autorización no reescribe ni revierte automáticamente la operación original. Se conserva la bitácora; el ajuste posterior debe realizarse por el flujo operativo autorizado.
    </aside>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
    {loading && <p role="status" className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">Cargando actividad…</p>}

    {!approvals && <form onSubmit={(event) => void submitRequest(event)} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <h2 className="text-lg font-black text-slate-950">Nueva solicitud</h2>
      <label className="block text-sm font-semibold text-slate-800">Operación diaria
        <select className="input mt-1" value={operationId} onChange={(event) => setOperationId(event.target.value)} required>
          <option value="">Selecciona una operación registrada por ti</option>
          {availableOperations.map((operation) => <option key={operation.id} value={operation.id}>#{operation.id} · Unidad {operation.unidadClave} · {operation.discoBajaClave} → {operation.discoSubeClave} · {new Date(operation.fecha).toLocaleString("es-MX")}</option>)}
        </select>
      </label>
      {availableOperations.length === 0 && !loading && <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">No tienes operaciones disponibles para solicitar revisión.</p>}
      <label className="block text-sm font-semibold text-slate-800">¿Qué dato quedó mal? (mínimo 10 caracteres)
        <textarea className="input mt-1 min-h-24 w-full" value={reason} onChange={(event) => setReason(event.target.value)} minLength={10} maxLength={2000} required placeholder="Describe qué se capturó y por qué debe revisarse." />
      </label>
      <label className="block text-sm font-semibold text-slate-800">Corrección propuesta (mínimo 10 caracteres)
        <textarea className="input mt-1 min-h-24 w-full" value={proposal} onChange={(event) => setProposal(event.target.value)} minLength={10} maxLength={2000} required placeholder="Indica el valor correcto o la acción que propones." />
      </label>
      <button type="submit" className="min-h-12 w-full rounded-xl bg-orange-700 px-5 py-3 text-sm font-bold text-white shadow transition hover:bg-orange-800 disabled:opacity-50 sm:w-auto" disabled={saving || loading || !operationId}>{saving ? "Enviando…" : "Enviar a autorización"}</button>
    </form>}

    <section className="space-y-3">
      <div><p className="text-xs font-bold uppercase tracking-wider text-slate-500">{approvals ? "Bandeja" : "Mis solicitudes"}</p><h2 className="mt-1 text-xl font-black text-slate-950">{approvals ? "Solicitudes recibidas" : "Estado de seguimiento"}</h2></div>
      {!loading && requests.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-600">No hay solicitudes para mostrar.</p>}
      {requests.map((request) => <article key={request.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-orange-700">Operación #{request.operacionId} · Unidad {request.unidadClave}</p>
            <h3 className="mt-1 font-bold text-slate-950">{request.discoBajaClave} → {request.discoSubeClave}</h3>
            <p className="mt-1 text-xs text-slate-500">Solicitó {request.solicitante} · {new Date(request.fechaCreacion).toLocaleString("es-MX")}</p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${request.estado === "PENDIENTE_APROBACION" ? "bg-amber-100 text-amber-900" : request.estado === "APROBADA" ? "bg-emerald-100 text-emerald-900" : "bg-rose-100 text-rose-900"}`}>{request.estado === "PENDIENTE_APROBACION" ? "Pendiente" : request.estado === "APROBADA" ? "Autorizada" : "Rechazada"}</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <p className="rounded-lg bg-slate-50 p-3 text-sm"><strong className="block text-xs uppercase text-slate-500">Motivo</strong><span className="mt-1 block whitespace-pre-wrap text-slate-800">{request.motivo}</span></p>
          <p className="rounded-lg bg-slate-50 p-3 text-sm"><strong className="block text-xs uppercase text-slate-500">Corrección propuesta</strong><span className="mt-1 block whitespace-pre-wrap text-slate-800">{request.correccionPropuesta}</span></p>
        </div>
        {request.notaDecision && <p className="text-sm text-slate-600"><strong>Resolución de {request.aprobador}:</strong> {request.notaDecision}</p>}
        {approvals && request.estado === "PENDIENTE_APROBACION" && <div className="space-y-2 border-t border-slate-100 pt-3">
          <label className="block text-xs font-bold text-slate-700">Nota de resolución (obligatoria para rechazar)
            <textarea className="input mt-1 min-h-16 w-full" maxLength={1000} value={decisionNotes[request.id] ?? ""} onChange={(event) => setDecisionNotes((current) => ({ ...current, [request.id]: event.target.value }))} placeholder="Documenta la revisión o motivo del rechazo." />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="min-h-10 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50" disabled={saving} onClick={() => void submitDecision(request, "APROBAR")}>Autorizar solicitud</button>
            <button type="button" className="min-h-10 rounded-lg border border-rose-300 px-4 py-2 text-xs font-bold text-rose-700 disabled:opacity-50" disabled={saving} onClick={() => void submitDecision(request, "RECHAZAR")}>Rechazar</button>
          </div>
        </div>}
      </article>)}
    </section>
  </div>;
}

export default AuxiliaryCorrectionsPage;
