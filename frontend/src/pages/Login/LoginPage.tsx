import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

function LoginPage() {
  const { signIn, user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const destination = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? "/dashboard";
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const transitionOnLogin = useRef(false);

  useEffect(() => {
    if (!loading && user) {
      const state = transitionOnLogin.current ? { loginTransition: Date.now() } : undefined;
      transitionOnLogin.current = false;
      navigate(destination, { replace: true, state });
    }
  }, [destination, loading, navigate, user]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    transitionOnLogin.current = true;
    try {
      await signIn(username, password);
    } catch (reason) {
      transitionOnLogin.current = false;
      setError(reason instanceof Error ? reason.message : "No se pudo iniciar sesión.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page relative isolate grid min-h-screen place-items-center overflow-hidden bg-[#111112] px-5 py-12 text-white">
      <div aria-hidden="true" className="login-orbit pointer-events-none absolute left-1/2 top-1/2 -z-10 aspect-square w-[min(94vw,700px)] -translate-x-1/2 -translate-y-1/2 rounded-full" />
      <Link to="/bienvenida" className="absolute left-6 top-6 text-xs text-white/35 transition hover:text-white/75 sm:left-9 sm:top-8">← Inicio</Link>

      <div className="w-full max-w-sm">
        <section id="acceso" className="mx-auto w-full max-w-[340px] scroll-mt-8">
          <header className="mb-10 text-center">
            <p className="text-sm font-medium uppercase tracking-[0.58em] text-white/80">GHO</p>
            <p className="mt-2 text-[9px] uppercase tracking-[0.34em] text-white/30">Trazabilidad · Operaciones</p>
          </header>

          <form onSubmit={submit} className="space-y-6">
            <label className="block text-[10px] font-medium tracking-wide text-white/40">
              Usuario
              <input className="login-field mt-1 block w-full border-0 border-b bg-transparent px-0 py-2 text-sm text-white outline-none transition placeholder:text-white/35 focus:ring-0" autoComplete="username" autoCapitalize="none" required value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Ingresa tu usuario" />
            </label>
            <label className="block text-[10px] font-medium tracking-wide text-white/40">
              Contraseña
              <input className="login-field mt-1 block w-full border-0 border-b bg-transparent px-0 py-2 text-sm text-white outline-none transition placeholder:text-white/35 focus:ring-0" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Ingresa tu contraseña" />
            </label>
            {error && <p role="alert" className="border-l-2 border-rose-400/70 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">{error}</p>}
            <button disabled={submitting} className="w-full rounded-md border border-white/[0.04] bg-white/[0.075] px-4 py-3 text-[10px] font-medium uppercase tracking-[0.24em] text-white/70 transition hover:border-amber-200/20 hover:bg-white/[0.11] hover:text-white focus:outline-none focus:ring-2 focus:ring-amber-200/30 disabled:cursor-not-allowed disabled:opacity-50">
              {submitting ? "Validando…" : "Iniciar sesión"}
            </button>
          </form>

          <p className="mt-7 text-center text-[10px] text-white/35">Acceso exclusivo para personal autorizado</p>
        </section>
      </div>

      <div aria-label="Acceso seguro" className="absolute bottom-8 left-1/2 grid h-10 w-10 -translate-x-1/2 place-items-center rounded-xl border border-amber-200/15 bg-white/[0.025] text-amber-100/70 shadow-[0_0_24px_rgba(226,177,106,0.06)]">
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M12 3 19 6v5c0 4.5-2.9 8.2-7 10-4.1-1.8-7-5.5-7-10V6l7-3Z" /><path d="m9 12 2 2 4-4" /></svg>
      </div>
    </main>
  );
}

export default LoginPage;
