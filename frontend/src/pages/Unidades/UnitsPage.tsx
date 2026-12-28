import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Button from "../../components/ui/Button";
import AssetWorkspaceNav from "../../components/common/AssetWorkspaceNav";
import { useAuth } from "../../context/AuthContext";
import type { MovementRecord } from "../../context/OperationsContext";
import { createUnit, fetchAuditEvents, fetchDisks, fetchManagedUnits, fetchMovements, fetchTerminalOptions, updateUnit, type ManagedUnitRecord, type OperationalEvent, type TerminalOption } from "../../services/api";
import OperationalCommentsPanel from "../../components/common/OperationalCommentsPanel";

const emptyDraft = { clave: "", nombre: "", terminalId: "", motivo: "", activo: true };

function UnitsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [units, setUnits] = useState<ManagedUnitRecord[]>([]);
  const [terminals, setTerminals] = useState<TerminalOption[]>([]);
  const [movements, setMovements] = useState<MovementRecord[]>([]);
  const [unitAudit, setUnitAudit] = useState<{ unitId: string; events: OperationalEvent[] }>({ unitId: "", events: [] });
  const [diskCountByUnit, setDiskCountByUnit] = useState<Record<string, number>>({});
  const [draft, setDraft] = useState(emptyDraft);
  const [editingId, setEditingId] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [auditRefreshToken, setAuditRefreshToken] = useState(0);
  const selectedUnitId = searchParams.get("unit");
  const selectedUnit = units.find((unit) => unit.id === selectedUnitId);
  const unitEvents = selectedUnit && unitAudit.unitId === selectedUnit.id ? unitAudit.events : [];
  const canManage = user?.rol === "Administrador" || user?.rol === "Supervisor";

  async function loadData() {
    const [managedUnits, availableTerminals, disks, movementRows] = await Promise.all([
      fetchManagedUnits(),
      fetchTerminalOptions(),
      fetchDisks(),
      fetchMovements(),
    ]);
    setUnits(managedUnits);
    setTerminals(availableTerminals);
    setMovements(movementRows);
    setDiskCountByUnit(disks.reduce<Record<string, number>>((counts, disk) => {
      if (disk.unidad) counts[disk.unidad] = (counts[disk.unidad] ?? 0) + 1;
      return counts;
    }, {}));
  }

  useEffect(() => {
    let active = true;
    Promise.all([fetchManagedUnits(), fetchTerminalOptions(), fetchDisks(), fetchMovements()])
      .then(([managedUnits, availableTerminals, disks, movementRows]) => {
        if (!active) return;
        setUnits(managedUnits);
        setTerminals(availableTerminals);
        setMovements(movementRows);
        setDiskCountByUnit(disks.reduce<Record<string, number>>((counts, disk) => {
          if (disk.unidad) counts[disk.unidad] = (counts[disk.unidad] ?? 0) + 1;
          return counts;
        }, {}));
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudo cargar el catálogo de unidades.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const filteredUnits = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("es-MX");
    if (!term) return units;
    return units.filter((unit) => [unit.clave, unit.nombre, unit.estado, unit.terminalNombre ?? "", unit.operador ?? ""]
      .some((value) => value.toLocaleLowerCase("es-MX").includes(term)));
  }, [query, units]);
  const unitMovements = selectedUnit
    ? movements.filter((movement) => movement.unidadId === selectedUnit.id || movement.unidadClave === selectedUnit.clave)
    : [];

  useEffect(() => {
    if (!selectedUnitId) return;
    let active = true;
    fetchAuditEvents({ entidadTipo: "UNIDAD", entidadId: selectedUnitId, limite: 100 })
      .then((events) => {
        if (active) setUnitAudit({ unitId: selectedUnitId, events });
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudo cargar la auditoría de la unidad.");
      });
    return () => { active = false; };
  }, [selectedUnitId, auditRefreshToken]);

  function startCreate() {
    setEditingId("");
    setDraft(emptyDraft);
    setError("");
    setNotice("");
  }

  function startEdit(unit: ManagedUnitRecord) {
    setEditingId(unit.id);
    setDraft({
      clave: unit.clave,
      nombre: unit.nombre,
      terminalId: unit.terminalId ?? "",
      motivo: "",
      activo: unit.activo,
    });
    setError("");
    setNotice("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      if (editingId) {
        const updated = await updateUnit(editingId, {
          nombre: draft.nombre.trim(),
          terminalId: draft.terminalId || undefined,
          activo: draft.activo,
          motivo: draft.motivo.trim(),
        });
        setUnits((current) => current.map((unit) => unit.id === updated.id ? updated : unit));
        setNotice("Unidad actualizada; el cambio quedó registrado en auditoría.");
      } else {
        const created = await createUnit({
          clave: draft.clave.trim(),
          nombre: draft.nombre.trim(),
          terminalId: draft.terminalId || undefined,
          motivo: draft.motivo.trim(),
        });
        setUnits((current) => [created, ...current]);
        setNotice(`Unidad ${created.clave} registrada y auditada.`);
        setSearchParams({ unit: created.id });
      }
      setAuditRefreshToken((current) => current + 1);
      setEditingId("");
      setDraft(emptyDraft);
      try {
        await loadData();
      } catch (refreshError: unknown) {
        setError(refreshError instanceof Error
          ? `El cambio se guardó, pero no se pudo actualizar la vista: ${refreshError.message}`
          : "El cambio se guardó, pero no se pudo actualizar la vista.");
      }
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar la unidad.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Catálogo operativo</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-950">Unidades</h1>
        <p className="mt-2 text-sm text-slate-600">Registra autobuses, conserva sus relaciones con discos y consulta sus movimientos históricos.</p>
      </header>

      <AssetWorkspaceNav workspace="sites" />

      {error && <p role="alert" className="border-l-4 border-rose-500 bg-rose-50 px-4 py-3 text-sm text-rose-900">{error}</p>}
      {notice && <p role="status" className="border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{notice}</p>}

      <section className="grid gap-3 sm:grid-cols-3">
        <SummaryCard label="Unidades registradas" value={String(units.length)} />
        <SummaryCard label="Unidades activas" value={String(units.filter((unit) => unit.activo).length)} />
        <SummaryCard label="Discos vinculados" value={String(Object.values(diskCountByUnit).reduce((total, count) => total + count, 0))} />
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(340px,0.8fr)]">
        <section className="border-y border-slate-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center">
            <label className="min-w-0 flex-1 text-xs font-semibold text-slate-600">
              Buscar unidad
              <input className="input mt-1" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Clave, nombre, terminal o estado" />
            </label>
            {canManage && <Button type="button" onClick={startCreate}>Registrar unidad</Button>}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-sm">
              <thead><tr className="bg-slate-100 text-xs font-bold uppercase tracking-wider text-slate-500"><th className="px-4 py-3">Clave / unidad</th><th className="px-4 py-3">Operador actual</th><th className="px-4 py-3">Terminal</th><th className="px-4 py-3">Discos</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3">Acciones</th></tr></thead>
              <tbody>{filteredUnits.map((unit) => <tr key={unit.id} className="border-t border-slate-200">
                <td className="px-4 py-3"><strong>{unit.clave}</strong><span className="mt-1 block text-xs text-slate-500">{unit.nombre}</span></td>
                <td className="px-4 py-3">{unit.operador || "Sin operador registrado"}</td>
                <td className="px-4 py-3">{unit.terminalNombre ?? "Sin terminal"}</td>
                <td className="px-4 py-3">{diskCountByUnit[unit.clave] ?? 0}</td>
                <td className="px-4 py-3"><span className={unit.activo ? "font-semibold text-emerald-700" : "font-semibold text-slate-500"}>{unit.activo ? "Activa" : "Inactiva"}</span></td>
                <td className="px-4 py-3"><div className="flex flex-wrap gap-3"><button type="button" className="font-semibold text-blue-700 underline" onClick={() => setSearchParams({ unit: unit.id })}>Historial</button>{canManage && <button type="button" className="font-semibold text-slate-700 underline" onClick={() => startEdit(unit)}>Editar</button>}</div></td>
              </tr>)}</tbody>
            </table>
            {loading && <p className="p-5 text-sm text-slate-500">Cargando catálogo e historial…</p>}
            {!loading && !filteredUnits.length && <p className="p-5 text-sm text-slate-500">No hay unidades que coincidan con la búsqueda.</p>}
          </div>
        </section>

        <section className="space-y-5">
          {canManage && <form onSubmit={submit} className="space-y-4 border-y border-slate-200 bg-white p-5">
            <div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">{editingId ? "Edición auditada" : "Alta controlada"}</p><h2 className="mt-1 text-lg font-bold text-slate-900">{editingId ? `Editar ${draft.clave}` : "Registrar autobús"}</h2></div>
            {!editingId && <label className="block text-sm font-semibold">Clave de unidad<input className="input mt-1" required maxLength={50} value={draft.clave} onChange={(event) => setDraft((current) => ({ ...current, clave: event.target.value }))} /></label>}
            <label className="block text-sm font-semibold">Nombre descriptivo<input className="input mt-1" required maxLength={150} value={draft.nombre} onChange={(event) => setDraft((current) => ({ ...current, nombre: event.target.value }))} /></label>
            <label className="block text-sm font-semibold">Terminal<select className="input mt-1" disabled={Boolean(editingId && diskCountByUnit[draft.clave])} value={draft.terminalId} onChange={(event) => setDraft((current) => ({ ...current, terminalId: event.target.value }))}><option value="">Sin terminal asociada</option>{terminals.map((terminal) => <option key={terminal.id} value={terminal.id} disabled={!terminal.activo && terminal.id !== draft.terminalId}>{terminal.nombre}{terminal.activo ? "" : " · Inactiva"}</option>)}</select>{Boolean(editingId && diskCountByUnit[draft.clave]) && <span className="mt-1 block text-xs font-normal text-amber-800">Traslada primero los discos vinculados para cambiar la terminal.</span>}</label>
            {editingId && <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={draft.activo} onChange={(event) => setDraft((current) => ({ ...current, activo: event.target.checked }))} />Unidad activa</label>}
            <label className="block text-sm font-semibold">Motivo del cambio<textarea className="input mt-1" required minLength={5} maxLength={500} rows={3} value={draft.motivo} onChange={(event) => setDraft((current) => ({ ...current, motivo: event.target.value }))} placeholder="Documenta por qué se registra o modifica la unidad." /></label>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><Button type="button" variant="secondary" disabled={saving} onClick={startCreate}>Limpiar</Button><Button type="submit" disabled={saving}>{saving ? "Guardando…" : editingId ? "Guardar cambios" : "Registrar unidad"}</Button></div>
          </form>}

          <section className="border-y border-slate-200 bg-white">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 px-5 py-4"><div><h2 className="font-bold text-slate-900">{selectedUnit ? `Historial de ${selectedUnit.clave}` : "Historial por unidad"}</h2><p className="mt-1 text-xs text-slate-500">Cambios de catálogo y movimientos de discos con fecha del servidor, usuario autenticado y motivo.</p></div>{selectedUnit && <Link className="text-xs font-bold text-blue-700" to={`/expedientes/unidad/${selectedUnit.id}`}>Abrir expediente digital →</Link>}</div>
            {!selectedUnit ? <p className="p-5 text-sm text-slate-500">Selecciona “Historial” en una unidad para consultar sus cambios y movimientos.</p> : <>
              <h3 className="px-5 pt-4 text-xs font-bold uppercase tracking-wider text-slate-500">Cambios del catálogo</h3>
              {unitEvents.length ? <ol className="divide-y divide-slate-100">{unitEvents.map((event) => <li key={event.id} className="space-y-1 px-5 py-4">
                <p className="text-xs font-semibold text-blue-700">{new Date(event.fecha).toLocaleString("es-MX")} · {event.usuario}</p>
                <p className="text-sm font-semibold text-slate-900">{event.accion}</p>
                {event.valorAnterior && <p className="text-xs text-slate-600">Antes: {event.valorAnterior}</p>}
                {event.valorNuevo && <p className="text-xs text-slate-600">Después: {event.valorNuevo}</p>}
                {event.nota && <p className="text-xs text-slate-500">Motivo: {event.nota}</p>}
              </li>)}</ol> : <p className="px-5 py-3 text-xs text-slate-500">Aún no hay cambios de catálogo registrados.</p>}
              <h3 className="border-t border-slate-200 px-5 pt-4 text-xs font-bold uppercase tracking-wider text-slate-500">Movimientos de discos</h3>
              {unitMovements.length ? <ol className="divide-y divide-slate-100">{unitMovements.map((movement) => <li key={movement.id} className="space-y-1 px-5 py-4">
                <p className="text-xs font-semibold text-blue-700">{movement.fecha} · {movement.tipo}</p>
                <p className="text-sm font-semibold text-slate-900"><Link className="text-blue-700 underline" to={`/discos?disk=${encodeURIComponent(movement.discoId)}`}>{movement.discoId}</Link> · {movement.responsable}</p>
                <p className="text-xs text-slate-600">{movement.antes} → {movement.ahora}</p>
                <p className="text-xs text-slate-500">{movement.motivo}</p>
              </li>)}</ol> : <p className="px-5 py-3 text-xs text-slate-500">No hay movimientos vinculados a esta unidad.</p>}
              <div className="border-t border-slate-200 px-5 pb-5">
                <OperationalCommentsPanel tipo="UNIDAD" id={selectedUnit.id} />
              </div>
            </>}
          </section>
        </section>
      </div>
      {!canManage && <p className="text-xs text-slate-500">Tu perfil puede consultar unidades e historial, pero no modificar el catálogo.</p>}
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return <div className="border-y border-slate-200 bg-white p-4"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold text-slate-900">{value}</p></div>;
}

export default UnitsPage;
