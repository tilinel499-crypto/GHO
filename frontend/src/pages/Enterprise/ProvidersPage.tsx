import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/ui/Button";
import AssetWorkspaceNav from "../../components/common/AssetWorkspaceNav";
import SharedCatalogField from "../../components/common/SharedCatalogField";
import { useOperations, type DiskRecord, type ProviderRecord } from "../../context/OperationsContext";

type ProviderStatusFilter = "Todos" | "Activos" | "Inactivos";
type ProviderDraft = Pick<ProviderRecord, "nombre" | "tipo" | "contacto" | "correo" | "telefono">;

const emptyDraft: ProviderDraft = { nombre: "", tipo: "", contacto: "", correo: "", telefono: "" };

function normalize(value: string | null | undefined) {
  return value?.trim().toLocaleLowerCase("es-MX") ?? "";
}

function ProvidersPage() {
  const { data, setData } = useOperations();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<ProviderStatusFilter>("Todos");
  const [typeFilter, setTypeFilter] = useState("Todos");
  const [selectedProviderId, setSelectedProviderId] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState<ProviderDraft>(emptyDraft);
  const [formError, setFormError] = useState("");

  const providers = useMemo(() => data.proveedores.map((provider) => {
    const purchases = data.discos.filter((disk) => normalize(disk.proveedor) === normalize(provider.nombre));
    return {
      ...provider,
      purchases,
      totalSpend: purchases.reduce((sum, disk) => sum + (disk.costoCompra ?? 0), 0),
    };
  }), [data.discos, data.proveedores]);

  const providerTypes = useMemo(
    () => [...new Set(providers.map((provider) => provider.tipo).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es-MX")),
    [providers],
  );
  const filteredProviders = useMemo(() => {
    const search = normalize(query);
    return providers.filter((provider) => {
      if (statusFilter === "Activos" && !provider.activo) return false;
      if (statusFilter === "Inactivos" && provider.activo) return false;
      if (typeFilter !== "Todos" && provider.tipo !== typeFilter) return false;
      if (!search) return true;
      return [provider.nombre, provider.tipo, provider.contacto, provider.correo, provider.telefono]
        .some((value) => normalize(value).includes(search));
    });
  }, [providers, query, statusFilter, typeFilter]);

  const activeCount = providers.filter((provider) => provider.activo).length;
  const linkedDisks = data.discos.filter((disk) =>
    providers.some((provider) => normalize(provider.nombre) === normalize(disk.proveedor)));
  const totalSpend = linkedDisks.reduce((sum, disk) => sum + (disk.costoCompra ?? 0), 0);
  const selectedProvider = providers.find((provider) => provider.id === selectedProviderId);
  const currency = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });

  function registerProvider(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (data.proveedores.some((provider) => normalize(provider.nombre) === normalize(draft.nombre))) {
      setFormError("Ya existe un proveedor con ese nombre.");
      return;
    }

    const provider: ProviderRecord = {
      ...draft,
      id: `PROV-${Date.now()}`,
      activo: true,
    };
    setData((current) => ({ ...current, proveedores: [provider, ...current.proveedores] }));
    setSelectedProviderId(provider.id);
    setDraft(emptyDraft);
    setFormError("");
    setFormOpen(false);
  }

  function toggleProviderStatus(providerId: string) {
    setData((current) => ({
      ...current,
      proveedores: current.proveedores.map((provider) =>
        provider.id === providerId ? { ...provider, activo: !provider.activo } : provider),
    }));
  }

  return (
    <div className="mx-auto max-w-[1500px] text-slate-900">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">GHO · Gestión empresarial</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Proveedores</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-500">Contactos, compras asociadas y estado de los proveedores de la operación.</p>
        </div>
        <Button icon="＋" onClick={() => { setFormError(""); setFormOpen(true); }}>Nuevo proveedor</Button>
      </header>

      <AssetWorkspaceNav workspace="warehouse" />

      <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumen de proveedores">
        <Metric label="Proveedores activos" value={String(activeCount)} detail={`${providers.length} registrados`} tone="blue" />
        <Metric label="Discos vinculados" value={String(linkedDisks.length)} detail="Con proveedor registrado" tone="violet" />
        <Metric label="Importe registrado" value={currency.format(totalSpend)} detail="Compras asociadas a discos" tone="green" />
        <Metric label="Sin proveedor" value={String(data.discos.filter((disk) => !disk.proveedor?.trim()).length)} detail="Discos por completar" tone="amber" />
      </section>

      <div className="grid gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <section className="border-y border-slate-200 bg-white p-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Estado</h2>
            <div className="mt-3 space-y-1">
              {(["Todos", "Activos", "Inactivos"] as const).map((filter) => {
                const count = filter === "Todos" ? providers.length : providers.filter((provider) => provider.activo === (filter === "Activos")).length;
                return (
                  <button
                    key={filter}
                    type="button"
                    aria-pressed={statusFilter === filter}
                    onClick={() => setStatusFilter(filter)}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm transition ${statusFilter === filter ? "bg-slate-900 font-semibold text-white" : "text-slate-600 hover:bg-slate-100"}`}
                  >
                    <span>{filter}</span><span className={`text-xs ${statusFilter === filter ? "text-slate-300" : "text-slate-400"}`}>{count}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="border-y border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Tipo de proveedor</h2>
              <button type="button" className="text-[10px] font-semibold text-blue-700" onClick={() => setTypeFilter("Todos")}>Limpiar</button>
            </div>
            <div className="mt-3 space-y-1">
              <TypeFilter label="Todos los tipos" count={providers.length} selected={typeFilter === "Todos"} onClick={() => setTypeFilter("Todos")} />
              {providerTypes.map((type) => (
                <TypeFilter
                  key={type}
                  label={type}
                  count={providers.filter((provider) => provider.tipo === type).length}
                  selected={typeFilter === type}
                  onClick={() => setTypeFilter(type)}
                />
              ))}
              {!providerTypes.length && <p className="px-2 py-2 text-xs text-slate-400">Agrega un tipo al registrar proveedores.</p>}
            </div>
          </section>

          <section className="border-y border-slate-200 bg-slate-950 p-4 text-white">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-300">Trazabilidad</p>
            <p className="mt-2 text-sm font-semibold">Compras ligadas a activos</p>
            <p className="mt-1 text-xs leading-5 text-slate-400">Consulta los discos, facturas y garantías asociados al seleccionar un proveedor.</p>
          </section>
        </aside>

        <main className="min-w-0">
          <section className="border-y border-slate-200 bg-white">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-bold text-slate-950">Catálogo de proveedores</h2>
                <p className="mt-1 text-xs text-slate-500">Mostrando {filteredProviders.length} de {providers.length}</p>
              </div>
              <label className="relative block w-full sm:max-w-sm">
                <span className="sr-only">Buscar proveedores</span>
                <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">⌕</span>
                <input
                  className="input w-full pl-9"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Buscar proveedor, contacto o correo…"
                />
              </label>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[790px] border-collapse text-left">
                <thead>
                  <tr>
                    {["Proveedor", "Tipo", "Estado", "Activos vinculados", "Importe registrado", "Contacto"].map((heading) => (
                      <th key={heading} className="bg-slate-50 px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">{heading}</th>
                    ))}
                    <th className="bg-slate-50 px-4 py-3"><span className="sr-only">Acciones</span></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProviders.map((provider) => (
                    <ProviderRows
                      key={provider.id}
                      provider={provider}
                      selected={selectedProviderId === provider.id}
                      currency={currency}
                      onSelect={() => setSelectedProviderId((current) => current === provider.id ? "" : provider.id)}
                      onToggleStatus={() => toggleProviderStatus(provider.id)}
                    />
                  ))}
                </tbody>
              </table>
              {!filteredProviders.length && (
                <div className="px-6 py-12 text-center">
                  <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-slate-100 text-lg text-slate-500">◇</span>
                  <h3 className="mt-3 text-sm font-bold text-slate-800">{providers.length ? "No encontramos resultados" : "Aún no hay proveedores"}</h3>
                  <p className="mt-1 text-xs text-slate-500">{providers.length ? "Prueba con otro término o filtro." : "Agrega el primer proveedor para organizar contactos y compras."}</p>
                  {!providers.length && <Button className="mt-4" size="sm" onClick={() => setFormOpen(true)}>Agregar proveedor</Button>}
                </div>
              )}
            </div>
          </section>

          {selectedProvider && (
            <section className="mt-4 border-y border-slate-200 bg-white" aria-label={`Activos asociados a ${selectedProvider.nombre}`}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700">Detalle del proveedor</p>
                  <h2 className="mt-1 font-bold">{selectedProvider.nombre}</h2>
                </div>
                <button type="button" className="text-xs font-semibold text-slate-500 hover:text-slate-900" onClick={() => setSelectedProviderId("")}>Cerrar</button>
              </div>
              {selectedProvider.purchases.length ? (
                <div className="divide-y divide-slate-100">
                  {selectedProvider.purchases.map((disk) => (
                    <div key={disk.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                      <div>
                        <Link className="font-semibold text-blue-700 hover:underline" to={`/discos?disk=${encodeURIComponent(disk.id)}`}>{disk.clave}</Link>
                        <p className="mt-1 text-xs text-slate-500">Factura: {disk.factura || "No registrada"} · Garantía: {disk.fechaGarantia || "Sin fecha"}</p>
                      </div>
                      <span className="text-xs font-semibold text-slate-700">{disk.costoCompra ? currency.format(disk.costoCompra) : "Sin costo registrado"}</span>
                    </div>
                  ))}
                </div>
              ) : <p className="px-4 py-6 text-sm text-slate-500">No hay discos vinculados con este proveedor.</p>}
            </section>
          )}
        </main>
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false); }}>
          <form onSubmit={registerProvider} className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto bg-white p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="provider-form-title">
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Catálogo</p><h2 id="provider-form-title" className="mt-1 text-xl font-bold">Nuevo proveedor</h2></div>
              <button type="button" aria-label="Cerrar" className="text-slate-500 hover:text-slate-900" onClick={() => setFormOpen(false)}>✕</button>
            </div>
            <label className="block text-sm font-semibold">Nombre<input className="input mt-1" required maxLength={160} autoFocus value={draft.nombre} onChange={(event) => setDraft((current) => ({ ...current, nombre: event.target.value }))} /></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <SharedCatalogField id="provider-type" label="Tipo de proveedor" catalog="proveedor.tipo" required maxLength={100} suggestions={providerTypes} value={draft.tipo} onChange={(value) => setDraft((current) => ({ ...current, tipo: value }))} placeholder="Equipo, mantenimiento, soporte…" />
              <label className="block text-sm font-semibold">Contacto principal<input className="input mt-1" required maxLength={120} value={draft.contacto} onChange={(event) => setDraft((current) => ({ ...current, contacto: event.target.value }))} /></label>
              <label className="block text-sm font-semibold">Correo<input className="input mt-1" type="email" maxLength={180} value={draft.correo} onChange={(event) => setDraft((current) => ({ ...current, correo: event.target.value }))} /></label>
              <label className="block text-sm font-semibold">Teléfono<input className="input mt-1" type="tel" maxLength={40} value={draft.telefono} onChange={(event) => setDraft((current) => ({ ...current, telefono: event.target.value }))} /></label>
            </div>
            {formError && <p role="alert" className="border-l-4 border-rose-500 bg-rose-50 px-3 py-2 text-sm text-rose-800">{formError}</p>}
            <p className="text-xs text-slate-500">El catálogo actual se conserva en este navegador; no se sincroniza con PostgreSQL.</p>
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>Cancelar</Button>
              <Button type="submit">Guardar proveedor</Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function ProviderRows({
  provider,
  selected,
  currency,
  onSelect,
  onToggleStatus,
}: {
  provider: ProviderRecord & { purchases: DiskRecord[]; totalSpend: number };
  selected: boolean;
  currency: Intl.NumberFormat;
  onSelect: () => void;
  onToggleStatus: () => void;
}) {
  return (
    <>
      <tr className={`border-t border-slate-100 transition hover:bg-blue-50/40 ${selected ? "bg-blue-50/60" : ""}`}>
        <td className="px-4 py-3">
          <button type="button" className="flex items-center gap-3 text-left" aria-expanded={selected} onClick={onSelect}>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-100 font-bold text-blue-800">{provider.nombre.trim().slice(0, 1).toLocaleUpperCase("es-MX") || "P"}</span>
            <span><span className="block text-sm font-semibold text-slate-900">{provider.nombre}</span><span className="mt-0.5 block text-[10px] text-slate-400">{provider.id}</span></span>
          </button>
        </td>
        <td className="px-4 py-3 text-xs text-slate-600">{provider.tipo}</td>
        <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${provider.activo ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{provider.activo ? "Activo" : "Inactivo"}</span></td>
        <td className="px-4 py-3 text-sm text-slate-700">{provider.purchases.length} disco(s)</td>
        <td className="px-4 py-3 text-sm font-semibold text-slate-700">{currency.format(provider.totalSpend)}</td>
        <td className="px-4 py-3"><span className="block text-xs font-medium text-slate-700">{provider.contacto}</span><span className="mt-0.5 block text-[10px] text-slate-500">{provider.correo || provider.telefono || "Sin datos de contacto"}</span></td>
        <td className="px-4 py-3"><button type="button" className="whitespace-nowrap text-[10px] font-semibold text-blue-700 hover:underline" onClick={onToggleStatus}>{provider.activo ? "Desactivar" : "Activar"}</button></td>
      </tr>
    </>
  );
}

function TypeFilter({ label, count, selected, onClick }: { label: string; count: number; selected: boolean; onClick: () => void }) {
  return <button type="button" aria-pressed={selected} onClick={onClick} className={`flex w-full items-center justify-between gap-2 px-2 py-2 text-left text-xs ${selected ? "font-semibold text-blue-800" : "text-slate-600 hover:bg-slate-50"}`}><span className="truncate">{label}</span><span className="text-[10px] text-slate-400">{count}</span></button>;
}

function Metric({ label, value, detail, tone }: { label: string; value: string; detail: string; tone: "blue" | "violet" | "green" | "amber" }) {
  const tones = {
    blue: "bg-blue-50 text-blue-700",
    violet: "bg-violet-50 text-violet-700",
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
  };
  return <article className="border-y border-slate-200 bg-white p-4"><span className={`inline-grid h-8 w-8 place-items-center rounded-lg text-sm font-bold ${tones[tone]}`}>{tone === "blue" ? "◇" : tone === "violet" ? "▦" : tone === "green" ? "$" : "!"}</span><p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold text-slate-950">{value}</p><p className="mt-1 text-[10px] text-slate-400">{detail}</p></article>;
}

export default ProvidersPage;
