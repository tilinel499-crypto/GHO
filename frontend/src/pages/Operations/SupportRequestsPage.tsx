import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AssetPhotoGallery from "../../components/common/AssetPhotoGallery";
import OperationalCommentsPanel from "../../components/common/OperationalCommentsPanel";
import CatalogSearchField from "../../components/common/CatalogSearchField";
import { useAuth } from "../../context/AuthContext";
import type { DiskRecord, IncidentPriority, WorkOrderRecord } from "../../context/OperationsContext";
import {
  createSupportRequest,
  decideSupportRequest,
  fetchDisks,
  fetchSupportRequests,
  fetchWorkOrders,
  type SupportRequestRecord,
} from "../../services/api";

type DecisionTarget = { request: SupportRequestRecord; decision: "APROBAR" | "RECHAZAR" };

const priorities: IncidentPriority[] = ["Baja", "Media", "Alta", "Critica"];

function statusLabel(status: SupportRequestRecord["estado"]) {
  if (status === "PENDIENTE_APROBACION") return "Pendiente de autorización";
  if (status === "APROBADA") return "Aprobada";
  return "Rechazada";
}

function SupportRequestsPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [disks, setDisks] = useState<DiskRecord[]>([]);
  const [requests, setRequests] = useState<SupportRequestRecord[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrderRecord[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [diskId, setDiskId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<IncidentPriority>("Media");
  const [decisionTarget, setDecisionTarget] = useState<DecisionTarget | null>(null);
  const [assignee, setAssignee] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [decisionNote, setDecisionNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const canApprove = user?.rol === "Administrador" || user?.rol === "Supervisor";

  async function refreshRequests(preferredId?: number) {
    const [loadedRequests, loadedOrders] = await Promise.all([fetchSupportRequests(), fetchWorkOrders()]);
    setRequests(loadedRequests);
    setWorkOrders(loadedOrders);
    const queryId = Number(searchParams.get("solicitud"));
    const nextId = preferredId ?? (Number.isFinite(queryId) && queryId > 0 ? queryId : null);
    setSelectedId((current) => nextId && loadedRequests.some((request) => request.id === nextId)
      ? nextId
      : current && loadedRequests.some((request) => request.id === current)
        ? current
        : loadedRequests[0]?.id ?? null);
  }

  useEffect(() => {
    let active = true;
    Promise.all([fetchDisks(), fetchSupportRequests(), fetchWorkOrders()])
      .then(([loadedDisks, loadedRequests, loadedOrders]) => {
        if (!active) return;
        setDisks(loadedDisks.filter((disk) => disk.estado !== "Retirado" && disk.estado !== "Destruido"));
        setRequests(loadedRequests);
        setWorkOrders(loadedOrders);
        const queryId = Number(searchParams.get("solicitud"));
        setSelectedId(Number.isFinite(queryId) && loadedRequests.some((request) => request.id === queryId)
          ? queryId
          : loadedRequests[0]?.id ?? null);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar las solicitudes.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [searchParams]);

  const selectedRequest = requests.find((request) => request.id === selectedId) ?? null;
  const selectedOrder = selectedRequest?.ordenTrabajoId
    ? workOrders.find((order) => Number(order.id) === selectedRequest.ordenTrabajoId)
    : undefined;
  const sortedRequests = useMemo(() => [...requests].sort((first, second) =>
    second.fechaCreacion.localeCompare(first.fechaCreacion)), [requests]);

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const created = await createSupportRequest({ discoId: diskId, titulo: title, descripcion: description, prioridad: priority });
      setTitle("");
      setDescription("");
      setPriority("Media");
      await refreshRequests(created.id);
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo enviar la solicitud.");
    } finally {
      setSaving(false);
    }
  }

  function openDecision(request: SupportRequestRecord, decision: DecisionTarget["decision"]) {
    setDecisionTarget({ request, decision });
    setAssignee(user?.username ?? "");
    setDueDate("");
    setDecisionNote("");
    setError("");
  }

  async function submitDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!decisionTarget) return;
    setSaving(true);
    setError("");
    try {
      await decideSupportRequest(decisionTarget.request.id, {
        decision: decisionTarget.decision,
        ...(decisionTarget.decision === "APROBAR" ? { responsable: assignee, fechaVencimiento: dueDate || undefined } : {}),
        nota: decisionNote,
      });
      setDecisionTarget(null);
      await refreshRequests(decisionTarget.request.id);
    } catch (decisionError: unknown) {
      setError(decisionError instanceof Error ? decisionError.message : "No se pudo procesar la decisión.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="space-y-5 p-4 md:p-7">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Operaciones conectadas</p>
          <h1 className="mt-1 text-2xl font-black text-slate-950">Mesa de ayuda y autorizaciones</h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-600">Una solicitud aprobada genera una orden de trabajo vinculada para dar seguimiento a la revisión del disco.</p>
        </div>
        <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">{requests.filter((request) => request.estado === "PENDIENTE_APROBACION").length} pendientes</span>
      </header>

      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}

      <section className="grid gap-5 xl:grid-cols-[minmax(300px,0.8fr)_minmax(0,1.4fr)]">
        <form className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" onSubmit={submitRequest}>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Solicitar revisión de disco</h2>
            <p className="mt-1 text-xs text-slate-500">La solicitud requiere autorización antes de asignar y crear la orden de trabajo.</p>
          </div>
          <CatalogSearchField
            id="support-request-disk"
            label="Disco"
            value={diskId}
            options={disks.map((disk) => ({ value: disk.id, label: `${disk.clave} · ${disk.terminal || "Sin terminal"} · ${disk.estado}` }))}
            placeholder="Escribe la clave, serie o terminal del disco"
            required
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            onChange={setDiskId}
          />
          <label className="block text-xs font-semibold text-slate-700">Título
            <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" maxLength={180} required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ej. Revisar lecturas SMART anormales" />
          </label>
          <label className="block text-xs font-semibold text-slate-700">Descripción
            <textarea className="mt-1 min-h-24 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" maxLength={5000} required value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe el problema, síntomas y contexto de la revisión." />
          </label>
          <label className="block text-xs font-semibold text-slate-700">Prioridad
            <select className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={priority} onChange={(event) => setPriority(event.target.value as IncidentPriority)}>
              {priorities.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <button disabled={saving || disks.length === 0} className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50">
            {saving ? "Enviando…" : "Enviar solicitud"}
          </button>
          {disks.length === 0 && <p className="text-xs text-amber-700">No hay discos activos disponibles para solicitar revisión.</p>}
        </form>

        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-sm font-bold text-slate-900">Solicitudes y autorizaciones</h2>
            {loading ? <p className="py-6 text-center text-sm text-slate-500">Cargando solicitudes…</p>
              : sortedRequests.length === 0 ? <p className="py-6 text-center text-sm text-slate-500">Aún no hay solicitudes registradas.</p>
                : <div className="space-y-2">
                  {sortedRequests.map((request) => (
                    <button key={request.id} type="button" onClick={() => setSelectedId(request.id)}
                      className={`w-full rounded-xl border p-3 text-left transition ${selectedId === request.id ? "border-blue-400 bg-blue-50" : "border-slate-200 hover:bg-slate-50"}`}>
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-slate-900">{request.folio} · {request.titulo}</span>
                        <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${request.estado === "PENDIENTE_APROBACION" ? "bg-amber-100 text-amber-800" : request.estado === "APROBADA" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>{statusLabel(request.estado)}</span>
                      </span>
                      <span className="mt-1 block text-xs text-slate-600">{request.discoClave} · {request.prioridad} · Solicitó {request.solicitante}</span>
                    </button>
                  ))}
                </div>}
          </section>

          {selectedRequest && <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-blue-700">{selectedRequest.folio} · {statusLabel(selectedRequest.estado)}</p>
                <h2 className="mt-1 text-lg font-bold text-slate-900">{selectedRequest.titulo}</h2>
                <p className="mt-1 text-xs text-slate-500">{selectedRequest.discoClave} · {selectedRequest.terminal || "Terminal sin registrar"} · Creada por {selectedRequest.solicitante}</p>
              </div>
              {canApprove && selectedRequest.estado === "PENDIENTE_APROBACION" && <div className="flex gap-2">
                <button type="button" onClick={() => openDecision(selectedRequest, "APROBAR")} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800">Aprobar y crear orden</button>
                <button type="button" onClick={() => openDecision(selectedRequest, "RECHAZAR")} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50">Rechazar</button>
              </div>}
            </div>
            <p className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{selectedRequest.descripcion}</p>
            {selectedRequest.estado === "APROBADA" && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
              <p>Aprobó {selectedRequest.aprobador}; responsable: {selectedRequest.responsable || "Sin asignar"}.</p>
              {selectedRequest.ordenTrabajoId && <p className="mt-1">Orden #{selectedRequest.ordenTrabajoId}{selectedOrder ? ` · ${selectedOrder.estado}` : ""} · {selectedRequest.fechaVencimiento || "Sin fecha límite"}.
                {" "}<Link to="/ordenes" className="font-bold underline">Abrir órdenes de trabajo</Link>
              </p>}
            </div>}
            {selectedRequest.estado === "RECHAZADA" && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">Rechazó {selectedRequest.aprobador}: {selectedRequest.notaDecision}</p>}
            <div className="grid gap-4 lg:grid-cols-2">
              <OperationalCommentsPanel key={`SOLICITUD:${selectedRequest.id}`} tipo="SOLICITUD" id={String(selectedRequest.id)} />
              <AssetPhotoGallery assetId={`solicitud:${selectedRequest.id}`} assetLabel={selectedRequest.folio} />
            </div>
          </section>}
        </div>
      </section>

      {decisionTarget && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4" role="presentation">
        <form onSubmit={submitDecision} className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="decision-title">
          <div>
            <h2 id="decision-title" className="text-lg font-black text-slate-900">{decisionTarget.decision === "APROBAR" ? "Autorizar y asignar revisión" : "Rechazar solicitud"}</h2>
            <p className="mt-1 text-sm text-slate-600">{decisionTarget.request.folio} · {decisionTarget.request.titulo}</p>
          </div>
          {decisionTarget.decision === "APROBAR" ? <>
            <label className="block text-xs font-semibold text-slate-700">Responsable de la orden
              <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" maxLength={100} required value={assignee} onChange={(event) => setAssignee(event.target.value)} />
            </label>
            <label className="block text-xs font-semibold text-slate-700">Fecha límite (opcional)
              <input className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" type="date" min={new Date().toISOString().slice(0, 10)} value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
            </label>
          </> : <label className="block text-xs font-semibold text-slate-700">Motivo del rechazo (mínimo 10 caracteres)
            <textarea className="mt-1 min-h-24 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" minLength={10} maxLength={1000} required value={decisionNote} onChange={(event) => setDecisionNote(event.target.value)} />
          </label>}
          {decisionTarget.decision === "APROBAR" && <label className="block text-xs font-semibold text-slate-700">Nota de autorización (opcional)
            <textarea className="mt-1 min-h-20 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" maxLength={1000} value={decisionNote} onChange={(event) => setDecisionNote(event.target.value)} />
          </label>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDecisionTarget(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">Cancelar</button>
            <button disabled={saving} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{saving ? "Guardando…" : decisionTarget.decision === "APROBAR" ? "Confirmar y crear orden" : "Confirmar rechazo"}</button>
          </div>
        </form>
      </div>}
    </main>
  );
}

export default SupportRequestsPage;
