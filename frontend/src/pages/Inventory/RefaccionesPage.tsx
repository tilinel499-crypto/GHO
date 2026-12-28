import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import Button from "../../components/ui/Button";
import { useAuth } from "../../context/AuthContext";
import type { WorkOrderRecord } from "../../context/OperationsContext";
import {
  consumeRefaccionReservation,
  createRefaccion,
  fetchRefaccionMovements,
  fetchRefaccionReservations,
  fetchRefacciones,
  fetchTerminalOptions,
  fetchWorkOrders,
  moveRefaccionStock,
  releaseRefaccionReservation,
  reserveRefaccion,
  updateRefaccionPolicy,
  type RefaccionMovement,
  type RefaccionRecord,
  type RefaccionReservation,
  type TerminalOption,
} from "../../services/api";

type PanelAction =
  | { kind: "create" }
  | { kind: "policy"; part: RefaccionRecord }
  | { kind: "movement"; part: RefaccionRecord }
  | { kind: "reserve"; part: RefaccionRecord }
  | { kind: "consume"; reservation: RefaccionReservation };

const initialCreateDraft = {
  codigo: "",
  nombre: "",
  categoria: "",
  terminal: "",
  unidadMedida: "pieza",
  proveedor: "",
  stockInicial: "0",
  stockMinimo: "0",
  puntoReorden: "0",
  stockMaximo: "0",
  motivo: "",
};

function RefaccionesPage() {
  const { user } = useAuth();
  const [parts, setParts] = useState<RefaccionRecord[]>([]);
  const [reservations, setReservations] = useState<RefaccionReservation[]>([]);
  const [orders, setOrders] = useState<WorkOrderRecord[]>([]);
  const [terminals, setTerminals] = useState<TerminalOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [action, setAction] = useState<PanelAction | null>(null);
  const [query, setQuery] = useState("");
  const [terminalFilter, setTerminalFilter] = useState("Todas");
  const [stockFilter, setStockFilter] = useState("Todos");
  const [createDraft, setCreateDraft] = useState(initialCreateDraft);
  const [policyDraft, setPolicyDraft] = useState({ stockMinimo: "", puntoReorden: "", stockMaximo: "" });
  const [movementDraft, setMovementDraft] = useState({ tipo: "ENTRADA" as "ENTRADA" | "SALIDA", cantidad: "1", motivo: "" });
  const [reservationDraft, setReservationDraft] = useState({ ordenTrabajoId: "", cantidad: "1", motivo: "" });
  const [consumeDraft, setConsumeDraft] = useState({ cantidad: "1", motivo: "" });
  const [historyPartId, setHistoryPartId] = useState<number | null>(null);
  const [history, setHistory] = useState<RefaccionMovement[]>([]);
  const [historyError, setHistoryError] = useState("");

  const roles = user?.rol ?? "";
  const canManageCatalog = roles === "Administrador" || roles === "Coordinador";
  const canManageStock = canManageCatalog || roles === "Supervisor";
  const canReserve = ["Administrador", "Coordinador", "Supervisor", "Tecnico"].includes(roles);

  const reload = useCallback(async () => {
    try {
      const [loadedParts, loadedReservations, loadedOrders, loadedTerminals] = await Promise.all([
        fetchRefacciones(),
        fetchRefaccionReservations(),
        fetchWorkOrders(),
        fetchTerminalOptions(),
      ]);
      setParts(loadedParts);
      setReservations(loadedReservations);
      setOrders(loadedOrders);
      setTerminals(loadedTerminals);
      setError("");
    } catch (loadError: unknown) {
      setError(loadError instanceof Error ? loadError.message : "No se pudo cargar el inventario de refacciones.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  useEffect(() => {
    if (!createDraft.terminal && terminals.length === 1) {
      setCreateDraft((current) => ({ ...current, terminal: terminals[0].nombre }));
    }
  }, [createDraft.terminal, terminals]);

  const visibleParts = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("es-MX");
    return parts.filter((part) => {
      const matchesQuery = `${part.codigo} ${part.nombre} ${part.categoria} ${part.terminal} ${part.proveedor ?? ""}`
        .toLocaleLowerCase("es-MX").includes(normalizedQuery);
      const matchesTerminal = terminalFilter === "Todas" || part.terminal === terminalFilter;
      const matchesStock = stockFilter === "Todos"
        || (stockFilter === "Sin stock" && part.estadoStock === "SIN_STOCK")
        || (stockFilter === "Reponer" && part.estadoStock !== "NORMAL");
      return matchesQuery && matchesTerminal && matchesStock;
    });
  }, [parts, query, stockFilter, terminalFilter]);

  const lowStockCount = parts.filter((part) => part.estadoStock !== "NORMAL").length;
  const totalReserved = parts.reduce((sum, part) => sum + part.cantidadReservada, 0);
  const totalSuggested = parts.reduce((sum, part) => sum + part.cantidadSugeridaReposicion, 0);

  function openPolicy(part: RefaccionRecord) {
    setPolicyDraft({
      stockMinimo: String(part.stockMinimo),
      puntoReorden: String(part.puntoReorden),
      stockMaximo: String(part.stockMaximo),
    });
    setAction({ kind: "policy", part });
  }

  function openMovement(part: RefaccionRecord) {
    setMovementDraft({ tipo: "ENTRADA", cantidad: "1", motivo: "" });
    setAction({ kind: "movement", part });
  }

  function openReservation(part: RefaccionRecord) {
    setReservationDraft({ ordenTrabajoId: "", cantidad: "1", motivo: "" });
    setAction({ kind: "reserve", part });
  }

  async function submitAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action || saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      if (action.kind === "create") {
        await createRefaccion({
          ...createDraft,
          codigo: createDraft.codigo.trim(),
          nombre: createDraft.nombre.trim(),
          categoria: createDraft.categoria.trim(),
          terminal: createDraft.terminal,
          unidadMedida: createDraft.unidadMedida.trim() || "pieza",
          proveedor: createDraft.proveedor.trim(),
          stockInicial: Number(createDraft.stockInicial),
          stockMinimo: Number(createDraft.stockMinimo),
          puntoReorden: Number(createDraft.puntoReorden),
          stockMaximo: Number(createDraft.stockMaximo),
          motivo: createDraft.motivo.trim(),
        });
        setNotice("Refacción registrada y existencia inicial auditada.");
        setCreateDraft(initialCreateDraft);
      } else if (action.kind === "policy") {
        await updateRefaccionPolicy(action.part.id, {
          stockMinimo: Number(policyDraft.stockMinimo),
          puntoReorden: Number(policyDraft.puntoReorden),
          stockMaximo: Number(policyDraft.stockMaximo),
        });
        setNotice(`Niveles de reposición actualizados para ${action.part.codigo}.`);
      } else if (action.kind === "movement") {
        await moveRefaccionStock(action.part.id, {
          tipo: movementDraft.tipo,
          cantidad: Number(movementDraft.cantidad),
          motivo: movementDraft.motivo.trim(),
        });
        setNotice(`Movimiento de ${movementDraft.tipo.toLocaleLowerCase("es-MX")} registrado para ${action.part.codigo}.`);
      } else if (action.kind === "reserve") {
        await reserveRefaccion(action.part.id, {
          ordenTrabajoId: Number(reservationDraft.ordenTrabajoId),
          cantidad: Number(reservationDraft.cantidad),
          motivo: reservationDraft.motivo.trim(),
        });
        setNotice(`Material reservado para la orden seleccionada.`);
      } else {
        const saved = await consumeRefaccionReservation(action.reservation.id, {
          cantidad: Number(consumeDraft.cantidad),
          motivo: consumeDraft.motivo.trim() || undefined,
        });
        setNotice(`${saved.cantidadConsumida} ${saved.codigo} consumida(s); quedan ${saved.cantidadPendiente} pendiente(s) en la reserva.`);
      }
      setAction(null);
      await reload();
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar el cambio de inventario.");
    } finally {
      setSaving(false);
    }
  }

  async function releaseReservation(reservation: RefaccionReservation) {
    if (saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const released = await releaseRefaccionReservation(reservation.id);
      setNotice(`Se liberaron ${released.cantidadReservada - released.cantidadConsumida} ${released.codigo} sin consumir.`);
      await reload();
    } catch (releaseError: unknown) {
      setError(releaseError instanceof Error ? releaseError.message : "No se pudo liberar la reserva.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleHistory(part: RefaccionRecord) {
    setHistoryError("");
    if (historyPartId === part.id) {
      setHistoryPartId(null);
      return;
    }
    setHistoryPartId(part.id);
    try {
      setHistory(await fetchRefaccionMovements(part.id));
    } catch (loadError: unknown) {
      setHistory([]);
      setHistoryError(loadError instanceof Error ? loadError.message : "No se pudo cargar la bitácora.");
    }
  }

  const activeOrdersForPart = action?.kind === "reserve"
    ? orders.filter((order) => order.terminal === action.part.terminal && order.estado !== "Finalizada")
    : [];
  return <main className="mx-auto max-w-7xl space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Almacén · operación</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-950">Refacciones</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600">Existencia, reservas por orden, consumo parcial y trazabilidad por terminal. Las reservas no reducen el inventario físico hasta registrar el consumo.</p>
      </div>
      {canManageCatalog && <Button onClick={() => setAction({ kind: "create" })}>Nueva refacción</Button>}
    </header>

    {error && <p role="alert" className="border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{notice}</p>}

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumen de refacciones">
      <Metric label="Artículos activos" value={parts.length} detail="En las terminales de tu alcance" />
      <Metric label="Requieren reposición" value={lowStockCount} detail="Alcanzaron su punto de reorden o mínimo" tone={lowStockCount ? "text-amber-800" : "text-emerald-800"} />
      <Metric label="Unidades reservadas" value={totalReserved} detail="Ligadas a órdenes activas" />
      <Metric label="Reposición sugerida" value={totalSuggested} detail="Hasta completar el máximo configurado" />
    </section>

    <section className="border-y border-slate-200 bg-white">
      <div className="flex flex-wrap items-end gap-3 border-b border-slate-200 p-4">
        <label className="min-w-[14rem] flex-1 text-xs font-semibold text-slate-700">Buscar artículo
          <input className="input mt-1.5 w-full" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Clave, nombre, categoría o proveedor" />
        </label>
        <label className="text-xs font-semibold text-slate-700">Terminal
          <select className="input mt-1.5 block min-w-40" value={terminalFilter} onChange={(event) => setTerminalFilter(event.target.value)}>
            <option>Todas</option>{[...new Set(parts.map((part) => part.terminal))].sort().map((terminal) => <option key={terminal}>{terminal}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-700">Existencia
          <select className="input mt-1.5 block min-w-36" value={stockFilter} onChange={(event) => setStockFilter(event.target.value)}>
            {["Todos", "Reponer", "Sin stock"].map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <span className="pb-2 text-xs text-slate-500">{visibleParts.length} resultado(s)</span>
      </div>

      {loading ? <p className="p-6 text-sm text-slate-500">Cargando existencias del servidor…</p>
        : visibleParts.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">{parts.length ? "No hay refacciones que coincidan con los filtros." : "Aún no hay refacciones registradas para tu alcance."}</p>
          : <div className="divide-y divide-slate-100">
            {visibleParts.map((part) => <article key={part.id} className="p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wider text-blue-700">{part.codigo} · {part.categoria}</p>
                  <h2 className="mt-1 text-base font-bold text-slate-900">{part.nombre}</h2>
                  <p className="mt-1 text-xs text-slate-500">{part.terminal} · {part.unidadMedida}{part.proveedor ? ` · ${part.proveedor}` : ""}</p>
                </div>
                <StockBadge status={part.estadoStock} />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <StockMetric label="Físico" value={part.stockActual} />
                <StockMetric label="Reservado" value={part.cantidadReservada} />
                <StockMetric label="Disponible" value={part.stockDisponible} tone={part.estadoStock === "SIN_STOCK" ? "text-red-700" : "text-slate-950"} />
                <StockMetric label="Sugerido reponer" value={part.cantidadSugeridaReposicion} detail={`Mín ${part.stockMinimo} · reorden ${part.puntoReorden} · máx ${part.stockMaximo}`} />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {canManageStock && <Button variant="secondary" onClick={() => openMovement(part)}>Entrada / salida</Button>}
                {canManageCatalog && <Button variant="secondary" onClick={() => openPolicy(part)}>Niveles</Button>}
                {canReserve && <Button variant="secondary" disabled={part.stockDisponible <= 0} onClick={() => openReservation(part)}>Reservar en orden</Button>}
                <Button variant="secondary" onClick={() => void toggleHistory(part)}>{historyPartId === part.id ? "Ocultar bitácora" : "Ver bitácora"}</Button>
              </div>
              {historyPartId === part.id && <HistoryPanel movements={history} error={historyError} />}
            </article>)}
          </div>}
    </section>

    <section className="border-y border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-4 py-4">
        <p className="text-xs font-bold uppercase tracking-wider text-amber-700">Surtido de órdenes</p>
        <h2 className="mt-1 font-bold text-slate-900">Reservas activas</h2>
        <p className="mt-1 text-xs text-slate-500">La orden no puede finalizarse mientras tenga material reservado sin consumir o liberar.</p>
      </div>
      {reservations.length ? <div className="divide-y divide-slate-100">{reservations.map((reservation) => <article key={reservation.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900">{reservation.codigo} · {reservation.nombre}</h3>
          <p className="mt-1 text-xs text-slate-600">OT #{reservation.ordenTrabajoId} · {reservation.ordenTitulo}</p>
          <p className="mt-1 text-xs text-slate-500">{reservation.terminal} · {reservation.responsable} · {reservation.motivo}</p>
          <p className="mt-1 text-xs text-slate-500">Reservadas {reservation.cantidadReservada} · consumidas {reservation.cantidadConsumida} · pendientes {reservation.cantidadPendiente}</p>
        </div>
        {canReserve && <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => { setConsumeDraft({ cantidad: String(Math.max(1, reservation.cantidadPendiente)), motivo: "" }); setAction({ kind: "consume", reservation }); }}>Registrar consumo</Button>
          <Button variant="secondary" onClick={() => void releaseReservation(reservation)} disabled={saving}>Liberar saldo</Button>
        </div>}
      </article>)}</div> : <p className="p-5 text-sm text-slate-500">No hay reservas pendientes de consumo o liberación.</p>}
    </section>

    {action && <div className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-slate-950/60 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setAction(null); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="part-action-title" className="my-auto w-full max-w-xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Control de existencias</p>
            <h2 id="part-action-title" className="mt-1 text-xl font-bold text-slate-950">{actionTitle(action)}</h2>
            {action.kind !== "create" && <p className="mt-1 text-sm text-slate-500">{action.kind === "consume" ? `${action.reservation.codigo} · OT #${action.reservation.ordenTrabajoId}` : `${action.part.codigo} · ${action.part.nombre}`}</p>}
          </div>
          <button type="button" className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100" aria-label="Cerrar formulario" onClick={() => setAction(null)} disabled={saving}>×</button>
        </div>
        <form className="mt-5 space-y-3" onSubmit={(event) => void submitAction(event)}>
          {action.kind === "create" && <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Clave"><input className="input mt-1 w-full" required maxLength={80} value={createDraft.codigo} onChange={(event) => setCreateDraft({ ...createDraft, codigo: event.target.value })} /></Field>
              <Field label="Nombre"><input className="input mt-1 w-full" required maxLength={180} value={createDraft.nombre} onChange={(event) => setCreateDraft({ ...createDraft, nombre: event.target.value })} /></Field>
              <Field label="Categoría"><input className="input mt-1 w-full" required maxLength={80} value={createDraft.categoria} onChange={(event) => setCreateDraft({ ...createDraft, categoria: event.target.value })} /></Field>
              <Field label="Terminal"><select className="input mt-1 w-full" required value={createDraft.terminal} onChange={(event) => setCreateDraft({ ...createDraft, terminal: event.target.value })}><option value="">Selecciona terminal</option>{terminals.filter((terminal) => terminal.activo).map((terminal) => <option key={terminal.id} value={terminal.nombre}>{terminal.nombre}</option>)}</select></Field>
              <Field label="Unidad de medida"><input className="input mt-1 w-full" maxLength={30} value={createDraft.unidadMedida} onChange={(event) => setCreateDraft({ ...createDraft, unidadMedida: event.target.value })} /></Field>
              <Field label="Proveedor (opcional)"><input className="input mt-1 w-full" maxLength={180} value={createDraft.proveedor} onChange={(event) => setCreateDraft({ ...createDraft, proveedor: event.target.value })} /></Field>
            </div>
            <NumberFields values={createDraft} onChange={(key, value) => setCreateDraft((current) => ({ ...current, [key]: value }))} includeInitial />
            <Field label="Motivo / comprobante de alta"><textarea className="input mt-1 w-full" required maxLength={500} rows={2} value={createDraft.motivo} onChange={(event) => setCreateDraft({ ...createDraft, motivo: event.target.value })} /></Field>
          </>}
          {action.kind === "policy" && <NumberFields values={policyDraft} onChange={(key, value) => setPolicyDraft((current) => ({ ...current, [key]: value }))} />}
          {action.kind === "movement" && <>
            <Field label="Tipo"><select className="input mt-1 w-full" value={movementDraft.tipo} onChange={(event) => setMovementDraft({ ...movementDraft, tipo: event.target.value as "ENTRADA" | "SALIDA" })}><option value="ENTRADA">Entrada recibida</option><option value="SALIDA">Salida / ajuste autorizado</option></select></Field>
            <Field label="Cantidad"><input className="input mt-1 w-full" type="number" min={1} step={1} required value={movementDraft.cantidad} onChange={(event) => setMovementDraft({ ...movementDraft, cantidad: event.target.value })} /></Field>
            <Field label="Motivo / folio"><textarea className="input mt-1 w-full" required maxLength={500} rows={2} value={movementDraft.motivo} onChange={(event) => setMovementDraft({ ...movementDraft, motivo: event.target.value })} /></Field>
          </>}
          {action.kind === "reserve" && <>
            <Field label="Orden activa de la misma terminal"><select className="input mt-1 w-full" required value={reservationDraft.ordenTrabajoId} onChange={(event) => setReservationDraft({ ...reservationDraft, ordenTrabajoId: event.target.value })}><option value="">Selecciona una orden</option>{activeOrdersForPart.map((order) => <option key={order.id} value={order.id}>OT #{order.id} · {order.titulo} · {order.responsable}</option>)}</select></Field>
            <Field label={`Cantidad disponible: ${action.part.stockDisponible} ${action.part.unidadMedida}`}><input className="input mt-1 w-full" type="number" min={1} max={action.part.stockDisponible} step={1} required value={reservationDraft.cantidad} onChange={(event) => setReservationDraft({ ...reservationDraft, cantidad: event.target.value })} /></Field>
            <Field label="Motivo"><textarea className="input mt-1 w-full" required maxLength={500} rows={2} value={reservationDraft.motivo} onChange={(event) => setReservationDraft({ ...reservationDraft, motivo: event.target.value })} /></Field>
            {!activeOrdersForPart.length && <p className="text-xs text-amber-800">No hay órdenes activas de esta terminal para reservar material.</p>}
          </>}
          {action.kind === "consume" && <>
            <Field label={`Pendiente en reserva: ${action.reservation.cantidadPendiente}`}><input className="input mt-1 w-full" type="number" min={1} max={action.reservation.cantidadPendiente} step={1} required value={consumeDraft.cantidad} onChange={(event) => setConsumeDraft({ ...consumeDraft, cantidad: event.target.value })} /></Field>
            <Field label="Nota de consumo (opcional)"><textarea className="input mt-1 w-full" maxLength={500} rows={2} value={consumeDraft.motivo} onChange={(event) => setConsumeDraft({ ...consumeDraft, motivo: event.target.value })} /></Field>
          </>}
          {actionErrorMessage(action, activeOrdersForPart) && <p className="text-xs text-amber-800">{actionErrorMessage(action, activeOrdersForPart)}</p>}
          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="secondary" disabled={saving} onClick={() => setAction(null)}>Cancelar</Button>
            <Button type="submit" disabled={saving || (action.kind === "reserve" && activeOrdersForPart.length === 0)}>{saving ? "Guardando…" : "Guardar"}</Button>
          </div>
        </form>
        <p className="mt-3 text-[11px] leading-5 text-slate-400">Las operaciones se registran en el servidor con responsable, fecha, motivo y saldos antes/después.</p>
      </section>
    </div>}
    <p className="text-xs text-slate-500">Reposición sugerida = máximo configurado menos existencia disponible. El límite es informativo: una entrada puede superar el máximo y queda auditada.</p>
  </main>;
}

function actionTitle(action: PanelAction) {
  if (action.kind === "create") return "Registrar refacción";
  if (action.kind === "policy") return "Configurar niveles";
  if (action.kind === "movement") return "Registrar movimiento";
  if (action.kind === "reserve") return "Reservar para una orden";
  return "Registrar consumo";
}

function actionErrorMessage(action: PanelAction, activeOrders: WorkOrderRecord[]) {
  if (action.kind === "reserve" && activeOrders.length === 0) return "Crea o asigna una orden en esta terminal antes de reservar material.";
  return "";
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block text-xs font-semibold text-slate-700">{label}{children}</label>;
}

function NumberFields({ values, onChange, includeInitial = false }: {
  values: { stockInicial?: string; stockMinimo: string; puntoReorden: string; stockMaximo: string };
  onChange: (key: "stockInicial" | "stockMinimo" | "puntoReorden" | "stockMaximo", value: string) => void;
  includeInitial?: boolean;
}) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
    {includeInitial && <Field label="Existencia inicial"><input className="input mt-1 w-full" type="number" min={0} step={1} required value={values.stockInicial ?? "0"} onChange={(event) => onChange("stockInicial", event.target.value)} /></Field>}
    <Field label="Mínimo"><input className="input mt-1 w-full" type="number" min={0} step={1} required value={values.stockMinimo} onChange={(event) => onChange("stockMinimo", event.target.value)} /></Field>
    <Field label="Punto de reorden"><input className="input mt-1 w-full" type="number" min={0} step={1} required value={values.puntoReorden} onChange={(event) => onChange("puntoReorden", event.target.value)} /></Field>
    <Field label="Máximo"><input className="input mt-1 w-full" type="number" min={0} step={1} required value={values.stockMaximo} onChange={(event) => onChange("stockMaximo", event.target.value)} /></Field>
  </div>;
}

function Metric({ label, value, detail, tone = "text-slate-950" }: {
  label: string;
  value: number;
  detail: string;
  tone?: string;
}) {
  return <article className="border-y border-slate-200 bg-white p-4">
    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
    <p className={`mt-2 text-2xl font-black ${tone}`}>{value}</p>
    <p className="mt-1 text-xs text-slate-500">{detail}</p>
  </article>;
}

function StockMetric({ label, value, detail, tone = "text-slate-950" }: {
  label: string;
  value: number;
  detail?: string;
  tone?: string;
}) {
  return <div className="border border-slate-100 bg-slate-50 p-3">
    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
    <p className={`mt-1 text-lg font-black ${tone}`}>{value}</p>
    {detail && <p className="mt-1 text-[10px] text-slate-500">{detail}</p>}
  </div>;
}

function StockBadge({ status }: { status: RefaccionRecord["estadoStock"] }) {
  const labels = {
    SIN_STOCK: ["Sin existencia", "bg-red-100 text-red-800"],
    BAJO_MINIMO: ["Bajo mínimo", "bg-red-100 text-red-800"],
    REORDENAR: ["Reponer", "bg-amber-100 text-amber-800"],
    NORMAL: ["Suficiente", "bg-emerald-100 text-emerald-800"],
  } as const;
  const [label, tone] = labels[status];
  return <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${tone}`}>{label}</span>;
}

function HistoryPanel({ movements, error }: { movements: RefaccionMovement[]; error: string }) {
  if (error) return <p role="alert" className="mt-3 text-xs text-red-700">{error}</p>;
  return <div className="mt-3 overflow-x-auto border border-slate-200">
    <table className="w-full min-w-[640px] text-left text-xs">
      <thead className="bg-slate-50 text-[10px] uppercase text-slate-500"><tr><th className="px-3 py-2">Fecha</th><th className="px-3 py-2">Movimiento</th><th className="px-3 py-2">Cantidad</th><th className="px-3 py-2">Disponible</th><th className="px-3 py-2">Responsable / motivo</th></tr></thead>
      <tbody>{movements.map((movement) => <tr key={movement.id} className="border-t border-slate-100">
        <td className="px-3 py-2">{new Date(movement.fecha).toLocaleString("es-MX")}</td>
        <td className="px-3 py-2 font-semibold">{movement.tipo}</td>
        <td className="px-3 py-2">{movement.cantidad} <span className="text-slate-400">({movement.stockAntes} → {movement.stockDespues})</span></td>
        <td className="px-3 py-2">{movement.disponibleAntes} → {movement.disponibleDespues}</td>
        <td className="px-3 py-2">{movement.responsable}<span className="mt-0.5 block text-slate-500">{movement.motivo}</span></td>
      </tr>)}</tbody>
      {!movements.length && <tbody><tr><td className="px-3 py-4 text-slate-500" colSpan={5}>No hay movimientos registrados.</td></tr></tbody>}
    </table>
  </div>;
}

export default RefaccionesPage;
