import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  createIntervention,
  createIncident,
  createRecordingMetadata,
  fetchActiveUnits,
  fetchBandejas,
  fetchDisks,
  fetchInterventions,
  fetchRecordingMetadata,
  updateInterventionStatus,
  type InterventionFilters,
  type InterventionRecord,
  type RecordingMetadataRecord,
  type ActiveUnitOption,
  type BandejaRecord,
} from "../../services/api";
import type { DiskRecord, IncidentPriority } from "../../context/OperationsContext";
import { useAuth } from "../../context/AuthContext";
import AssetPhotoGallery from "../../components/common/AssetPhotoGallery";
import CatalogSearchField from "../../components/common/CatalogSearchField";
import SharedCatalogField from "../../components/common/SharedCatalogField";

const activities = ["Instalación de disco", "Retiro de disco", "Sustitución", "Inspección física", "Diagnóstico", "Revisión de grabaciones", "Reasignación de bandeja", "Atención de incidencia"];
const recordingIncidentTypes = [
  "Cámara interior sin grabación",
  "Falla de cámara",
  "Grabación incompleta o interrumpida",
  "Incidencia observada en el interior",
  "Observación operativa relacionada con el chofer",
  "Otro",
];
const queueKey = "hdo.pending-interventions";

interface QueuedIntervention {
  request: Parameters<typeof createIntervention>[0];
  queuedAt: string;
}

function TechnicalInterventionsPage() {
  const { user } = useAuth();
  const canCreate = user?.rol === "Administrador" || user?.rol === "Tecnico";
  const canReportIncident = canCreate || user?.rol === "Supervisor";
  const canFilterTeam = user?.rol === "Administrador" || user?.rol === "Supervisor" || user?.rol === "Consulta";
  const [units, setUnits] = useState<ActiveUnitOption[]>([]);
  const [trays, setTrays] = useState<BandejaRecord[]>([]);
  const [disks, setDisks] = useState<DiskRecord[]>([]);
  const [interventions, setInterventions] = useState<InterventionRecord[]>([]);
  const [metadata, setMetadata] = useState<RecordingMetadataRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [unitId, setUnitId] = useState("");
  const [trayId, setTrayId] = useState("");
  const [removedDiskId, setRemovedDiskId] = useState("");
  const [installedDiskId, setInstalledDiskId] = useState("");
  const [activity, setActivity] = useState(activities[0]);
  const [motivo, setMotivo] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [estado, setEstado] = useState<"Pendiente" | "En proceso" | "Finalizada">("En proceso");
  const [resultado, setResultado] = useState("Intervención iniciada");
  const [startedAt, setStartedAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [recordDiskId, setRecordDiskId] = useState("");
  const [recordState, setRecordState] = useState<RecordingMetadataRecord["estadoGrabacion"]>("NO_VERIFICADA");
  const [recordCameras, setRecordCameras] = useState(0);
  const [recordOccupied, setRecordOccupied] = useState("");
  const [recordAvailable, setRecordAvailable] = useState("");
  const [recordFrom, setRecordFrom] = useState("");
  const [recordTo, setRecordTo] = useState("");
  const [recordNotes, setRecordNotes] = useState("");
  const [incidentUnitId, setIncidentUnitId] = useState("");
  const [incidentType, setIncidentType] = useState(recordingIncidentTypes[0]);
  const [incidentLocation, setIncidentLocation] = useState("");
  const [incidentDescription, setIncidentDescription] = useState("");
  const [incidentPriority, setIncidentPriority] = useState<IncidentPriority>("Media");
  const [incidentDate, setIncidentDate] = useState(() => localDateInput(new Date()));
  const [filterDraft, setFilterDraft] = useState<InterventionFilters>({});
  const [activeFilters, setActiveFilters] = useState<InterventionFilters>({});

  const refresh = useCallback(async () => {
    try {
      const [serverUnits, serverTrays, serverDisks, serverInterventions, serverMetadata] = await Promise.all([
        fetchActiveUnits(), fetchBandejas(), fetchDisks(), fetchInterventions(activeFilters), fetchRecordingMetadata(),
      ]);
      setUnits(serverUnits);
      setTrays(serverTrays);
      setDisks(serverDisks);
      setInterventions(serverInterventions);
      setMetadata(serverMetadata);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudo actualizar el panel.");
    } finally {
      setLoading(false);
    }
  }, [activeFilters]);

  const syncQueuedAndRefresh = useCallback(async () => {
    const queue = readQueue();
    if (queue.length) {
      const remaining: QueuedIntervention[] = [];
      for (const queued of queue) {
        try {
          await createIntervention(queued.request);
        } catch {
          remaining.push(queued);
        }
      }
      writeQueue(remaining);
      if (queue.length !== remaining.length) setNotice("Intervenciones fuera de línea sincronizadas.");
    }
    await refresh();
  }, [refresh]);

  useEffect(() => {
    void syncQueuedAndRefresh();
    const interval = window.setInterval(() => void syncQueuedAndRefresh(), 10000);
    return () => window.clearInterval(interval);
  }, [syncQueuedAndRefresh]);

  function readQueue(): QueuedIntervention[] {
    try {
      return JSON.parse(localStorage.getItem(queueKey) ?? "[]") as QueuedIntervention[];
    } catch {
      return [];
    }
  }

  function writeQueue(queue: QueuedIntervention[]) {
    localStorage.setItem(queueKey, JSON.stringify(queue));
  }

  async function saveIntervention(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!unitId || !motivo.trim()) return;
    const now = new Date().toISOString();
    const request = {
      unidadId: unitId,
      bandejaId: trayId || undefined,
      discoRetiradoId: removedDiskId || undefined,
      discoInstaladoId: installedDiskId || undefined,
      actividad: activity,
      motivo: motivo.trim(),
      observaciones: observaciones.trim() || undefined,
      estado,
      resultado,
      fechaInicio: new Date(startedAt).toISOString(),
      fechaFin: estado === "Finalizada" ? now : undefined,
      claveSincronizacion: `intervencion-${crypto.randomUUID()}`,
    };
    try {
      const created = await createIntervention(request);
      setInterventions((current) => [created, ...current]);
      setNotice("Intervención registrada.");
      setMotivo("");
      setObservaciones("");
    } catch {
      const queue = readQueue();
      writeQueue([...queue, { request, queuedAt: now }]);
      setNotice("Sin conexión. La intervención quedó en cola y se sincronizará automáticamente.");
    }
  }

  async function changeStatus(record: InterventionRecord, estado: InterventionRecord["estado"]) {
    try {
      const updated = await updateInterventionStatus(String(record.id), {
        estado,
        resultado: estado === "Finalizada" ? "Intervención finalizada" : record.resultado,
        fechaFin: estado === "Finalizada" ? new Date().toISOString() : undefined,
        observaciones: record.observaciones ?? undefined,
      });
      setInterventions((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice("Estado actualizado.");
    } catch (changeError) {
      setError(changeError instanceof Error ? changeError.message : "No se pudo actualizar el estado.");
    }
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActiveFilters(filterDraft);
  }

  async function saveMetadata(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!recordDiskId) return;
    try {
      const created = await createRecordingMetadata({
        discoId: recordDiskId,
        unidadId: unitId || undefined,
        fechaInicio: recordFrom ? new Date(recordFrom).toISOString() : undefined,
        fechaFin: recordTo ? new Date(recordTo).toISOString() : undefined,
        camarasDetectadas: recordCameras,
        espacioOcupadoGb: recordOccupied === "" ? undefined : Number(recordOccupied),
        espacioDisponibleGb: recordAvailable === "" ? undefined : Number(recordAvailable),
        estadoGrabacion: recordState,
        observaciones: recordNotes.trim() || undefined,
      });
      setMetadata((current) => [created, ...current]);
      setNotice("Metadatos de grabación registrados.");
      setRecordNotes("");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudieron guardar los metadatos.");
    }
  }

  async function saveRecordingIncident(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!incidentUnitId || !incidentDescription.trim()) return;
    if (!user?.username) {
      setError("No se pudo identificar al usuario autenticado para registrar la incidencia.");
      return;
    }

    try {
      const saved = await createIncident({
        discoId: "",
        activoTipo: "UNIDAD",
        activoId: incidentUnitId,
        tipo: incidentType,
        descripcion: [
          incidentLocation.trim() ? `Cámara o zona: ${incidentLocation.trim()}.` : "",
          incidentDescription.trim(),
        ].filter(Boolean).join(" "),
        prioridad: incidentPriority,
        responsable: user.username,
        fecha: incidentDate,
        evidencias: [],
      });
      setNotice(`Incidencia #${saved.id} registrada y vinculada a la unidad.`);
      setIncidentDescription("");
      setIncidentLocation("");
      setError("");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo registrar la incidencia.");
    }
  }

  const unitTrays = trays.filter((tray) => tray.unidadId === unitId);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Operación en campo</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-950">Bitácora de intervención técnica</h1>
        <p className="mt-2 text-sm text-slate-600">Inicia y documenta intervenciones; el supervisor consulta los trabajos del equipo con actualización periódica.</p>
      </header>
      {error && <p role="alert" className="border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}

      {canCreate && <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <form onSubmit={saveIntervention} className="space-y-4 border-y border-slate-200 bg-white p-4 sm:p-5">
          <h2 className="text-lg font-bold">Nueva intervención</h2>
          <div className="space-y-4">
            <fieldset className="rounded-xl border border-slate-200 p-3">
              <legend className="px-1 text-sm font-bold text-slate-800">Unidad y equipo</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <CatalogSearchField id="intervention-unit" label="Unidad" value={unitId} options={units.map((unit) => ({ value: unit.id, label: `${unit.clave} · ${unit.nombre}` }))} placeholder="Escribe la clave o nombre de unidad" required onChange={(value) => { setUnitId(value); setTrayId(""); }} />
                <CatalogSearchField id="intervention-tray" label="Bandeja" value={trayId} options={unitTrays.map((tray) => ({ value: String(tray.id), label: tray.codigoQr }))} placeholder="Escribe el código QR (opcional)" onChange={setTrayId} />
                <SharedCatalogField id="intervention-activity" label="Actividad" catalog="intervencion.actividad" value={activity} suggestions={activities} maxLength={60} required onChange={setActivity} />
                <label className="text-sm font-semibold">Estado<select className="input mt-1" value={estado} onChange={(event) => setEstado(event.target.value as typeof estado)}><option>Pendiente</option><option>En proceso</option><option>Finalizada</option></select></label>
                <label className="text-sm font-semibold">Inicio<input className="input mt-1" type="datetime-local" required value={startedAt} onChange={(event) => setStartedAt(event.target.value)} /></label>
                <CatalogSearchField id="intervention-removed-disk" label="Disco retirado" value={removedDiskId} options={disks.map((disk) => ({ value: disk.id, label: `${disk.clave} · ${disk.numeroSerie || "Sin serie"}` }))} placeholder="Escribe la clave o serie (opcional)" onChange={setRemovedDiskId} />
                <CatalogSearchField id="intervention-installed-disk" label="Disco instalado" value={installedDiskId} options={disks.map((disk) => ({ value: disk.id, label: `${disk.clave} · ${disk.numeroSerie || "Sin serie"}` }))} placeholder="Escribe la clave o serie (opcional)" onChange={setInstalledDiskId} />
              </div>
            </fieldset>
            <fieldset className="rounded-xl border border-slate-200 p-3">
              <legend className="px-1 text-sm font-bold text-slate-800">Detalle de atención</legend>
              <div className="grid gap-3 md:grid-cols-2">
                <SharedCatalogField id="intervention-result" label="Resultado" catalog="intervencion.resultado" value={resultado} suggestions={["Intervención iniciada", "Intervención finalizada", "Pendiente de seguimiento"]} maxLength={40} required onChange={setResultado} />
                <label className="text-sm font-semibold">Motivo<input className="input mt-1" required value={motivo} onChange={(event) => setMotivo(event.target.value)} /></label>
                <label className="text-sm font-semibold md:col-span-2">Observaciones<textarea className="input mt-1" rows={3} value={observaciones} onChange={(event) => setObservaciones(event.target.value)} /></label>
              </div>
            </fieldset>
          </div>
          <button className="min-h-11 w-full rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white sm:w-auto" type="submit" disabled={loading || !unitId || !motivo.trim()}>Guardar intervención</button>
        </form>

        <form onSubmit={saveMetadata} className="space-y-4 border-y border-slate-200 bg-white p-4 sm:p-5">
          <h2 className="text-lg font-bold">Metadatos de grabación</h2>
          <CatalogSearchField id="recording-metadata-disk" label="Disco" value={recordDiskId} options={disks.map((disk) => ({ value: disk.id, label: `${disk.clave} · ${disk.numeroSerie || "Sin serie"}` }))} placeholder="Escribe la clave o serie del disco" required onChange={setRecordDiskId} />
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold">Primera grabación<input className="input mt-1" type="datetime-local" value={recordFrom} onChange={(event) => setRecordFrom(event.target.value)} /></label>
            <label className="text-sm font-semibold">Última grabación<input className="input mt-1" type="datetime-local" value={recordTo} onChange={(event) => setRecordTo(event.target.value)} /></label>
            <label className="text-sm font-semibold">Cámaras detectadas<input className="input mt-1" type="number" min="0" value={recordCameras} onChange={(event) => setRecordCameras(Math.max(0, Number(event.target.value) || 0))} /></label>
            <label className="text-sm font-semibold">Estado<select className="input mt-1" value={recordState} onChange={(event) => setRecordState(event.target.value as typeof recordState)}><option value="DISPONIBLE">Disponible</option><option value="INCOMPLETA">Incompleta</option><option value="SIN_GRABACIONES">Sin grabaciones</option><option value="NO_VERIFICADA">No verificada</option></select></label>
            <label className="text-sm font-semibold">Espacio ocupado GB<input className="input mt-1" type="number" min="0" value={recordOccupied} onChange={(event) => setRecordOccupied(event.target.value)} /></label>
            <label className="text-sm font-semibold">Espacio disponible GB<input className="input mt-1" type="number" min="0" value={recordAvailable} onChange={(event) => setRecordAvailable(event.target.value)} /></label>
          </div>
          <label className="block text-sm font-semibold">Observaciones<textarea className="input mt-1" rows={3} value={recordNotes} onChange={(event) => setRecordNotes(event.target.value)} /></label>
          <button className="min-h-11 w-full rounded-lg border border-blue-700 px-4 py-2 text-sm font-bold text-blue-800 sm:w-auto" type="submit" disabled={!recordDiskId}>Guardar consulta</button>
        </form>
      </div>}

      {canReportIncident && <form onSubmit={saveRecordingIncident} className="space-y-4 border-y border-orange-200 bg-orange-50/50 p-4 sm:p-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Incidencia de grabación o de la unidad</h2>
            <p className="mt-1 text-xs text-slate-600">Registra lo observado y quedará en el módulo de Incidencias, asociado al autobús.</p>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <CatalogSearchField id="recording-incident-unit" label="Unidad" value={incidentUnitId} options={units.map((unit) => ({ value: unit.id, label: `${unit.clave} · ${unit.nombre}` }))} placeholder="Escribe la clave o nombre de unidad" required onChange={setIncidentUnitId} />
            <SharedCatalogField id="recording-incident-type" label="Tipo de incidencia" catalog="incidencia.tipo" value={incidentType} suggestions={recordingIncidentTypes} maxLength={100} required onChange={setIncidentType} />
            <label className="text-sm font-semibold">Fecha observada
              <input className="input mt-1" type="date" required value={incidentDate} onChange={(event) => setIncidentDate(event.target.value)} />
            </label>
            <SharedCatalogField id="recording-incident-location" label="Cámara o zona (opcional)" catalog="incidencia.ubicacion" value={incidentLocation} onChange={setIncidentLocation} placeholder="Ej. cámara interior, puerta..." maxLength={100} />
            <label className="text-sm font-semibold md:col-span-2 xl:col-span-4">Descripción objetiva
              <textarea className="input mt-1" required maxLength={500} rows={3} value={incidentDescription} onChange={(event) => setIncidentDescription(event.target.value)} placeholder="Describe qué se observó, sin conclusiones no verificadas." />
            </label>
            <label className="text-sm font-semibold">Prioridad
              <select className="input mt-1" value={incidentPriority} onChange={(event) => setIncidentPriority(event.target.value as IncidentPriority)}>
                <option value="Baja">Baja</option><option value="Media">Media</option><option value="Alta">Alta</option><option value="Critica">Crítica</option>
              </select>
            </label>
            <p className="self-end pb-2 text-xs text-slate-500 md:col-span-2">En observaciones relacionadas con el chofer, registra hechos operativos verificables y evita datos personales innecesarios.</p>
          </div>
          <button className="min-h-11 w-full rounded-lg border border-orange-700 bg-orange-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50 sm:w-auto" type="submit" disabled={!incidentUnitId || !incidentDescription.trim()}>Registrar incidencia</button>
      </form>}

      <section className="border-y border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-bold">Intervenciones del equipo</h2>
          <p className="mt-1 text-xs text-slate-500">La bitácora se actualiza cada 10 segundos; esto no representa telemetría en vivo del autobús · {interventions.length} resultados (máximo 500).</p>
        </div>
        <form onSubmit={applyFilters} className="grid gap-3 border-b border-slate-200 p-4 sm:grid-cols-2 lg:grid-cols-4">
          {canFilterTeam && <label className="text-xs font-semibold text-slate-600">Técnico<input className="input mt-1" value={filterDraft.tecnico ?? ""} onChange={(event) => setFilterDraft((current) => ({ ...current, tecnico: event.target.value }))} placeholder="Usuario técnico" /></label>}
          <label className="text-xs font-semibold text-slate-600">Terminal<input className="input mt-1" value={filterDraft.terminal ?? ""} onChange={(event) => setFilterDraft((current) => ({ ...current, terminal: event.target.value }))} placeholder="Nombre de terminal" /></label>
          <label className="text-xs font-semibold text-slate-600">Unidad<select className="input mt-1" value={filterDraft.unidadId ?? ""} onChange={(event) => setFilterDraft((current) => ({ ...current, unidadId: event.target.value }))}><option value="">Todas las unidades</option>{units.map((unit) => <option key={unit.id} value={unit.id}>{unit.clave} · {unit.nombre}</option>)}</select></label>
          <label className="text-xs font-semibold text-slate-600">Bandeja<select className="input mt-1" value={filterDraft.bandejaId ?? ""} onChange={(event) => setFilterDraft((current) => ({ ...current, bandejaId: event.target.value }))}><option value="">Todas las bandejas</option>{trays.map((tray) => <option key={tray.id} value={tray.id}>{tray.codigoQr}</option>)}</select></label>
          <label className="text-xs font-semibold text-slate-600">Disco<select className="input mt-1" value={filterDraft.discoId ?? ""} onChange={(event) => setFilterDraft((current) => ({ ...current, discoId: event.target.value }))}><option value="">Todos los discos</option>{disks.map((disk) => <option key={disk.id} value={disk.id}>{disk.clave} · {disk.numeroSerie || "Sin serie"}</option>)}</select></label>
          <label className="text-xs font-semibold text-slate-600">Actividad<select className="input mt-1" value={filterDraft.actividad ?? ""} onChange={(event) => setFilterDraft((current) => ({ ...current, actividad: event.target.value || undefined }))}><option value="">Todas las actividades</option>{activities.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="text-xs font-semibold text-slate-600">Estado<select className="input mt-1" value={filterDraft.estado ?? ""} onChange={(event) => setFilterDraft((current) => ({ ...current, estado: (event.target.value || undefined) as InterventionFilters["estado"] }))}><option value="">Todos los estados</option><option>Pendiente</option><option>En proceso</option><option>Finalizada</option><option>Cancelada</option></select></label>
          <label className="text-xs font-semibold text-slate-600">Desde<input className="input mt-1" type="date" value={filterDraft.desde ?? ""} onChange={(event) => setFilterDraft((current) => ({ ...current, desde: event.target.value || undefined }))} /></label>
          <label className="text-xs font-semibold text-slate-600">Hasta<input className="input mt-1" type="date" value={filterDraft.hasta ?? ""} onChange={(event) => setFilterDraft((current) => ({ ...current, hasta: event.target.value || undefined }))} /></label>
          <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
            <button type="submit" className="bg-blue-700 px-4 py-2 text-sm font-bold text-white">Aplicar filtros</button>
            <button type="button" className="border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700" onClick={() => { setFilterDraft({}); setActiveFilters({}); }}>Limpiar</button>
          </div>
        </form>
        <div className="divide-y divide-slate-100">
          {interventions.map((item) => (
            <article key={item.id} className="grid gap-3 p-4 md:grid-cols-[1fr_auto]">
              <div><p className="font-bold text-slate-900">Unidad {item.unidadClave} · {item.actividad}</p><p className="mt-1 text-sm text-slate-600">{item.tecnico} · {item.terminalNombre ?? "Terminal no indicada"} · {item.estado} · {new Date(item.fechaInicio).toLocaleString("es-MX")}</p><p className="mt-1 text-xs text-slate-500">{item.bandejaCodigo ? `Bandeja ${item.bandejaCodigo}` : "Sin bandeja"} · {item.discoRetiradoClave ? `Retira ${item.discoRetiradoClave}` : "Sin disco retirado"} · {item.discoInstaladoClave ? `Instala ${item.discoInstaladoClave}` : "Sin disco instalado"}</p><p className="mt-1 text-xs text-slate-500">Tiempo de atención: {formatDuration(item.fechaInicio, item.fechaFin)} · Motivo: {item.motivo}{item.observaciones ? ` · ${item.observaciones}` : ""}</p><p className="mt-1 text-xs font-semibold text-slate-700">Resultado: {item.resultado}</p><details className="mt-3"><summary className="cursor-pointer text-xs font-semibold text-blue-700">Ver evidencias</summary><div className="mt-3"><AssetPhotoGallery assetId={`INTERVENCION:${item.id}`} assetLabel={`intervención ${item.id}`} readOnly={user?.rol !== "Administrador" && !(user?.rol === "Tecnico" && item.tecnico === user.username)} /></div></details></div>
              {canCreate && user?.rol === "Tecnico" && item.tecnico === user.username && item.estado !== "Finalizada" && item.estado !== "Cancelada" && <button type="button" className="h-fit border border-emerald-700 px-3 py-2 text-xs font-bold text-emerald-800" onClick={() => void changeStatus(item, "Finalizada")}>Finalizar</button>}
            </article>
          ))}
          {!interventions.length && <p className="p-5 text-sm text-slate-500">No hay intervenciones registradas.</p>}
        </div>
      </section>

      <section className="border-y border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4"><h2 className="font-bold">Metadatos recientes</h2></div>
        <div className="divide-y divide-slate-100">
          {metadata.map((item) => (
            <article key={item.id} className="p-4"><p className="font-bold">{item.discoClave} · {item.unidadClave ?? "Unidad no asociada"}</p><p className="mt-1 text-sm text-slate-600">{item.estadoGrabacion} · {item.camarasDetectadas} cámaras · consulta {new Date(item.fechaConsulta).toLocaleString("es-MX")} · {item.responsable}</p>{item.observaciones && <p className="mt-1 text-xs text-slate-500">{item.observaciones}</p>}</article>
          ))}
          {!metadata.length && <p className="p-5 text-sm text-slate-500">No hay consultas registradas.</p>}
        </div>
      </section>
    </div>
  );
}

function localDateInput(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDuration(start: string, end: string | null) {
  const startTime = new Date(start).getTime();
  const endTime = end ? new Date(end).getTime() : Date.now();
  if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || endTime < startTime) return "No disponible";
  const minutes = Math.floor((endTime - startTime) / 60000);
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return `${hours ? `${hours} h ` : ""}${remainder} min${end ? "" : " (en curso)"}`;
}

export default TechnicalInterventionsPage;
