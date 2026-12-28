import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  fetchActiveUnits,
  fetchBandejas,
  fetchDailyTechnicalOperations,
  fetchDisks,
  fetchAllInterventions,
  fetchIncidents,
  fetchMovements,
  fetchRecordingMetadata,
  fetchQrCaptures,
  type ActiveUnitOption,
  type BandejaRecord,
  type DailyTechnicalOperationRecord,
  type InterventionRecord,
  type RecordingMetadataRecord,
  type QrCaptureRecord,
} from "../../services/api";
import type { DiskRecord, IncidentRecord, MovementRecord } from "../../context/OperationsContext";
import AssetWorkspaceNav from "../../components/common/AssetWorkspaceNav";

interface TraceEvent {
  id: string;
  source: string;
  date: string;
  unitId: string;
  unit: string;
  trayId: string;
  tray: string;
  diskIds: string[];
  disks: string;
  actor: string;
  title: string;
  detail: string;
}

interface QrTraceState {
  diskId: string;
  events: TraceEvent[];
  error: string;
}

const EMPTY_TRACE_EVENTS: TraceEvent[] = [];

function TraceabilityPage() {
  const [searchParams] = useSearchParams();
  const [disks, setDisks] = useState<DiskRecord[]>([]);
  const [units, setUnits] = useState<ActiveUnitOption[]>([]);
  const [trays, setTrays] = useState<BandejaRecord[]>([]);
  const [events, setEvents] = useState<TraceEvent[]>([]);
  const [qrTrace, setQrTrace] = useState<QrTraceState>({ diskId: "", events: [], error: "" });
  const [unitFilter, setUnitFilter] = useState("");
  const [diskFilter, setDiskFilter] = useState(() => searchParams.get("disco") ?? "");
  const [trayFilter, setTrayFilter] = useState("");
  const [fromFilter, setFromFilter] = useState("");
  const [toFilter, setToFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { user } = useAuth();
  const canReadQr = ["Administrador", "Supervisor", "Tecnico"].includes(user?.rol ?? "");

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchDisks(),
      fetchActiveUnits(),
      fetchBandejas(),
      fetchMovements(),
      fetchDailyTechnicalOperations(),
      fetchAllInterventions(),
      fetchRecordingMetadata(),
      fetchIncidents(),
    ]).then(([loadedDisks, loadedUnits, loadedTrays, movements, operations, interventions, metadata, incidents]) => {
      if (!active) return;
      setDisks(loadedDisks);
      setUnits(loadedUnits);
      setTrays(loadedTrays);
      setEvents(buildTraceEvents(movements, operations, interventions, metadata, incidents, loadedDisks, loadedUnits));
      setError("");
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : "No se pudo cargar la trazabilidad.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (loading) return () => { active = false; };
    if (!diskFilter || !canReadQr) return () => { active = false; };

    fetchQrCaptures(diskFilter).then((captures) => {
      if (!active) return;
      setQrTrace({ diskId: diskFilter, events: buildQrTraceEvents(captures, units), error: "" });
    }).catch((loadError: unknown) => {
      if (!active) return;
      setQrTrace({
        diskId: diskFilter,
        events: [],
        error: loadError instanceof Error ? loadError.message : "No se pudieron cargar las capturas QR del disco.",
      });
    });
    return () => { active = false; };
  }, [canReadQr, diskFilter, loading, units]);

  const qrEvents = diskFilter && canReadQr && qrTrace.diskId === diskFilter ? qrTrace.events : EMPTY_TRACE_EVENTS;
  const qrError = diskFilter && canReadQr && qrTrace.diskId === diskFilter ? qrTrace.error : "";
  const timelineEvents = useMemo(() => [...events, ...qrEvents], [events, qrEvents]);
  const filteredEvents = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("es-MX");
    return timelineEvents.filter((event) => {
      const eventDay = event.date.slice(0, 10);
      return (!unitFilter || event.unitId === unitFilter)
        && (!diskFilter || event.diskIds.includes(diskFilter))
        && (!trayFilter || event.trayId === trayFilter)
        && (!fromFilter || eventDay >= fromFilter)
        && (!toFilter || eventDay <= toFilter)
        && (!term || `${event.source} ${event.unit} ${event.tray} ${event.disks} ${event.actor} ${event.title} ${event.detail}`.toLocaleLowerCase("es-MX").includes(term));
    }).sort((first, second) => second.date.localeCompare(first.date));
  }, [diskFilter, fromFilter, search, timelineEvents, toFilter, trayFilter, unitFilter]);

  function downloadCsv() {
    const header = ["Fecha", "Tipo", "Autobus", "Bandeja", "Discos", "Responsable", "Actividad", "Detalle"];
    const rows = filteredEvents.map((event) => [
      event.date, event.source, event.unit, event.tray, event.disks, event.actor, event.title, event.detail,
    ]);
    const csv = [header, ...rows].map((row) => row.map(csvValue).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "historial-trazabilidad.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="mx-auto max-w-7xl">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-orange-800">Trazabilidad integral</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-950">Historial de autobuses, discos y bandejas</h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-600">Consulta movimientos, intervenciones, revisiones de grabación y capturas QR con responsable y fecha.</p>
        </div>
        <button type="button" className="rounded-xl bg-orange-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50" onClick={downloadCsv} disabled={loading || filteredEvents.length === 0}>Descargar CSV</button>
      </header>

      <AssetWorkspaceNav workspace="history" />

      {error && <p role="alert" className="mb-4 border-l-4 border-rose-500 bg-rose-50 px-4 py-3 text-sm text-rose-900">{error}</p>}
      {qrError && <p role="alert" className="mb-4 border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-950">No se pudo completar el historial de capturas QR: {qrError}</p>}

      <section className="mb-5 grid gap-3 border-y border-stone-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-semibold text-slate-700">Autobús
          <select className="input mt-1" value={unitFilter} onChange={(event) => setUnitFilter(event.target.value)}>
            <option value="">Todos los autobuses</option>
            {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.clave} · {unit.nombre}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-700">Disco
          <select className="input mt-1" value={diskFilter} onChange={(event) => setDiskFilter(event.target.value)}>
            <option value="">Todos los discos</option>
            {disks.map((disk) => <option key={disk.id} value={disk.id}>{disk.clave} · {disk.numeroSerie || "Sin serie"}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-700">Bandeja
          <select className="input mt-1" value={trayFilter} onChange={(event) => setTrayFilter(event.target.value)}>
            <option value="">Todas las bandejas</option>
            {trays.map((tray) => <option key={tray.id} value={tray.id}>{tray.codigoQr}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-700">Buscar texto
          <input className="input mt-1" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Serie, técnico, actividad..." />
        </label>
        <label className="text-xs font-semibold text-slate-700">Desde
          <input className="input mt-1" type="date" value={fromFilter} onChange={(event) => setFromFilter(event.target.value)} />
        </label>
        <label className="text-xs font-semibold text-slate-700">Hasta
          <input className="input mt-1" type="date" value={toFilter} onChange={(event) => setToFilter(event.target.value)} />
        </label>
        <p className="self-end pb-2 text-xs text-slate-500 sm:col-span-2">Eventos encontrados: {filteredEvents.length}</p>
      </section>

      <section className="divide-y divide-stone-200 border-y border-stone-200 bg-white">
        {loading ? <p role="status" className="p-8 text-center text-sm text-slate-500">Cargando historial del servidor…</p>
          : filteredEvents.length ? filteredEvents.map((event) => (
            <article key={event.id} className="grid gap-3 p-4 sm:grid-cols-[10rem_1fr]">
              <time className="text-xs font-semibold text-orange-800">{new Date(event.date).toLocaleString("es-MX")}</time>
              <div>
                <p className="font-bold text-slate-900">{event.title} <span className="ml-1 rounded-full bg-orange-50 px-2 py-1 text-[10px] font-semibold text-orange-900">{event.source}</span></p>
                <p className="mt-1 text-sm text-slate-600">{event.detail}</p>
                <p className="mt-1 text-xs text-slate-500">{event.unit || "Autobús no asociado"} · {event.tray || "Sin bandeja"} · {event.disks || "Sin disco"} · Responsable: {event.actor || "No indicado"}</p>
              </div>
            </article>
          )) : <p className="p-8 text-center text-sm text-slate-500">{error ? "No se pudo consultar el historial." : "No hay eventos con esos filtros."}</p>}
      </section>
    </main>
  );
}

function buildTraceEvents(
  movements: MovementRecord[],
  operations: DailyTechnicalOperationRecord[],
  interventions: InterventionRecord[],
  metadata: RecordingMetadataRecord[],
  incidents: IncidentRecord[],
  disks: DiskRecord[],
  units: ActiveUnitOption[],
): TraceEvent[] {
  return [
    ...movements.map((item) => ({
      id: `movement-${item.id}`,
      source: "Movimiento",
      date: item.fecha,
      unitId: item.unidadId ?? "",
      unit: item.unidadClave ?? "",
      trayId: "",
      tray: "",
      diskIds: [item.discoId],
      disks: item.discoId,
      actor: item.responsable,
      title: item.tipo || "Movimiento",
      detail: `${item.antes} → ${item.ahora} · ${item.motivo}`,
    })),
    ...operations.map((item) => ({
      id: `operation-${item.id}`,
      source: "Operación diaria",
      date: item.fecha,
      unitId: item.unidadId,
      unit: item.unidadClave,
      trayId: item.bandejaId ?? "",
      tray: item.bandejaCodigoQr ?? "",
      diskIds: [item.discoBajaId, item.discoSubeId],
      disks: `${item.discoBajaClave} → ${item.discoSubeClave}`,
      actor: item.responsable,
      title: item.observacion || "Operación diaria",
      detail: [
        item.detalleObservacion,
        `Estado al bajar: ${item.estadoDiscoBaja}`,
        `Estado al subir: ${item.estadoDiscoSube}`,
        `Destino del autobús: ${item.destino}`,
        `Resguardo físico del disco retirado: ${item.ubicacionResguardo || "Sin registrar"}`,
        `Posición: ${item.posicionDisco}`,
        `Chofer: ${item.chofer}`,
      ].filter(Boolean).join(" · "),
    })),
    ...interventions.map((item) => ({
      id: `intervention-${item.id}`,
      source: "Intervención",
      date: item.fechaInicio,
      unitId: String(item.unidadId),
      unit: item.unidadClave,
      trayId: item.bandejaId == null ? "" : String(item.bandejaId),
      tray: item.bandejaCodigo ?? "",
      diskIds: [item.discoRetiradoId, item.discoInstaladoId].filter((id): id is string => id != null),
      disks: [item.discoRetiradoClave, item.discoInstaladoClave].filter(Boolean).join(" → "),
      actor: item.tecnico,
      title: `${item.actividad} · ${item.estado}`,
      detail: `${item.motivo}${item.observaciones ? ` · ${item.observaciones}` : ""}`,
    })),
    ...metadata.map((item) => ({
      id: `recording-${item.id}`,
      source: "Metadatos de grabación",
      date: item.fechaConsulta,
      unitId: item.unidadId == null ? "" : String(item.unidadId),
      unit: item.unidadClave ?? "",
      trayId: "",
      tray: "",
      diskIds: [String(item.discoId)],
      disks: item.discoClave,
      actor: item.responsable,
      title: item.estadoGrabacion,
      detail: `${item.camarasDetectadas} cámaras · ${item.espacioOcupadoGb ?? "—"} GB ocupados · ${item.espacioDisponibleGb ?? "—"} GB disponibles${item.observaciones ? ` · ${item.observaciones}` : ""}`,
    })),
    ...incidents.map((item) => {
      const assetType = item.activoTipo?.toLocaleUpperCase("es-MX");
      const unitId = assetType === "UNIDAD" ? item.activoId ?? "" : "";
      const diskId = item.discoId || (assetType === "DISCO" ? item.activoId ?? "" : "");
      const unit = units.find((candidate) => candidate.id === unitId);
      const disk = disks.find((candidate) => candidate.id === diskId);
      return {
        id: `incident-${item.id}`,
        source: "Incidencia",
        date: item.fechaCreacion ?? `${item.fecha}T00:00:00`,
        unitId,
        unit: unit?.clave ?? (unitId ? `Unidad ${unitId}` : ""),
        trayId: "",
        tray: "",
        diskIds: diskId ? [diskId] : [],
        disks: disk?.clave ?? (diskId ? `Disco ${diskId}` : ""),
        actor: item.responsable,
        title: item.tipo,
        detail: `${item.prioridad ? `Prioridad ${item.prioridad} · ` : ""}${item.estado} · ${item.descripcion}`,
      };
    }),
  ];
}

function buildQrTraceEvents(captures: QrCaptureRecord[], units: ActiveUnitOption[]): TraceEvent[] {
  return captures.map((capture) => {
    const unit = units.find((candidate) => candidate.clave.toLocaleUpperCase("es-MX") === capture.numeroUnidad.toLocaleUpperCase("es-MX"));
    const incidentDetail = capture.tieneIncidencia
      ? `Incidencia${capture.tipoIncidencia ? ` ${capture.tipoIncidencia}` : ""}${capture.descripcionIncidencia ? `: ${capture.descripcionIncidencia}` : ""}`
      : "Sin incidencia reportada";
    return {
      id: `qr-capture-${capture.id}`,
      source: "Captura QR",
      date: capture.fechaRegistro,
      unitId: unit?.id ?? "",
      unit: capture.numeroUnidad,
      trayId: "",
      tray: "",
      diskIds: [String(capture.discoId)],
      disks: capture.discoClave,
      actor: capture.capturadoPor,
      title: `Destino: ${capture.destino}`,
      detail: `Chofer: ${capture.nombreChofer} · ${incidentDetail}${capture.atendioRevision ? " · Revisión atendida" : ""}`,
    };
  });
}

function csvValue(value: string) {
  if (/^\s*[=+@-]/.test(value)) value = `'${value}`;
  return `"${value.replaceAll('"', '""')}"`;
}

export default TraceabilityPage;
