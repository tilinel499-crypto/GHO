import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  createPhysicalInspection,
  downloadEvidence,
  fetchActiveUnits,
  fetchBandejas,
  fetchDisks,
  fetchEvidence,
  fetchPhysicalInspections,
  uploadEvidence,
  type ActiveUnitOption,
  type BandejaRecord,
  type EvidenceRecord,
  type InspectionCheckState,
  type PhysicalInspectionRecord,
} from "../../services/api";
import type { DiskRecord } from "../../context/OperationsContext";

const stateOptions: { value: InspectionCheckState; label: string }[] = [
  { value: "BIEN", label: "Bien" },
  { value: "OBSERVACION", label: "Observación" },
  { value: "NO_APLICA", label: "No aplica" },
];

const checklist = [
  { key: "estadoDisco", label: "Estado físico del disco" },
  { key: "estadoBandeja", label: "Estado de bandeja" },
  { key: "estadoConexiones", label: "Conexiones y cableado" },
  { key: "estadoGrabador", label: "Grabador" },
  { key: "estadoIdentificacion", label: "Etiqueta y número de serie" },
] as const;

function AuxiliaryInspectionPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const requestedUnitId = searchParams.get("unidadId") ?? "";
  const requestedDiskId = searchParams.get("discoId") ?? "";
  const requestedTrayId = searchParams.get("bandejaId") ?? "";
  const [units, setUnits] = useState<ActiveUnitOption[]>([]);
  const [disks, setDisks] = useState<DiskRecord[]>([]);
  const [trays, setTrays] = useState<BandejaRecord[]>([]);
  const [inspections, setInspections] = useState<PhysicalInspectionRecord[]>([]);
  const [unitId, setUnitId] = useState(requestedUnitId);
  const [diskId, setDiskId] = useState(requestedDiskId);
  const [trayId, setTrayId] = useState(requestedTrayId);
  const [checks, setChecks] = useState<Record<(typeof checklist)[number]["key"], InspectionCheckState>>({
    estadoDisco: "NO_APLICA",
    estadoBandeja: "NO_APLICA",
    estadoConexiones: "BIEN",
    estadoGrabador: "BIEN",
    estadoIdentificacion: "BIEN",
  });
  const [observaciones, setObservaciones] = useState("");
  const [pendingFiles, setPendingFiles] = useState<Record<number, File | undefined>>({});
  const [evidence, setEvidence] = useState<Record<number, EvidenceRecord[]>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([fetchActiveUnits(), fetchDisks(), fetchBandejas(), fetchPhysicalInspections()])
      .then(([loadedUnits, loadedDisks, loadedTrays, loadedInspections]) => {
        if (!active) return;
        const username = user?.username.toLocaleLowerCase("es-MX") ?? "";
        setUnits(loadedUnits);
        setDisks(loadedDisks);
        setTrays(loadedTrays.filter((item) => item.activa));
        setInspections(loadedInspections.filter((item) => item.autor.toLocaleLowerCase("es-MX") === username));
        if (!requestedUnitId && requestedDiskId) {
          const disk = loadedDisks.find((item) => item.id === requestedDiskId);
          const unit = loadedUnits.find((item) => item.clave.toLocaleLowerCase("es-MX") === disk?.unidad?.toLocaleLowerCase("es-MX"));
          if (unit) setUnitId(unit.id);
        }
        if (requestedDiskId) setChecks((current) => ({ ...current, estadoDisco: "BIEN" }));
        if (requestedTrayId) setChecks((current) => ({ ...current, estadoBandeja: "BIEN" }));
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudo cargar el formulario.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [requestedDiskId, requestedTrayId, requestedUnitId, user?.username]);

  const unitTrays = trays.filter((item) => item.unidadId === unitId);

  async function submitInspection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const saved = await createPhysicalInspection({
        unidadId: unitId,
        discoId: diskId || undefined,
        bandejaId: trayId || undefined,
        ...checks,
        observaciones: observaciones.trim() || undefined,
      });
      setInspections((current) => [saved, ...current]);
      setUnitId("");
      setDiskId("");
      setTrayId("");
      setChecks({
        estadoDisco: "NO_APLICA",
        estadoBandeja: "NO_APLICA",
        estadoConexiones: "BIEN",
        estadoGrabador: "BIEN",
        estadoIdentificacion: "BIEN",
      });
      setObservaciones("");
      setNotice(`Inspección #${saved.id} guardada. Puedes adjuntar fotos desde el historial.`);
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar la inspección.");
    } finally {
      setSaving(false);
    }
  }

  async function attachEvidence(inspectionId: number) {
    const file = pendingFiles[inspectionId];
    if (!file) return;
    setError("");
    setNotice("");
    try {
      await uploadEvidence("INSPECCION_FISICA", String(inspectionId), file);
      setPendingFiles((current) => ({ ...current, [inspectionId]: undefined }));
      setNotice("Evidencia adjuntada a la inspección.");
      await loadEvidence(inspectionId);
    } catch (uploadError: unknown) {
      setError(uploadError instanceof Error ? uploadError.message : "No se pudo adjuntar la evidencia.");
    }
  }

  async function loadEvidence(inspectionId: number) {
    setError("");
    try {
      const files = await fetchEvidence("INSPECCION_FISICA", String(inspectionId));
      setEvidence((current) => ({ ...current, [inspectionId]: files }));
    } catch (loadError: unknown) {
      setError(loadError instanceof Error ? loadError.message : "No se pudo consultar la evidencia.");
    }
  }

  async function openEvidence(file: EvidenceRecord) {
    setError("");
    try {
      const blob = await downloadEvidence(file.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.nombre;
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (downloadError: unknown) {
      setError(downloadError instanceof Error ? downloadError.message : "No se pudo descargar la evidencia.");
    }
  }

  return <div className="mx-auto max-w-5xl space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-xs font-bold uppercase tracking-wider text-violet-700">Verificación en campo</p><h1 className="mt-1 text-3xl font-black text-slate-950">Inspección física</h1><p className="mt-2 text-sm text-slate-600">Checklist visual rápido; no reemplaza una prueba SMART ni modifica inventario.</p></div>
      <Link to="/auxiliar" className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-800">Mi espacio</Link>
    </header>

    <aside className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
      <strong>Evidencia de prueba:</strong> Render Free usa almacenamiento de archivos efímero. Las fotos pueden perderse al reiniciar o redeplegar; no adjuntes imágenes ni datos reales.
    </aside>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}

    <form onSubmit={(event) => void submitInspection(event)} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <h2 className="text-lg font-black text-slate-950">Nueva inspección</h2>
      {loading ? <p role="status" className="text-sm text-slate-500">Cargando unidades y equipos…</p> : <>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="text-sm font-semibold text-slate-800">Unidad
            <select className="input mt-1" value={unitId} onChange={(event) => { setUnitId(event.target.value); setTrayId(""); setChecks((current) => ({ ...current, estadoBandeja: "NO_APLICA" })); }} required>
              <option value="">Selecciona la unidad</option>
              {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.clave} · {unit.nombre}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-800">Disco (opcional)
            <select className="input mt-1" value={diskId} onChange={(event) => { setDiskId(event.target.value); setChecks((current) => ({ ...current, estadoDisco: event.target.value ? "BIEN" : "NO_APLICA" })); }}>
              <option value="">Sin disco vinculado</option>
              {disks.map((disk) => <option key={disk.id} value={disk.id}>{disk.clave} · {disk.numeroSerie || "Sin serie"}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-800">Bandeja (opcional)
            <select className="input mt-1" value={trayId} onChange={(event) => { setTrayId(event.target.value); setChecks((current) => ({ ...current, estadoBandeja: event.target.value ? "BIEN" : "NO_APLICA" })); }} disabled={!unitId}>
              <option value="">Sin bandeja vinculada</option>
              {unitTrays.map((tray) => <option key={tray.id} value={tray.id}>{tray.posicion} · {tray.codigoQr}</option>)}
            </select>
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {checklist.map((item) => <label key={item.key} className="text-sm font-semibold text-slate-800">{item.label}
            <select className="input mt-1" value={checks[item.key]} onChange={(event) => setChecks((current) => ({ ...current, [item.key]: event.target.value as InspectionCheckState }))}>
              {stateOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>)}
        </div>
        <label className="block text-sm font-semibold text-slate-800">Observaciones
          <textarea className="input mt-1 min-h-24 w-full" maxLength={1500} value={observaciones} onChange={(event) => setObservaciones(event.target.value)} placeholder="Describe qué viste, dónde y qué requiere seguimiento." />
        </label>
        <button type="submit" className="min-h-12 w-full rounded-xl bg-violet-700 px-5 py-3 text-sm font-bold text-white shadow transition hover:bg-violet-800 disabled:opacity-50 sm:w-auto" disabled={saving || loading || !unitId}>{saving ? "Guardando…" : "Guardar inspección"}</button>
      </>}
    </form>

    <section className="space-y-3">
      <div><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Historial personal</p><h2 className="mt-1 text-xl font-black text-slate-950">Inspecciones recientes</h2></div>
      {inspections.length === 0 && !loading && <p className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-600">Aún no has registrado inspecciones.</p>}
      {inspections.map((inspection) => <article key={inspection.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="font-bold text-slate-950">Unidad {inspection.unidadClave}{inspection.discoClave ? ` · ${inspection.discoClave}` : ""}</p><p className="mt-1 text-xs text-slate-500">{new Date(inspection.fechaCreacion).toLocaleString("es-MX")} · {inspection.bandejaCodigoQr || "Sin bandeja vinculada"}</p></div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${inspection.resultado === "CON_HALLAZGOS" ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-900"}`}>{inspection.resultado === "CON_HALLAZGOS" ? "Con observaciones" : "Sin hallazgos"}</span>
        </div>
        {inspection.observaciones && <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{inspection.observaciones}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700">
            Adjuntar foto
            <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) setPendingFiles((current) => ({ ...current, [inspection.id]: file }));
              event.target.value = "";
            }} />
          </label>
          {pendingFiles[inspection.id] && <button type="button" className="min-h-10 rounded-lg bg-violet-700 px-3 py-2 text-xs font-bold text-white" onClick={() => void attachEvidence(inspection.id)}>Subir {pendingFiles[inspection.id]?.name}</button>}
          <button type="button" className="min-h-10 rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700" onClick={() => void loadEvidence(inspection.id)}>Consultar evidencia</button>
        </div>
        {evidence[inspection.id]?.map((file) => <button key={file.id} type="button" className="mt-2 mr-2 text-xs font-semibold text-blue-800 underline" onClick={() => void openEvidence(file)}>{file.nombre} · Descargar</button>)}
      </article>)}
    </section>
  </div>;
}

export default AuxiliaryInspectionPage;
