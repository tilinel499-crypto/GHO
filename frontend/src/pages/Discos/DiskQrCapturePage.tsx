import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import SharedCatalogField from "../../components/common/SharedCatalogField";
import type { DiskRecord } from "../../context/OperationsContext";
import { daySinceReview, REVIEW_REMINDER_AFTER_DAYS, wasReviewAttendedAfter } from "../../utils/reviewReminder";
import {
  createQrCapture,
  fetchDiskById,
  fetchQrCaptures,
  type QrCaptureRecord,
} from "../../services/api";

function DiskQrCapturePage() {
  const [searchParams] = useSearchParams();
  const diskId = searchParams.get("disco")?.trim() ?? "";
  return <DiskQrCaptureForm key={diskId} diskId={diskId} />;
}

function DiskQrCaptureForm({ diskId }: { diskId: string }) {
  const [disk, setDisk] = useState<DiskRecord | null>(null);
  const [captures, setCaptures] = useState<QrCaptureRecord[]>([]);
  const [loadedDiskId, setLoadedDiskId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState<{ diskId: string; message: string } | null>(null);
  const [submitError, setSubmitError] = useState<{ diskId: string; message: string } | null>(null);
  const [savedCapture, setSavedCapture] = useState<QrCaptureRecord | null>(null);
  const [numeroUnidad, setNumeroUnidad] = useState("");
  const [destino, setDestino] = useState("");
  const [nombreChofer, setNombreChofer] = useState("");
  const [tieneIncidencia, setTieneIncidencia] = useState(false);
  const [tipoIncidencia, setTipoIncidencia] = useState("");
  const [descripcionIncidencia, setDescripcionIncidencia] = useState("");
  const [attendedDecision, setAttendedDecision] = useState<"yes" | "no" | null>(null);
  const [syncKey] = useState(() => globalThis.crypto.randomUUID());

  useEffect(() => {
    let active = true;
    if (!diskId) return () => { active = false; };
    Promise.all([fetchDiskById(diskId), fetchQrCaptures(diskId)])
      .then(([loadedDisk, loadedCaptures]) => {
        if (!active) return;
        setDisk(loadedDisk);
        setCaptures(loadedCaptures);
        setLoadError(null);
        setLoadedDiskId(diskId);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setDisk(null);
        setCaptures([]);
        setLoadError({ diskId, message: reason instanceof Error ? reason.message : "No se pudo consultar el disco." });
        setLoadedDiskId(diskId);
      });

    return () => { active = false; };
  }, [diskId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeDisk) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const saved = await createQrCapture({
        discoId: activeDisk.id,
        claveSincronizacion: syncKey,
        numeroUnidad: numeroUnidad.trim(),
        destino: destino.trim(),
        nombreChofer: nombreChofer.trim(),
        tieneIncidencia,
        atendioRevision: reviewDue && attendedDecision === "yes",
        tipoIncidencia: tieneIncidencia ? tipoIncidencia.trim() : undefined,
        descripcionIncidencia: tieneIncidencia ? descripcionIncidencia.trim() : undefined,
      });
      setSavedCapture(saved);
      setCaptures((current) => [saved, ...current]);
      if (saved.atendioRevision) window.dispatchEvent(new Event("gho:qr-review-attention-updated"));
    } catch (reason) {
      setSubmitError({ diskId: activeDisk.id, message: reason instanceof Error ? reason.message : "No se pudo guardar la operación." });
    } finally {
      setSubmitting(false);
    }
  }

  const loading = Boolean(diskId) && loadedDiskId !== diskId;
  const activeDisk = loadedDiskId === diskId ? disk : null;
  const visibleCaptures = loadedDiskId === diskId ? captures : [];
  const elapsedReviewDays = activeDisk ? daySinceReview(activeDisk.ultimaRevision, new Date()) : null;
  const reviewDue = Boolean(
    elapsedReviewDays !== null &&
    elapsedReviewDays >= REVIEW_REMINDER_AFTER_DAYS &&
    activeDisk?.estado !== "Retirado" &&
    activeDisk?.estado !== "Destruido",
  );
  const attendedCapture = activeDisk && reviewDue
    ? visibleCaptures.find((capture) => capture.atendioRevision && wasReviewAttendedAfter(activeDisk.ultimaRevision, capture.fechaRegistro))
    : undefined;
  const alreadyAttendedCapture = attendedCapture && savedCapture?.id !== attendedCapture.id ? attendedCapture : null;
  const alreadyAttended = Boolean(alreadyAttendedCapture);
  const error = !diskId
    ? "El QR no incluye el identificador del disco."
    : loadError?.diskId === diskId ? loadError.message
      : submitError?.diskId === diskId ? submitError.message : "";

  return <div className="mx-auto max-w-3xl">
    <header className="mb-5">
      <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Captura de operación</p>
      <h1 className="mt-1 text-2xl font-bold text-slate-950 sm:text-3xl">Registro de disco por QR</h1>
      <p className="mt-2 text-sm text-slate-600">Confirma el disco y completa los datos del autobús antes de guardar.</p>
    </header>

    {loading && <p role="status" className="border border-slate-200 bg-white p-4 text-sm text-slate-600">Consultando disco…</p>}
    {error && <p role="alert" className="mb-4 border-l-4 border-red-500 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}

    {activeDisk && <>
      <section className="mb-5 border border-blue-100 bg-blue-50 p-4" aria-label="Datos del disco">
        <p className="text-xs font-bold uppercase tracking-wider text-blue-800">Disco identificado · solo lectura</p>
        <h2 className="mt-1 text-xl font-bold text-slate-950">{activeDisk.clave}</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <div><dt className="text-xs text-slate-500">Número de serie</dt><dd className="font-medium text-slate-800">{activeDisk.numeroSerie || "Sin número de serie"}</dd></div>
          <div><dt className="text-xs text-slate-500">Marca / modelo</dt><dd className="font-medium text-slate-800">{[activeDisk.marca, activeDisk.modelo].filter(Boolean).join(" ") || "Sin datos"}</dd></div>
          <div><dt className="text-xs text-slate-500">Capacidad</dt><dd className="font-medium text-slate-800">{activeDisk.capacidadGb ? `${activeDisk.capacidadGb} GB` : "Sin datos"}</dd></div>
          <div><dt className="text-xs text-slate-500">Unidad registrada</dt><dd className="font-medium text-slate-800">{activeDisk.unidad || "Sin asignar"}</dd></div>
          <div><dt className="text-xs text-slate-500">Estado</dt><dd className="font-medium text-slate-800">{activeDisk.estado}</dd></div>
        </dl>
      </section>
      <Link to={`/revisiones/nueva?disk=${encodeURIComponent(activeDisk.id)}`} className="mb-5 inline-flex min-h-11 items-center justify-center bg-blue-700 px-4 py-2 text-sm font-bold text-white">
        Registrar revisión técnica
      </Link>

      {reviewDue && !alreadyAttended && <section className="mb-5 border border-amber-200 bg-amber-50 p-4">
        <p className="text-xs font-bold uppercase tracking-wider text-amber-900">Seguimiento pendiente</p>
        <h2 className="mt-1 text-lg font-bold text-slate-950">¿Se atendió la operación en terminal?</h2>
        <p className="mt-1 text-sm text-slate-700">Han pasado {elapsedReviewDays} días desde la última revisión técnica ({activeDisk.ultimaRevision}). Esta captura operativa no modifica las mediciones ni la fecha oficial de revisión.</p>
        {attendedDecision === "no" ? <div className="mt-3">
          <p role="status" className="text-sm text-amber-950">Se mantiene pendiente. No se guardó una operación ni se creó una incidencia.</p>
          <Link to="/captura-rapida?camera=1" className="mt-3 inline-flex min-h-11 items-center justify-center border border-amber-800 px-4 py-2 text-sm font-bold text-amber-950">Volver a escanear</Link>
        </div> : <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="min-h-11 bg-blue-700 px-4 py-2 text-sm font-bold text-white" onClick={() => setAttendedDecision("yes")}>Registrar atención operativa</button>
          <button type="button" className="min-h-11 border border-amber-800 px-4 py-2 text-sm font-bold text-amber-950" onClick={() => setAttendedDecision("no")}>No, dejar pendiente</button>
        </div>}
      </section>}

      {alreadyAttendedCapture && <section role="status" className="mb-5 border border-emerald-200 bg-emerald-50 p-4">
        <p className="font-bold text-emerald-900">La atención operativa ya fue registrada</p>
        <p className="mt-1 text-sm text-emerald-900">La captura del autobús registrada el {new Date(alreadyAttendedCapture.fechaRegistro).toLocaleString("es-MX")} quitó el aviso de seguimiento. La fecha oficial de última revisión se conserva.</p>
        <Link to="/captura-rapida?camera=1" className="mt-3 inline-flex min-h-11 items-center justify-center border border-emerald-800 px-4 py-2 text-sm font-bold text-emerald-900">Volver a escanear</Link>
      </section>}

      {(!reviewDue || attendedDecision === "yes") && !alreadyAttended && (savedCapture?.discoId === Number(diskId) ? <section role="status" className="border border-emerald-200 bg-emerald-50 p-5">
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">Operación guardada</p>
        <h2 className="mt-1 text-lg font-bold text-slate-950">Registro #{savedCapture.id}</h2>
        <p className="mt-2 text-sm text-slate-700">Unidad {savedCapture.numeroUnidad} · {savedCapture.terminalOrigen} → {savedCapture.destino} · Chofer: {savedCapture.nombreChofer}</p>
        {savedCapture.incidenciaId && <p className="mt-2 text-sm font-semibold text-amber-800">Incidencia #{savedCapture.incidenciaId} creada con prioridad Media y responsable {savedCapture.capturadoPor}.</p>}
        {savedCapture.atendioRevision && <p className="mt-2 text-sm text-emerald-900">El aviso de seguimiento quedó atendido; la fecha oficial de revisión no se modificó.</p>}
        <Link to="/captura-rapida?camera=1" className="mt-4 inline-flex min-h-11 items-center justify-center bg-blue-700 px-4 py-2 text-sm font-bold text-white">Escanear otro disco</Link>
      </section> : <form onSubmit={submit} className="space-y-5 border border-slate-200 bg-white p-4 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-slate-800">Número económico del autobús
            <input className="input mt-1 min-h-11" autoComplete="off" maxLength={20} required value={numeroUnidad} onChange={(event) => setNumeroUnidad(event.target.value)} />
          </label>
          <label className="block text-sm font-semibold text-slate-800">Destino
            <input className="input mt-1 min-h-11" autoComplete="off" maxLength={180} required value={destino} onChange={(event) => setDestino(event.target.value)} />
          </label>
          <label className="block text-sm font-semibold text-slate-800 sm:col-span-2">Nombre del chofer
            <input className="input mt-1 min-h-11" autoComplete="name" maxLength={120} required value={nombreChofer} onChange={(event) => setNombreChofer(event.target.value)} />
          </label>
        </div>

        <fieldset className="border-t border-slate-200 pt-4">
          <legend className="px-1 text-sm font-bold text-slate-900">¿El disco presenta una incidencia?</legend>
          <div className="mt-2 flex gap-5">
            {[["no", "No"], ["si", "Sí"]].map(([value, label]) => <label key={value} className="flex min-h-11 items-center gap-2 text-sm text-slate-700">
              <input type="radio" name="tieneIncidencia" value={value} checked={tieneIncidencia === (value === "si")} onChange={() => {
                const hasIncident = value === "si";
                setTieneIncidencia(hasIncident);
                if (!hasIncident) {
                  setTipoIncidencia("");
                  setDescripcionIncidencia("");
                }
              }} />
              {label}
            </label>)}
          </div>
          {tieneIncidencia && <div className="mt-3 grid gap-4">
            <SharedCatalogField id="quick-capture-incident-type" label="Tipo de incidencia" catalog="incidencia.tipo" value={tipoIncidencia} onChange={setTipoIncidencia} maxLength={100} required placeholder="Ej. Falla de conexión" />
            <label className="block text-sm font-semibold text-slate-800">Descripción
              <textarea className="input mt-1 min-h-24" maxLength={500} required value={descripcionIncidencia} onChange={(event) => setDescripcionIncidencia(event.target.value)} />
            </label>
            <p className="text-xs text-slate-500">La incidencia se registrará con prioridad Media y quedará asignada a tu usuario.</p>
          </div>}
        </fieldset>

        <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <p className="text-xs text-slate-500">Origen: Atlacomulco</p>
          <button type="submit" disabled={submitting} className="min-h-11 bg-blue-700 px-5 py-2 text-sm font-bold text-white disabled:cursor-wait disabled:opacity-60">{submitting ? "Guardando…" : "Confirmar y guardar"}</button>
        </div>
      </form>)}

      {visibleCaptures.length > 0 && <section className="mt-6 border border-slate-200 bg-white p-4">
        <h2 className="font-bold text-slate-900">Registros anteriores de este disco</h2>
        <ol className="mt-3 divide-y divide-slate-100">
          {visibleCaptures.map((capture) => <li key={capture.id} className="py-3 text-sm">
            <p className="font-semibold text-slate-800">Unidad {capture.numeroUnidad} · {capture.terminalOrigen} → {capture.destino}</p>
            <p className="mt-1 text-xs text-slate-500">{capture.nombreChofer} · {new Date(capture.fechaRegistro).toLocaleString("es-MX")} · {capture.capturadoPor}</p>
            {capture.atendioRevision && <p className="mt-1 text-xs font-semibold text-emerald-800">Atención de revisión confirmada</p>}
            {capture.incidenciaId && <p className="mt-1 text-xs text-amber-800">Incidencia #{capture.incidenciaId} · {capture.tipoIncidencia}</p>}
          </li>)}
        </ol>
      </section>}
    </>}
  </div>;
}

export default DiskQrCapturePage;
