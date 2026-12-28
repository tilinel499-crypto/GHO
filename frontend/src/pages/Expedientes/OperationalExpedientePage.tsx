import { useCallback, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useApiPolling } from "../../hooks/useApiPolling";
import {
  fetchDailyTechnicalOperations,
  fetchDiskById,
  fetchDiskEvents,
  fetchDisks,
  fetchIncidents,
  fetchManagedUnits,
  fetchMovements,
  fetchReviews,
  fetchWorkOrders,
  type DailyTechnicalOperationRecord,
  type ManagedUnitRecord,
  type OperationalEvent,
} from "../../services/api";
import type { DiskRecord, IncidentRecord, MovementRecord, ReviewRecord, WorkOrderRecord } from "../../context/OperationsContext";

type ExpedienteType = "disco" | "unidad";

export default function OperationalExpedientePage() {
  const { type, id } = useParams<{ type: ExpedienteType; id: string }>();
  const expedienteType: ExpedienteType = type === "unidad" ? "unidad" : "disco";
  const [disk, setDisk] = useState<DiskRecord | null>(null);
  const [unit, setUnit] = useState<ManagedUnitRecord | null>(null);
  const [disks, setDisks] = useState<DiskRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [orders, setOrders] = useState<WorkOrderRecord[]>([]);
  const [movements, setMovements] = useState<MovementRecord[]>([]);
  const [operations, setOperations] = useState<DailyTechnicalOperationRecord[]>([]);
  const [events, setEvents] = useState<OperationalEvent[]>([]);

  const refresh = useCallback(async () => {
    if (!id) return;
    const [allDisks, allReviews, allIncidents, allOrders, allMovements, allOperations, units] = await Promise.all([
      fetchDisks(),
      fetchReviews(),
      fetchIncidents(),
      fetchWorkOrders(),
      fetchMovements(),
      fetchDailyTechnicalOperations(),
      fetchManagedUnits(),
    ]);
    setDisks(allDisks);
    setOperations(allOperations);
    setMovements(allMovements);

    if (expedienteType === "disco") {
      const selectedDisk = await fetchDiskById(id);
      setDisk(selectedDisk);
      setUnit(units.find((item) => item.clave === selectedDisk.unidad) ?? null);
      setReviews(allReviews.filter((item) => item.discoId === id));
      setIncidents(allIncidents.filter((item) => item.discoId === id));
      setOrders(allOrders.filter((item) => item.activo === selectedDisk.clave));
      setEvents(await fetchDiskEvents(id));
    } else {
      const selectedUnit = units.find((item) => item.id === id) ?? null;
      setUnit(selectedUnit);
      setDisk(null);
      setReviews(allReviews.filter((item) => allDisks.some((candidate) =>
        candidate.id === item.discoId && candidate.unidad === selectedUnit?.clave)));
      setIncidents(allIncidents.filter((item) => allDisks.some((candidate) =>
        candidate.id === item.discoId && candidate.unidad === selectedUnit?.clave)));
      setOrders(allOrders.filter((item) => item.terminal === selectedUnit?.terminalNombre));
      setEvents([]);
    }
  }, [expedienteType, id]);

  const { error, retry } = useApiPolling(refresh);
  const title = expedienteType === "disco" ? disk?.clave ?? "Expediente de disco" : unit?.clave ?? "Expediente de unidad";

  const unitDisks = useMemo(() => expedienteType === "unidad"
    ? disks.filter((item) => item.unidad === unit?.clave)
    : [], [disks, expedienteType, unit?.clave]);
  const unitOperations = expedienteType === "unidad"
    ? operations.filter((item) => item.unidadId === unit?.id)
    : [];
  const diskMovements = expedienteType === "disco"
    ? movements.filter((item) => item.discoId === id)
    : movements.filter((item) => item.unidadId === unit?.id || item.unidadClave === unit?.clave);

  return (
    <div className="mx-auto max-w-[1500px]">
      <header className="mb-5 rounded-[24px] bg-slate-950 px-5 py-6 text-white">
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-sky-300">Expediente digital · {expedienteType}</p>
        <h1 className="mt-2 text-3xl font-bold">{title}</h1>
        <p className="mt-2 text-sm text-slate-300">
          Trayectoria operativa, registros técnicos y relaciones comprobadas en el sistema.
        </p>
      </header>

      {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error} <button type="button" onClick={retry} className="font-bold underline">Reintentar</button></div>}

      {expedienteType === "disco" && disk && (
        <div className="grid gap-5 xl:grid-cols-[.8fr_1.2fr]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-bold text-slate-950">Identificación y estado</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <ExpedienteInfo label="Clave" value={disk.clave} />
              <ExpedienteInfo label="Serie" value={disk.numeroSerie || "No registrada"} />
              <ExpedienteInfo label="Estado" value={disk.estado} />
              <ExpedienteInfo label="Terminal" value={disk.terminal || "Sin terminal"} />
              <ExpedienteInfo label="Unidad" value={disk.unidad || "No asignado"} />
              <ExpedienteInfo label="SMART" value={`${disk.smart} · ${disk.sectoresDanados} sectores dañados`} />
              <ExpedienteInfo label="Uso" value={`${disk.horasUso.toLocaleString("es-MX")} h`} />
              <ExpedienteInfo label="Próxima revisión" value={disk.proximaRevision || "Sin programar"} />
            </div>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-bold text-slate-950">Trayectoria registrada</h2>
            <ExpedienteTimeline
              reviews={reviews}
              incidents={incidents}
              orders={orders}
              movements={diskMovements}
              events={events}
            />
          </section>
        </div>
      )}

      {expedienteType === "unidad" && unit && (
        <div className="grid gap-5 xl:grid-cols-[.8fr_1.2fr]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-bold text-slate-950">Configuración registrada</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <ExpedienteInfo label="Unidad" value={`${unit.clave} · ${unit.nombre}`} />
              <ExpedienteInfo label="Terminal" value={unit.terminalNombre || "Sin terminal"} />
              <ExpedienteInfo label="Estado" value={unit.estado} />
              <ExpedienteInfo label="Operador" value={unit.operador || "No registrado"} />
              <ExpedienteInfo label="Discos relacionados" value={String(unitDisks.length)} />
              <ExpedienteInfo label="Operaciones" value={String(unitOperations.length)} />
            </div>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-bold text-slate-950">Discos relacionados</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {unitDisks.map((item) =>
                <Link key={item.id} to={`/expedientes/disco/${item.id}`} className="rounded-xl border border-slate-200 p-3 hover:border-blue-300">
                  <p className="text-sm font-bold text-slate-900">{item.clave}</p>
                  <p className="mt-1 text-xs text-slate-500">{item.estado} · {item.dvr || "Sin DVR"} · bahía {item.bahia || "—"}</p>
                </Link>)}
              {!unitDisks.length && <p className="col-span-full py-8 text-center text-sm text-slate-500">No hay discos relacionados registrados.</p>}
            </div>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 xl:col-span-2">
            <h2 className="text-lg font-bold text-slate-950">Historial de configuración y operaciones</h2>
            <ExpedienteTimeline
              reviews={reviews}
              incidents={incidents}
              orders={orders}
              movements={diskMovements}
              operations={unitOperations}
            />
          </section>
        </div>
      )}
    </div>
  );
}

function ExpedienteInfo({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-slate-200 bg-slate-50 p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</p><p className="mt-1 text-sm font-semibold text-slate-900">{value}</p></div>;
}

function ExpedienteTimeline({
  reviews,
  incidents,
  orders,
  movements,
  events = [],
  operations = [],
}: {
  reviews: ReviewRecord[];
  incidents: IncidentRecord[];
  orders: WorkOrderRecord[];
  movements: MovementRecord[];
  events?: OperationalEvent[];
  operations?: DailyTechnicalOperationRecord[];
}) {
  const entries = [
    ...reviews.map((item) => ({ id: `review-${item.id}`, date: item.fecha, title: `Revisión · ${item.resultado}`, detail: `${item.responsable} · ${item.observaciones || "Sin observaciones"}` })),
    ...incidents.map((item) => ({ id: `incident-${item.id}`, date: item.fecha, title: `Incidencia · ${item.tipo}`, detail: `${item.estado} · ${item.responsable}` })),
    ...orders.map((item) => ({ id: `order-${item.id}`, date: item.fecha, title: `Orden · ${item.titulo}`, detail: `${item.estado} · ${item.responsable}` })),
    ...movements.map((item) => ({ id: `movement-${item.id}`, date: item.fecha, title: "Movimiento", detail: `${item.antes || "Sin ubicación anterior"} → ${item.ahora || "Sin ubicación nueva"} · ${item.responsable}` })),
    ...events.map((item) => ({ id: `event-${item.id}`, date: item.fecha, title: item.accion, detail: item.nota || item.valorNuevo || item.entidadTipo })),
    ...operations.map((item) => ({ id: `operation-${item.id}`, date: item.fecha, title: "Operación diaria", detail: `${item.discoBajaClave} → ${item.discoSubeClave} · ${item.responsable}` })),
  ].sort((first, second) => second.date.localeCompare(first.date));

  return (
    <div className="mt-4 space-y-3">
      {entries.map((entry) =>
        <article key={entry.id} className="border-l-2 border-blue-300 pl-3">
          <p className="text-sm font-semibold text-slate-900">{entry.title}</p>
          <p className="mt-1 text-xs leading-5 text-slate-500">{entry.detail}</p>
          <p className="mt-1 text-[10px] text-slate-400">{entry.date}</p>
        </article>)}
      {!entries.length && <p className="py-8 text-center text-sm text-slate-500">No hay trayectoria registrada.</p>}
    </div>
  );
}
