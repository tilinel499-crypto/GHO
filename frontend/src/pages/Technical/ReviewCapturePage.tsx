import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Button from "../../components/ui/Button";
import AssetPhotoGallery from "../../components/common/AssetPhotoGallery";
import { useOperations, type SmartStatus } from "../../context/OperationsContext";
import { createReview, fetchDisks, fetchIncidents, fetchReviews, fetchWorkOrders } from "../../services/api";

function ReviewCapturePage() {
  const { data, setData } = useOperations();
  const [searchParams] = useSearchParams();
  const initialDisk = data.discos.find((disk) => disk.id === searchParams.get("disk")) ?? data.discos[0];
  const [diskId, setDiskId] = useState(initialDisk?.id ?? "");
  const disk = data.discos.find((item) => item.id === diskId);
  const [loadingDisks, setLoadingDisks] = useState(true);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState("");
  const [fecha, setFecha] = useState(new Date().toISOString().slice(0, 10));
  const [nextDate, setNextDate] = useState(initialDisk?.periodoRevisionDias ? addDays(new Date().toISOString().slice(0, 10), initialDisk.periodoRevisionDias) : "");
  const [responsable, setResponsable] = useState("Carlos Cruz");
  const [observaciones, setObservaciones] = useState("");
  const [resultado, setResultado] = useState<"Conforme" | "Con hallazgos">("Conforme");
  const [after, setAfter] = useState({ temperaturaC: initialDisk?.temperaturaC ?? 0, sectoresDanados: initialDisk?.sectoresDanados ?? 0, horasUso: initialDisk?.horasUso ?? 0, smart: (initialDisk?.smart ?? "Bueno") as SmartStatus });
  const [saved, setSaved] = useState(false);
  const [savedReviewId, setSavedReviewId] = useState("");
  const [followUp, setFollowUp] = useState<{ incidenciaId: string | null; ordenTrabajoId: string | null } | null>(null);
  const requestedDiskId = searchParams.get("disk");

  useEffect(() => {
    setNextDate(disk?.periodoRevisionDias ? addDays(fecha, disk.periodoRevisionDias) : "");
  }, [diskId, disk?.periodoRevisionDias, fecha]);

  useEffect(() => {
    let active = true;
    fetchDisks().then((disks) => {
      if (!active) return;
      setData((current) => ({ ...current, discos: disks }));
      setDiskId((current) => disks.some((item) => item.id === current) ? current : disks.find((item) => item.id === requestedDiskId)?.id ?? disks[0]?.id ?? "");
      setApiError("");
    }).catch((error: unknown) => {
      if (!active) return;
      setData((current) => ({ ...current, discos: [] }));
      setDiskId("");
      setApiError(error instanceof Error ? error.message : "No se pudo cargar el inventario del servidor.");
    }).finally(() => {
      if (active) setLoadingDisks(false);
    });
    return () => { active = false; };
  }, [requestedDiskId, setData]);

  function changeDisk(id: string) {
    const next = data.discos.find((item) => item.id === id);
    setDiskId(id);
    setAfter({ temperaturaC: next?.temperaturaC ?? 0, sectoresDanados: next?.sectoresDanados ?? 0, horasUso: next?.horasUso ?? 0, smart: next?.smart ?? "Bueno" });
    setSaved(false);
    setSavedReviewId("");
    setFollowUp(null);
  }

  async function saveReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!disk || saving || saved) return;
    setSaving(true);
    setApiError("");
    try {
      const result = await createReview({ discoId: disk.id, fecha, proximaRevision: nextDate, responsable, resultado, observaciones, mediciones: after });
      setSaved(true);
      setSavedReviewId(result.review.id);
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
    <header className="mb-6"><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Modo tecnico · captura en sitio</p><h1 className="mt-1 text-3xl font-bold">Registrar revisión</h1><p className="mt-2 text-sm text-slate-500">Lee el estado anterior, inspecciona el equipo y registra la medición final.</p></header>
    <form onSubmit={saveReview} className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <section className="space-y-5 border-y border-slate-200 bg-white p-5"><div><h2 className="font-bold">Activo y responsable</h2><label className="mt-3 block text-sm font-semibold">Disco<select className="input mt-1" value={diskId} onChange={(event) => changeDisk(event.target.value)}>{data.discos.filter((item) => item.estado !== "Retirado" && item.estado !== "Destruido").map((item) => <option key={item.id} value={item.id}>{item.clave} · {item.terminal}</option>)}</select></label><div className="mt-3 flex flex-wrap gap-2 text-xs"><Link className="border border-slate-200 px-2 py-1" to={`/activos?disk=${disk.id}`}>Ficha 360°</Link><Link className="border border-slate-200 px-2 py-1" to={`/asistente-tecnico?disk=${disk.id}`}>Diagnóstico experto</Link></div></div>
        <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-semibold">Fecha de revisión<input className="input mt-1" type="date" required value={fecha} onChange={(event) => setFecha(event.target.value)} /></label><label className="block text-sm font-semibold">Próxima revisión<input className="input mt-1" type="date" required value={nextDate} onChange={(event) => setNextDate(event.target.value)} /><span className="mt-1 block text-xs font-normal text-slate-500">{disk.periodoRevisionDias ? `Sugerida usando el intervalo registrado de ${disk.periodoRevisionDias} días; puedes modificarla.` : "Selecciona la fecha indicada por la política vigente de GHO; no hay un intervalo técnico configurado."}</span></label><label className="block text-sm font-semibold sm:col-span-2">Técnico responsable<input className="input mt-1" required value={responsable} onChange={(event) => setResponsable(event.target.value)} /></label></div>
        <label className="block text-sm font-semibold">Resultado de revisión<select className="input mt-1" value={resultado} onChange={(event) => { setResultado(event.target.value as "Conforme" | "Con hallazgos"); setSaved(false); setSavedReviewId(""); setFollowUp(null); }}><option value="Conforme">Conforme</option><option value="Con hallazgos">Con hallazgos</option></select></label>
        <label className="block text-sm font-semibold">Hallazgos y observaciones<textarea className="input mt-1" required={resultado === "Con hallazgos"} rows={3} value={observaciones} onChange={(event) => setObservaciones(event.target.value)} placeholder="Describe las mediciones, hallazgos y acciones realizadas" /></label>
        {resultado === "Con hallazgos" && <p className="border-l-2 border-amber-500 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">Al guardar, el servidor abrirá una incidencia y una orden de trabajo enlazadas a este disco.</p>}
        <div className="space-y-3"><h2 className="font-bold">Evidencia</h2><p className="text-xs text-slate-500">Adjunta fotos o PDF al expediente del disco. Tras guardar la revisión, podrás asociar evidencia directamente a ella.</p><AssetPhotoGallery assetId={`disk:${disk.id}`} assetLabel={disk.clave} />{savedReviewId && <AssetPhotoGallery assetId={`review:${savedReviewId}`} assetLabel={`revisión ${savedReviewId}`} />}</div>
      </section>
      <section className="space-y-5">
        <div className="border-y border-slate-200 bg-white p-5"><h2 className="font-bold">Antes de revisar</h2><p className="mt-1 text-xs text-slate-500">Lectura previamente registrada</p><ReadingGrid values={disk} /></div>
        <div className="border-y border-slate-200 bg-white p-5"><h2 className="font-bold">Después de revisar</h2><p className="mt-1 text-xs text-slate-500">Actualiza valores medidos en sitio</p><div className="mt-4 grid gap-3 sm:grid-cols-2"><NumberField label="Temperatura °C" value={after.temperaturaC} onChange={(value) => setAfter({ ...after, temperaturaC: value })} /><NumberField label="Sectores dañados" value={after.sectoresDanados} onChange={(value) => setAfter({ ...after, sectoresDanados: value })} /><NumberField label="Horas de uso" value={after.horasUso} onChange={(value) => setAfter({ ...after, horasUso: value })} /><label className="block text-sm font-semibold">SMART<select className="input mt-1" value={after.smart} onChange={(event) => setAfter({ ...after, smart: event.target.value as SmartStatus })}>{["Excelente", "Bueno", "Advertencia", "Critico"].map((item) => <option key={item}>{item}</option>)}</select></label></div></div>
        <div className="flex flex-wrap items-center gap-3"><Button type="submit" disabled={saving || saved}>{saving ? "Guardando…" : saved ? "Revisión guardada" : "Guardar revisión"}</Button>{saved && <span role="status" className="text-sm font-semibold text-emerald-700">Próxima revisión: {nextDate}.</span>}</div>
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

function ReadingGrid({ values }: { values: { temperaturaC: number; sectoresDanados: number; horasUso: number; smart: string } }) {
  return <dl className="mt-4 grid grid-cols-2 gap-3"><Reading label="Temperatura" value={`${values.temperaturaC} °C`} /><Reading label="Sectores" value={String(values.sectoresDanados)} /><Reading label="Horas" value={`${values.horasUso.toLocaleString("es-MX")} h`} /><Reading label="SMART" value={values.smart} /></dl>;
}

function Reading({ label, value }: { label: string; value: string }) { return <div className="border-l-2 border-slate-200 pl-3"><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-1 text-sm font-bold">{value}</dd></div>; }
function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) { return <label className="block text-sm font-semibold">{label}<input className="input mt-1" type="number" min="0" value={value} onChange={(event) => onChange(Math.max(0, Number(event.target.value) || 0))} /></label>; }

export default ReviewCapturePage;
