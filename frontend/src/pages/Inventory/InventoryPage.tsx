import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/ui/Button";
import AssetWorkspaceNav from "../../components/common/AssetWorkspaceNav";
import type { DiskRecord } from "../../context/OperationsContext";
import { fetchDisks } from "../../services/api";
import {
  fetchInventorySummary,
  releaseDiskReservation,
  reserveDisk,
  saveInventoryPolicy,
  type InventoryLocation,
  type InventoryReservation,
  type InventorySummary,
} from "../../services/api";

const cardClass = "border-y border-slate-200 bg-white p-5";
const tableHeaderClass = "bg-slate-100 px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-500";
const cellClass = "border-t border-slate-100 px-4 py-3 align-top text-sm text-slate-700";

function InventoryPage() {
  const [summary, setSummary] = useState<InventorySummary | null>(null);
  const [disks, setDisks] = useState<DiskRecord[]>([]);
  const [query, setQuery] = useState("");
  const [locationFilter, setLocationFilter] = useState("Todas");
  const [stateFilter, setStateFilter] = useState("Todos");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedPolicy, setSelectedPolicy] = useState<InventoryLocation | null>(null);
  const [policyDraft, setPolicyDraft] = useState({ stockMinimo: "", stockMaximo: "", puntoReorden: "" });
  const [reservationDiskId, setReservationDiskId] = useState("");
  const [reservationDraft, setReservationDraft] = useState({ destino: "", motivo: "", fechaVencimiento: "" });

  async function reload() {
    try {
      const [nextSummary, nextDisks] = await Promise.all([fetchInventorySummary(), fetchDisks()]);
      setSummary(nextSummary);
      setDisks(nextDisks);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudo consultar el inventario.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([fetchInventorySummary(), fetchDisks()])
      .then(([nextSummary, nextDisks]) => {
        if (!active) return;
        setSummary(nextSummary);
        setDisks(nextDisks);
        setError("");
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudo consultar el inventario.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const reservationByDisk = useMemo(
    () => new Map(summary?.reservas.map((reservation) => [String(reservation.discoId), reservation]) ?? []),
    [summary?.reservas],
  );
  const visibleDisks = useMemo(() => disks.filter((disk) => {
    const location = disk.terminal || "Almacén central";
    const stage = disk.etapaCicloVida ?? (disk.estado === "Retirado" || disk.estado === "Destruido" ? "Retirado" : location === "Almacén central" ? "Disponible" : "Asignado");
    const reservation = reservationByDisk.get(disk.id);
    const search = `${disk.clave} ${disk.numeroSerie} ${disk.marca} ${disk.modelo} ${disk.terminal} ${disk.dvr}`.toLocaleLowerCase("es-MX");
    const statusMatch = stateFilter === "Todos"
      || (stateFilter === "Reservado" && Boolean(reservation))
      || (stateFilter === "Dañado" && (disk.estado === "En observacion" || disk.estado === "Proximo a reemplazo" || disk.sectoresDanados > 0 || disk.smart === "Advertencia" || disk.smart === "Critico"))
      || stage === stateFilter;
    return search.includes(query.trim().toLocaleLowerCase("es-MX"))
      && (locationFilter === "Todas" || location === locationFilter)
      && statusMatch;
  }), [disks, locationFilter, query, reservationByDisk, stateFilter]);

  const reservableDisks = useMemo(() => disks.filter((disk) => {
    const stage = disk.etapaCicloVida ?? (disk.estado === "Retirado" || disk.estado === "Destruido" ? "Retirado" : disk.terminal || disk.unidad ? "Asignado" : "Disponible");
    return stage === "Disponible" && !disk.terminal && !disk.unidad && !reservationByDisk.has(disk.id);
  }), [disks, reservationByDisk]);

  function openPolicy(location: InventoryLocation) {
    setSelectedPolicy(location);
    setPolicyDraft({
      stockMinimo: String(location.stockMinimo),
      stockMaximo: String(location.stockMaximo),
      puntoReorden: String(location.puntoReorden),
    });
  }

  async function savePolicy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPolicy || saving) return;
    setSaving(true);
    setError("");
    try {
      await saveInventoryPolicy({
        ubicacion: selectedPolicy.ubicacion,
        stockMinimo: Number(policyDraft.stockMinimo),
        stockMaximo: Number(policyDraft.stockMaximo),
        puntoReorden: Number(policyDraft.puntoReorden),
      });
      setSelectedPolicy(null);
      setNotice(`Niveles de stock guardados para ${selectedPolicy.ubicacion}.`);
      await reload();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudieron guardar los niveles de stock.");
    } finally {
      setSaving(false);
    }
  }

  async function createReservation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reservationDiskId || saving) return;
    setSaving(true);
    setError("");
    try {
      const reservation = await reserveDisk(reservationDiskId, reservationDraft.destino, reservationDraft.motivo, reservationDraft.fechaVencimiento || undefined);
      setReservationDiskId("");
      setReservationDraft({ destino: "", motivo: "", fechaVencimiento: "" });
      setNotice(`${reservation.clave} quedó reservado para ${reservation.destino}.`);
      await reload();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo reservar el disco.");
    } finally {
      setSaving(false);
    }
  }

  async function releaseReservation(reservation: InventoryReservation) {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await releaseDiskReservation(reservation.id);
      setNotice(`La reserva de ${reservation.clave} fue liberada.`);
      await reload();
    } catch (releaseError) {
      setError(releaseError instanceof Error ? releaseError.message : "No se pudo liberar la reserva.");
    } finally {
      setSaving(false);
    }
  }

  const locations = summary?.ubicaciones ?? [];
  const selectedReservable = reservableDisks.find((disk) => disk.id === reservationDiskId);

  return <main className="mx-auto max-w-7xl space-y-6">
    <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Control de existencias</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-950">Inventario inteligente</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-500">Consulta el estado real de cada disco, prioriza reposición y reserva equipos sin perder su trazabilidad.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link className="inline-flex items-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50" to="/discos">Ver fichas y etiquetas QR</Link>
        <Link className="inline-flex items-center rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800" to="/discos?new=1">Registrar disco</Link>
      </div>
    </header>

    <AssetWorkspaceNav workspace="inventory" />

    {error && <div role="alert" className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
    {notice && <div role="status" className="border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}

    {loading && !summary ? <section className={cardClass}><p className="text-sm text-slate-500">Consultando existencias del servidor…</p></section> : summary && <>
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Discos registrados" value={summary.total} detail={`${summary.dadosDeBaja} dados de baja`} tone="slate" />
        <Metric label="Disponibles para asignar" value={summary.disponibles} detail={`${summary.reservados} reservados; no disponibles`} tone="emerald" />
        <Metric label="En atención" value={summary.enRevision + summary.enReparacion} detail={`${summary.enRevision} en revisión · ${summary.enReparacion} en reparación`} tone="amber" />
        <Metric label="Con condición técnica" value={summary.danados} detail={`${summary.asignados} asignados a terminales`} tone="red" />
      </section>

      <section className={cardClass}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Vista por ubicación</p><h2 className="mt-1 text-lg font-bold text-slate-900">Existencias y reposición</h2><p className="mt-1 text-xs text-slate-500">Los discos sin terminal asignada se contabilizan en Almacén central.</p></div>
          <span className="text-xs text-slate-500">Alerta al llegar al punto de reorden; rojo si cae bajo el mínimo.</span>
        </div>
        {locations.length ? <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-left">
            <thead><tr><th className={tableHeaderClass}>Ubicación</th><th className={tableHeaderClass}>Disponible</th><th className={tableHeaderClass}>Asignado</th><th className={tableHeaderClass}>Revisión / reparación</th><th className={tableHeaderClass}>Reservado</th><th className={tableHeaderClass}>Baja</th><th className={tableHeaderClass}>Niveles</th><th className={tableHeaderClass}>Acción</th></tr></thead>
            <tbody>{locations.map((location) => <tr key={location.ubicacion}>
              <td className={`${cellClass} font-semibold`}>{location.ubicacion}<span className="mt-1 block text-xs font-normal text-slate-500">{location.total} discos en total</span></td>
              <td className={cellClass}><span className={`font-bold ${location.bajoMinimo ? "text-red-700" : location.requiereReorden ? "text-amber-700" : "text-emerald-700"}`}>{location.disponibles}</span>{location.bajoMinimo && <span className="ml-2 rounded-full bg-red-100 px-2 py-1 text-[10px] font-bold text-red-800">Bajo mínimo</span>}{location.requiereReorden && !location.bajoMinimo && <span className="ml-2 rounded-full bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-800">Reordenar</span>}</td>
              <td className={cellClass}>{location.asignados}</td><td className={cellClass}>{location.enRevision} / {location.enReparacion}<span className="mt-1 block text-xs text-slate-500">{location.danados} con condición técnica</span></td><td className={cellClass}>{location.reservados}</td><td className={cellClass}>{location.dadosDeBaja}</td>
              <td className={cellClass}><span className="block text-xs">Mín {location.stockMinimo} · Reorden {location.puntoReorden}</span><span className="text-xs text-slate-500">Máx {location.stockMaximo}</span></td>
              <td className={cellClass}><Button variant="secondary" className="!border-slate-300 !bg-white !text-slate-700 hover:!bg-slate-50" onClick={() => openPolicy(location)}>Configurar</Button></td>
            </tr>)}</tbody>
          </table>
        </div> : <EmptyState title="Aún no hay discos registrados" action={<Link className="font-semibold text-blue-700 hover:underline" to="/discos?new=1">Registrar el primer disco</Link>} />}
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.4fr_.8fr]">
        <div className={cardClass}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Inventario serializado</p><h2 className="mt-1 text-lg font-bold">Discos por estado y ubicación</h2></div>
            <input className="input w-full sm:max-w-xs" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar clave, serie, marca o terminal" aria-label="Buscar discos" />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <select className="input w-auto" value={locationFilter} onChange={(event) => setLocationFilter(event.target.value)} aria-label="Filtrar por ubicación"><option>Todas</option>{locations.map((location) => <option key={location.ubicacion}>{location.ubicacion}</option>)}</select>
            <select className="input w-auto" value={stateFilter} onChange={(event) => setStateFilter(event.target.value)} aria-label="Filtrar por estado">{["Todos", "Disponible", "Asignado", "Pendiente de revisión", "En revisión", "Dañado", "En reparación", "Retirado", "Reservado"].map((state) => <option key={state}>{state}</option>)}</select>
            <span className="self-center text-xs text-slate-500">{visibleDisks.length} resultados</span>
          </div>
          <div className="mt-3 max-h-[28rem] overflow-auto">
            <table className="w-full min-w-[650px] border-collapse text-left">
              <thead className="sticky top-0"><tr><th className={tableHeaderClass}>Disco</th><th className={tableHeaderClass}>Ubicación</th><th className={tableHeaderClass}>Estado</th><th className={tableHeaderClass}>Condición</th><th className={tableHeaderClass}>Acceso</th></tr></thead>
              <tbody>{visibleDisks.slice(0, 100).map((disk) => {
                const reservation = reservationByDisk.get(disk.id);
                const stage = reservation ? "Reservado" : disk.etapaCicloVida ?? (disk.estado === "Retirado" || disk.estado === "Destruido" ? "Retirado" : disk.terminal || disk.unidad ? "Asignado" : "Disponible");
                const damaged = disk.estado === "En observacion" || disk.estado === "Proximo a reemplazo" || disk.sectoresDanados > 0 || disk.smart === "Advertencia" || disk.smart === "Critico";
                return <tr key={disk.id}>
                  <td className={`${cellClass} font-semibold`}>{disk.clave}<span className="mt-1 block text-xs font-normal text-slate-500">{disk.marca} {disk.modelo} · {disk.numeroSerie || "Sin serie"}</span></td>
                  <td className={cellClass}>{disk.terminal || "Almacén central"}{disk.unidad && <span className="mt-1 block text-xs text-slate-500">{disk.unidad}</span>}</td>
                  <td className={cellClass}><StageBadge stage={stage} /></td>
                  <td className={cellClass}>{damaged ? <span className="font-semibold text-red-700">{disk.sectoresDanados ? `${disk.sectoresDanados} sectores dañados` : disk.smart}</span> : disk.smart}</td>
                  <td className={cellClass}><Link className="font-semibold text-blue-700 hover:underline" to={`/discos?disk=${encodeURIComponent(disk.id)}`}>Abrir ficha</Link></td>
                </tr>;
              })}</tbody>
            </table>
            {visibleDisks.length > 100 && <p className="p-3 text-xs text-slate-500">Mostrando los primeros 100 resultados; usa los filtros para acotar la búsqueda.</p>}
            {!visibleDisks.length && <EmptyState title="No hay discos que coincidan con los filtros." />}
          </div>
        </div>

        <div className="space-y-5">
          <section className={cardClass}>
            <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Surtido controlado</p><h2 className="mt-1 text-lg font-bold">Reservar disco disponible</h2>
            <p className="mt-1 text-xs text-slate-500">La reserva bloquea su asignación hasta que se libere; no cambia el ciclo de vida ni sustituye una entrega física.</p>
            <form className="mt-4 space-y-3" onSubmit={createReservation}>
              <label className="block text-xs font-semibold">Disco<select className="input mt-1" required value={reservationDiskId} onChange={(event) => setReservationDiskId(event.target.value)}><option value="">Selecciona un disco disponible</option>{reservableDisks.map((disk) => <option key={disk.id} value={disk.id}>{disk.clave} · {disk.terminal || "Almacén central"}</option>)}</select></label>
              <label className="block text-xs font-semibold">Destino / solicitud<input className="input mt-1" required maxLength={180} value={reservationDraft.destino} onChange={(event) => setReservationDraft({ ...reservationDraft, destino: event.target.value })} placeholder="Terminal, orden o folio" /></label>
              <label className="block text-xs font-semibold">Motivo<textarea className="input mt-1" required maxLength={500} rows={2} value={reservationDraft.motivo} onChange={(event) => setReservationDraft({ ...reservationDraft, motivo: event.target.value })} placeholder="Justifica la reserva" /></label>
              <label className="block text-xs font-semibold">Vigencia opcional<input className="input mt-1" type="date" min={new Date().toISOString().slice(0, 10)} value={reservationDraft.fechaVencimiento} onChange={(event) => setReservationDraft({ ...reservationDraft, fechaVencimiento: event.target.value })} /><span className="mt-1 block font-normal text-slate-400">Si vence, se señalará como vencida; no se libera automáticamente.</span></label>
              <Button type="submit" disabled={saving || !reservableDisks.length}>{saving ? "Guardando…" : "Crear reserva"}</Button>
              {!reservableDisks.length && <p className="text-xs text-amber-700">No hay discos disponibles y sin reserva.</p>}
              {selectedReservable && <p className="text-xs text-slate-500">Disponible en {selectedReservable.terminal || "Almacén central"}.</p>}
            </form>
          </section>

          <section className={cardClass}>
            <div><p className="text-xs font-bold uppercase tracking-wider text-amber-700">Pendientes de surtido</p><h2 className="mt-1 text-lg font-bold">Reservas activas</h2></div>
            <div className="mt-3 space-y-3">{summary.reservas.map((reservation) => {
              const overdue = reservation.fechaVencimiento && reservation.fechaVencimiento < new Date().toISOString().slice(0, 10);
              return <article key={reservation.id} className="border border-slate-200 p-3">
                <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-bold text-slate-900">{reservation.clave} · {reservation.destino}</p><p className="mt-1 text-xs text-slate-500">{reservation.ubicacion} · {reservation.responsable}</p></div><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${overdue ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}>{overdue ? "Vencida · liberar" : "Reservada"}</span></div>
                <p className="mt-2 text-xs text-slate-600">{reservation.motivo}</p>
                <div className="mt-3 flex items-center justify-between gap-2"><span className="text-[11px] text-slate-400">{reservation.fechaVencimiento ? `Vence ${reservation.fechaVencimiento}` : "Sin vencimiento"}</span><Button variant="secondary" className="!border-slate-300 !bg-white !text-slate-700 hover:!bg-slate-50" disabled={saving} onClick={() => void releaseReservation(reservation)}>Liberar</Button></div>
              </article>;
            })}{!summary.reservas.length && <p className="py-3 text-sm text-slate-500">No hay reservas activas.</p>}</div>
          </section>
        </div>
      </section>
    </>}

    {selectedPolicy && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setSelectedPolicy(null); }}>
      <form className="w-full max-w-lg space-y-4 bg-white p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="stock-policy-title" onSubmit={savePolicy}>
        <div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Política de existencias</p><h2 className="mt-1 text-xl font-bold" id="stock-policy-title">{selectedPolicy.ubicacion}</h2><p className="mt-1 text-xs text-slate-500">Define objetivos aprobados para esta ubicación. Las alertas comparan unidades disponibles, excluyendo reservas.</p></div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs font-semibold">Mínimo<input className="input mt-1" type="number" min="0" required value={policyDraft.stockMinimo} onChange={(event) => setPolicyDraft({ ...policyDraft, stockMinimo: event.target.value })} /></label>
          <label className="text-xs font-semibold">Punto de reorden<input className="input mt-1" type="number" min="0" required value={policyDraft.puntoReorden} onChange={(event) => setPolicyDraft({ ...policyDraft, puntoReorden: event.target.value })} /></label>
          <label className="text-xs font-semibold">Máximo<input className="input mt-1" type="number" min="0" required value={policyDraft.stockMaximo} onChange={(event) => setPolicyDraft({ ...policyDraft, stockMaximo: event.target.value })} /></label>
        </div>
        <p className="text-xs text-slate-500">El sistema valida: mínimo ≤ punto de reorden ≤ máximo. No se proponen cantidades automáticas.</p>
        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4"><Button type="button" variant="secondary" className="!border-slate-300 !bg-white !text-slate-700 hover:!bg-slate-50" disabled={saving} onClick={() => setSelectedPolicy(null)}>Cancelar</Button><Button type="submit" disabled={saving}>{saving ? "Guardando…" : "Guardar niveles"}</Button></div>
      </form>
    </div>}
  </main>;
}

function Metric({ label, value, detail, tone }: { label: string; value: number; detail: string; tone: "slate" | "emerald" | "amber" | "red" }) {
  const toneClass = { slate: "border-slate-300", emerald: "border-emerald-500", amber: "border-amber-500", red: "border-red-500" }[tone];
  return <article className={`border-y border-slate-200 border-l-4 ${toneClass} bg-white p-4`}><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-2 text-3xl font-bold text-slate-950">{value.toLocaleString("es-MX")}</p><p className="mt-1 text-xs text-slate-500">{detail}</p></article>;
}

function StageBadge({ stage }: { stage: string }) {
  const style = stage === "Disponible" ? "bg-emerald-100 text-emerald-800"
    : stage === "Asignado" ? "bg-blue-100 text-blue-800"
      : stage === "Retirado" ? "bg-slate-200 text-slate-700"
        : stage === "Reservado" ? "bg-amber-100 text-amber-800"
          : "bg-orange-100 text-orange-800";
  return <span className={`rounded-full px-2 py-1 text-xs font-semibold ${style}`}>{stage}</span>;
}

function EmptyState({ title, action }: { title: string; action?: ReactNode }) {
  return <div className="py-8 text-center"><p className="text-sm text-slate-500">{title}</p>{action && <p className="mt-2 text-sm">{action}</p>}</div>;
}

export default InventoryPage;
