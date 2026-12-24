import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  downloadWeeklyInventoryReport,
  downloadWeeklyOperationsReport,
  fetchWeeklyInventoryReports,
  generateWeeklyInventoryReport,
  type WeeklyInventoryReport,
} from "../../services/api";

export default function WeeklyInventoryReportsPage() {
  const { user } = useAuth();
  const isManager = user?.rol === "Gerente";
  const [reports, setReports] = useState<WeeklyInventoryReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadReports() {
    setError("");
    try {
      setReports(await fetchWeeklyInventoryReports());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los reportes.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadReports(); }, []);

  async function generateReport() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const report = await generateWeeklyInventoryReport();
      setReports((current) => [report, ...current.filter((item) => item.id !== report.id)].sort((a, b) => b.semanaInicio.localeCompare(a.semanaInicio)));
      setNotice(`Reporte de la semana iniciada el ${report.semanaInicio} listo para descargar.`);
    } catch (generateError) {
      setError(generateError instanceof Error ? generateError.message : "No se pudo generar el reporte.");
    } finally {
      setBusy(false);
    }
  }

  async function download(report: WeeklyInventoryReport) {
    setBusy(true);
    setError("");
    try {
      const blob = await downloadWeeklyInventoryReport(report.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `inventario-semanal-${report.semanaInicio}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : "No se pudo descargar el reporte.");
    } finally {
      setBusy(false);
    }
  }

  async function downloadOperationsReport() {
    setBusy(true);
    setError("");
    const today = new Date();
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    try {
      const blob = await downloadWeeklyOperationsReport(toDateInput(monday), toDateInput(sunday));
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `operaciones-semanales-${toDateInput(monday)}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : "No se pudo descargar el reporte de operaciones.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="mx-auto max-w-6xl">
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">Reportes · inventario</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-950">Reportes semanales</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-500">Se genera automáticamente cada lunes a las 08:00, hora del centro de México. El reporte queda dentro de la aplicación y puede descargarse en CSV; no se envía por correo.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {!isManager && <button type="button" className="bg-blue-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50" disabled={busy} onClick={() => void generateReport()}>{busy ? "Procesando…" : "Generar semana actual"}</button>}
        <button type="button" className="border border-orange-700 px-4 py-2.5 text-sm font-bold text-orange-900 disabled:opacity-50" disabled={busy} onClick={() => void downloadOperationsReport()}>Descargar operaciones de la semana</button>
      </div>
    </header>
    {error && <div role="alert" className="mb-4 border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
    {notice && <div role="status" className="mb-4 border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}
    <section className="border-y border-slate-200 bg-white">
      {loading ? <p className="p-8 text-center text-sm text-slate-500">Cargando reportes…</p>
        : reports.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">Aún no se ha generado un reporte. Se creará automáticamente el lunes o puedes generar la semana actual.</p>
          : <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Semana desde</th><th className="px-4 py-3">Discos incluidos</th><th className="px-4 py-3">Generado</th><th className="px-4 py-3">Acción</th></tr></thead>
              <tbody>{reports.map((report) => <tr key={report.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-semibold">{report.semanaInicio}</td>
                <td className="px-4 py-3">{report.cantidadDiscos}</td>
                <td className="px-4 py-3">{new Date(report.generadoEn).toLocaleString("es-MX")}</td>
                <td className="px-4 py-3"><button type="button" className="font-semibold text-blue-700 underline disabled:opacity-50" disabled={busy} onClick={() => void download(report)}>Descargar CSV</button></td>
              </tr>)}</tbody>
            </table>
          </div>}
    </section>
  </main>;
}

function toDateInput(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
