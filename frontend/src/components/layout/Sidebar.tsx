import { NavLink } from "react-router-dom";

const menuGroups = [
  {
    title: "General",
    items: [
      { label: "Dashboard", to: "/dashboard", icon: "▦" },
      { label: "Control corporativo", to: "/control-corporativo", icon: "◫" },
      { label: "Terminales", to: "/terminales", icon: "⌖" },
    ],
  },
  {
    title: "Inventario",
    items: [
      { label: "Centro de inventario", to: "/inventario", icon: "▤" },
      { label: "Activos", to: "/activos", icon: "⌘" },
      { label: "Discos", to: "/discos", icon: "◉" },
      { label: "Unidades", to: "/unidades", icon: "▣" },
      { label: "DVR / NVR", to: "/grabadores", icon: "▣" },
      { label: "Cámaras", to: "/camaras", icon: "◎" },
      { label: "Refacciones", to: "/refacciones", icon: "+" },
    ],
  },
  {
    title: "Operaciones",
    items: [
      { label: "Inteligencia operativa", to: "/inteligencia-operativa", icon: "✳" },
      { label: "Mi trabajo", to: "/campo", icon: "⌖" },
      { label: "Recepción de discos", to: "/recepciones", icon: "⇩" },
      { label: "Diagnóstico técnico", to: "/asistente-tecnico", icon: "⌕" },
      { label: "Captura de revisión", to: "/revisiones/nueva", icon: "▧" },
      { label: "Revisiones", to: "/revisiones", icon: "✓" },
      { label: "Mantenimiento", to: "/mantenimiento", icon: "◷" },
      { label: "Incidencias", to: "/incidencias", icon: "!" },
      { label: "Órdenes de trabajo", to: "/ordenes", icon: "☷" },
    ],
  },
  {
    title: "Trazabilidad",
    items: [
      { label: "Historial", to: "/trazabilidad", icon: "↗" },
      { label: "Movimientos", to: "/movimientos", icon: "⇄" },
      { label: "Auditoría", to: "/auditoria", icon: "≡" },
    ],
  },
  {
    title: "Monitoreo",
    items: [
      { label: "Alertas", to: "/alertas", icon: "!" },
      { label: "Riesgos", to: "/riesgos", icon: "△" },
      { label: "Proveedores", to: "/proveedores", icon: "◇" },
      { label: "Integraciones", to: "/integraciones", icon: "⇄" },
    ],
  },
  {
    title: "Reportes",
    items: [
      { label: "Operativos", to: "/reportes/operativos", icon: "▤" },
      { label: "Ejecutivos", to: "/reportes/ejecutivos", icon: "▥" },
      { label: "Técnicos", to: "/reportes/tecnicos", icon: "▧" },
      { label: "Exportaciones", to: "/reportes/exportaciones", icon: "↓" },
    ],
  },
  {
    title: "Administración",
    items: [
      { label: "Usuarios", to: "/usuarios", icon: "♙" },
      { label: "Roles", to: "/roles", icon: "◇" },
      { label: "Configuración", to: "/configuracion", icon: "⚙" },
    ],
  },
];

function Sidebar({ mobileOpen, onNavigate }: { mobileOpen: boolean; onNavigate: () => void }) {
  return (
    <aside className={`${mobileOpen ? "fixed inset-y-0 left-0 z-40 block h-screen w-72 shadow-2xl" : "hidden"} app-sidebar min-h-screen shrink-0 overflow-y-auto border-r border-white/10 px-4 py-6 text-white lg:sticky lg:top-0 lg:block lg:h-screen lg:w-72 lg:shadow-none`}>
      <div className="mb-7 border-b border-white/10 pb-5">
        <div className="flex items-center gap-3 px-2">
          <span className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[0.07] text-lg font-black text-white shadow-lg shadow-black/20">G</span>
          <div>
            <p className="text-lg font-black tracking-[0.12em]">GHO</p>
            <p className="text-[10px] uppercase tracking-[0.22em] text-slate-400">Vision · activos</p>
          </div>
        </div>
        <p className="mt-5 px-2 text-xs leading-5 text-slate-400">Gestión y trazabilidad de videovigilancia</p>
      </div>

      <nav className="space-y-5">
        {menuGroups.map((group) => (
          <div key={group.title}>
            <p className="mb-2 px-3 text-[9px] font-bold uppercase tracking-[0.22em] text-slate-500">{group.title}</p>
            <div className="space-y-1">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `nav-item flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium transition-all ${
                      isActive ? "active" : ""
                    }`
                  }
                  onClick={onNavigate}
                >
                  <span className="grid h-6 w-6 place-items-center rounded-lg bg-white/6 text-center text-[0.8rem] text-slate-200" aria-hidden="true">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>
    </aside>
  );
}

export default Sidebar;