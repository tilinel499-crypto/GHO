import GlobalAssetSearch from "../common/GlobalAssetSearch";
import NotificationCenter from "../common/NotificationCenter";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { canUseWorkspaceSearchForRole } from "../../config/roleAccess";

function Navbar({ onToggleMenu }: { onToggleMenu: () => void }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const canUseGlobalSearch = user ? canUseWorkspaceSearchForRole(user.rol) : false;
  const canUseNotifications = user?.rol !== "Auxiliar" && user?.rol !== "Coordinador";
  const [signingOut, setSigningOut] = useState(false);
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const clock = new Intl.DateTimeFormat("es-MX", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(currentTime);
  const dateLabel = new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "2-digit", month: "short" }).format(currentTime);
  const userName = user?.nombre?.trim() || user?.username || "Usuario";
  const roleLabel = user?.rol === "Tecnico" ? "Técnico" : user?.rol ?? "Rol sin asignar";
  const userLocation = user?.terminalNombre
    ?? (user?.terminalId != null ? "Terminal asignada" : user?.rol === "Administrador" ? "Acceso corporativo" : "Sin terminal asignada");
  const userInitials = userName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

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
    <header className="app-header sticky top-0 z-20 flex min-h-[74px] flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-4 py-3 backdrop-blur-xl sm:px-6 lg:px-7">
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-700">Centro de operaciones CCTV</p>
        <h2 className="mt-0.5 truncate text-sm font-semibold text-slate-900 sm:text-base">Grupo Herradura de Occidente</h2>
      </div>

      {canUseGlobalSearch && <div className="order-3 w-full md:order-none md:min-w-[18rem] md:max-w-sm md:flex-1"><GlobalAssetSearch /></div>}

      <div className="order-2 ml-auto flex max-w-full items-center gap-2 sm:gap-3 md:order-none">
        <button type="button" className="rounded-xl border border-slate-900/10 bg-white/80 p-2 text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 lg:hidden" aria-label="Abrir menu" onClick={onToggleMenu}>☰</button>
        {canUseNotifications && <NotificationCenter />}
        <time className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2 shadow-sm sm:gap-2.5 sm:px-3" aria-label={`Hora local ${clock}, ${dateLabel}`}>
          <span className="relative grid h-2.5 w-2.5 place-items-center" aria-hidden="true">
            <span className="absolute h-full w-full animate-ping rounded-full bg-emerald-400/50" />
            <span className="relative h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          <span className="leading-tight">
            <span className="hidden text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400 sm:block">Hora local</span>
            <span className="block font-mono text-sm font-bold tabular-nums tracking-wide text-slate-900">{clock}</span>
            <span className="hidden text-[10px] capitalize text-slate-500 sm:block">{dateLabel}</span>
          </span>
        </time>
        <div className="flex min-w-0 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-2 py-1.5 shadow-[0_8px_25px_rgba(15,35,56,0.07)] sm:gap-3 sm:px-2.5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-blue-700 to-cyan-500 text-xs font-bold tracking-wide text-white ring-2 ring-blue-100">
            {userInitials}
          </div>
          <div className="min-w-0 max-w-[9rem] sm:max-w-[14rem]">
            <p className="truncate text-xs font-bold text-slate-900 sm:text-sm" title={userName}>{userName}</p>
            <span className="mt-0.5 inline-flex rounded-full bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold text-blue-800 sm:text-[10px]">{roleLabel}</span>
            <p className="truncate text-[10px] text-slate-500 sm:text-xs" title={userLocation}>{userLocation}</p>
          </div>
          <button type="button" className="shrink-0 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 disabled:opacity-50" onClick={handleSignOut} disabled={signingOut}>{signingOut ? "Saliendo..." : "Salir"}</button>
        </div>
      </div>
    </header>
  );
}

export default Navbar;