import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Button from "../../components/ui/Button";
import AssetPhotoGallery from "../../components/common/AssetPhotoGallery";
import DiskContextPanel from "../../components/common/DiskContextPanel";
import { useAuth } from "../../context/AuthContext";
import { useOperations, type SmartStatus } from "../../context/OperationsContext";
import { createReview, fetchDisks, fetchIncidents, fetchPreventivePolicy, fetchReviews, fetchWorkOrders, type PreventivePolicy } from "../../services/api";
import { buildReadingWarnings } from "../../utils/reviewWarnings";

function ReviewCapturePage() {
  const { data, setData } = useOperations();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialDisk = data.discos.find((disk) => disk.id === searchParams.get("disk")) ?? data.discos[0];
  const [diskId, setDiskId] = useState(initialDisk?.id ?? "");
  const disk = data.discos.find((item) => item.id === diskId);
  const [loadingDisks, setLoadingDisks] = useState(true);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState("");
  const [policyError, setPolicyError] = useState("");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [fecha, setFecha] = useState(new Date().toISOString().slice(0, 10));
  const [nextDate, setNextDate] = useState(initialDisk?.periodoRevisionDias ? addDays(new Date().toISOString().slice(0, 10), initialDisk.periodoRevisionDias) : "");
  const [observaciones, setObservaciones] = useState("");
  const [resultado, setResultado] = useState<"Conforme" | "Con hallazgos">("Conforme");
  const [after, setAfter] = useState({ temperaturaC: initialDisk?.temperaturaC ?? 0, sectoresDanados: initialDisk?.sectoresDanados ?? 0, horasUso: initialDisk?.horasUso ?? 0, smart: (initialDisk?.smart ?? "Bueno") as SmartStatus });
  const [policy, setPolicy] = useState<PreventivePolicy | null>(null);
  const [solicitudId, setSolicitudId] = useState(createRequestId);
  const [saved, setSaved] = useState(false);
  const [savedReviewId, setSavedReviewId] = useState("");
  const [followUp, setFollowUp] = useState<{ incidenciaId: string | null; ordenTrabajoId: string | null } | null>(null);
  const requestedDiskId = searchParams.get("disk");
  const diskIds = (searchParams.get("diskIds") ?? "").split(",").filter(Boolean);
  const batchPosition = diskIds.indexOf(diskId);
  const warnings = disk ? buildReadingWarnings(disk, after, policy) : [];
  const smartNeedsFinding = after.smart === "Advertencia" || after.smart === "Critico";

  useEffect(() => {
    setNextDate(disk?.periodoRevisionDias ? addDays(fecha, disk.periodoRevisionDias) : "");
  }, [diskId, disk?.periodoRevisionDias, fecha]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([fetchDisks(), fetchPreventivePolicy()]).then(([diskResult, policyResult]) => {
      if (!active) return;
      if (diskResult.status === "rejected") {
        setData((current) => ({ ...current, discos: [] }));
        setDiskId("");
        setApiError(diskResult.reason instanceof Error ? diskResult.reason.message : "No se pudo cargar el inventario del servidor.");
        return;
      }
      const disks = diskResult.value;
      const selectedDisk = disks.find((item) => item.id === requestedDiskId)
        ?? disks[0];
      setData((current) => ({ ...current, discos: disks }));
      setDiskId(selectedDisk?.id ?? "");
      if (selectedDisk) {
        setAfter({
          temperaturaC: selectedDisk.temperaturaC,
          sectoresDanados: selectedDisk.sectoresDanados,
          horasUso: selectedDisk.horasUso,
          smart: selectedDisk.smart,
        });
      }
      if (policyResult.status === "fulfilled") {
        setPolicy(policyResult.value);
        setPolicyError("");
      } else {
        setPolicy(null);
        setPolicyError(policyResult.reason instanceof Error
          ? policyResult.reason.message
          : "No se pudo cargar la política preventiva.");
      }
      setApiError("");
    }).finally(() => {
      if (active) setLoadingDisks(false);
    });
    return () => { active = false; };
  }, [requestedDiskId, setData]);

  function changeDisk(id: string) {
    const next = data.discos.find((item) => item.id === id);
    setDiskId(id);
    setAfter({ temperaturaC: next?.temperaturaC ?? 0, sectoresDanados: next?.sectoresDanados ?? 0, horasUso: next?.horasUso ?? 0, smart: next?.smart ?? "Bueno" });
    setObservaciones("");
    setResultado("Conforme");
    setSolicitudId(createRequestId());
    setSaved(false);
    setSavedReviewId("");
    setSavedAt(null);
    setFollowUp(null);
  }

  function continueBatch() {
    const nextDiskId = diskIds[batchPosition + 1];
    if (!nextDiskId) return;
    changeDisk(nextDiskId);
    setSearchParams({ disk: nextDiskId, diskIds: diskIds.join(",") }, { replace: true });
  }

  async function saveReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!disk || !user || saving || saved) return;
    if (policyError) {
      setApiError("No se pudo confirmar la política preventiva. Restaura su disponibilidad antes de guardar la revisión.");
      return;
    }
    if (smartNeedsFinding && resultado !== "Con hallazgos") {
      setApiError("SMART presenta una advertencia; clasifica la revisión con hallazgos y agrega una justificación.");
      return;
    }
    setSaving(true);
    setApiError("");
    try {
      const result = await createReview({ solicitudId, discoId: disk.id, fecha, proximaRevision: nextDate, resultado, observaciones, mediciones: after });
      setSaved(true);
      setSavedReviewId(result.review.id);
      setSavedAt(result.review.fechaRegistro ?? null);
      setFollowUp({ incidenciaId: result.incidenciaId, ordenTrabajoId: result.ordenTrabajoId });
      try {
        const [disks, reviews, incidents, orders] = await Promise.all([
          fetchDisks(),
          fetchReviews(disk.id),
          fetchIncidents(),
          fetchWorkOrders(),
        ]);
        setData((current) => ({ ...current, discos: disks, revisiones: reviews, incidencias: incidents, ordenesTrabajo: orders }));
      } catch {
        setApiError("La revisión sí quedó guardada; no se pudo actualizar la vista. Recarga para consultar el estado actual.");
      }
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "No se pudo guardar la revisión en el servidor.");
    } finally {
      setSaving(false);
    }
  }

  if (loadingDisks) return <div className="mx-auto max-w-4xl" role="status"><h1 className="text-2xl font-bold">Cargando discos del servidor…</h1></div>;
  if (!disk) return <div className="mx-auto max-w-4xl"><h1 className="text-2xl font-bold">No hay discos disponibles para revisar</h1>{apiError && <p role="alert" className="mt-3 border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-900">{apiError}</p>}<Link to="/discos" className="mt-3 inline-block font-semibold text-blue-700">Ir al inventario</Link></div>;

  return <div className="mx-auto max-w-5xl">
    <header className="mb-6"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Modo técnico · captura en sitio</p><h1 className="mt-1 text-3xl font-bold">Registrar revisión</h1><p className="mt-2 text-sm text-slate-500">Lee el estado anterior, inspecciona el equipo y registra la medición final. El servidor guarda la hora de captura y la cuenta autenticada.</p>{diskIds.length > 1 && <p className="mt-2 text-sm font-semibold text-blue-800">Captura en serie · disco {batchPosition + 1} de {diskIds.length}. Técnico y fecha se conservan; las observaciones se reinician para cada disco.</p>}</header>
    <DiskContextPanel disk={disk} className="mb-6" />
    <form onSubmit={saveReview} className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <section className="space-y-5 border-y border-slate-200 bg-white p-4 sm:p-5"><div><h2 className="font-bold">Activo y responsable</h2><label className="mt-3 block text-sm font-semibold">Disco<select className="input mt-1" value={diskId} onChange={(event) => changeDisk(event.target.value)}>{data.discos.filter((item) => item.estado !== "Retirado" && item.estado !== "Destruido").map((item) => <option key={item.id} value={item.id}>{item.clave} · {item.terminal}</option>)}</select></label><div className="mt-3 flex flex-wrap gap-2 text-xs"><Link className="border border-slate-200 px-2 py-1" to={`/activos?disk=${disk.id}`}>Ficha 360°</Link><Link className="border border-slate-200 px-2 py-1" to={`/asistente-tecnico?disk=${disk.id}`}>Diagnóstico experto</Link></div></div>
        <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-semibold">Fecha de revisión<input className="input mt-1" type="date" required value={fecha} onChange={(event) => setFecha(event.target.value)} /><span className="mt-1 block text-xs font-normal text-slate-500">La hora exacta se registra automáticamente en el servidor.</span></label><label className="block text-sm font-semibold">Próxima revisión<input className="input mt-1" type="date" required value={nextDate} onChange={(event) => setNextDate(event.target.value)} /><span className="mt-1 block text-xs font-normal text-slate-500">{disk.periodoRevisionDias ? `Sugerida usando el intervalo registrado de ${disk.periodoRevisionDias} días; puedes modificarla.` : "Selecciona la fecha indicada por la política vigente de GHO; no hay un intervalo técnico configurado."}</span></label><div className="sm:col-span-2"><span className="block text-sm font-semibold">Técnico autenticado</span><p className="mt-1 border border-slate-200 bg-slate-50 px-3 py-2 text-sm">{user ? `${user.nombre} · cuenta ${user.username}` : "No se pudo identificar una sesión autenticada"}</p><span className="mt-1 block text-xs font-normal text-slate-500">El servidor registra la cuenta autenticada; este dato no se acepta desde el formulario.</span></div></div>
        <label className="block text-sm font-semibold">Resultado de revisión<select className="input mt-1" value={resultado} onChange={(event) => { setResultado(event.target.value as "Conforme" | "Con hallazgos"); setSaved(false); setSavedReviewId(""); setSavedAt(null); setFollowUp(null); }}><option value="Conforme">Conforme</option><option value="Con hallazgos">Con hallazgos</option></select></label>
        <label className="block text-sm font-semibold">Hallazgos y observaciones<textarea className="input mt-1" required={resultado === "Con hallazgos"} rows={3} value={observaciones} onChange={(event) => setObservaciones(event.target.value)} placeholder="Describe las mediciones, hallazgos y acciones realizadas" /></label>
        {resultado === "Con hallazgos" && <p className="border-l-2 border-amber-500 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">Al guardar, el servidor abrirá una incidencia y una orden de trabajo enlazadas a este disco.</p>}
        <div className="space-y-3"><h2 className="font-bold">Evidencia</h2><p className="text-xs text-slate-500">Adjunta fotos o PDF al expediente del disco. Tras guardar la revisión, podrás asociar evidencia directamente a ella.</p><AssetPhotoGallery assetId={`disk:${disk.id}`} assetLabel={disk.clave} />{savedReviewId && <AssetPhotoGallery assetId={`review:${savedReviewId}`} assetLabel={`revisión ${savedReviewId}`} />}</div>
      </section>
      <section className="space-y-5">
        <div className="border-y border-slate-200 bg-white p-4 sm:p-5"><h2 className="font-bold">Antes de revisar</h2><p className="mt-1 text-xs text-slate-500">Lectura previamente registrada</p><ReadingGrid values={disk} /></div>
        <div className="border-y border-slate-200 bg-white p-4 sm:p-5"><h2 className="font-bold">Después de revisar</h2><p className="mt-1 text-xs text-slate-500">Actualiza valores medidos en sitio</p><div className="mt-4 grid gap-3 sm:grid-cols-2"><NumberField label="Temperatura °C" value={after.temperaturaC} onChange={(value) => setAfter({ ...after, temperaturaC: value })} /><NumberField label="Sectores dañados" value={after.sectoresDanados} onChange={(value) => setAfter({ ...after, sectoresDanados: value })} /><NumberField label="Horas de uso" value={after.horasUso} onChange={(value) => setAfter({ ...after, horasUso: value })} /><label className="block text-sm font-semibold">SMART<select className="input mt-1" value={after.smart} onChange={(event) => setAfter({ ...after, smart: event.target.value as SmartStatus })}>{["Excelente", "Bueno", "Advertencia", "Critico"].map((item) => <option key={item}>{item}</option>)}</select></label></div><div className="mt-4"><h3 className="text-sm font-bold">Comparación automática</h3><dl className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4"><Reading label="Temperatura" value={formatDelta(after.temperaturaC - disk.temperaturaC, " °C")} /><Reading label="Sectores" value={formatDelta(after.sectoresDanados - disk.sectoresDanados, "")} /><Reading label="Horas de uso" value={formatDelta(after.horasUso - disk.horasUso, " h")} /><Reading label="SMART" value={after.smart === disk.smart ? "Sin cambio" : `${disk.smart} → ${after.smart}`} /></dl></div>
          {warnings.length > 0 && <ul className="mt-4 space-y-1 border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-950" aria-label="Advertencias de medición">{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>}
          {policy?.activo !== true && <p className="mt-3 text-xs text-slate-500">No hay umbrales preventivos activos; las comparaciones de tendencia siguen disponibles.</p>}
          {policyError && <p role="alert" className="mt-3 border-l-4 border-red-500 bg-red-50 px-3 py-2 text-sm text-red-800">No se pudo cargar la política preventiva: {policyError}. No se guardará esta revisión hasta recuperar sus umbrales.</p>}
        </div>
        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center"><Button type="submit" className="w-full sm:w-auto" disabled={saving || saved || !user || Boolean(policyError)}>{saving ? "Guardando…" : saved ? "Revisión guardada" : "Guardar revisión"}</Button>{saved && <span role="status" className="text-sm font-semibold text-emerald-700">Próxima revisión: {nextDate}.{savedReviewId && ` Registro ${savedReviewId}.`}</span>}{savedAt && <span className="text-xs text-slate-600">Capturada {new Date(savedAt).toLocaleString("es-MX")}.</span>}{saved && batchPosition >= 0 && batchPosition < diskIds.length - 1 && <Button type="button" variant="secondary" className="w-full sm:w-auto" onClick={continueBatch}>Siguiente disco</Button>}</div>
        {apiError && <p role="alert" className="border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{apiError}</p>}
        {followUp?.incidenciaId && <p role="status" className="text-sm font-semibold text-amber-800">Seguimiento creado: incidencia {followUp.incidenciaId}{followUp.ordenTrabajoId ? ` · orden ${followUp.ordenTrabajoId}` : ""}.</p>}
      </section>
    </form>
  </div>;
}

function addDays(date: string, days: number) {
  const result = new Date(`${date}T00:00:00`);
  result.setDate(result.getDate() + days);
  return result.toISOString().slice(0, 10);
}

function createRequestId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  if (typeof crypto === "undefined" || typeof crypto.getRandomValues !== "function") {
    throw new Error("Este navegador no permite crear un identificador seguro para guardar la revisión.");
  }
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function formatDelta(value: number, unit: string) {
  return `${value > 0 ? "+" : ""}${value}${unit}`;
}

function ReadingGrid({ values }: { values: { temperaturaC: number; sectoresDanados: number; horasUso: number; smart: string } }) {
  return <dl className="mt-4 grid grid-cols-2 gap-3"><Reading label="Temperatura" value={`${values.temperaturaC} °C`} /><Reading label="Sectores" value={String(values.sectoresDanados)} /><Reading label="Horas" value={`${values.horasUso.toLocaleString("es-MX")} h`} /><Reading label="SMART" value={values.smart} /></dl>;
}

function Reading({ label, value }: { label: string; value: string }) { return <div className="border-l-2 border-slate-200 pl-3"><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-1 text-sm font-bold">{value}</dd></div>; }
function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) { return <label className="block text-sm font-semibold">{label}<input className="input mt-1" type="number" min="0" value={value} onChange={(event) => onChange(Math.max(0, Number(event.target.value) || 0))} /></label>; }

export default ReviewCapturePage;
