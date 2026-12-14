import { useEffect, useState } from "react";
import { deleteUserPreference, fetchUserPreferences, saveUserPreference } from "../../services/api";

export default function DiskFavoriteButton({ diskId }: { diskId: string }) {
  const [favorite, setFavorite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchUserPreferences("FAVORITO").then((items) => {
      if (active) setFavorite(items.some((item) => item.clave === diskId));
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : "No se pudo consultar favoritos.");
    });
    return () => { active = false; };
  }, [diskId]);

  async function toggle() {
    setBusy(true);
    setError("");
    try {
      if (favorite) await deleteUserPreference("FAVORITO", diskId);
      else await saveUserPreference({ tipo: "FAVORITO", clave: diskId, valor: diskId });
      setFavorite(!favorite);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo actualizar favoritos.");
    } finally {
      setBusy(false);
    }
  }

  return <div>
    <button type="button" className="border border-amber-300 px-3 py-2 text-sm font-semibold text-amber-800 disabled:opacity-50" disabled={busy} onClick={() => void toggle()}>
      {busy ? "Guardando…" : favorite ? "★ Quitar de favoritos" : "☆ Guardar favorito"}
    </button>
    {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
  </div>;
}
