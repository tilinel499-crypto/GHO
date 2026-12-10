import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useOperations, type DiskReceptionRecord } from "../../context/OperationsContext";
import { changeDiskReceptionStatus, createDiskReception, fetchDiskReceptions, fetchDisks, fetchIncidents } from "../../services/api";
import Button from "../../components/ui/Button";

type ReceptionStatus = DiskReceptionRecord["estado"];
type PendingTransition = { receipt: DiskReceptionRecord; status: ReceptionStatus } | null;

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
  const [pendingTransition, setPendingTransition] = useState<PendingTransition>(null);
  const [transitionNote, setTransitionNote] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([fetchDisks(), fetchDiskReceptions(), fetchIncidents()])
      .then(([disks, loadedReceipts, incidents]) => {
        if (!active) return;
        setData((current) => ({ ...current, discos: disks, incidencias: incidents }));
        setReceipts(loadedReceipts);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudo cargar la bandeja de recepción.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [setData]);

  const activeReceipts = receipts.filter((receipt) => receipt.estado === "Recibido" || receipt.estado === "En revisión");
  const visibleReceipts = useMemo(() => receipts.filter((receipt) => {
    const disk = data.discos.find((item) => item.id === receipt.discoId);
    const text = `${receipt.discoClave} ${receipt.terminal} ${receipt.recibidoPor} ${receipt.condicionLlegada} ${disk?.estado ?? ""}`.toLocaleLowerCase("es-MX");
    return (statusFilter === "Todas" || receipt.estado === statusFilter) && text.includes(query.trim().toLocaleLowerCase("es-MX"));
  }), [data.discos, query, receipts, statusFilter]);
  const disk = data.discos.find((item) => item.id === diskId);

  async function submitReception(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const saved = await createDiskReception({
        discoId: diskId,
        terminal: terminal.trim(),
        recibidoPor: receivedBy.trim(),
        condicionLlegada: condition.trim(),
        fechaRecepcion: receivedAt,
      });
      setReceipts((current) => [saved, ...current]);
      setDiskId("");
      setTerminal("");
      setReceivedBy("");
      setCondition("");
      setReceivedAt(localDateTimeValue());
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
      <h2 className="text-lg font-bold text-slate-900">Registrar llegada</h2>
      <p className="mt-1 text-sm text-slate-500">Cada disco solo puede tener una recepción activa a la vez.</p>
      <form className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3" onSubmit={submitReception}>
        <label className="block text-sm font-semibold text-slate-700">Disco
          <select className="input mt-1" required value={diskId} onChange={(event) => {
            const selected = event.target.value;
            setDiskId(selected);
            setTerminal(data.discos.find((item) => item.id === selected)?.terminal ?? "");
          }}>
            <option value="">Selecciona un disco</option>
            {data.discos.filter((item) => item.estado !== "Retirado" && item.estado !== "Destruido").map((item) => <option key={item.id} value={item.id}>{item.clave} · {item.terminal || "Sin terminal"}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold text-slate-700">Terminal de recepción<input className="input mt-1" required maxLength={120} value={terminal} onChange={(event) => setTerminal(event.target.value)} /></label>
        <label className="block text-sm font-semibold text-slate-700">Recibido por<input className="input mt-1" required maxLength={100} value={receivedBy} onChange={(event) => setReceivedBy(event.target.value)} /></label>
        <label className="block text-sm font-semibold text-slate-700">Fecha y hora<input className="input mt-1" required type="datetime-local" max={localDateTimeValue()} value={receivedAt} onChange={(event) => setReceivedAt(event.target.value)} /></label>
        <label className="block text-sm font-semibold text-slate-700 md:col-span-2">Condición al llegar<input className="input mt-1" required maxLength={500} value={condition} onChange={(event) => setCondition(event.target.value)} placeholder="Ej. Sellado, con golpes, sin accesorios…" /></label>
        {disk && <p className="text-xs text-slate-500 xl:col-span-3">Identificación: {disk.clave} · Estado de inventario: {disk.estado} · Unidad: {disk.unidad || "No asignada"}</p>}
        <div className="md:col-span-2 xl:col-span-3"><Button type="submit" disabled={saving}>{saving ? "Guardando…" : "Registrar recepción"}</Button></div>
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
                  </div></td>
                </tr>;
              }) : <tr><td className="p-8 text-center text-slate-500" colSpan={6}>{loading ? "Cargando…" : "No hay recepciones que coincidan con los filtros."}</td></tr>}
          </tbody>
        </table>
      </div>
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
