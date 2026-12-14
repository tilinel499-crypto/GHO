import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AssetWorkspaceNav from "../../components/common/AssetWorkspaceNav";
import { fetchDiskTrash, restoreDiskFromTrash, type TrashedDisk } from "../../services/api";

export default function PapeleraPage() {
  const [disks, setDisks] = useState<TrashedDisk[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadTrash() {
    setLoading(true);
    setError("");
    try {
      setDisks(await fetchDiskTrash());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudo consultar la papelera.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadTrash(); }, []);

  async function restore(disk: TrashedDisk) {
    setBusyId(disk.id);
    setError("");
    setNotice("");
    try {
      await restoreDiskFromTrash(disk.id);
      setDisks((current) => current.filter((item) => item.id !== disk.id));
      setNotice(`${disk.clave} se restauró; su ciclo de vida y sus movimientos no fueron alterados.`);
    } catch (restoreError) {
      setError(restoreError instanceof Error ? restoreError.message : "No se pudo restaurar el disco.");
    } finally {
      setBusyId(null);
    }
  }

  return <main className="mx-auto max-w-6xl">
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">Administración · recuperación</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-950">Papelera de discos</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-500">Los registros se conservan hasta una purga manual. Solo Supervisores y Administradores pueden restaurarlos.</p>
      </div>
      <Link to="/discos" className="border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Volver al inventario</Link>
    </header>
    <AssetWorkspaceNav workspace="inventory" />
    {error && <div role="alert" className="mb-4 border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
    {notice && <div role="status" className="mb-4 border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}
    <section className="border-y border-slate-200 bg-white">
      {loading ? <p className="p-8 text-center text-sm text-slate-500">Cargando papelera…</p>
        : disks.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">No hay discos en la papelera.</p>
          : <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Disco</th><th className="px-4 py-3">Eliminado</th><th className="px-4 py-3">Responsable</th><th className="px-4 py-3">Motivo</th><th className="px-4 py-3">Acción</th></tr></thead>
              <tbody>{disks.map((disk) => <tr key={disk.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-semibold text-slate-900">{disk.clave}<span className="block text-xs font-normal text-slate-500">{disk.numeroSerie || "Sin número de serie"} · {disk.estado}</span></td>
                <td className="px-4 py-3 text-slate-600">{new Date(disk.fechaEliminacion).toLocaleString("es-MX")}</td>
                <td className="px-4 py-3 text-slate-600">{disk.eliminadoPor}</td>
                <td className="max-w-sm px-4 py-3 text-slate-600">{disk.motivo}</td>
                <td className="px-4 py-3"><button type="button" className="font-semibold text-blue-700 underline disabled:opacity-50" disabled={busyId === disk.id} onClick={() => void restore(disk)}>{busyId === disk.id ? "Restaurando…" : "Restaurar"}</button></td>
              </tr>)}</tbody>
            </table>
          </div>}
    </section>
  </main>;
}
