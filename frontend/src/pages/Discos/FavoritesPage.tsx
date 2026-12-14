import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AssetWorkspaceNav from "../../components/common/AssetWorkspaceNav";
import { deleteUserPreference, fetchDisks, fetchUserPreferences } from "../../services/api";
import type { DiskRecord } from "../../context/OperationsContext";

export default function FavoritesPage() {
  const [disks, setDisks] = useState<DiskRecord[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([fetchUserPreferences("FAVORITO"), fetchDisks()])
      .then(([preferences, allDisks]) => {
        if (!active) return;
        setFavoriteIds(preferences.map((item) => item.clave));
        setDisks(allDisks);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar favoritos.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function remove(diskId: string) {
    try {
      await deleteUserPreference("FAVORITO", diskId);
      setFavoriteIds((current) => current.filter((id) => id !== diskId));
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "No se pudo quitar el favorito.");
    }
  }

  const favorites = disks.filter((disk) => favoriteIds.includes(disk.id));
  return <main className="mx-auto max-w-6xl">
    <header className="mb-7">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">Preferencias de cuenta</p>
      <h1 className="mt-2 text-3xl font-bold text-slate-950">Favoritos</h1>
      <p className="mt-2 text-sm text-slate-500">Tus discos guardados están disponibles al iniciar sesión desde cualquiera de tus dispositivos.</p>
    </header>
    <AssetWorkspaceNav workspace="inventory" />
    {error && <div role="alert" className="mb-4 border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
    <section className="space-y-2">
      {loading ? <p className="border-y border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Cargando favoritos…</p>
        : favorites.length ? favorites.map((disk) => <article key={disk.id} className="flex flex-wrap items-center justify-between gap-3 border-y border-slate-200 bg-white p-4">
          <div><Link className="font-bold text-blue-700 hover:underline" to={`/discos?disk=${encodeURIComponent(disk.id)}`}>{disk.clave}</Link><p className="mt-1 text-xs text-slate-500">{disk.marca} {disk.modelo} · {disk.terminal || "Almacén central"} · {disk.estado}</p></div>
          <button type="button" className="text-xs font-semibold text-slate-600 underline" onClick={() => void remove(disk.id)}>Quitar favorito</button>
        </article>)
          : <p className="border-y border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Aún no tienes discos favoritos. Guarda uno desde su ficha.</p>}
    </section>
  </main>;
}
