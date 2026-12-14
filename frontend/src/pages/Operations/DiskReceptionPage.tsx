import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useOperations, type DiskReceptionRecord } from "../../context/OperationsContext";
import { changeDiskReceptionStatus, createDiskReception, deleteUserPreference, fetchDiskReceptions, fetchDisks, fetchIncidents, fetchUserPreferences, saveUserPreference, updateDiskReceptionChecklist } from "../../services/api";
import Button from "../../components/ui/Button";
import AssetPhotoGallery from "../../components/common/AssetPhotoGallery";
import OperationalCommentsPanel from "../../components/common/OperationalCommentsPanel";
import CatalogSearchField from "../../components/common/CatalogSearchField";

type ReceptionStatus = DiskReceptionRecord["estado"];
type PendingTransition = { receipt: DiskReceptionRecord; status: ReceptionStatus } | null;
type ReceptionMode = "entrada" | "devolucion" | "salida";
const checklistItems = [
  { id: "serial", label: "Número de serie verificado físicamente" },
  { id: "condition", label: "Condición física revisada y documentada" },
  { id: "documents", label: "Documentos de recepción revisados" },
  { id: "location", label: "Terminal y ubicación de recepción confirmadas" },
] as const;
type ChecklistKey = (typeof checklistItems)[number]["id"];
type ReceptionDraft = {
  operationMode: ReceptionMode;
  diskId: string;
  terminal: string;
  receivedBy: string;
  condition: string;
  receivedAt: string;
  checklist: ChecklistKey[];
  transitionReceiptId: string;
  transitionNote: string;
  transitionChecklist: ChecklistKey[];
};

function isReceptionDraft(value: unknown): value is ReceptionDraft {
  if (!value || typeof value !== "object") return false;
  const draft = value as Record<string, unknown>;
  return ["entrada", "devolucion", "salida"].includes(String(draft.operationMode))
    && ["diskId", "terminal", "receivedBy", "condition", "receivedAt", "transitionReceiptId", "transitionNote"].every((key) => typeof draft[key] === "string")
    && Array.isArray(draft.checklist)
    && draft.checklist.every((item) => checklistItems.some((check) => check.id === item))
    && Array.isArray(draft.transitionChecklist)
    && draft.transitionChecklist.every((item) => checklistItems.some((check) => check.id === item));
}

function localDateTimeValue() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 16);
}

function DiskReceptionPage() {
  const { data, setData } = useOperations();
  const navigate = useNavigate();
  const [receipts, setReceipts] = useState<DiskReceptionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("Todas");
  const [diskId, setDiskId] = useState("");
  const [terminal, setTerminal] = useState("");
  const [receivedBy, setReceivedBy] = useState("");
  const [condition, setCondition] = useState("");
  const [receivedAt, setReceivedAt] = useState(localDateTimeValue);
  const [operationMode, setOperationMode] = useState<ReceptionMode>("entrada");
  const [transitionReceiptId, setTransitionReceiptId] = useState("");
  const [transitionNoteDraft, setTransitionNoteDraft] = useState("");
  const [checklist, setChecklist] = useState<Record<ChecklistKey, boolean>>({ serial: false, condition: false, documents: false, location: false });
  const [transitionChecklist, setTransitionChecklist] = useState<Record<ChecklistKey, boolean>>({ serial: false, condition: false, documents: false, location: false });
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [hasSavedDraft, setHasSavedDraft] = useState(false);
  const [draftStatus, setDraftStatus] = useState("Sin cambios");
  const [pendingTransition, setPendingTransition] = useState<PendingTransition>(null);
  const [transitionNote, setTransitionNote] = useState("");
  const [commentReceiptId, setCommentReceiptId] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([fetchDisks(), fetchDiskReceptions(), fetchIncidents()])
      .then(([disks, loadedReceipts, incidents]) => {
        if (!active) return;
        setData((current) => ({ ...current, discos: disks, incidencias: incidents }));
        setReceipts(loadedReceipts);
        setCommentReceiptId(loadedReceipts[0]?.id ?? "");
        setError("");
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudo cargar la bandeja de recepción.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [setData]);

  const activeReceipts = receipts.filter((receipt) => receipt.estado === "Recibido" || receipt.estado === "En revisión");
  const selectedTransitionReceipt = activeReceipts.find((receipt) => receipt.id === transitionReceiptId);
  const checklistComplete = checklistItems.every((item) => checklist[item.id]);
  const visibleReceipts = useMemo(() => receipts.filter((receipt) => {
    const disk = data.discos.find((item) => item.id === receipt.discoId);
    const text = `${receipt.discoClave} ${receipt.terminal} ${receipt.recibidoPor} ${receipt.condicionLlegada} ${disk?.estado ?? ""}`.toLocaleLowerCase("es-MX");
    return (statusFilter === "Todas" || receipt.estado === statusFilter) && text.includes(query.trim().toLocaleLowerCase("es-MX"));
  }), [data.discos, query, receipts, statusFilter]);
  const disk = data.discos.find((item) => item.id === diskId);
  const activeCommentReceiptId = receipts.some((receipt) => receipt.id === commentReceiptId) ? commentReceiptId : "";

  useEffect(() => {
    let active = true;
    fetchUserPreferences("BORRADOR").then((preferences) => {
      if (!active) return;
      const saved = preferences.find((item) => item.clave === "recepcion-disco");
      if (saved) {
        let parsed: unknown;
        try {
          parsed = JSON.parse(saved.valor);
        } catch {
          throw new Error("El borrador de recepción guardado tiene un formato inválido.");
        }
        if (!isReceptionDraft(parsed)) throw new Error("El borrador de recepción guardado está incompleto o no es compatible.");
        setOperationMode(parsed.operationMode);
        setDiskId(parsed.diskId);
        setTerminal(parsed.terminal);
        setReceivedBy(parsed.receivedBy);
        setCondition(parsed.condition);
        setReceivedAt(parsed.receivedAt);
        setChecklist({
          serial: parsed.checklist.includes("serial"),
          condition: parsed.checklist.includes("condition"),
          documents: parsed.checklist.includes("documents"),
          location: parsed.checklist.includes("location"),
        });
        setTransitionReceiptId(parsed.transitionReceiptId);
        setTransitionNoteDraft(parsed.transitionNote);
        setTransitionChecklist({
          serial: parsed.transitionChecklist.includes("serial"),
          condition: parsed.transitionChecklist.includes("condition"),
          documents: parsed.transitionChecklist.includes("documents"),
          location: parsed.transitionChecklist.includes("location"),
        });
        setHasSavedDraft(true);
      }
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : "No se pudo recuperar el borrador.");
    }).finally(() => { if (active) setDraftLoaded(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!draftLoaded) return;
    const savedDraft: ReceptionDraft = {
      operationMode,
      diskId,
      terminal,
      receivedBy,
      condition,
      receivedAt,
      checklist: checklistItems.filter((item) => checklist[item.id]).map((item) => item.id),
      transitionReceiptId,
      transitionNote: transitionNoteDraft,
      transitionChecklist: checklistItems.filter((item) => transitionChecklist[item.id]).map((item) => item.id),
    };
    const hasContent = Boolean(diskId || condition || receivedBy || transitionReceiptId || transitionNoteDraft
      || savedDraft.checklist.length || savedDraft.transitionChecklist.length || operationMode !== "entrada");
    if (!hasContent) {
      setDraftStatus("Sin cambios");
      if (!hasSavedDraft) return;
      setDraftStatus("Guardando…");
      const cleanup = window.setTimeout(() => {
        deleteUserPreference("BORRADOR", "recepcion-disco").then(() => {
          setHasSavedDraft(false);
          setDraftStatus("Sin cambios");
        }).catch((saveError: unknown) => {
          setError(saveError instanceof Error ? `Se vació el formulario, pero no se pudo borrar el borrador: ${saveError.message}` : "Se vació el formulario, pero no se pudo borrar el borrador.");
          setDraftStatus("Error al guardar");
        });
      }, 700);
      return () => window.clearTimeout(cleanup);
    }
    setDraftStatus("Cambios pendientes");
    const timer = window.setTimeout(() => {
      setDraftStatus("Guardando…");
      saveUserPreference({ tipo: "BORRADOR", clave: "recepcion-disco", valor: JSON.stringify(savedDraft) })
        .then(() => {
          setHasSavedDraft(true);
          setDraftStatus("Guardado");
        })
        .catch((saveError: unknown) => {
          setError(saveError instanceof Error ? `No se pudo autoguardar el borrador: ${saveError.message}` : "No se pudo autoguardar el borrador.");
          setDraftStatus("Error al guardar");
        });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [checklist, condition, diskId, draftLoaded, hasSavedDraft, operationMode, receivedAt, receivedBy, terminal, transitionChecklist, transitionNoteDraft, transitionReceiptId]);

  async function submitReception(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (operationMode !== "entrada") {
        if (!selectedTransitionReceipt) throw new Error("Selecciona una recepción activa.");
        const completedChecklist = checklistItems.filter((item) => transitionChecklist[item.id]).map((item) => item.id);
        if (completedChecklist.length !== checklistItems.length) throw new Error("Completa las verificaciones pendientes para concluir esta recepción.");
        const previousChecklist = [...selectedTransitionReceipt.checklist].sort();
        const nextChecklist = [...completedChecklist].sort();
        const checklistUpdated = previousChecklist.length === nextChecklist.length
          && previousChecklist.every((item, index) => item === nextChecklist[index])
          ? selectedTransitionReceipt
          : await updateDiskReceptionChecklist(selectedTransitionReceipt.id, completedChecklist);
        if (checklistUpdated !== selectedTransitionReceipt) {
          setReceipts((current) => current.map((item) => item.id === checklistUpdated.id ? checklistUpdated : item));
        }
        const status = operationMode === "devolucion" ? "Devuelto" : "Salida registrada";
        const updated = await changeDiskReceptionStatus(
          checklistUpdated.id,
          status,
          receivedBy.trim() || selectedTransitionReceipt.recibidoPor,
          transitionNoteDraft.trim(),
        );
        setReceipts((current) => current.map((item) => item.id === updated.id ? updated : item));
        setTransitionNoteDraft("");
        setTransitionReceiptId("");
        setReceivedBy("");
        setTransitionChecklist({ serial: false, condition: false, documents: false, location: false });
        setOperationMode("entrada");
        return;
      }
      if (!checklistComplete) throw new Error("Completa todos los puntos de la lista de verificación antes de registrar.");
      const saved = await createDiskReception({
        discoId: diskId,
        terminal: terminal.trim(),
        recibidoPor: receivedBy.trim(),
        condicionLlegada: condition.trim(),
        fechaRecepcion: receivedAt,
        checklist: checklistItems.filter((item) => checklist[item.id]).map((item) => item.id),
      });
      setReceipts((current) => [saved, ...current]);
      setCommentReceiptId(saved.id);
      setDiskId("");
      setTerminal("");
      setReceivedBy("");
      setCondition("");
      setReceivedAt(localDateTimeValue());
      setChecklist({ serial: false, condition: false, documents: false, location: false });
      try {
        await deleteUserPreference("BORRADOR", "recepcion-disco");
        setHasSavedDraft(false);
        setDraftStatus("Sin cambios");
      } catch (draftError) {
        setError(draftError instanceof Error ? `Recepción guardada, pero no se pudo limpiar el borrador: ${draftError.message}` : "Recepción guardada, pero no se pudo limpiar el borrador.");
      }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo registrar la recepción.");
    } finally {
      setSaving(false);
    }
  }

  async function startReview(receipt: DiskReceptionRecord) {
    setSaving(true);
    setError("");
    try {
      const updated = await changeDiskReceptionStatus(receipt.id, "En revisión", receipt.recibidoPor, "Revisión iniciada desde la bandeja de recepción.");
      setReceipts((current) => current.map((item) => item.id === updated.id ? updated : item));
      navigate(`/revisiones/nueva?disk=${encodeURIComponent(receipt.discoId)}`);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo iniciar la revisión.");
    } finally {
      setSaving(false);
    }
  }

  async function saveTransition(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pendingTransition) return;
    setSaving(true);
    setError("");
    try {
      const updated = await changeDiskReceptionStatus(
        pendingTransition.receipt.id,
        pendingTransition.status,
        receivedBy.trim() || pendingTransition.receipt.recibidoPor,
        transitionNote.trim(),
      );
      setReceipts((current) => current.map((item) => item.id === updated.id ? updated : item));
      setPendingTransition(null);
      setTransitionNote("");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo actualizar la recepción.");
    } finally {
      setSaving(false);
    }
  }

  function askForTransition(receipt: DiskReceptionRecord, status: ReceptionStatus) {
    setTransitionNote("");
    setPendingTransition({ receipt, status });
  }

  return <main className="mx-auto max-w-7xl">
    <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">Operación · trazabilidad física</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-950">Recepción de discos</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-500">Registra la llegada física, el estado recibido y el ciclo hasta revisión y devolución o salida.</p>
      </div>
      <Link className="inline-flex items-center gap-2 border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50" to="/discos">Consultar expedientes</Link>
    </header>

    {error && <div role="alert" className="mb-5 border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

    <section className="mb-6 grid gap-3 sm:grid-cols-3" aria-label="Resumen de recepción">
      <Metric label="En bandeja" value={String(activeReceipts.length)} detail="Recibidos o en revisión" />
      <Metric label="Recibidos hoy" value={String(receipts.filter((receipt) => receipt.fechaRecepcion.slice(0, 10) === new Date().toISOString().slice(0, 10)).length)} detail="Con fecha registrada" />
      <Metric label="Con incidencia pendiente" value={String(activeReceipts.filter((receipt) => data.incidencias.some((incident) => incident.discoId === receipt.discoId && incident.estado !== "Solucionado")).length)} detail="Revisar antes de devolver" />
    </section>

    <section className="mb-7 border-y border-slate-200 bg-white p-5">
      <h2 className="text-lg font-bold text-slate-900">Operación de recepción</h2>
      <p className="mt-1 text-sm text-slate-500">El formulario muestra solo los datos que requiere la operación seleccionada. Cada disco puede tener una recepción activa a la vez.</p>
      <form className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3" onSubmit={submitReception}>
        <label className="block text-sm font-semibold text-slate-700 md:col-span-2 xl:col-span-3">Tipo de operación
          <select className="input mt-1 max-w-md" value={operationMode} onChange={(event) => setOperationMode(event.target.value as ReceptionMode)}>
            <option value="entrada">Registrar entrada / recepción</option>
            <option value="devolucion">Registrar devolución</option>
            <option value="salida">Registrar salida</option>
          </select>
        </label>
        {operationMode === "entrada" ? <>
          <CatalogSearchField
            id="reception-disk"
            label="Disco"
            value={diskId}
            options={data.discos.filter((item) => item.estado !== "Retirado" && item.estado !== "Destruido")
              .map((item) => ({ value: item.id, label: `${item.clave} · ${item.numeroSerie || "Sin serie"} · ${item.terminal || "Sin terminal"}` }))}
            placeholder="Escribe la clave o serie del disco"
            required
            onChange={(selected) => {
              setDiskId(selected);
              setTerminal(data.discos.find((item) => item.id === selected)?.terminal ?? "");
            }}
          />
          <label className="block text-sm font-semibold text-slate-700">Terminal de recepción<input className="input mt-1" required maxLength={120} value={terminal} onChange={(event) => setTerminal(event.target.value)} /></label>
          <label className="block text-sm font-semibold text-slate-700">Recibido por<input className="input mt-1" required maxLength={100} value={receivedBy} onChange={(event) => setReceivedBy(event.target.value)} /></label>
          <label className="block text-sm font-semibold text-slate-700">Fecha y hora<input className="input mt-1" required type="datetime-local" max={localDateTimeValue()} value={receivedAt} onChange={(event) => setReceivedAt(event.target.value)} /></label>
          <label className="block text-sm font-semibold text-slate-700 md:col-span-2">Condición al llegar<input className="input mt-1" required maxLength={500} value={condition} onChange={(event) => setCondition(event.target.value)} placeholder="Ej. Sellado, con golpes, sin accesorios…" /></label>
          {disk && <p className="text-xs text-slate-500 xl:col-span-3">Identificación: {disk.clave} · Serie: {disk.numeroSerie || "No registrada"} · Estado: {disk.estado} · Unidad: {disk.unidad || "No asignada"}</p>}
          <fieldset className="border border-slate-200 p-4 md:col-span-2 xl:col-span-3">
            <legend className="px-2 text-sm font-bold text-slate-800">Lista de verificación obligatoria · {checklistItems.filter((item) => checklist[item.id]).length}/{checklistItems.length}</legend>
            <div className="grid gap-3 sm:grid-cols-2">{checklistItems.map((item) => <label key={item.id} className="flex items-start gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={checklist[item.id]} onChange={(event) => setChecklist((current) => ({ ...current, [item.id]: event.target.checked }))} />
              <span>{item.label}</span>
            </label>)}</div>
            {!checklistComplete && <p className="mt-3 text-xs text-amber-700">Completa los cuatro puntos para registrar y poder concluir esta recepción.</p>}
          </fieldset>
        </> : <>
          <div className="md:col-span-2">
            <CatalogSearchField
              id="reception-active-entry"
              label="Recepción activa"
              value={transitionReceiptId}
              options={activeReceipts.map((receipt) => ({ value: receipt.id, label: `${receipt.id} · ${receipt.discoClave} · ${receipt.terminal}` }))}
              placeholder="Escribe el folio, disco o terminal"
              required
              onChange={(value) => {
              const selected = activeReceipts.find((receipt) => receipt.id === value);
              setTransitionReceiptId(value);
              setReceivedBy(selected?.recibidoPor ?? "");
              setTransitionChecklist({
                serial: selected?.checklist.includes("serial") ?? false,
                condition: selected?.checklist.includes("condition") ?? false,
                documents: selected?.checklist.includes("documents") ?? false,
                location: selected?.checklist.includes("location") ?? false,
              });
              }}
            />
          </div>
          {selectedTransitionReceipt && <p className="text-xs text-slate-500 md:col-span-2 xl:col-span-3">Checklist: {selectedTransitionReceipt.checklist.length}/{checklistItems.length} verificaciones. {selectedTransitionReceipt.checklist.length < checklistItems.length ? "Esta recepción se registró antes del checklist; el backend impedirá concluirla hasta que sea revisada." : "Verificaciones completas."}</p>}
          {selectedTransitionReceipt && selectedTransitionReceipt.checklist.length < checklistItems.length && <fieldset className="border border-amber-200 bg-amber-50/50 p-4 md:col-span-2 xl:col-span-3">
            <legend className="px-2 text-sm font-bold text-slate-800">Completar verificaciones faltantes</legend>
            <div className="grid gap-3 sm:grid-cols-2">{checklistItems.map((item) => <label key={item.id} className="flex items-start gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={transitionChecklist[item.id]} onChange={(event) => setTransitionChecklist((current) => ({ ...current, [item.id]: event.target.checked }))} />
              <span>{item.label}</span>
            </label>)}</div>
          </fieldset>}
          <label className="block text-sm font-semibold text-slate-700">Responsable<input className="input mt-1" required maxLength={100} value={receivedBy} onChange={(event) => setReceivedBy(event.target.value)} /></label>
          <label className="block text-sm font-semibold text-slate-700 md:col-span-2 xl:col-span-3">Observación de cierre<textarea className="input mt-1" required minLength={5} maxLength={1000} rows={3} value={transitionNoteDraft} onChange={(event) => setTransitionNoteDraft(event.target.value)} placeholder={operationMode === "devolucion" ? "Indica quién recibe el disco y en qué condiciones." : "Indica el motivo de la salida y quién recibe el disco."} /></label>
        </>}
        <div className="flex flex-wrap items-center justify-between gap-3 md:col-span-2 xl:col-span-3">
          <p role="status" className={`text-xs ${draftStatus === "Error al guardar" ? "text-red-700" : "text-slate-500"}`}>Borrador: {draftStatus}</p>
          <Button type="submit" disabled={saving || (operationMode === "entrada" && !checklistComplete) || (operationMode !== "entrada" && (!selectedTransitionReceipt || !checklistItems.every((item) => transitionChecklist[item.id]) || transitionNoteDraft.trim().length < 5))}>
            {saving ? "Guardando…" : operationMode === "entrada" ? "Registrar recepción" : operationMode === "devolucion" ? "Confirmar devolución" : "Confirmar salida"}
          </Button>
        </div>
      </form>
    </section>

    <section aria-label="Recepciones registradas">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="reception-search">Buscar recepciones</label>
        <input id="reception-search" className="input w-full sm:max-w-md" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar disco, terminal o responsable" />
        <label className="sr-only" htmlFor="reception-status">Filtrar por estado</label>
        <select id="reception-status" className="input sm:w-56" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>Todas</option>{["Recibido", "En revisión", "Devuelto", "Salida registrada"].map((status) => <option key={status}>{status}</option>)}</select>
      </div>
      <div className="overflow-x-auto border-y border-slate-200 bg-white">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="bg-slate-100 text-xs uppercase tracking-wider text-slate-500"><tr><th className="px-4 py-3">Disco / terminal</th><th className="px-4 py-3">Recibido</th><th className="px-4 py-3">Condición</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3">Incidencias abiertas</th><th className="px-4 py-3">Acciones</th></tr></thead>
          <tbody className="divide-y divide-slate-200">
            {loading ? <tr><td className="p-8 text-center text-slate-500" colSpan={6}>Cargando recepciones…</td></tr>
              : visibleReceipts.length ? visibleReceipts.map((receipt) => {
                const openIncidents = data.incidencias.filter((incident) => incident.discoId === receipt.discoId && incident.estado !== "Solucionado").length;
                const isActive = receipt.estado === "Recibido" || receipt.estado === "En revisión";
                return <tr key={receipt.id}>
                  <td className="px-4 py-3 align-top"><Link className="font-semibold text-blue-700 hover:underline" to={`/discos?disk=${encodeURIComponent(receipt.discoId)}`}>{receipt.discoClave}</Link><p className="mt-1 text-xs text-slate-500">{receipt.terminal}</p></td>
                  <td className="px-4 py-3 align-top"><p>{new Date(receipt.fechaRecepcion).toLocaleString("es-MX")}</p><p className="mt-1 text-xs text-slate-500">{receipt.recibidoPor}</p></td>
                  <td className="max-w-xs px-4 py-3 align-top text-slate-600">{receipt.condicionLlegada}{receipt.notaSalida && <p className="mt-1 text-xs text-slate-500">Cierre: {receipt.notaSalida}</p>}</td>
                  <td className="px-4 py-3 align-top"><span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">{receipt.estado}</span></td>
                  <td className="px-4 py-3 align-top">{openIncidents ? <span className="font-semibold text-amber-700">{openIncidents} pendiente(s)</span> : <span className="text-slate-500">Ninguna</span>}</td>
                  <td className="px-4 py-3 align-top"><div className="flex flex-wrap gap-2">
                    {isActive && receipt.estado === "Recibido" && <Button type="button" onClick={() => void startReview(receipt)} disabled={saving}>Iniciar revisión</Button>}
                    {isActive && <Button type="button" variant="secondary" onClick={() => askForTransition(receipt, "Devuelto")}>Registrar devolución</Button>}
                    {isActive && <Button type="button" variant="secondary" onClick={() => askForTransition(receipt, "Salida registrada")}>Registrar salida</Button>}
                    <Link className="self-center text-xs font-semibold text-slate-600 underline" to={`/revisiones/nueva?disk=${encodeURIComponent(receipt.discoId)}`}>Abrir ficha de revisión</Link>
                    <AssetPhotoGallery assetId={`recepcion:${receipt.id}`} assetLabel={`recepción ${receipt.discoClave}`} />
                  </div></td>
                </tr>;
              }) : <tr><td className="p-8 text-center text-slate-500" colSpan={6}>{loading ? "Cargando…" : "No hay recepciones que coincidan con los filtros."}</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
    <section className="mt-6 border-y border-slate-200 bg-white p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><h2 className="text-sm font-bold text-slate-900">Comentarios internos</h2><p className="mt-1 text-xs text-slate-500">Notas para coordinar la recepción y su revisión.</p></div>
        <CatalogSearchField
          id="reception-comment-entry"
          label="Recepción"
          value={activeCommentReceiptId}
          options={receipts.map((receipt) => ({ value: receipt.id, label: `${receipt.id} · ${receipt.discoClave} · ${receipt.terminal}` }))}
          placeholder="Busca un folio de recepción"
          disabled={!receipts.length}
          className="input mt-1 min-w-64"
          onChange={setCommentReceiptId}
        />
      </div>
      {activeCommentReceiptId ? <OperationalCommentsPanel key={`RECEPCION:${activeCommentReceiptId}`} tipo="RECEPCION" id={activeCommentReceiptId} /> : <p className="mt-3 text-xs text-slate-500">Registra una recepción para agregar comentarios.</p>}
    </section>

    {pendingTransition && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <form className="w-full max-w-lg space-y-4 border border-slate-200 bg-white p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="reception-close-title" onSubmit={saveTransition}>
        <div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Trazabilidad requerida</p><h2 id="reception-close-title" className="mt-1 text-xl font-bold text-slate-950">{pendingTransition.status === "Devuelto" ? "Registrar devolución" : "Registrar salida"}</h2><p className="mt-2 text-sm text-slate-600">{pendingTransition.receipt.discoClave} · {pendingTransition.receipt.terminal}</p></div>
        <label className="block text-sm font-semibold text-slate-700">Responsable<input className="input mt-1" required maxLength={100} value={receivedBy || pendingTransition.receipt.recibidoPor} onChange={(event) => setReceivedBy(event.target.value)} /></label>
        <label className="block text-sm font-semibold text-slate-700">Observación de cierre<textarea className="input mt-1" required minLength={5} maxLength={1000} rows={3} value={transitionNote} onChange={(event) => setTransitionNote(event.target.value)} placeholder="Indica quién recibe el disco o el motivo de la salida." /></label>
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4"><Button type="button" variant="secondary" disabled={saving} onClick={() => setPendingTransition(null)}>Cancelar</Button><Button type="submit" disabled={saving || transitionNote.trim().length < 5}>{saving ? "Guardando…" : "Confirmar"}</Button></div>
      </form>
    </div>}
  </main>;
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <article className="border-y border-slate-200 bg-white px-4 py-3"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold text-slate-950">{value}</p><p className="mt-1 text-xs text-slate-500">{detail}</p></article>;
}

export default DiskReceptionPage;
