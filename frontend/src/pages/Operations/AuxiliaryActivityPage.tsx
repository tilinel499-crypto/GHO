import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  fetchCorrectionRequests,
  fetchDailyTechnicalOperations,
  fetchPhysicalInspections,
  type CorrectionRequestRecord,
  type DailyTechnicalOperationRecord,
  type PhysicalInspectionRecord,
} from "../../services/api";

interface ActivityItem {
  id: string;
  fecha: string;
  categoria: string;
  titulo: string;
  detalle: string;
  estado: string;
}

function AuxiliaryActivityPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([fetchDailyTechnicalOperations(), fetchPhysicalInspections(), fetchCorrectionRequests()])
      .then(([operations, inspections, corrections]) => {
        if (!active) return;
        const username = user?.username.toLocaleLowerCase("es-MX") ?? "";
        const activities: ActivityItem[] = [
          ...operations
            .filter((item: DailyTechnicalOperationRecord) => item.responsable.toLocaleLowerCase("es-MX") === username)
            .map((item) => ({
              id: `operacion-${item.id}`,
              fecha: item.fecha,
              categoria: "Operación diaria",
              titulo: `Unidad ${item.unidadClave} · ${item.discoBajaClave} → ${item.discoSubeClave}`,
              detalle: `${item.posicionDisco} · ${item.destino} · ${item.chofer}`,
              estado: "Registrada",
            })),
          ...inspections
            .filter((item: PhysicalInspectionRecord) => item.autor.toLocaleLowerCase("es-MX") === username)
            .map((item) => ({
              id: `inspeccion-${item.id}`,
              fecha: item.fechaCreacion,
              categoria: "Inspección física",
              titulo: `Unidad ${item.unidadClave}${item.discoClave ? ` · ${item.discoClave}` : ""}`,
              detalle: item.observaciones || "Checklist físico registrado.",
              estado: item.resultado === "CON_HALLAZGOS" ? "Con observaciones" : "Sin hallazgos",
            })),
          ...corrections
            .filter((item: CorrectionRequestRecord) => item.solicitante.toLocaleLowerCase("es-MX") === username)
            .map((item) => ({
              id: `correccion-${item.id}`,
              fecha: item.fechaCreacion,
              categoria: "Solicitud de corrección",
              titulo: `Operación #${item.operacionId} · Unidad ${item.unidadClave}`,
              detalle: item.motivo,
              estado: item.estado === "PENDIENTE_APROBACION" ? "Pendiente de autorización" : item.estado,
            })),
        ];
        setItems(activities.sort((first, second) => second.fecha.localeCompare(first.fecha)));
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudo cargar tu historial.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [user?.username]);

  return <div className="mx-auto max-w-5xl space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Seguimiento personal</p><h1 className="mt-1 text-3xl font-black text-slate-950">Mi actividad</h1><p className="mt-2 text-sm text-slate-600">Revisa tus operaciones e inspecciones y el estado de tus solicitudes.</p></div>
      <Link to="/auxiliar" className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-800">Volver a mi espacio</Link>
    </header>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
    {loading && <p role="status" className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">Cargando actividad…</p>}
    {!loading && !error && items.length === 0 && <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">Aún no tienes actividad registrada.</p>}
    <ol className="space-y-3">
      {items.map((item) => <li key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-blue-700">{item.categoria}</p>
            <h2 className="mt-1 font-bold text-slate-950">{item.titulo}</h2>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{item.detalle}</p>
          </div>
          <div className="text-right">
            <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${item.estado.includes("Pendiente") ? "bg-amber-100 text-amber-800" : item.estado.includes("observaciones") ? "bg-orange-100 text-orange-800" : "bg-emerald-100 text-emerald-800"}`}>{item.estado}</span>
            <time className="mt-2 block text-xs text-slate-500" dateTime={item.fecha}>{new Date(item.fecha).toLocaleString("es-MX")}</time>
          </div>
        </div>
      </li>)}
    </ol>
  </div>;
}

export default AuxiliaryActivityPage;
