import GlobalAssetSearch from "../common/GlobalAssetSearch";
import NotificationCenter from "../common/NotificationCenter";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

function Navbar({ onToggleMenu }: { onToggleMenu: () => void }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const canUseGlobalSearch = user?.rol !== "Auxiliar" && user?.rol !== "Coordinador";
  const canUseNotifications = canUseGlobalSearch && user?.rol !== "Gerente";
  const [signingOut, setSigningOut] = useState(false);
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const greeting = getGreeting(currentTime.getHours());
  const clock = new Intl.DateTimeFormat("es-MX", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(currentTime);

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
      navigate("/login", { replace: true });
    }
  }

  return (
    <header className="app-header sticky top-0 z-20 flex min-h-[74px] flex-wrap items-center justify-between gap-3 border-b border-stone-900/10 px-4 py-3 backdrop-blur-xl sm:px-6 lg:px-7">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
          <p className="text-sm font-semibold text-stone-800">{greeting}, {user?.nombre ?? user?.username}</p>
          <time className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-orange-800" aria-label={`Hora local ${clock}`}>
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
            {clock}
          </time>
        </div>
        <h2 className="mt-0.5 text-[11px] text-stone-500 sm:text-xs">Grupo Herradura de Occidente · Centro de operaciones CCTV</h2>
      </div>

      {canUseGlobalSearch && <div className="order-3 w-full md:order-none md:min-w-[18rem] md:max-w-sm md:flex-1"><GlobalAssetSearch /></div>}

      <div className="order-2 flex items-center gap-3 sm:gap-4 md:order-none">
        <button type="button" className="rounded-xl border border-stone-900/10 bg-white/70 p-2 text-stone-700 transition hover:border-orange-300 hover:bg-orange-50 lg:hidden" aria-label="Abrir menu" onClick={onToggleMenu}>☰</button>
        {canUseNotifications && <NotificationCenter />}
        <div className="flex items-center gap-3 rounded-full border border-stone-900/10 bg-white/75 px-2 py-1.5 shadow-[0_8px_25px_rgba(47,39,28,0.08)]">
          <div className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-orange-200 via-amber-300 to-rose-400 text-xs font-black text-stone-900">
            {(user?.nombre ?? "U").slice(0, 1).toUpperCase()}
          </div>

          <span className="hidden pr-2 text-xs font-medium text-stone-700 sm:inline">{user?.nombre ?? user?.username}</span>

          <button type="button" className="rounded-lg px-2 py-1 text-xs font-semibold text-orange-800 transition hover:bg-orange-50 hover:text-orange-950 disabled:opacity-50" onClick={handleSignOut} disabled={signingOut}>{signingOut ? "Saliendo..." : "Salir"}</button>
        </div>
      </div>
    </header>
  );
}

function getGreeting(hour: number) {
  if (hour >= 5 && hour < 12) return "Buenos días";
  if (hour >= 12 && hour < 19) return "Buenas tardes";
  return "Buenas noches";
}

export default Navbar;