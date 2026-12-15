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

function AuxiliaryDashboardPage() {
  const { user } = useAuth();
  const [operations, setOperations] = useState<DailyTechnicalOperationRecord[]>([]);
  const [inspections, setInspections] = useState<PhysicalInspectionRecord[]>([]);
  const [corrections, setCorrections] = useState<CorrectionRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([fetchDailyTechnicalOperations(), fetchPhysicalInspections(), fetchCorrectionRequests()])
      .then(([loadedOperations, loadedInspections, loadedCorrections]) => {
        if (!active) return;
        const username = user?.username.toLocaleLowerCase("es-MX") ?? "";
        setOperations(loadedOperations.filter((item) => item.responsable.toLocaleLowerCase("es-MX") === username));
        setInspections(loadedInspections.filter((item) => item.autor.toLocaleLowerCase("es-MX") === username));
        setCorrections(loadedCorrections.filter((item) => item.solicitante.toLocaleLowerCase("es-MX") === username));
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudo cargar tu resumen.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [user?.username]);

  const pendingCorrections = corrections.filter((item) => item.estado === "PENDIENTE_APROBACION").length;
  const actions = [
    { to: "/operacion-diaria", icon: "⇄", title: "Registrar operación", detail: "Cambio de disco D1/D2 con validación de unidad y bandeja.", color: "from-blue-700 to-indigo-800" },
    { to: "/captura-rapida?camera=1", icon: "⌗", title: "Escanear equipo", detail: "Consultar un disco por QR, etiqueta o número de serie.", color: "from-emerald-700 to-teal-800" },
    { to: "/auxiliar/inspecciones", icon: "✓", title: "Inspección física", detail: "Revisar disco, bandeja, conexiones, grabador y etiquetas.", color: "from-violet-700 to-purple-800" },
    { to: "/auxiliar/correcciones", icon: "!", title: "Reportar corrección", detail: "Pedir revisión de una operación capturada incorrectamente.", color: "from-orange-600 to-amber-700" },
  ];

  return <div className="mx-auto max-w-6xl space-y-6">
    <header className="rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-6 text-white shadow-xl sm:p-8">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">GHO · Espacio Auxiliar</p>
      <h1 className="mt-2 text-3xl font-black sm:text-4xl">Buen día{user?.nombre ? `, ${user.nombre.split(" ")[0]}` : ""}</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">Tus herramientas de campo en un solo lugar. Las consultas y capturas quedan vinculadas a tu usuario y a la terminal asignada.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link className="inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-cyan-50" to="/operacion-diaria">Empezar operación</Link>
        <Link className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/25 bg-white/5 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10" to="/auxiliar/actividad">Ver mi actividad</Link>
      </div>
    </header>

    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}

    <section className="grid gap-3 sm:grid-cols-3" aria-label="Resumen personal">
      {[
        { label: "Operaciones registradas", value: loading ? "…" : String(operations.length), detail: "En tu historial personal" },
        { label: "Inspecciones físicas", value: loading ? "…" : String(inspections.length), detail: `${inspections.filter((item) => item.resultado === "CON_HALLAZGOS").length} con observaciones` },
        { label: "Correcciones pendientes", value: loading ? "…" : String(pendingCorrections), detail: "En espera de autorización" },
      ].map((item) => <article key={item.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{item.label}</p>
        <p className="mt-2 text-3xl font-black text-slate-950">{item.value}</p>
        <p className="mt-1 text-xs text-slate-500">{item.detail}</p>
      </article>)}
    </section>

    <section>
      <div className="mb-3 flex items-end justify-between gap-3">
        <div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">Acciones rápidas</p><h2 className="mt-1 text-xl font-black text-slate-950">¿Qué necesitas hacer?</h2></div>
        <Link className="text-sm font-bold text-blue-800 underline" to="/auxiliar/actividad">Historial personal</Link>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {actions.map((action) => <Link key={action.to} to={action.to} className={`group min-h-48 rounded-2xl bg-gradient-to-br ${action.color} p-5 text-white shadow-lg transition duration-200 hover:-translate-y-1 hover:shadow-xl`}>
          <span className="grid h-11 w-11 place-items-center rounded-xl border border-white/20 bg-white/10 text-2xl font-black">{action.icon}</span>
          <h3 className="mt-5 text-lg font-black">{action.title}</h3>
          <p className="mt-2 text-sm leading-5 text-white/80">{action.detail}</p>
          <span className="mt-4 inline-block text-xs font-bold uppercase tracking-wider text-white/90">Abrir herramienta →</span>
        </Link>)}
      </div>
    </section>

    <section className="rounded-2xl border border-blue-100 bg-blue-50 p-5">
      <h2 className="font-bold text-blue-950">Uso seguro</h2>
      <p className="mt-1 text-sm leading-6 text-blue-900">El escáner del Auxiliar es de consulta: no registra discos ni cambia identificadores. Si una etiqueta no coincide, reporta la observación; no selecciones un activo distinto para forzar el cambio.</p>
    </section>
  </div>;
}

export default AuxiliaryDashboardPage;
