import type { FormEvent } from "react";
import Button from "../ui/Button";

interface StatusReasonDialogProps {
  title: string;
  description: string;
  submitLabel: string;
  note: string;
  onNoteChange: (value: string) => void;
  result?: string;
  onResultChange?: (value: string) => void;
  requireResult?: boolean;
  onCancel: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  saving?: boolean;
}

function StatusReasonDialog({ title, description, submitLabel, note, onNoteChange, result, onResultChange, requireResult = false, onCancel, onSubmit, saving = false }: StatusReasonDialogProps) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" role="presentation">
    <form className="w-full max-w-lg space-y-4 border border-slate-200 bg-white p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="status-reason-title" onSubmit={onSubmit}>
      <div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Trazabilidad requerida</p><h2 id="status-reason-title" className="mt-1 text-xl font-bold text-slate-950">{title}</h2><p className="mt-2 text-sm leading-5 text-slate-600">{description}</p></div>
      {requireResult && <label className="block text-sm font-semibold text-slate-700">Resultado de la orden<select className="input mt-1" required value={result ?? ""} onChange={(event) => onResultChange?.(event.target.value)}><option value="" disabled>Selecciona el resultado</option><option>Volvió a operación</option><option>Quedó pendiente</option><option>Fue reemplazado</option></select></label>}
      <label className="block text-sm font-semibold text-slate-700">Resultado o motivo<textarea className="input mt-1" rows={4} required minLength={10} maxLength={1000} value={note} onChange={(event) => onNoteChange(event.target.value)} placeholder="Describe el trabajo realizado o la razón para reabrir..." /></label>
      <div className="flex justify-end gap-2 border-t border-slate-200 pt-4"><Button type="button" variant="secondary" aria-label="Cerrar" disabled={saving} onClick={onCancel}>Cancelar</Button><Button type="submit" disabled={saving || note.trim().length < 10 || (requireResult && !result)}>{saving ? "Guardando…" : submitLabel}</Button></div>
    </form>
  </div>;
}

export default StatusReasonDialog;