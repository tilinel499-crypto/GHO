import { Children, useCallback, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useApiPolling } from "../../hooks/useApiPolling";
import {
  fetchCorrectionRequests,
  fetchDiskTransferRequests,
  fetchReplacements,
  type CorrectionRequestRecord,
  type DiskTransferRequestRecord,
} from "../../services/api";
import type { ReplacementRecord } from "../../context/OperationsContext";

export default function AuthorizationCenterPage() {
  const [corrections, setCorrections] = useState<CorrectionRequestRecord[]>([]);
  const [transfers, setTransfers] = useState<DiskTransferRequestRecord[]>([]);
  const [replacements, setReplacements] = useState<ReplacementRecord[]>([]);

  const refresh = useCallback(async () => {
    const [loadedCorrections, loadedTransfers, loadedReplacements] = await Promise.all([
      fetchCorrectionRequests(),
      fetchDiskTransferRequests(),
      fetchReplacements(),
    ]);
    setCorrections(loadedCorrections);
    setTransfers(loadedTransfers);
    setReplacements(loadedReplacements);
  }, []);
  const { error, retry, lastUpdatedAt, isRefreshing } = useApiPolling(refresh);

  const pendingCorrections = corrections.filter((item) => item.estado === "PENDIENTE_APROBACION");
  const pendingTransfers = transfers.filter((item) => item.estado === "PENDIENTE");
  const pendingReplacements = replacements.filter((item) => item.etapa === "Solicitud" || item.etapa === "Aprobacion");
  const pendingCount = pendingCorrections.length + pendingTransfers.length + pendingReplacements.length;
  const groups = useMemo(() => [
    {
      id: "corrections",
      title: "Correcciones operativas",
      count: pendingCorrections.length,
      description: "Solicitudes para corregir una operación técnica ya registrada.",
      to: "/solicitudes-correccion",
    },
    {
      id: "transfers",
      title: "Traslados interregionales",
      count: pendingTransfers.length,
      description: "Movimientos de discos entre terminales que requieren decisión.",
      to: "/movimientos",
    },
    {
      id: "replacements",
      title: "Reemplazos",
      count: pendingReplacements.length,
      description: "Solicitudes y aprobaciones de sustitución de activos.",
      to: "/reemplazos",
    },
  ], [pendingCorrections.length, pendingTransfers.length, pendingReplacements.length]);

  return (
    <div className="mx-auto max-w-[1500px]">
      <header className="mb-5 rounded-[24px] bg-slate-950 px-5 py-6 text-white">
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-sky-300">Control departamental · Autorizaciones</p>
        <h1 className="mt-2 text-3xl font-bold">Centro de autorizaciones</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">Consolida solicitudes pendientes y abre el flujo real donde corresponde decidir.</p>
      </header>

      {error && <div role="alert" className="mb-4 flex justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><span>{error}</span><button type="button" onClick={retry} className="font-bold underline">Reintentar</button></div>}

      <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AuthorizationKpi label="Pendientes totales" value={pendingCount} />
        {groups.map((group) => <AuthorizationKpi key={group.id} label={group.title} value={group.count} />)}
      </section>

      <section className="mb-5 grid gap-3 md:grid-cols-3">
        {groups.map((group) =>
          <Link key={group.id} to={group.to} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-blue-300">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-bold text-slate-950">{group.title}</p>
              <span className={`rounded-full px-2 py-1 text-xs font-bold ${group.count ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>{group.count}</span>
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-500">{group.description}</p>
            <p className="mt-4 text-xs font-bold text-blue-700">Abrir flujo →</p>
          </Link>)}
      </section>

      <div className="grid gap-5 xl:grid-cols-3">
        <AuthorizationList title="Correcciones" empty="No hay correcciones pendientes." to="/solicitudes-correccion">
          {pendingCorrections.map((item) =>
            <AuthorizationItem key={item.id} title={`${item.unidadClave} · operación ${item.operacionId}`} detail={item.correccionPropuesta} date={item.fechaCreacion} />)}
        </AuthorizationList>
        <AuthorizationList title="Traslados" empty="No hay traslados pendientes." to="/movimientos">
          {pendingTransfers.map((item) =>
            <AuthorizationItem key={item.id} title={`${item.discoClave}: ${item.terminalOrigen} → ${item.terminalDestino}`} detail={item.motivo} date={item.fechaSolicitud} />)}
        </AuthorizationList>
        <AuthorizationList title="Reemplazos" empty="No hay reemplazos pendientes." to="/reemplazos">
          {pendingReplacements.map((item) =>
            <AuthorizationItem key={item.id} title={`Disco ${item.discoId}`} detail={item.causa || `Etapa ${item.etapa}`} date={item.fecha} />)}
        </AuthorizationList>
      </div>
      <p className="mt-5 text-right text-[10px] text-slate-400">
        {lastUpdatedAt ? `Datos actualizados ${lastUpdatedAt.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}${isRefreshing ? " · actualizando…" : ""}` : "Cargando solicitudes…"}
      </p>
    </div>
  );
}

function AuthorizationKpi({ label, value }: { label: string; value: number }) {
  return <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{label}</p><p className="mt-2 text-3xl font-black text-slate-950">{value}</p></article>;
}

function AuthorizationList({ title, empty, to, children }: { title: string; empty: string; to: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-end justify-between gap-3"><h2 className="text-lg font-bold text-slate-950">{title}</h2><Link to={to} className="text-xs font-bold text-blue-700">Abrir →</Link></div>
      <div className="mt-4 space-y-3">{Children.count(children) ? children : <p className="py-8 text-center text-sm text-slate-500">{empty}</p>}</div>
    </section>
  );
}

function AuthorizationItem({ title, detail, date }: { title: string; detail: string; date: string }) {
  return <article className="border-b border-slate-100 pb-3 last:border-0"><p className="text-sm font-semibold text-slate-900">{title}</p><p className="mt-1 line-clamp-2 text-xs text-slate-500">{detail}</p><p className="mt-1 text-[10px] text-slate-400">{date}</p></article>;
}
