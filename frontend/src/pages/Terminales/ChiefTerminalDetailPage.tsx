import { useCallback, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useApiPolling } from "../../hooks/useApiPolling";
import {
  fetchActiveUnits,
  fetchDailyTechnicalOperations,
  fetchDisks,
  fetchIncidents,
  fetchReviews,
  fetchTerminalOptions,
  fetchUsers,
  fetchWorkOrders,
  type DailyTechnicalOperationRecord,
} from "../../services/api";
import type { ActiveUnitOption } from "../../services/api";
import type { DiskRecord, IncidentRecord, ReviewRecord, WorkOrderRecord } from "../../context/OperationsContext";

export default function ChiefTerminalDetailPage() {
  const { terminalId } = useParams();
  const [terminalName, setTerminalName] = useState("");
  const [disks, setDisks] = useState<DiskRecord[]>([]);
  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [orders, setOrders] = useState<WorkOrderRecord[]>([]);
  const [users, setUsers] = useState<Awaited<ReturnType<typeof fetchUsers>>>([]);
  const [units, setUnits] = useState<ActiveUnitOption[]>([]);
  const [operations, setOperations] = useState<DailyTechnicalOperationRecord[]>([]);

  const refresh = useCallback(async () => {
    const [terminals, loadedDisks, loadedIncidents, loadedReviews, loadedOrders, loadedUsers, loadedUnits, loadedOperations] =
      await Promise.all([
        fetchTerminalOptions(),
        fetchDisks(),
        fetchIncidents(),
        fetchReviews(),
        fetchWorkOrders(),
        fetchUsers(),
        fetchActiveUnits(),
        fetchDailyTechnicalOperations(),
      ]);
    const terminal = terminals.find((item) => item.id === terminalId);
    setTerminalName(terminal?.nombre ?? "Terminal");
    setDisks(loadedDisks.filter((disk) => disk.terminal === terminal?.nombre));
    setIncidents(loadedIncidents);
    setReviews(loadedReviews);
    setOrders(loadedOrders);
    setUsers(loadedUsers.filter((person) => person.terminalId === Number(terminalId)));
    setUnits(loadedUnits.filter((unit) => unit.terminalNombre === terminal?.nombre));
    setOperations(loadedOperations);
  }, [terminalId]);

  const { error, retry } = useApiPolling(refresh);

  const diskIds = useMemo(() => new Set(disks.map((disk) => disk.id)), [disks]);
  const terminalIncidents = incidents.filter((incident) => incident.discoId && diskIds.has(String(incident.discoId)));
  const terminalReviews = reviews.filter((review) => diskIds.has(review.discoId));
  const terminalOperations = operations.filter((operation) => units.some((unit) => unit.id === operation.unidadId));
  const openOrders = orders.filter((order) => order.terminal === terminalName && order.estado !== "Finalizada");

  return (
    <div className="mx-auto max-w-[1500px]">
      <header className="mb-5 rounded-[24px] bg-slate-950 px-5 py-6 text-white">
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-sky-300">Jefe · Supervisión detallada</p>
        <h1 className="mt-2 text-3xl font-bold">{terminalName}</h1>
        <p className="mt-2 text-sm text-slate-300">Personal, activos, operaciones e incidencias de esta terminal.</p>
      </header>

      {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error} <button type="button" onClick={retry} className="font-bold underline">Reintentar</button></div>}

      <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <DetailKpi label="Personal" value={users.filter((person) => person.activo).length} />
        <DetailKpi label="Discos" value={disks.length} />
        <DetailKpi label="Unidades" value={units.length} />
        <DetailKpi label="Incidencias" value={terminalIncidents.filter((item) => item.estado !== "Solucionado").length} />
        <DetailKpi label="Órdenes abiertas" value={openOrders.length} />
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold text-slate-950">Personal asignado</h2>
          <div className="mt-4 divide-y divide-slate-100">
            {users.map((person) =>
              <div key={person.id} className="flex items-center justify-between gap-3 py-3">
                <div><p className="text-sm font-semibold text-slate-900">{person.nombre}</p><p className="text-xs text-slate-500">{person.rol}</p></div>
                <span className={`text-xs font-semibold ${person.activo ? "text-emerald-700" : "text-slate-500"}`}>{person.activo ? "Cuenta activa" : "Cuenta inactiva"}</span>
              </div>)}
            {!users.length && <p className="py-8 text-center text-sm text-slate-500">No hay personal asignado.</p>}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold text-slate-950">Infraestructura</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {disks.slice(0, 8).map((disk) =>
              <Link key={disk.id} to={`/discos?disk=${disk.id}`} className="rounded-xl border border-slate-200 p-3 hover:border-blue-300">
                <p className="text-sm font-bold text-slate-900">{disk.clave}</p>
                <p className="mt-1 text-xs text-slate-500">{disk.estado} · Unidad {disk.unidad || "sin asignar"}</p>
              </Link>)}
            {!disks.length && <p className="col-span-full py-8 text-center text-sm text-slate-500">No hay discos registrados.</p>}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold text-slate-950">Actividad registrada</h2>
          <div className="mt-4 space-y-3">
            {terminalReviews.slice(0, 8).map((review) =>
              <div key={review.id} className="border-b border-slate-100 pb-3">
                <p className="text-sm font-semibold text-slate-900">Revisión · {review.resultado}</p>
                <p className="mt-1 text-xs text-slate-500">{review.responsable} · {review.fecha}</p>
              </div>)}
            {terminalOperations.slice(0, 8).map((operation) =>
              <div key={operation.id} className="border-b border-slate-100 pb-3">
                <p className="text-sm font-semibold text-slate-900">Operación · {operation.unidadClave}</p>
                <p className="mt-1 text-xs text-slate-500">{operation.discoBajaClave} → {operation.discoSubeClave} · {operation.fecha}</p>
              </div>)}
            {!terminalReviews.length && !terminalOperations.length && <p className="py-8 text-center text-sm text-slate-500">No hay actividad registrada.</p>}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold text-slate-950">Incidencias y órdenes</h2>
          <div className="mt-4 space-y-2">
            {terminalIncidents.filter((item) => item.estado !== "Solucionado").slice(0, 8).map((incident) =>
              <Link key={incident.id} to="/incidencias" className="block rounded-xl border border-red-100 bg-red-50 p-3">
                <p className="text-xs font-bold text-red-700">{incident.prioridad ?? "Incidencia"}</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{incident.tipo}</p>
              </Link>)}
            {openOrders.slice(0, 8).map((order) =>
              <Link key={order.id} to="/ordenes" className="block rounded-xl border border-amber-100 bg-amber-50 p-3">
                <p className="text-xs font-bold text-amber-700">{order.estado}</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{order.titulo}</p>
              </Link>)}
            {!terminalIncidents.length && !openOrders.length && <p className="py-8 text-center text-sm text-slate-500">No hay excepciones abiertas.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}

function DetailKpi({ label, value }: { label: string; value: number }) {
  return <article className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs font-bold uppercase text-slate-500">{label}</p><p className="mt-2 text-3xl font-black text-slate-950">{value}</p></article>;
}
