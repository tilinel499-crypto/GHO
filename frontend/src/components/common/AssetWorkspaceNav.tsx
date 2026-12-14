import { NavLink } from "react-router-dom";

type AssetWorkspace = "inventory" | "sites" | "warehouse" | "history";

const workspaceItems: Record<AssetWorkspace, Array<{ label: string; to: string }>> = {
  inventory: [
    { label: "Existencias", to: "/inventario" },
    { label: "Discos", to: "/discos" },
    { label: "DVR / NVR", to: "/grabadores" },
    { label: "Cámaras", to: "/camaras" },
  ],
  sites: [
    { label: "Terminales", to: "/terminales" },
    { label: "Unidades", to: "/unidades" },
    { label: "Mapa jerárquico", to: "/activos" },
  ],
  warehouse: [
    { label: "Refacciones", to: "/refacciones" },
    { label: "Proveedores", to: "/proveedores" },
  ],
  history: [
    { label: "Movimientos", to: "/movimientos" },
    { label: "Historial integral", to: "/trazabilidad" },
  ],
};

function AssetWorkspaceNav({ workspace }: { workspace: AssetWorkspace }) {
  return (
    <nav aria-label="Herramientas de activos" className="mb-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
        <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {workspaceItems[workspace].map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end
              className={({ isActive }) => `whitespace-nowrap border-b-2 px-3 py-3 text-sm font-semibold transition ${
                isActive ? "border-blue-700 text-blue-800" : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800"
              }`}
            >
              {item.label}
            </NavLink>
          ))}
        </div>
        {workspace === "inventory" && (
          <div className="flex shrink-0 gap-4 pb-2 text-xs font-semibold">
            <NavLink className={({ isActive }) => isActive ? "text-blue-800 underline" : "text-slate-500 hover:text-blue-700"} to="/favoritos">Favoritos</NavLink>
            <NavLink className={({ isActive }) => isActive ? "text-blue-800 underline" : "text-slate-500 hover:text-blue-700"} to="/discos/papelera">Papelera</NavLink>
          </div>
        )}
      </div>
    </nav>
  );
}

export default AssetWorkspaceNav;
