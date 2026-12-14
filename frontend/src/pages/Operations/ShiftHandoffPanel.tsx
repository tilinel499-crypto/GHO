import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  acknowledgeShiftHandoff,
  createShiftHandoff,
  fetchShiftHandoffs,
  type HandoffPendingItem,
  type ShiftHandoffRecord,
} from "../../services/api";

export interface HandoffWorkItem {
  id: string;
  tipo: "Revisión" | "Incidencia" | "Orden";
  folio: string;
  titulo: string;
  terminal: string;
  fechaObjetivo?: string;
}

interface ShiftHandoffPanelProps {
  items: HandoffWorkItem[];
  terminals: string[];
  canManage: boolean;
}

function ShiftHandoffPanel({ items, terminals, canManage }: ShiftHandoffPanelProps) {
  const { user } = useAuth();
  const [handoffs, setHandoffs] = useState<ShiftHandoffRecord[]>([]);
  const [terminalDraft, setTerminalDraft] = useState("");
  const [note, setNote] = useState("");
  const [selection, setSelection] = useState<{ terminal: string; ids: Set<string> } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetchShiftHandoffs().then((items) => {
      if (active) setHandoffs(items);
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar las entregas recientes.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const selectedTerminal = terminalDraft || terminals[0] || "";
  const terminalWorkItems = useMemo(() => items.filter((item) => item.terminal === selectedTerminal), [items, selectedTerminal]);
  const selectedIds = selection?.terminal === selectedTerminal
    ? selection.ids
    : new Set(terminalWorkItems.slice(0, 100).map((item) => item.id));
  const selectedItems = terminalWorkItems.filter((item) => selectedIds.has(item.id));

  function chooseTerminal(value: string) {
    setTerminalDraft(value);
    setSelection(null);
  }

  function toggleItem(id: string) {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else if (next.size < 100) next.add(id);
    setSelection({ terminal: selectedTerminal, ids: next });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTerminal = selectedTerminal.trim();
    const cleanNote = note.trim();
    if (!cleanTerminal || (!cleanNote && selectedItems.length === 0)) return;

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const saved = await createShiftHandoff({
        terminal: cleanTerminal,
        nota: cleanNote,
        pendientes: selectedItems.map((item): HandoffPendingItem => ({
          tipo: item.tipo === "Revisión" ? "Revision" : item.tipo,
          folio: item.folio,
          titulo: item.titulo,
          fechaObjetivo: item.fechaObjetivo || null,
        })),
      });
      setHandoffs((current) => [saved, ...current].slice(0, 20));
      setNote("");
      setNotice("Entrega guardada. El siguiente turno puede confirmar que la recibió.");
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar la entrega.");
    } finally {
      setSaving(false);
    }
  }

  async function acknowledge(id: number) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const saved = await acknowledgeShiftHandoff(id);
      setHandoffs((current) => current.map((item) => item.id === saved.id ? saved : item));
      setNotice("Recepción confirmada.");
    } catch (ackError: unknown) {
      setError(ackError instanceof Error ? ackError.message : "No se pudo confirmar la recepción.");
    } finally {
      setSaving(false);
    }
  }

  return <section className="mb-5 border-y border-slate-200 bg-white" aria-labelledby="shift-handoff-heading">
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-4 py-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Control del día</p>
        <h2 id="shift-handoff-heading" className="mt-1 text-lg font-bold text-slate-900">Entrega de turno</h2>
        <p className="mt-1 max-w-2xl text-xs text-slate-600">Guarda pendientes de esta bandeja y una nota breve. Quien recibe confirma desde su cuenta.</p>
      </div>
      <Link to="/reportes/operativos" className="text-xs font-bold text-blue-700 underline">Ver corte de actividad</Link>
    </div>

    {error && <p role="alert" className="mx-4 mt-4 border-l-4 border-red-500 bg-red-50 px-3 py-2 text-xs text-red-800">{error}</p>}
    {notice && <p role="status" className="mx-4 mt-4 border-l-4 border-emerald-500 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">{notice}</p>}

    {canManage && <form className="grid gap-3 p-4 lg:grid-cols-[14rem_1fr]" onSubmit={(event) => void submit(event)}>
      <div className="space-y-3">
        <label className="block text-xs font-semibold text-slate-700">Terminal
          <input className="input mt-1" list="handoff-terminal-options" maxLength={120} required value={selectedTerminal} onChange={(event) => chooseTerminal(event.target.value)} placeholder="Escribe o selecciona terminal" />
          <datalist id="handoff-terminal-options">{terminals.map((item) => <option key={item} value={item} />)}</datalist>
        </label>
        <label className="block text-xs font-semibold text-slate-700">Nota del turno (opcional)
          <textarea className="input mt-1 w-full" rows={3} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Bloqueos, contexto o siguiente paso" />
        </label>
        <button type="submit" className="w-full bg-blue-700 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50" disabled={saving || !selectedTerminal.trim() || (!note.trim() && selectedItems.length === 0)}>
          {saving ? "Guardando…" : "Guardar entrega"}
        </button>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">Pendientes que se entregan</h3>
          <span className="text-xs text-slate-500">{selectedItems.length} seleccionados · máximo 100</span>
        </div>
        {terminalWorkItems.length ? <div className="mt-2 max-h-52 divide-y divide-slate-100 overflow-y-auto border border-slate-200">
          {terminalWorkItems.map((item) => <label key={item.id} className="flex cursor-pointer items-start gap-2 px-3 py-2.5 text-xs hover:bg-slate-50">
            <input type="checkbox" className="mt-0.5" checked={selectedIds.has(item.id)} disabled={!selectedIds.has(item.id) && selectedIds.size >= 100} onChange={() => toggleItem(item.id)} />
            <span className="min-w-0 flex-1"><span className="font-semibold text-slate-900">{item.titulo}</span><span className="ml-1 text-slate-500">· {item.tipo}{item.fechaObjetivo ? ` · vence ${item.fechaObjetivo}` : ""}</span></span>
          </label>)}
        </div> : <p className="mt-2 border border-dashed border-slate-300 p-4 text-xs text-slate-500">No hay pendientes de la bandeja para esta terminal. Puedes guardar solo una nota.</p>}
      </div>
    </form>}

    <div className="border-t border-slate-200 px-4 py-3">
      <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">Entregas recientes</h3>
      {loading ? <p className="mt-2 text-xs text-slate-500">Cargando entregas…</p>
        : handoffs.length ? <ul className="mt-2 divide-y divide-slate-100">{handoffs.slice(0, 5).map((handoff) => <li key={handoff.id} className="flex flex-wrap items-center gap-2 py-2 text-xs">
          <span className={`rounded px-2 py-1 font-bold ${handoff.estado === "RECIBIDA" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}>{handoff.estado === "RECIBIDA" ? "Recibida" : "Pendiente de recepción"}</span>
          <strong className="text-slate-900">{handoff.terminal}</strong>
          <span className="text-slate-500">{new Date(handoff.fechaCreacion).toLocaleString("es-MX")} · entregó {handoff.creadoPor} · {handoff.pendientes.length} pendientes</span>
          {handoff.nota && <span className="basis-full text-slate-600">{handoff.nota}</span>}
          {handoff.pendientes.length > 0 && <span className="basis-full flex flex-wrap gap-x-3 gap-y-1 text-slate-500">{handoff.pendientes.map((item) => <Link key={`${item.tipo}:${item.folio}`} className="underline" to={handoffPendingHref(item)}>{item.tipo} {item.folio}: {item.titulo}</Link>)}</span>}
          {handoff.recibidoPor && <span className="text-emerald-800">Recibió {handoff.recibidoPor}</span>}
          {canManage && handoff.estado === "PENDIENTE" && handoff.creadoPor !== user?.username && <button type="button" disabled={saving} onClick={() => void acknowledge(handoff.id)} className="ml-auto border border-emerald-700 px-3 py-1.5 font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50">Confirmar recepción</button>}
        </li>)}</ul>
          : <p className="mt-2 text-xs text-slate-500">Todavía no hay entregas registradas.</p>}
    </div>
  </section>;
}

function handoffPendingHref(item: HandoffPendingItem) {
  if (item.tipo === "Revision") return `/revisiones/nueva?disk=${encodeURIComponent(item.folio)}`;
  if (item.tipo === "Incidencia") return `/incidencias?incidencia=${encodeURIComponent(item.folio)}`;
  return `/ordenes?orden=${encodeURIComponent(item.folio)}`;
}

export default ShiftHandoffPanel;
