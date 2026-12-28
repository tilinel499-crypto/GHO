import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchRegions, fetchTerminalDirectory, fetchUsers } from "../../services/api";
import type { RegionRecord, TerminalRecord, UsuarioResponse } from "../../services/api";

export default function CentralAdministrationPage() {
  const [regions, setRegions] = useState<RegionRecord[]>([]);
  const [terminals, setTerminals] = useState<TerminalRecord[]>([]);
  const [users, setUsers] = useState<UsuarioResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([fetchRegions(), fetchTerminalDirectory(), fetchUsers()])
      .then(([loadedRegions, loadedTerminals, loadedUsers]) => {
        if (!active) return;
        setRegions(loadedRegions);
        setTerminals(loadedTerminals);
        setUsers(loadedUsers);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudo cargar Administración Central.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const activeTerminals = terminals.filter((terminal) => terminal.activo);
  const activeUsers = users.filter((user) => user.activo);
  const unassignedUsers = users.filter((user) => user.terminalId == null && ["Tecnico", "Auxiliar", "Coordinador", "Jefe"].includes(user.rol));
  const terminalsWithoutRegion = terminals.filter((terminal) => terminal.regionId == null);

  return (
    <div className="mx-auto max-w-[1500px]">
      <header className="mb-5 rounded-[24px] bg-slate-950 px-5 py-6 text-white">
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-sky-300">Administrador central · Plataforma</p>
        <h1 className="mt-2 text-3xl font-bold">Administración Central HDO</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">Resumen de zonas, terminales y cuentas registrados en la plataforma.</p>
      </header>

      {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

      {loading ? <p className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Cargando administración central…</p> : (
        <>
          <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumen administrativo">
            <CentralKpi label="Zonas" value={regions.length} />
            <CentralKpi label="Terminales activas" value={activeTerminals.length} />
            <CentralKpi label="Usuarios registrados" value={users.length} />
            <CentralKpi label="Cuentas activas" value={activeUsers.length} />
          </section>

          <section className="mb-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <CentralAction to="/terminales" title="Organización" description="Zonas, terminales y responsables." />
            <CentralAction to="/usuarios" title="Usuarios y asignaciones" description="Altas, perfiles y terminales." />
            <CentralAction to="/auditoria" title="Auditoría" description="Cambios administrativos y operativos." />
          </section>

          <div className="grid gap-5 xl:grid-cols-[1.15fr_.85fr]">
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-bold text-slate-950">Terminales activas</h2>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {activeTerminals.slice(0, 8).map((terminal) =>
                  <Link key={terminal.id} to={`/terminales?terminal=${terminal.id}`} className="rounded-xl border border-slate-200 p-3 hover:border-blue-300">
                    <p className="text-sm font-bold text-slate-900">{terminal.nombre}</p>
                    <p className="mt-1 text-xs text-slate-500">{terminal.regionNombre || "Sin zona"} · {terminal.codigo || "Sin código"}</p>
                  </Link>)}
                {!activeTerminals.length && <p className="col-span-full py-8 text-center text-sm text-slate-500">No hay terminales activas.</p>}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-bold text-slate-950">Alertas administrativas</h2>
              <div className="mt-4 space-y-2">
                <CentralAlert label="Terminales sin zona" value={terminalsWithoutRegion.length} to="/terminales" />
                <CentralAlert label="Cuentas sin terminal" value={unassignedUsers.length} to="/usuarios" />
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function CentralKpi({ label, value }: { label: string; value: number }) {
  return <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{label}</p><p className="mt-2 text-3xl font-black text-slate-950">{value}</p></article>;
}

function CentralAction({ title, description, to }: { title: string; description: string; to: string }) {
  return <Link to={to} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-blue-300"><p className="font-bold text-slate-950">{title}</p><p className="mt-1 text-xs leading-5 text-slate-500">{description}</p><p className="mt-3 text-xs font-bold text-blue-700">Abrir →</p></Link>;
}

function CentralAlert({ label, value, to }: { label: string; value: number; to: string }) {
  return <Link to={to} className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 p-3"><span className="text-xs font-semibold text-amber-900">{label}</span><strong className="text-lg text-amber-800">{value}</strong></Link>;
}
