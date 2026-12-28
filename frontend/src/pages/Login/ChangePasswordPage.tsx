import { useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { changeOwnPassword } from "../../services/authService";

export default function ChangePasswordPage() {
  const { user, signOut, refreshCurrentUser } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  if (!user) return <Navigate to="/login" replace />;
  if (!user.debeCambiarPassword) return <Navigate to="/dashboard" replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (newPassword !== confirmation) {
      setError("La confirmación no coincide con la nueva contraseña.");
      return;
    }
    if (currentPassword === newPassword) {
      setError("La nueva contraseña debe ser distinta de la temporal.");
      return;
    }
    setSaving(true);
    try {
      await changeOwnPassword(currentPassword, newPassword);
      await refreshCurrentUser();
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "No se pudo actualizar la contraseña.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-950 px-4 py-8 text-slate-100">
      <section className="w-full max-w-lg border border-white/10 bg-slate-900 p-6 shadow-2xl sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-300">Seguridad de la cuenta</p>
        <h1 className="mt-2 text-2xl font-bold">Cambia tu contraseña temporal</h1>
        <p className="mt-3 text-sm text-slate-300">Antes de continuar, establece una contraseña nueva de al menos 12 caracteres. No la compartas ni la reutilices.</p>
        <form className="mt-6 space-y-4" onSubmit={(event) => void submit(event)}>
          <label className="block text-sm font-semibold">Contraseña temporal actual
            <input className="input mt-1 w-full" type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
          </label>
          <label className="block text-sm font-semibold">Nueva contraseña
            <input className="input mt-1 w-full" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
          </label>
          <label className="block text-sm font-semibold">Confirma la nueva contraseña
            <input className="input mt-1 w-full" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
          </label>
          {error && <p role="alert" className="border-l-4 border-red-500 bg-red-950/40 px-3 py-2 text-sm text-red-200">{error}</p>}
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={saving} className="rounded bg-cyan-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-cyan-600 disabled:opacity-50">
              {saving ? "Actualizando…" : "Actualizar y continuar"}
            </button>
            <button type="button" disabled={saving} onClick={() => void signOut()} className="rounded border border-white/20 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/5">
              Cerrar sesión
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
