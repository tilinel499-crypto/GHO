import { useEffect, useState } from "react";
import {
  deleteDisk,
  fetchDiskVersions,
  restoreDiskVersion,
  type DiskVersion,
} from "../../services/api";
import type { DiskRecord } from "../../context/OperationsContext";
import OperationalCommentsPanel from "../../components/common/OperationalCommentsPanel";

export default function DiskGovernancePanel({ disk, onUpdated, onDeleted, onActivityChanged }: {
  disk: DiskRecord;
  onUpdated: (disk: DiskRecord) => void;
  onDeleted: () => void;
  onActivityChanged: () => void;
}) {
  const [versions, setVersions] = useState<DiskVersion[]>([]);
  const [restoreReason, setRestoreReason] = useState("");
  const [deleteReason, setDeleteReason] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetchDiskVersions(disk.id)
      .then((loadedVersions) => {
        if (!active) return;
        setVersions(loadedVersions);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudo cargar el historial del disco.");
      });
    return () => { active = false; };
  }, [disk.id]);

  async function restore(version: DiskVersion) {
    if (restoreReason.trim().length < 5) {
      setError("Indica un motivo de al menos cinco caracteres para restaurar.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const updated = await restoreDiskVersion(disk.id, version.id, restoreReason.trim());
      onUpdated(updated);
      onActivityChanged();
      setRestoreReason("");
      setNotice("Se restauraron únicamente los campos administrativos. Los movimientos y el ciclo de vida se conservaron.");
      try {
        setVersions(await fetchDiskVersions(disk.id));
      } catch (loadError) {
        setError(loadError instanceof Error
          ? `La restauración se aplicó, pero el historial no se pudo actualizar: ${loadError.message}`
          : "La restauración se aplicó, pero el historial no se pudo actualizar.");
      }
    } catch (restoreError) {
      setError(restoreError instanceof Error ? restoreError.message : "No se pudo restaurar la versión.");
    } finally {
      setBusy(false);
    }
  }

  async function moveToTrash() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    if (deleteReason.trim().length < 5) {
      setError("Indica un motivo de al menos cinco caracteres para enviar a papelera.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await deleteDisk(disk.id, deleteReason.trim());
      onDeleted();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "No se pudo enviar el disco a papelera.");
      setConfirmDelete(false);
    } finally {
      setBusy(false);
    }
  }

  return <section className="space-y-5 border-t border-slate-200 pt-4">
    <div>
      <h3 className="text-sm font-bold text-slate-900">Versiones y recuperación administrativa</h3>
      <p className="mt-1 text-xs text-slate-500">La restauración no cambia ubicación, estado operativo, etapa ni movimientos históricos.</p>
      <label className="mt-3 block text-xs font-semibold text-slate-700">Motivo de restauración
        <input className="input mt-1" maxLength={500} value={restoreReason} onChange={(event) => setRestoreReason(event.target.value)} />
      </label>
      {versions.length ? <ol className="mt-3 space-y-2">{versions.map((version) => <li key={version.id} className="flex flex-wrap items-center justify-between gap-2 border border-slate-200 p-3">
        <div><p className="text-xs font-semibold text-slate-800">{new Date(version.fecha).toLocaleString("es-MX")} · {version.usuario}</p><p className="mt-1 text-xs text-slate-500">{version.motivo}</p></div>
        <button type="button" className="text-xs font-semibold text-blue-700 underline disabled:opacity-50" disabled={busy || restoreReason.trim().length < 5} onClick={() => void restore(version)}>Restaurar campos administrativos</button>
      </li>)}</ol> : <p className="mt-3 text-xs text-slate-500">No hay versiones almacenadas.</p>}
    </div>
    <OperationalCommentsPanel tipo="DISCO" id={disk.id} onActivityChanged={onActivityChanged} />
    <div className="border-t border-red-100 pt-4">
      <h3 className="text-sm font-bold text-slate-900">Enviar a papelera</h3>
      <p className="mt-1 text-xs text-slate-500">El disco se ocultará del inventario y se podrá restaurar. No se elimina físicamente.</p>
      <label className="mt-2 block text-xs font-semibold text-slate-700">Motivo
        <input className="input mt-1" maxLength={500} value={deleteReason} onChange={(event) => { setDeleteReason(event.target.value); setConfirmDelete(false); }} />
      </label>
      <div className="mt-2 flex gap-2">
        <button type="button" className="border border-red-300 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50" disabled={busy || deleteReason.trim().length < 5} onClick={() => void moveToTrash()}>{busy ? "Procesando…" : confirmDelete ? "Confirmar envío a papelera" : "Enviar a papelera"}</button>
        {confirmDelete && <button type="button" className="px-3 py-2 text-xs text-slate-600 underline" onClick={() => setConfirmDelete(false)}>Cancelar</button>}
      </div>
    </div>
    {error && <p role="alert" className="border-l-4 border-red-500 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="border-l-4 border-emerald-500 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}
  </section>;
}
