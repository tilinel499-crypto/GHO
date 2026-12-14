import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  fetchPreventiveAnalysis,
  fetchPreventivePolicy,
  updatePreventivePolicy,
  type PreventiveDiskAnalysis,
  type PreventivePolicy,
} from "../../services/api";

type PolicyDraft = {
  temperaturaMaximaC: string;
  sectoresDanadosDesde: string;
  horasUsoDesde: string;
  activo: boolean;
};

const emptyPolicy: PreventivePolicy = {
  temperaturaMaximaC: null,
  sectoresDanadosDesde: null,
  horasUsoDesde: null,
  activo: false,
};

function toDraft(policy: PreventivePolicy): PolicyDraft {
  return {
    temperaturaMaximaC: policy.temperaturaMaximaC == null ? "" : String(policy.temperaturaMaximaC),
    sectoresDanadosDesde: policy.sectoresDanadosDesde == null ? "" : String(policy.sectoresDanadosDesde),
    horasUsoDesde: policy.horasUsoDesde == null ? "" : String(policy.horasUsoDesde),
    activo: policy.activo,
  };
}

function MantenimientoPreventivoPage() {
  const { user } = useAuth();
  const [policy, setPolicy] = useState<PreventivePolicy>(emptyPolicy);
  const [draft, setDraft] = useState<PolicyDraft>(toDraft(emptyPolicy));
  const [analysis, setAnalysis] = useState<PreventiveDiskAnalysis[]>([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const canAdminister = user?.rol === "Administrador";

  const loadData = useCallback(async () => {
    try {
      const [loadedPolicy, loadedAnalysis] = await Promise.all([
        fetchPreventivePolicy(),
        fetchPreventiveAnalysis(),
      ]);
      setPolicy(loadedPolicy);
      setDraft(toDraft(loadedPolicy));
      setAnalysis(loadedAnalysis);
      setError("");
    } catch (loadError: unknown) {
      setError(loadError instanceof Error ? loadError.message : "No se pudo cargar el análisis preventivo.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  const visibleAnalysis = useMemo(() => {
    const query = filter.trim().toLocaleLowerCase("es-MX");
    if (!query) return analysis;
    return analysis.filter((disk) => [
      disk.clave,
      disk.terminal ?? "",
      disk.smart ?? "",
      ...disk.alertas,
      ...disk.tendencias,
    ].join(" ").toLocaleLowerCase("es-MX").includes(query));
  }, [analysis, filter]);

  async function savePolicy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const temperature = draft.temperaturaMaximaC.trim() ? Number(draft.temperaturaMaximaC) : null;
    const sectors = draft.sectoresDanadosDesde.trim() ? Number(draft.sectoresDanadosDesde) : null;
    const hours = draft.horasUsoDesde.trim() ? Number(draft.horasUsoDesde) : null;
    if (draft.activo && (temperature == null || sectors == null || hours == null)) {
      setError("Captura los tres umbrales aprobados antes de activar la política.");
      return;
    }
    if (temperature != null && (!Number.isInteger(temperature) || temperature < 1 || temperature > 120)) {
      setError("La temperatura debe ser un entero entre 1 y 120 °C.");
      return;
    }
    if (sectors != null && (!Number.isInteger(sectors) || sectors < 1 || sectors > 1_000_000)) {
      setError("El límite de sectores debe ser un entero positivo.");
      return;
    }
    if (hours != null && (!Number.isInteger(hours) || hours < 1 || hours > 1_000_000_000)) {
      setError("El límite de horas debe ser un entero positivo.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    try {
      await updatePreventivePolicy({
        temperaturaMaximaC: temperature,
        sectoresDanadosDesde: sectors,
        horasUsoDesde: hours,
        activo: draft.activo,
      });
      setNotice(`Política preventiva guardada${draft.activo ? " y activada" : " desactivada"}.`);
      await loadData();
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar la política preventiva.");
    } finally {
      setSaving(false);
    }
  }

  function updateDraft(field: keyof PolicyDraft, value: string | boolean) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  const criticalCount = analysis.filter((disk) => disk.nivel === "CRITICO").length;
  const attentionCount = analysis.filter((disk) => disk.nivel === "ATENCION").length;
  const trendCount = analysis.filter((disk) => disk.tendenciaAdversa).length;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Fase 3 · Mantenimiento</p>
          <h1 className="mt-1 text-3xl font-black text-slate-950">Mantenimiento preventivo</h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-600">
            Analiza las lecturas guardadas en HDO y los cambios registrados en las revisiones. Las lecturas SMART no se recopilan automáticamente desde los discos.
          </p>
        </div>
        <button type="button" disabled={loading} onClick={() => void loadData()} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
          Actualizar análisis
        </button>
      </header>

      {error && <p role="alert" className="border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{notice}</p>}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumen preventivo">
        <Metric label="Discos analizados" value={analysis.length} />
        <Metric label="Atención crítica" value={criticalCount} tone="critical" />
        <Metric label="Requieren revisión" value={attentionCount} tone="attention" />
        <Metric label="Tendencia adversa" value={trendCount} tone="attention" />
      </section>

      <section className="border-y border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-950">Umbrales preventivos</h2>
            <p className="mt-1 text-sm text-slate-600">No se preconfiguran límites operativos. Solo se aplican después de que Administración capture y active valores aprobados.</p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${policy.activo ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}>
            {policy.activo ? "Política activa" : "Sin umbrales activos"}
          </span>
        </div>

        {canAdminister ? (
          <form onSubmit={savePolicy} className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <NumberField label="Temperatura máxima (°C)" value={draft.temperaturaMaximaC} onChange={(value) => updateDraft("temperaturaMaximaC", value)} />
            <NumberField label="Sectores dañados desde" value={draft.sectoresDanadosDesde} onChange={(value) => updateDraft("sectoresDanadosDesde", value)} />
            <NumberField label="Horas de uso desde" value={draft.horasUsoDesde} onChange={(value) => updateDraft("horasUsoDesde", value)} />
            <label className="flex items-center gap-3 self-end rounded-lg border border-slate-200 p-3 text-sm font-semibold text-slate-700">
              <input type="checkbox" checked={draft.activo} onChange={(event) => updateDraft("activo", event.target.checked)} />
              Activar umbrales
            </label>
            <div className="flex flex-wrap items-center gap-3 md:col-span-2 xl:col-span-4">
              <button type="submit" disabled={saving} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50">
                {saving ? "Guardando…" : "Guardar política"}
              </button>
              {policy.actualizadoPor && <span className="text-xs text-slate-500">Última actualización: {policy.actualizadoPor}</span>}
            </div>
          </form>
        ) : (
          <p className="mt-4 text-sm text-slate-600">
            {policy.activo
              ? `Activa: temperatura ≥ ${policy.temperaturaMaximaC} °C, sectores dañados ≥ ${policy.sectoresDanadosDesde}, horas de uso ≥ ${policy.horasUsoDesde}. Configurada por ${policy.actualizadoPor ?? "Administración"}.`
              : "Un usuario Administrador debe configurar los límites antes de evaluar temperatura, sectores y horas de uso."}
          </p>
        )}
      </section>

      <section className="border-y border-slate-200 bg-white">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-950">Análisis de discos activos</h2>
            <p className="mt-1 text-sm text-slate-600">Las alertas son informativas; el sistema no modifica activos ni genera órdenes automáticamente.</p>
          </div>
          <input aria-label="Buscar discos y señales" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Buscar disco, terminal o señal" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 sm:max-w-xs" />
        </div>

        {loading ? (
          <p className="p-6 text-sm text-slate-500">Cargando lecturas y tendencias…</p>
        ) : visibleAnalysis.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">{analysis.length ? "No hay discos que coincidan con la búsqueda." : "No hay discos activos para analizar."}</p>
        ) : (
          <div className="divide-y divide-slate-200">
            {visibleAnalysis.map((disk) => <DiskCard key={disk.discoId} disk={disk} />)}
          </div>
        )}
      </section>
    </div>
  );
}

function Metric({ label, value, tone = "default" }: { label: string; value: number; tone?: "default" | "critical" | "attention" }) {
  const color = tone === "critical" ? "text-red-700" : tone === "attention" ? "text-amber-700" : "text-slate-950";
  return <article className="border-y border-slate-200 bg-white p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p><p className={`mt-2 text-3xl font-black ${color}`}>{value}</p></article>;
}

function NumberField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="block text-xs font-bold text-slate-600">{label}<input type="number" min="1" step="1" value={value} onChange={(event) => onChange(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal text-slate-900" /></label>;
}

function DiskCard({ disk }: { disk: PreventiveDiskAnalysis }) {
  const badge = disk.nivel === "CRITICO"
    ? "bg-red-100 text-red-800"
    : disk.nivel === "ATENCION" ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-800";
  return (
    <article className="grid gap-4 p-5 lg:grid-cols-[1fr_1.2fr_1.3fr]">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-bold text-slate-950">{disk.clave}</h3>
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${badge}`}>{disk.nivel.replace("_", " ")}</span>
        </div>
        <p className="mt-1 text-sm text-slate-600">{disk.terminal || "Terminal sin registrar"} · {disk.estado}</p>
        <p className="mt-3 text-xs text-slate-500">SMART {disk.smart || "sin lectura"} · Próxima revisión {disk.proximaRevision || "sin programar"}</p>
        <p className="mt-3 text-sm font-semibold text-slate-800">{disk.recomendacion}</p>
      </div>
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Lecturas actuales</h4>
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          <ValueTag>Temperatura: {disk.temperaturaC ?? "—"} °C</ValueTag>
          <ValueTag>Sectores: {disk.sectoresDanados ?? "—"}</ValueTag>
          <ValueTag>Uso: {disk.horasUso == null ? "—" : disk.horasUso.toLocaleString("es-MX")} h</ValueTag>
        </div>
        <h4 className="mt-4 text-xs font-bold uppercase tracking-wide text-slate-500">Alertas</h4>
        {disk.alertas.length ? <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-amber-900">{disk.alertas.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="mt-2 text-sm text-slate-500">Sin alertas según la política activa.</p>}
      </div>
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Tendencia de la última revisión</h4>
        {!disk.tendenciaDisponible ? (
          <p className="mt-2 text-sm text-slate-500">No hay una revisión histórica con mediciones comparables.</p>
        ) : disk.tendencias.length ? (
          <ul className={`mt-2 list-inside list-disc space-y-1 text-sm ${disk.tendenciaAdversa ? "text-amber-900" : "text-slate-700"}`}>{disk.tendencias.map((item) => <li key={item}>{item}</li>)}</ul>
        ) : <p className="mt-2 text-sm text-slate-500">Sin cambios entre las mediciones de esa revisión.</p>}
      </div>
    </article>
  );
}

function ValueTag({ children }: { children: ReactNode }) {
  return <span className="rounded-md bg-slate-100 px-2.5 py-1.5 text-slate-700">{children}</span>;
}

export default MantenimientoPreventivoPage;
