import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const loginRoles = [
  { value: "Administrador", label: "Administrador" },
  { value: "Coordinador", label: "Coordinador" },
  { value: "Tecnico", label: "Técnico" },
  { value: "Auxiliar", label: "Auxiliar" },
  { value: "Jefe", label: "Jefe" },
  { value: "Gerente", label: "Gerente" },
  { value: "Supervisor", label: "Supervisor" },
  { value: "Consulta", label: "Consulta" },
];

function LoginPage() {
  const { signIn, user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string; search?: string; hash?: string } } | null)?.from;
  const destination = from ? `${from.pathname ?? "/dashboard"}${from.search ?? ""}${from.hash ?? ""}` : "/dashboard";
  const [role, setRole] = useState("");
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
      await signIn(username, password, role);
    } catch (reason) {
      transitionOnLogin.current = false;
      setError(reason instanceof Error ? reason.message : "No se pudo iniciar sesión.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page relative isolate grid min-h-screen min-w-0 place-items-center overflow-hidden px-4 py-16 text-stone-900 sm:px-6 lg:py-10">
      <Link
        to="/bienvenida"
        className="absolute left-5 top-4 z-20 inline-flex min-h-10 items-center gap-2 rounded-full border border-slate-900/10 bg-white/85 px-4 text-xs font-semibold text-slate-700 shadow-sm backdrop-blur transition hover:border-emerald-300 hover:bg-white hover:text-[#08764d] sm:left-7 sm:top-6"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="m14 18-6-6 6-6" />
          <path d="M8 12h12" />
        </svg>
        Volver al inicio
      </Link>

      <div className="relative grid w-full min-w-0 max-w-6xl grid-cols-1 overflow-hidden rounded-[28px] border border-[#d9e3eb] bg-white shadow-[0_30px_90px_rgba(7,42,79,0.18)] lg:min-h-[660px] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <aside className="login-panel relative hidden flex-col justify-between overflow-hidden p-10 text-white sm:p-12 lg:flex xl:p-14">
          <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-32 h-96 w-96 rounded-full border border-white/10 bg-emerald-200/[0.05] shadow-[0_0_100px_rgba(0,150,90,0.16)]" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-48 -left-28 h-[30rem] w-[30rem] rounded-full border border-white/[0.07]" />

          <div className="relative z-10">
            <header>
              <span className="inline-flex h-24 w-44 items-center justify-center overflow-hidden rounded-2xl border border-white/80 bg-white px-3 py-2 shadow-lg shadow-slate-950/20">
                <img
                  src={`${import.meta.env.BASE_URL}logo/grupo-herradura-occidente.jpg`}
                  alt="Grupo Herradura de Occidente"
                  className="h-full w-full object-contain"
                  onError={(event) => {
                    const image = event.currentTarget;
                    if (!image.dataset.fallback) {
                      image.dataset.fallback = "true";
                      image.src = `${import.meta.env.BASE_URL}logo/grupo-herradura-occidente.png`;
                    } else {
                      image.style.display = "none";
                    }
                  }}
                />
              </span>
            </header>

            <div className="mt-10 max-w-xl xl:mt-12">
              <p className="inline-flex items-center gap-2 rounded-full border border-emerald-100/20 bg-white/[0.06] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-100">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_10px_rgba(110,231,183,0.75)]" />
                Centro de operaciones CCTV
              </p>
              <h1 className="mt-6 text-4xl font-semibold leading-[1.12] tracking-tight xl:text-5xl">
                Cada activo,
                <span className="block text-emerald-200">conectado a su historia.</span>
              </h1>
              <p className="mt-5 max-w-md text-sm leading-7 text-stone-300/80">
                Da seguimiento a discos, revisiones y trabajo técnico desde un solo espacio de operación.
              </p>
            </div>

            <div className="mt-10 grid gap-3 sm:grid-cols-3">
              {[
                ["01", "Inventario", "Activos y ubicación"],
                ["02", "Revisiones", "Estado y evidencia"],
                ["03", "Operación", "Trabajo técnico"],
              ].map(([number, title, detail]) => (
                <div key={number} className="rounded-2xl border border-white/10 bg-white/[0.045] p-4 backdrop-blur-sm">
                  <span className="text-[9px] font-bold tracking-[0.18em] text-emerald-200/90">{number}</span>
                  <p className="mt-3 text-xs font-semibold text-white">{title}</p>
                  <p className="mt-1 text-[10px] leading-4 text-stone-400">{detail}</p>
                </div>
              ))}
            </div>
          </div>

          <p className="relative z-10 mt-10 text-[10px] tracking-wide text-stone-400">
            Grupo Herradura de Occidente S.A. de C.V.
            <span className="mx-2 text-white/20">·</span>
            Plataforma de uso interno
          </p>
        </aside>

        <section id="acceso" aria-labelledby="login-title" className="login-form-panel flex min-w-0 items-center justify-center px-5 py-10 text-slate-900 sm:px-10 sm:py-14 lg:px-12 xl:px-16">
          <div className="w-full min-w-0 max-w-md">
            <header className="mb-9 lg:hidden">
              <span className="inline-flex h-20 w-36 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
                <img
                  src={`${import.meta.env.BASE_URL}logo/grupo-herradura-occidente.jpg`}
                  alt="Grupo Herradura de Occidente"
                  className="h-full w-full object-contain"
                  onError={(event) => {
                    const image = event.currentTarget;
                    if (!image.dataset.fallback) {
                      image.dataset.fallback = "true";
                      image.src = `${import.meta.env.BASE_URL}logo/grupo-herradura-occidente.png`;
                    } else {
                      image.style.display = "none";
                    }
                  }}
                />
              </span>
            </header>

            <div className="mb-8">
              <span className="mb-5 grid h-12 w-12 place-items-center rounded-2xl border border-emerald-100 bg-emerald-50 text-[#08764d]">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path d="M12 3 19 6v5c0 4.5-2.9 8.2-7 10-4.1-1.8-7-5.5-7-10V6l7-3Z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
              </span>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#08764d]">Acceso seguro</p>
              <h2 id="login-title" className="mt-2 text-3xl font-semibold tracking-tight text-[#0a315a]">Bienvenido de nuevo</h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">Ingresa tus credenciales para continuar.</p>
            </div>

            <form onSubmit={submit} className="space-y-4">
              <label htmlFor="login-role" className="block text-xs font-semibold text-slate-700">
                Perfil de la cuenta
                <select
                  id="login-role"
                  name="role"
                  className="login-field mt-2 min-h-12 w-full rounded-xl border border-slate-200 bg-[#f4f7fa] px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-[#07965b] focus:bg-white focus:ring-4 focus:ring-emerald-100"
                  required
                  value={role}
                  onChange={(event) => setRole(event.target.value)}
                >
                  <option value="">Selecciona el perfil asignado</option>
                  {loginRoles.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
                <span className="mt-1 block text-[10px] font-normal text-slate-500">
                  El sistema valida este perfil contra el asignado a tu cuenta.
                </span>
              </label>

              <label htmlFor="login-username" className="block text-xs font-semibold text-slate-700">
                Usuario
                <span className="relative mt-2 block">
                  <svg className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    <circle cx="12" cy="8" r="3.5" />
                    <path d="M5 20c.7-3.3 3.2-5 7-5s6.3 1.7 7 5" />
                  </svg>
                  <input
                    id="login-username"
                    name="username"
                    className="login-field min-h-12 w-full rounded-xl border border-slate-200 bg-[#f4f7fa] py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#07965b] focus:bg-white focus:ring-4 focus:ring-emerald-100"
                    autoComplete="username"
                    autoCapitalize="none"
                    required
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    placeholder="Ingresa tu usuario"
                  />
                </span>
              </label>

              <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">
                Contraseña
                <span className="relative mt-2 block">
                  <svg className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    <rect x="4.5" y="10" width="15" height="10" rx="2" />
                    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                    <path d="M12 14v2" />
                  </svg>
                  <input
                    id="login-password"
                    name="password"
                    className="login-field min-h-12 w-full rounded-xl border border-slate-200 bg-[#f4f7fa] py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#07965b] focus:bg-white focus:ring-4 focus:ring-emerald-100"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Ingresa tu contraseña"
                  />
                </span>
              </label>

              {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs leading-5 text-rose-800">{error}</p>}

              <button
                disabled={submitting}
                className="group flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#078e58] to-[#0b477e] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-[#07345e]/20 transition hover:-translate-y-0.5 hover:from-[#067a4c] hover:to-[#083864] hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#078e58] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
              >
                {submitting ? "Validando…" : "Iniciar sesión"}
                {!submitting && (
                  <svg className="h-4 w-4 transition-transform group-hover:translate-x-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="M5 12h14" />
                    <path d="m13 6 6 6-6 6" />
                  </svg>
                )}
              </button>
            </form>

            <div className="mt-7 flex items-start gap-3 rounded-xl border border-[#dce7ed] bg-[#f4f8fa] px-4 py-3">
              <svg className="mt-0.5 h-4 w-4 shrink-0 text-[#08764d]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path d="M12 3 19 6v5c0 4.5-2.9 8.2-7 10-4.1-1.8-7-5.5-7-10V6l7-3Z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <p className="text-[11px] leading-5 text-slate-600">Acceso exclusivo para personal autorizado.</p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export default LoginPage;
