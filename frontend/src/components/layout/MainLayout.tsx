import { useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import { useAuth } from "../../context/AuthContext";
import { isRouteAllowedForRole, roleHomePaths } from "../../config/roleAccess";

interface MainLayoutProps {
  children: ReactNode;
}

function MainLayout({ children }: MainLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const { user, loading } = useAuth();
  const isDashboard = location.pathname === "/dashboard";
  const breadcrumbs = getBreadcrumbs(location.pathname);
  const auxiliaryRoutes = new Set([
    "/auxiliar",
    "/sincronizacion",
    "/auxiliar/inspecciones",
    "/auxiliar/actividad",
    "/auxiliar/correcciones",
    "/operacion-diaria",
    "/actividad-operativa",
    "/captura-rapida",
    "/ubicaciones-discos",
  ]);

  useEffect(() => {
    function handleShortcuts(event: KeyboardEvent) {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const isEditingText = Boolean(target?.isContentEditable || target?.matches("input, textarea, select, [role='textbox']"));

      if ((event.ctrlKey || event.metaKey) && ["s", "enter"].includes(event.key.toLowerCase())) {
        const form = target?.closest("form");
        if (form instanceof HTMLFormElement) {
          event.preventDefault();
          form.requestSubmit();
        }
        return;
      }

      if (event.key === "Escape") {
        const closeButton = document.querySelector<HTMLElement>(
          '[role="dialog"] button[aria-label="Cerrar"], [aria-label="Cerrar ficha rápida"], [aria-label="Cerrar notificaciones"], [aria-label="Cerrar resultados"], [aria-label="Cerrar menu"]',
        );
        closeButton?.click();
        return;
      }

      if (event.ctrlKey || event.metaKey || event.altKey || isEditingText) return;

      if (event.key === "/") {
        const search = document.querySelector<HTMLElement>("main [data-shortcut-search]");
        if (search) {
          event.preventDefault();
          search.focus();
        }
      } else if (event.key.toLowerCase() === "n") {
        const createAction = document.querySelector<HTMLElement>("main [data-shortcut-new]");
        if (createAction) {
          event.preventDefault();
          createAction.click();
        }
      }
    }

    window.addEventListener("keydown", handleShortcuts);
    return () => window.removeEventListener("keydown", handleShortcuts);
  }, []);

  if (loading) return <div className="grid min-h-screen place-items-center bg-slate-950 text-sm text-slate-300">Verificando sesión…</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (user.debeCambiarPassword && location.pathname !== "/cambiar-contrasena") {
    return <Navigate to="/cambiar-contrasena" replace />;
  }
  if (user.rol === "Auxiliar" && location.pathname === "/dashboard") return <Navigate to="/auxiliar" replace />;
  if (user.rol === "Auxiliar" && !auxiliaryRoutes.has(location.pathname)) return <Navigate to="/auxiliar" replace />;
  if (user.rol !== "Auxiliar" && location.pathname.startsWith("/auxiliar")) return <Navigate to="/dashboard" replace />;
  if (!isRouteAllowedForRole(user.rol, location.pathname)) {
    return <Navigate to={roleHomePaths[user.rol] ?? "/dashboard"} replace />;
  }
  if (location.pathname === "/solicitudes-correccion"
      && !["Administrador", "Coordinador"].includes(user.rol)) return <Navigate to="/dashboard" replace />;

  return (
    <div className="app-shell app-frame flex min-h-screen min-w-0 overflow-x-hidden text-slate-100">
      {mobileMenuOpen && <button type="button" aria-label="Cerrar menu" className="fixed inset-0 z-30 bg-slate-950/70 lg:hidden" onClick={() => setMobileMenuOpen(false)} />}
      <Sidebar mobileOpen={mobileMenuOpen} onNavigate={() => setMobileMenuOpen(false)} />
      <div className="min-w-0 flex-1">
        <Navbar onToggleMenu={() => setMobileMenuOpen((open) => !open)} />
        <main className={`${isDashboard ? "app-main" : "app-content-main"} min-h-[calc(100vh-72px)] min-w-0 overflow-x-hidden p-4 sm:p-7`}>
          {!isDashboard && <nav aria-label="Ruta actual" className="page-breadcrumb mx-auto mb-5 flex max-w-7xl items-center gap-2 text-xs"><Link to="/dashboard">Inicio</Link>{breadcrumbs.map((label, index) => <span key={`${label}-${index}`} className="flex items-center gap-2"><span aria-hidden="true">/</span><span aria-current={index === breadcrumbs.length - 1 ? "page" : undefined}>{label}</span></span>)}</nav>}
          <div key={location.pathname} className="page-enter">{children}</div>
        </main>
      </div>
    </div>
  );
}

const pageLabels: Record<string, string> = {
  activos: "Activos", discos: "Discos", grabadores: "DVR / NVR", camaras: "Cámaras", refacciones: "Refacciones", unidades: "Unidades",
  revisiones: "Revisiones", mantenimiento: "Mantenimiento", incidencias: "Incidencias", ordenes: "Órdenes de trabajo",
  reemplazos: "Reemplazos", trazabilidad: "Historial", movimientos: "Movimientos", auditoria: "Auditoría", alertas: "Alertas",
  riesgos: "Mantenimiento preventivo", usuarios: "Usuarios", roles: "Roles", configuracion: "Configuración", terminales: "Terminales", proveedores: "Proveedores",
  "asistente-tecnico": "Diagnóstico técnico",
  auxiliar: "Espacio Auxiliar", inspecciones: "Inspección física", actividad: "Mi actividad", correcciones: "Solicitar corrección",
  "solicitudes-correccion": "Solicitudes de corrección",
  sincronizacion: "Sincronización offline",
  "control-corporativo": "Control corporativo", "inteligencia-operativa": "Inteligencia operativa", integridad: "Integridad de datos", respaldos: "Respaldos y recuperación", sla: "SLA y escalamientos", campo: "Campo móvil", recepciones: "Recepción de discos", "operacion-diaria": "Operación diaria técnica", integraciones: "Integraciones",
  "actividad-operativa": "Centro de actividad operativa",
};

function getBreadcrumbs(pathname: string) {
  if (pathname.startsWith("/reportes/")) {
    const report = pathname.split("/")[2];
    const reportLabels: Record<string, string> = { operativos: "Operativos", ejecutivos: "Ejecutivos", tecnicos: "Técnicos", exportaciones: "Exportaciones" };
    return ["Reportes", reportLabels[report] ?? "Resumen"];
  }
  const parts = pathname.split("/").filter(Boolean);
  return parts.map((part) => pageLabels[part] ?? part);
}

export default MainLayout;