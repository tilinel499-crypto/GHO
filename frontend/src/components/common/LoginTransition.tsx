import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

interface LoginTransitionState {
  loginTransition?: number;
}

function LoginTransition() {
  const location = useLocation();
  const navigate = useNavigate();
  const activeTransition = (location.state as LoginTransitionState | null)?.loginTransition;

  useEffect(() => {
    if (typeof activeTransition !== "number") return;

    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 500 : 3000;
    const timeout = window.setTimeout(() => {
      navigate(`${location.pathname}${location.search}${location.hash}`, { replace: true, state: null });
    }, duration);
    return () => window.clearTimeout(timeout);
  }, [activeTransition, location.hash, location.pathname, location.search, navigate]);

  if (typeof activeTransition !== "number") return null;

  const greeting = getGreeting(new Date().getHours());

  return (
    <div className="login-transition fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-[#101011]" role="status" aria-live="polite">
      <div aria-hidden="true" className="login-transition-orbit absolute left-1/2 top-1/2 aspect-square w-[min(90vw,680px)] -translate-x-1/2 -translate-y-1/2 rounded-full" />
      <div className="relative px-5 text-center">
        <p className="login-transition-greeting mb-5 text-[10px] font-medium uppercase tracking-[0.38em] text-amber-100/65 sm:text-xs">
          {greeting}
        </p>
        <h1 className="flex flex-wrap justify-center gap-x-[0.3em] text-2xl font-light tracking-wide text-white/90 sm:text-4xl">
          <span className="login-transition-word" style={{ animationDelay: "0.15s" }}>Grupo</span>
          <span className="login-transition-word" style={{ animationDelay: "0.72s" }}>Herradura</span>
          <span className="login-transition-word" style={{ animationDelay: "1.29s" }}>de</span>
          <span className="login-transition-word" style={{ animationDelay: "1.86s" }}>Occidente</span>
          <span className="sr-only">{greeting}, Grupo Herradura de Occidente</span>
        </h1>
      </div>
      <span className="absolute bottom-[18%] left-1/2 h-px w-14 -translate-x-1/2 bg-gradient-to-r from-transparent via-amber-100/50 to-transparent" aria-hidden="true" />
    </div>
  );
}

function getGreeting(hour: number) {
  if (hour >= 5 && hour < 12) return "Buenos días";
  if (hour >= 12 && hour < 19) return "Buenas tardes";
  return "Buenas noches";
}

export default LoginTransition;
