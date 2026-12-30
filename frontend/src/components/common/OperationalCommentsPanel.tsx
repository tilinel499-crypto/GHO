import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../../context/AuthContext";
import { createOperationalComment, fetchOperationalComments, subscribeToOperationalUpdates, type OperationalComment } from "../../services/api";
import AssetPhotoGallery from "./AssetPhotoGallery";

export default function OperationalCommentsPanel({ tipo, id, onActivityChanged }: { tipo: string; id: string; onActivityChanged?: () => void }) {
  const { user } = useAuth();
  const isModerator = user?.rol === "Administrador" || user?.rol === "Supervisor";
  const [comments, setComments] = useState<OperationalComment[]>([]);
  const [draft, setDraft] = useState("");
  const [replyDraft, setReplyDraft] = useState("");
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [privateNote, setPrivateNote] = useState(false);
  const [important, setImportant] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadComments() {
      try {
        const loaded = await fetchOperationalComments(tipo, id);
        if (active) {
          setComments(loaded);
          setError("");
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los comentarios.");
      }
    }
    void loadComments();
    const unsubscribe = subscribeToOperationalUpdates(() => { void loadComments(); });
    return () => { active = false; unsubscribe(); };
  }, [id, tipo]);

  async function submitComment(event: FormEvent<HTMLFormElement>, parentId?: number) {
    event.preventDefault();
    const content = (parentId ? replyDraft : draft).trim();
    if (content.length < 2) return;
    setBusy(true);
    setError("");
    try {
      const saved = await createOperationalComment(tipo, id, content, {
        comentarioPadreId: parentId,
        importante: !parentId && important,
        privado: !parentId && privateNote,
      });
      setComments((current) => [saved, ...current]);
      onActivityChanged?.();
      if (parentId) {
        setReplyDraft("");
        setReplyTo(null);
      } else {
        setDraft("");
        setPrivateNote(false);
        setImportant(false);
      }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar el comentario.");
    } finally {
      setBusy(false);
    }
  }

  function renderComment(comment: OperationalComment, nested = false) {
    const replies = comments.filter((item) => item.comentarioPadreId === comment.id);
    return <article key={comment.id} className={`${nested ? "ml-4 border-l-2 border-slate-200 pl-3" : "border-l-2 border-blue-200 pl-3"} mt-3`}>
      <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
        <strong className="text-slate-600">{comment.usuario}</strong><time>{new Date(comment.fecha).toLocaleString("es-MX")}</time>
        {comment.importante && <span className="bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">Importante</span>}
        {comment.privado && <span className="bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">Solo supervisión</span>}
      </div>
      <p className="mt-1 whitespace-pre-wrap text-xs text-slate-700">{comment.contenido}</p>
      <AssetPhotoGallery assetId={`comentario:${comment.id}`} assetLabel={`comentario ${comment.id}`} allowCollaborationUpload={tipo === "SEGUIMIENTO_OPERATIVO"} />
      {!nested && <button type="button" className="mt-2 text-[10px] font-semibold text-blue-700 underline" onClick={() => { setReplyTo(replyTo === comment.id ? null : comment.id); setReplyDraft(""); }}>Responder</button>}
      {!nested && replyTo === comment.id && <form className="mt-2 flex flex-col gap-2 sm:flex-row" onSubmit={(event) => void submitComment(event, comment.id)}>
        <textarea className="input min-h-14 flex-1 text-xs" maxLength={5000} required value={replyDraft} onChange={(event) => setReplyDraft(event.target.value)} placeholder="Escribe una respuesta. Usa @usuario para mencionar…" />
        <div className="flex items-start gap-2 sm:flex-col">
          <button className="border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50" disabled={busy || replyDraft.trim().length < 2}>{busy ? "Guardando…" : "Responder"}</button>
          <button type="button" className="px-2 py-2 text-xs text-slate-500 underline" onClick={() => setReplyTo(null)}>Cancelar</button>
        </div>
      </form>}
      {replies.map((reply) => renderComment(reply, true))}
    </article>;
  }

  const roots = comments.filter((comment) => comment.comentarioPadreId == null);
  return <section className="mt-4 border-t border-slate-100 pt-3">
    <h3 className="text-xs font-bold text-slate-800">Comentarios y conversaciones</h3>
    <form className="mt-2 space-y-2" onSubmit={(event) => void submitComment(event)}>
      <textarea className="input min-h-16 w-full text-xs" maxLength={5000} required value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Agrega una observación. Escribe @usuario para notificar a un compañero…" />
      <p className="text-[10px] text-slate-500">Las menciones a usuarios activos generan una notificación dentro de la aplicación.</p>
      {isModerator && <div className="flex flex-wrap gap-4 text-xs text-slate-600">
        <label className="flex items-center gap-2"><input type="checkbox" checked={important} onChange={(event) => setImportant(event.target.checked)} />Marcar importante</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={privateNote} onChange={(event) => setPrivateNote(event.target.checked)} />Nota privada (solo Administradores y Supervisores)</label>
      </div>}
      <button className="border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50" disabled={busy || draft.trim().length < 2}>{busy ? "Guardando…" : "Agregar comentario"}</button>
    </form>
    {roots.map((comment) => renderComment(comment))}
    {!roots.length && <p className="mt-2 text-xs text-slate-500">Todavía no hay comentarios.</p>}
    {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
  </section>;
}
