import { useEffect, useMemo, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { defaultRoleWorkspace, roleWorkspaces } from "../../config/roleWorkspace";
import { roleRoutes } from "../../config/roleAccess";

type MenuGroupIcon = "home" | "work" | "assets" | "admin";

function MenuIcon({ to }: { to: string }) {
  let path = <><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3" /></>;
  if (to.includes("jornada") || to === "/campo") path = <><rect x="4" y="5" width="16" height="14" rx="2" /><path d="M8 3v4M16 3v4M8 11h8M8 15h5" /></>;
  if (to.includes("calendario") || to.includes("mantenimiento")) path = <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 10h18" /></>;
  if (to.includes("disco") || to.includes("inventario") || to.includes("activo")) path = <><rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="12" cy="12" r="4" /><path d="M12 12h.01" /></>;
  if (to.includes("operacion") || to.includes("movimiento") || to.includes("recepcion")) path = <><path d="M5 7h11l-3-3M19 17H8l3 3" /><path d="M16 7l3 3-3 3M8 17l-3-3 3-3" /></>;
  if (to.includes("intervencion") || to.includes("revis") || to.includes("asistente")) path = <><path d="m14.7 6.3 3 3-8.4 8.4-4.3 1.3 1.3-4.3Z" /><path d="m12.8 8.2 3 3" /></>;
  if (to.includes("incidencia") || to.includes("alerta") || to.includes("riesgo")) path = <><path d="M12 3 2.8 19h18.4Z" /><path d="M12 9v4M12 17h.01" /></>;
  if (to.includes("usuario") || to.includes("personal")) path = <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 7a3 3 0 0 1 0 6M17 14c2.5.5 4 2.5 4 5" /></>;
  if (to.includes("terminal") || to.includes("ubicacion") || to.includes("siti")) path = <><path d="M12 21s7-5.1 7-12a7 7 0 1 0-14 0c0 6.9 7 12 7 12Z" /><circle cx="12" cy="9" r="2.5" /></>;
  if (to.includes("autoriz") || to.includes("solicitud") || to.includes("aprob")) path = <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="m8 12 2.5 2.5L16 9" /></>;
  if (to.includes("sincron")) path = <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M6.1 8A7 7 0 0 1 18.4 6M17.9 16A7 7 0 0 1 5.6 18" /></>;
  if (to.includes("config") || to.includes("integracion") || to.includes("sla")) path = <><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" /></>;

  return (
    <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {path}
    </svg>
  );
}

const menuGroups: Array<{
  title: string;
  icon: MenuGroupIcon;
  items: Array<{ label: string; to: string; icon: string }>;
}> = [
  {
    title: "Trabajo diario",
    icon: "work",
    items: [
      { label: "Mi jornada", to: "/mi-jornada", icon: "◷" },
      { label: "Operación rápida", to: "/operacion-rapida", icon: "⌖" },
      { label: "Centro de actividad", to: "/actividad-operativa", icon: "◉" },
      { label: "Calendario operativo", to: "/calendario", icon: "▦" },
      { label: "Mi trabajo", to: "/campo", icon: "⌖" },
      { label: "Sincronización", to: "/sincronizacion", icon: "↻" },
      { label: "Espacio Auxiliar", to: "/auxiliar", icon: "⌖" },
      { label: "Inspección física", to: "/auxiliar/inspecciones", icon: "✓" },
      { label: "Mi actividad", to: "/auxiliar/actividad", icon: "≡" },
      { label: "Solicitar corrección", to: "/auxiliar/correcciones", icon: "!" },
      { label: "Solicitudes de corrección", to: "/solicitudes-correccion", icon: "☷" },
      { label: "Intervenciones técnicas", to: "/intervenciones", icon: "◎" },
      { label: "Solicitudes y aprobaciones", to: "/solicitudes", icon: "☷" },
      { label: "Proyectos y tareas", to: "/proyectos", icon: "▦" },
      { label: "Recepción de discos", to: "/recepciones", icon: "⇩" },
      { label: "Diagnóstico técnico", to: "/asistente-tecnico", icon: "⌕" },
      { label: "Nueva revisión", to: "/revisiones/nueva", icon: "▧" },
      { label: "Historial de revisiones", to: "/revisiones", icon: "✓" },
      { label: "Agenda de mantenimiento", to: "/mantenimiento", icon: "◷" },
      { label: "Mantenimiento preventivo", to: "/riesgos", icon: "△" },
      { label: "Incidencias", to: "/incidencias", icon: "!" },
      { label: "Órdenes de trabajo", to: "/ordenes", icon: "☷" },
      { label: "Alertas", to: "/alertas", icon: "!" },
    ],
  },
  {
    title: "Activos",
    icon: "assets",
    items: [
      { label: "Inventario de equipos", to: "/inventario", icon: "▤" },
        { label: "Ubicación de discos", to: "/ubicaciones-discos", icon: "⌖" },
      { label: "Sitios y unidades", to: "/terminales", icon: "⌖" },
      { label: "Almacén", to: "/refacciones", icon: "+" },
      { label: "Movimientos e historial", to: "/movimientos", icon: "⇄" },
    ],
  },
  {
    title: "Control y gestión",
    icon: "admin",
    items: [
      { label: "Administración central", to: "/administracion-central", icon: "⌂" },
      { label: "Autorizaciones", to: "/autorizaciones", icon: "✓" },
      { label: "Control corporativo", to: "/control-corporativo", icon: "◫" },
      { label: "Inteligencia operativa", to: "/inteligencia-operativa", icon: "✳" },
      { label: "Integridad de datos", to: "/integridad", icon: "✓" },
      { label: "Operativos", to: "/reportes/operativos", icon: "▤" },
      { label: "Ejecutivos", to: "/reportes/ejecutivos", icon: "▥" },
      { label: "Técnicos", to: "/reportes/tecnicos", icon: "▧" },
      { label: "Inventario semanal", to: "/reportes/semanales", icon: "▤" },
      { label: "Exportaciones", to: "/reportes/exportaciones", icon: "↓" },
      { label: "Usuarios", to: "/usuarios", icon: "♙" },
      { label: "Roles", to: "/roles", icon: "◇" },
      { label: "SLA y escalamientos", to: "/sla", icon: "◷" },
      { label: "Configuración", to: "/configuracion", icon: "⚙" },
      { label: "Integraciones", to: "/integraciones", icon: "⇄" },
      { label: "Respaldos y recuperación", to: "/respaldos", icon: "↻" },
      { label: "Auditoría", to: "/auditoria", icon: "≡" },
    ],
  },
];

function SectionIllustration({ icon }: { icon: MenuGroupIcon }) {
  const illustrations = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    work: <><rect x="4" y="7" width="16" height="13" rx="2" /><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M4 12h16m-10 0v2h4v-2" /></>,
    assets: <><rect x="3" y="4" width="18" height="6" rx="2" /><rect x="3" y="14" width="18" height="6" rx="2" /><path d="M7 7h.01M7 17h.01M11 7h7m-7 10h7" /></>,
    admin: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.9l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1-.1 1.8Z" /></>,
  };

  return (
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.06] text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
      <svg className="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {illustrations[icon]}
      </svg>
    </span>
  );
}

function isPathActive(pathname: string, path: string) {
  return pathname === path || pathname.startsWith(`${path}/`);
}

function Sidebar({ mobileOpen, onNavigate }: { mobileOpen: boolean; onNavigate: () => void }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [query, setQuery] = useState("");
  const [manualExpansion, setManualExpansion] = useState<{ pathname: string; title: string | null } | null>(null);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("gho-sidebar-collapsed") === "true");
  const compact = collapsed && !mobileOpen;
  const workspace = roleWorkspaces[user?.rol ?? ""] ?? defaultRoleWorkspace;
  const simplifiedWorkspace = ["Coordinador", "Tecnico", "Auxiliar", "Supervisor", "Consulta", "Jefe"].includes(user?.rol ?? "");
  const normalizedQuery = query.trim().toLocaleLowerCase("es-MX");
  const activeGroup = ["/auxiliar", "/operacion-diaria", "/captura-rapida", "/captura-operacion", "/solicitudes-correccion"].some((path) => isPathActive(pathname, path))
    ? "Trabajo diario"
    : ["/inventario", "/discos", "/favoritos", "/unidades", "/terminales", "/activos", "/grabadores", "/camaras", "/refacciones", "/proveedores", "/trazabilidad", "/movimientos"].some((path) => isPathActive(pathname, path))
      ? "Activos"
    : menuGroups.find((group) => group.items.some((item) => isPathActive(pathname, item.to)))?.title;
  const expandedGroup = manualExpansion?.pathname === pathname
    ? manualExpansion.title
    : activeGroup;
  const allowedRoutes = user?.rol ? roleRoutes[user.rol] : undefined;
  const homePath = user?.rol === "Auxiliar" ? "/auxiliar" : "/dashboard";
  const quickActions = workspace.shortcuts
    .filter((action) => !allowedRoutes || allowedRoutes.has(action.to))
    .filter((action) => !action.to.startsWith("/auxiliar") || user?.rol === "Auxiliar");
  const visibleGroups = useMemo(() => menuGroups.map((group) => ({
    ...group,
    items: group.items
      .filter((item) => !allowedRoutes || allowedRoutes.has(item.to))
      .filter((item) => !item.to.startsWith("/auxiliar") || user?.rol === "Auxiliar")
      .filter((item) => item.to !== "/solicitudes-correccion" || user?.rol === "Administrador" || user?.rol === "Coordinador")
      .filter((item) => item.to !== "/sla" || user?.rol === "Administrador")
      .filter((item) => !normalizedQuery || `${group.title} ${item.label}`.toLocaleLowerCase("es-MX").includes(normalizedQuery)),
  })).filter((group) => group.items.length > 0), [allowedRoutes, normalizedQuery, user?.rol]);
  const specializedTools = Array.from(new Map(visibleGroups.flatMap((group) => group.items.map((item) => [item.to, item]))).values());

  useEffect(() => {
    localStorage.setItem("gho-sidebar-collapsed", String(collapsed));
  }, [collapsed]);

  function navigateFromSidebar() {
    setQuery("");
    setManualExpansion(null);
    onNavigate();
  }

  return (
    <aside className={`app-sidebar ${mobileOpen ? "fixed inset-y-0 left-0 z-40 flex h-screen w-72 rounded-r-2xl shadow-2xl" : "hidden"} min-h-0 shrink-0 flex-col overflow-y-auto border border-white/10 px-2.5 py-3 text-white transition-[width] duration-300 ease-out motion-reduce:transition-none lg:sticky lg:top-2 lg:my-2 lg:ml-2 lg:flex lg:h-[calc(100vh-1rem)] lg:rounded-2xl lg:shadow-xl ${compact ? "lg:w-[4.75rem]" : "lg:w-[17rem]"}`}>
      <div className={`mb-3 flex min-h-12 items-center border-b border-white/10 px-1 pb-3 ${compact ? "justify-center" : "justify-between gap-2"}`}>
        <div className={`flex min-w-0 items-center ${compact ? "justify-center" : "gap-3"}`}>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/[0.08] text-lg font-black text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">G</span>
          {!compact && <div className="min-w-0">
            <p className="text-lg font-black tracking-[0.12em]">GHO</p>
            <p className="truncate text-[10px] uppercase tracking-[0.13em] text-slate-400">Trazabilidad · Operaciones</p>
          </div>}
        </div>
        <button
          type="button"
          className={`${mobileOpen ? "inline-flex lg:hidden" : "hidden"} h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-slate-300 transition hover:bg-white/10 hover:text-white`}
          aria-label="Cerrar menu"
          onClick={onNavigate}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
        <button
          type="button"
          className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-slate-300 transition hover:bg-white/10 hover:text-white lg:inline-flex"
          aria-label={collapsed ? "Expandir menu" : "Contraer menu"}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((value) => !value)}
        >
          <svg className={`h-4 w-4 transition-transform duration-300 ${collapsed ? "rotate-180" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg>
        </button>
      </div>

      <NavLink
        to={homePath}
        end
        onClick={navigateFromSidebar}
        title={compact ? "Inicio" : undefined}
        aria-label={compact ? "Inicio" : undefined}
        className={({ isActive }) => `nav-item mb-2 flex min-h-10 items-center rounded-xl px-2 text-[11px] font-semibold ${compact ? "mx-auto h-10 w-10 justify-center p-0" : "gap-2.5"} ${isActive ? "active" : ""}`}
      >
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/[0.045] text-slate-300" aria-hidden="true">⌂</span>
        {!compact && <span>Inicio</span>}
      </NavLink>

      <div className={`mb-3 grid gap-2 px-0.5 ${compact ? "grid-cols-1" : "grid-cols-2"}`}>
        {quickActions.map((action) => (
          <NavLink
            key={action.to}
            to={action.to}
            onClick={navigateFromSidebar}
            title={compact ? action.label : undefined}
            aria-label={compact ? action.label : undefined}
            className={({ isActive }) => `flex min-h-11 items-center justify-center gap-2 rounded-xl border px-2 text-[10px] font-semibold transition ${compact ? "aspect-square" : "min-w-0"} ${isActive ? "border-sky-300/30 bg-sky-400/20 text-sky-100 shadow-lg shadow-sky-950/20" : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-sky-200/25 hover:bg-sky-300/[0.08] hover:text-white"}`}
          >
            <span className="grid h-7 w-7 shrink-0 place-items-center" aria-hidden="true"><MenuIcon to={action.to} /></span>{!compact && <span className="truncate">{action.label}</span>}
          </NavLink>
        ))}
      </div>

      {!compact && <label className="mb-3 block px-1">
        <span className="sr-only">Buscar apartado</span>
        <span className="relative block">
          <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg>
          <input
            type="search"
            className="w-full rounded-xl border border-white/10 bg-black/20 py-2.5 pl-9 pr-3 text-xs text-white outline-none placeholder:text-slate-500 focus:border-white/25 focus:ring-2 focus:ring-white/10"
            placeholder="Busca una función…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </span>
      </label>}

      <nav aria-label="Navegación principal" className="min-h-0 flex-1 space-y-1">
        {simplifiedWorkspace && !compact && (
          <details className="mt-2 rounded-xl border border-white/10 bg-black/10">
            <summary className="cursor-pointer list-none px-3 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
              Más herramientas
            </summary>
            <div className="max-h-[34vh] space-y-0.5 overflow-y-auto px-1 pb-2">
              {specializedTools.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/discos" || item.to === "/revisiones"}
                  className={({ isActive }) => `nav-item flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-[11px] font-medium ${isActive ? "active" : ""}`}
                  onClick={navigateFromSidebar}
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/[0.045] text-slate-300" aria-hidden="true"><MenuIcon to={item.to} /></span>
                  <span className="truncate">{item.label}</span>
                </NavLink>
              ))}
            </div>
          </details>
        )}
        {(!simplifiedWorkspace || compact) && <>
        {visibleGroups.map((group) => {
          const isExpanded = Boolean(normalizedQuery) || expandedGroup === group.title;
          const groupId = `sidebar-group-${group.title.toLocaleLowerCase("es-MX").replaceAll(" ", "-")}`;
          return (
            <section key={group.title} className={compact ? "border-t border-white/[0.08] py-1 first:border-t-0" : undefined}>
              {!compact && <button
                type="button"
                className="flex w-full items-center justify-between rounded-xl px-2 py-2 text-left text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 transition hover:bg-white/[0.05] hover:text-slate-200"
                aria-expanded={isExpanded}
                aria-controls={groupId}
                onClick={() => setManualExpansion({ pathname, title: isExpanded ? null : group.title })}
              >
                <span className="flex items-center gap-2.5"><SectionIllustration icon={group.icon} /><span>{group.title}</span>{activeGroup === group.title && !isExpanded && <span aria-label="Apartado actual" className="h-1.5 w-1.5 rounded-full bg-emerald-400" />}</span>
                <svg className={`h-3.5 w-3.5 transition-transform ${isExpanded ? "rotate-180" : ""}`} viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="m3.5 6 4.5 4 4.5-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>}
              {compact && <button
                type="button"
                title={group.title}
                aria-label={group.title}
                aria-expanded={isExpanded}
                aria-controls={groupId}
                className="mx-auto grid h-10 w-10 place-items-center rounded-xl text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
                onClick={() => setManualExpansion({ pathname, title: isExpanded ? null : group.title })}
              >
                <SectionIllustration icon={group.icon} />
              </button>}
              {isExpanded && <div id={groupId} className={compact ? "space-y-1 py-0.5" : "space-y-0.5 pb-2 pl-1"}>
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === "/discos" || item.to === "/revisiones"}
                    title={compact ? item.label : undefined}
                    aria-label={compact ? item.label : undefined}
                    className={({ isActive }) =>
                      `nav-item flex items-center rounded-xl text-[11px] font-medium transition-all ${
                        compact ? "mx-auto h-10 w-10 justify-center p-0" : "gap-2.5 px-2 py-1.5"
                      } ${
                        isActive ? "active" : ""
                      }`
                    }
                    onClick={navigateFromSidebar}
                  >
                    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${compact ? "" : "bg-white/[0.045] text-slate-300"}`} aria-hidden="true"><MenuIcon to={item.to} /></span>
                    {!compact && <span className="truncate">{item.label}</span>}
                  </NavLink>
                ))}
              </div>}
            </section>
          );
        })}
        {normalizedQuery && !visibleGroups.length && <p className="px-3 py-5 text-xs text-slate-500">No se encontraron apartados.</p>}
        </>}
      </nav>
    </aside>
  );
}

export default Sidebar;
