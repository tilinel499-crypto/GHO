import { useEffect, useMemo, useState } from "react";
import type { DiskRecord, IncidentRecord, MovementRecord, ReviewRecord, WorkOrderRecord } from "../../context/OperationsContext";
import {
  fetchDailyTechnicalOperations,
  fetchDiskVersions,
  fetchOperationalComments,
  type OperationalEvent,
} from "../../services/api";
import {
  buildDiskActivityItems,
  createDiskActivityCsv,
  currentIsoWeekValue,
  currentMonthValue,
  estimateUsageByUnit,
  getActivityPeriod,
  parseActivityTimestamp,
  type ActivityPeriodKind,
  type DiskActivityItem,
  type UnitUsageEstimate,
} from "../../utils/diskActivity";

export interface DiskActivityDossier {
  reviews: ReviewRecord[];
  incidents: IncidentRecord[];
  orders: WorkOrderRecord[];
  movements: MovementRecord[];
  events: OperationalEvent[];
}

interface DiskActivityReportProps {
  disk: DiskRecord;
  dossier: DiskActivityDossier;
  canViewVersions: boolean;
  refreshSignal: number;
}

interface AdditionalSources {
  dailyOperations: Awaited<ReturnType<typeof fetchDailyTechnicalOperations>>;
  comments: Awaited<ReturnType<typeof fetchOperationalComments>>;
  versions: Awaited<ReturnType<typeof fetchDiskVersions>>;
}

function formatActivityDate(value: string): string {
  const dateValue = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value;
  const date = new Date(dateValue);
  if (!Number.isFinite(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "medium",
    ...(value.includes("T") ? { timeStyle: "short" as const } : {}),
  }).format(date);
}

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function activityFileName(disk: DiskRecord, extension: "csv" | "pdf", periodLabel: string): string {
  const diskKey = disk.clave.replace(/[^a-z0-9_-]/gi, "_") || disk.id;
  const period = periodLabel.replace(/[^a-z0-9_-]/gi, "_").replace(/_+/g, "_");
  return `historial_${diskKey}_${period}.${extension}`;
}

function addPdfText(
  pdf: import("jspdf").jsPDF,
  text: string,
  options: { margin: number; width: number; pageHeight: number; y: number; fontSize: number; gap?: number },
): number {
  pdf.setFontSize(options.fontSize);
  const lines = pdf.splitTextToSize(text || "Sin detalle", options.width);
  const lineHeight = options.fontSize * 0.48;
  const blockHeight = lines.length * lineHeight;
  let y = options.y;
  if (y + blockHeight > options.pageHeight - options.margin) {
    pdf.addPage();
    y = options.margin + 2;
  }
  pdf.text(lines, options.margin, y);
  return y + blockHeight + (options.gap ?? 3);
}

function addPdfUsageChart(
  pdf: import("jspdf").jsPDF,
  estimates: UnitUsageEstimate[],
  page: { margin: number; width: number; pageHeight: number; y: number },
): number {
  if (!estimates.length) {
    return addPdfText(pdf, "No hay intervalos SMART suficientes para estimar horas por unidad en este periodo.", {
      ...page,
      fontSize: 9,
    });
  }
  const maximum = Math.max(...estimates.map((estimate) => estimate.hours), 0.01);
  const labelWidth = Math.min(54, page.width * 0.38);
  const chartWidth = page.width - labelWidth - 27;
  let y = page.y;
  for (const estimate of estimates) {
    const lines = pdf.splitTextToSize(estimate.unit, labelWidth - 2);
    const rowHeight = Math.max(7, lines.length * 4 + 2);
    if (y + rowHeight > page.pageHeight - page.margin) {
      pdf.addPage();
      y = page.margin + 2;
    }
    pdf.setFontSize(8);
    pdf.text(lines, page.margin, y);
    pdf.setFillColor(16, 185, 129);
    const barWidth = Math.max(0.5, (estimate.hours / maximum) * chartWidth);
    pdf.rect(page.margin + labelWidth, y - 3, barWidth, 4, "F");
    pdf.text(`${estimate.hours.toFixed(2)} h`, page.margin + labelWidth + chartWidth + 3, y);
    y += rowHeight;
  }
  return y + 2;
}

export default function DiskActivityReport({ disk, dossier, canViewVersions, refreshSignal }: DiskActivityReportProps) {
  const [periodKind, setPeriodKind] = useState<ActivityPeriodKind>("month");
  const [monthValue, setMonthValue] = useState(currentMonthValue);
  const [weekValue, setWeekValue] = useState(currentIsoWeekValue);
  const [sourceResult, setSourceResult] = useState<{
    signal: number;
    sources?: AdditionalSources;
    error?: string;
  } | null>(null);
  const [exporting, setExporting] = useState<"csv" | "pdf" | null>(null);
  const [exportError, setExportError] = useState("");
  const selectedPeriodValue = periodKind === "month" ? monthValue : weekValue;
  const period = useMemo(
    () => getActivityPeriod(periodKind, selectedPeriodValue),
    [periodKind, selectedPeriodValue],
  );

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      fetchDailyTechnicalOperations(),
      fetchOperationalComments("DISCO", disk.id),
      canViewVersions ? fetchDiskVersions(disk.id) : Promise.resolve([]),
    ]).then(([dailyResult, commentsResult, versionsResult]) => {
      if (!active) return;
      const failures = [
        dailyResult.status === "rejected" ? `operaciones diarias: ${dailyResult.reason instanceof Error ? dailyResult.reason.message : "error desconocido"}` : "",
        commentsResult.status === "rejected" ? `comentarios: ${commentsResult.reason instanceof Error ? commentsResult.reason.message : "error desconocido"}` : "",
        versionsResult.status === "rejected" ? `versiones: ${versionsResult.reason instanceof Error ? versionsResult.reason.message : "error desconocido"}` : "",
      ].filter(Boolean);
      setSourceResult({
        signal: refreshSignal,
        sources: {
          dailyOperations: dailyResult.status === "fulfilled" ? dailyResult.value : [],
          comments: commentsResult.status === "fulfilled" ? commentsResult.value : [],
          versions: versionsResult.status === "fulfilled" ? versionsResult.value : [],
        },
        error: failures.length
          ? `No se completaron todas las fuentes (${failures.join("; ")}). Se muestran los datos disponibles, pero no se habilitan las descargas.`
          : undefined,
      });
    }).catch((error: unknown) => {
      if (!active) return;
      setSourceResult({
        signal: refreshSignal,
        error: error instanceof Error
          ? `No se completó la carga de todas las fuentes del expediente: ${error.message}`
          : "No se completó la carga de todas las fuentes del expediente.",
      });
    });
    return () => { active = false; };
  }, [canViewVersions, disk.id, refreshSignal]);

  const currentSourceResult = sourceResult?.signal === refreshSignal ? sourceResult : null;
  const sourcesLoading = currentSourceResult === null;
  const sourcesError = currentSourceResult?.error ?? "";
  const additionalSources = currentSourceResult?.sources ?? null;
  const sources = useMemo(() => additionalSources ? {
    ...dossier,
    ...additionalSources,
  } : null, [additionalSources, dossier]);
  const activities = useMemo(() => sources
    ? buildDiskActivityItems(sources, disk.id)
    : [], [disk.id, sources]);
  const filteredActivities = useMemo(() => activities.filter((activity) => {
    const timestamp = parseActivityTimestamp(activity.date);
    return timestamp !== undefined && timestamp >= period.start && timestamp < period.end;
  }), [activities, period]);
  const unitUsage = useMemo(() => sources
    ? estimateUsageByUnit(
      disk,
      dossier.reviews,
      dossier.movements,
      dossier.events,
      sources.dailyOperations,
      period,
    )
    : { estimates: [], measurementCount: 0, intervals: 0, counterResets: 0 },
  [disk, dossier.events, dossier.movements, dossier.reviews, period, sources]);
  const periodSlug = periodKind === "week" ? weekValue : monthValue;

  function downloadCsv() {
    if (!sources || sourcesError) return;
    setExporting("csv");
    setExportError("");
    try {
      const contents = createDiskActivityCsv(filteredActivities, unitUsage.estimates);
      saveBlob(
        new Blob(["\uFEFF", contents], { type: "text/csv;charset=utf-8" }),
        activityFileName(disk, "csv", periodSlug),
      );
    } catch (error) {
      setExportError(error instanceof Error ? `No se pudo generar el CSV: ${error.message}` : "No se pudo generar el CSV.");
    } finally {
      setExporting(null);
    }
  }

  async function downloadPdf() {
    if (!sources || sourcesError) return;
    setExporting("pdf");
    setExportError("");
    try {
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const margin = 14;
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const textWidth = pageWidth - margin * 2;
      let y = margin + 2;
      y = addPdfText(pdf, "Historial de actividad del disco", {
        margin, width: textWidth, pageHeight, y, fontSize: 16, gap: 5,
      });
      y = addPdfText(pdf, `Periodo: ${period.label}`, {
        margin, width: textWidth, pageHeight, y, fontSize: 10, gap: 3,
      });
      y = addPdfText(pdf, `Disco: ${disk.clave} | Serie: ${disk.numeroSerie || "No registrada"}`, {
        margin, width: textWidth, pageHeight, y, fontSize: 10,
      });
      y = addPdfText(pdf, `Equipo: ${disk.marca} ${disk.modelo} | Estado: ${disk.estado}`, {
        margin, width: textWidth, pageHeight, y, fontSize: 9,
      });
      y = addPdfText(pdf, `Ubicacion actual: ${disk.terminal || "Sin terminal"} | Unidad actual: ${disk.unidad || "Sin unidad"}`, {
        margin, width: textWidth, pageHeight, y, fontSize: 9,
      });
      y = addPdfText(pdf, `Horas SMART actuales: ${disk.horasUso.toLocaleString("es-MX")} h`, {
        margin, width: textWidth, pageHeight, y, fontSize: 9, gap: 5,
      });
      y = addPdfText(pdf, "Horas estimadas por unidad", {
        margin, width: textWidth, pageHeight, y, fontSize: 12, gap: 2,
      });
      y = addPdfUsageChart(pdf, unitUsage.estimates, {
        margin, width: textWidth, pageHeight, y,
      });
      y = addPdfText(pdf,
        "Estimacion, no telemetria: la diferencia entre lecturas SMART se distribuye uniformemente durante el intervalo y segun las asignaciones registradas. Los periodos sin historial suficiente se muestran como unidad no determinada.",
        { margin, width: textWidth, pageHeight, y, fontSize: 8, gap: 5 });
      if (unitUsage.counterResets > 0) {
        y = addPdfText(pdf, `Se omitieron ${unitUsage.counterResets} intervalo(s) con una lectura menor que la anterior.`, {
          margin, width: textWidth, pageHeight, y, fontSize: 8, gap: 4,
        });
      }
      y = addPdfText(pdf, `Actividad del periodo (${filteredActivities.length} registro(s))`, {
        margin, width: textWidth, pageHeight, y, fontSize: 12, gap: 3,
      });
      for (const activity of filteredActivities) {
        const detail = [
          `${formatActivityDate(activity.date)} | ${activity.category} | ${activity.actor || "Responsable no registrado"}`,
          activity.title,
          activity.detail,
          activity.unit ? `Unidad/terminal: ${activity.unit}` : "",
          activity.previousValue || activity.newValue
            ? `Anterior: ${activity.previousValue || "Sin valor"} | Nuevo: ${activity.newValue || "Sin valor"}`
            : "",
        ].filter(Boolean).join("\n");
        y = addPdfText(pdf, detail, {
          margin, width: textWidth, pageHeight, y, fontSize: 8, gap: 4,
        });
      }
      pdf.save(activityFileName(disk, "pdf", periodSlug));
    } catch (error) {
      setExportError(error instanceof Error ? `No se pudo generar el PDF: ${error.message}` : "No se pudo generar el PDF.");
    } finally {
      setExporting(null);
    }
  }

  if (sourcesLoading) {
    return <p role="status" className="mt-4 text-sm text-slate-500">Cargando movimientos diarios, comentarios y versiones del disco…</p>;
  }
  if (!sources) {
    return <p role="alert" className="mt-4 border-l-4 border-red-500 bg-red-50 px-3 py-2 text-sm text-red-800">
      {sourcesError || "No se pudieron cargar las fuentes del expediente."}
    </p>;
  }

  const chartHeight = Math.max(74, unitUsage.estimates.length * 34 + 26);
  const maximumHours = Math.max(...unitUsage.estimates.map((estimate) => estimate.hours), 0.01);

  return <section className="mt-4 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-lg bg-white p-3"><p className="text-[11px] font-semibold uppercase text-slate-500">Disco</p><p className="mt-1 break-words text-sm font-bold text-slate-900">{disk.clave}</p></div>
      <div className="rounded-lg bg-white p-3"><p className="text-[11px] font-semibold uppercase text-slate-500">Modelo / serie</p><p className="mt-1 break-words text-sm text-slate-800">{disk.marca} {disk.modelo} · {disk.numeroSerie || "Serie no registrada"}</p></div>
      <div className="rounded-lg bg-white p-3"><p className="text-[11px] font-semibold uppercase text-slate-500">Ubicación actual</p><p className="mt-1 text-sm text-slate-800">{disk.terminal || "Sin terminal"} · {disk.unidad || "Sin unidad"}</p></div>
      <div className="rounded-lg bg-white p-3"><p className="text-[11px] font-semibold uppercase text-slate-500">Lectura SMART actual</p><p className="mt-1 text-sm font-semibold text-slate-800">{disk.horasUso.toLocaleString("es-MX")} h · {disk.smart}</p></div>
    </div>

    <div className="flex flex-col gap-3 rounded-lg bg-white p-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-slate-700">
          Periodo
          <select
            className="input mt-1"
            value={periodKind}
            onChange={(event) => setPeriodKind(event.target.value as ActivityPeriodKind)}
          >
            <option value="month">Mes calendario</option>
            <option value="week">Semana ISO</option>
          </select>
        </label>
        {periodKind === "month"
          ? <label className="block text-xs font-semibold text-slate-700">Mes<input className="input mt-1" type="month" value={monthValue} onChange={(event) => setMonthValue(event.target.value)} /></label>
          : <label className="block text-xs font-semibold text-slate-700">Semana<input className="input mt-1" type="week" value={weekValue} onChange={(event) => setWeekValue(event.target.value)} /></label>}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50" onClick={downloadCsv} disabled={exporting !== null || Boolean(sourcesError)}>
          {exporting === "csv" ? "Preparando CSV…" : "Descargar CSV"}
        </button>
        <button type="button" className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50" onClick={() => void downloadPdf()} disabled={exporting !== null || Boolean(sourcesError)}>
          {exporting === "pdf" ? "Preparando PDF…" : "Descargar PDF"}
        </button>
      </div>
    </div>

    {sourcesError && <p role="alert" className="border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900">{sourcesError}</p>}
    {exportError && <p role="alert" className="border-l-4 border-red-500 bg-red-50 px-3 py-2 text-sm text-red-800">{exportError}</p>}
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h4 className="text-sm font-bold text-slate-900">Actividad de {period.label}</h4>
        <p className="mt-1 text-xs text-slate-500">{filteredActivities.length} actividades · {unitUsage.intervals} intervalo(s) SMART utilizados para la estimación</p>
      </div>
      {unitUsage.counterResets > 0 && <p className="text-xs font-medium text-amber-800">{unitUsage.counterResets} intervalo(s) se omitieron por reinicio o lectura SMART decreciente.</p>}
    </div>

    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-950">
      <strong>Estimación, no telemetría:</strong> las horas se calculan con las diferencias entre lecturas SMART registradas durante revisiones y se distribuyen uniformemente por tiempo entre unidades según los movimientos y asignaciones disponibles. Si falta historial, se muestra “Unidad no determinada”. Las notas privadas no se incluyen en el expediente exportado.
    </div>

    <section className="rounded-lg bg-white p-3">
      <h5 className="text-sm font-bold text-slate-900">Horas estimadas por unidad</h5>
      {unitUsage.estimates.length
        ? <div className="mt-2 overflow-x-auto">
          <svg
            className="min-w-[34rem]"
            viewBox={`0 0 640 ${chartHeight}`}
            role="img"
            aria-label={`Gráfica de horas estimadas por unidad durante ${period.label}`}
          >
            {unitUsage.estimates.map((estimate, index) => {
              const y = 18 + index * 34;
              const barWidth = (estimate.hours / maximumHours) * 365;
              return <g key={estimate.unit}>
                <text x="0" y={y + 13} fontSize="12" fill="#334155">{estimate.unit}</text>
                <rect x="210" y={y} width={Math.max(barWidth, 1)} height="18" rx="4" fill="#10b981" />
                <text x={Math.min(218 + barWidth, 610)} y={y + 13} fontSize="11" fill="#0f172a">{estimate.hours.toFixed(2)} h</text>
              </g>;
            })}
          </svg>
        </div>
        : <p className="mt-2 text-sm text-slate-500">
          {unitUsage.measurementCount < 2
            ? "Se requieren al menos dos lecturas de horas SMART para estimar el uso."
            : "No hay intervalos de lectura que coincidan con el periodo seleccionado."}
        </p>}
      {unitUsage.counterResets > 0 && <p className="mt-2 text-xs text-amber-800">Se detectaron lecturas menores que la anterior; esos intervalos no se distribuyeron.</p>}
    </section>

    <section>
      <h5 className="text-sm font-bold text-slate-900">Línea de tiempo completa del periodo</h5>
      {filteredActivities.length
        ? <ol className="mt-3 space-y-3 border-l-2 border-emerald-100 pl-4">
          {filteredActivities.map((activity: DiskActivityItem) => <li key={activity.key} className="relative rounded-lg bg-white p-3">
            <span className="absolute -left-[1.35rem] top-4 h-2 w-2 rounded-full bg-emerald-600" />
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="text-sm font-semibold text-slate-900">{activity.title}</p>
              <time className="text-xs text-slate-500">{formatActivityDate(activity.date)}</time>
            </div>
            <p className="mt-1 text-xs font-medium text-emerald-800">{activity.category}{activity.actor ? ` · ${activity.actor}` : ""}{activity.unit ? ` · ${activity.unit}` : ""}</p>
            {activity.detail && <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-5 text-slate-600">{activity.detail}</p>}
            {(activity.previousValue || activity.newValue) && <p className="mt-2 break-words text-xs text-slate-500">Anterior: {activity.previousValue || "Sin valor"} · Nuevo: {activity.newValue || "Sin valor"}</p>}
          </li>)}
        </ol>
        : <p className="mt-2 rounded-lg bg-white p-3 text-sm text-slate-500">No hay actividad registrada para este periodo.</p>}
    </section>
  </section>;
}
