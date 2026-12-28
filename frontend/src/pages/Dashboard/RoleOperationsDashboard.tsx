import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useApiPolling } from "../../hooks/useApiPolling";
import { fetchDisks, fetchIncidents, fetchReviews, fetchWorkOrders } from "../../services/api";
import type { DiskRecord, IncidentRecord, ReviewRecord, WorkOrderRecord } from "../../context/OperationsContext";

type OperationalRole = "Coordinador" | "Tecnico" | "Auxiliar" | "Supervisor" | "Consulta";

const rolePresentation: Record<OperationalRole, { eyebrow: string; title: string; description: string }> = {
  Coordinador: {
    eyebrow: "Coordinador · Operación de terminal",
    title: "Organiza el turno de tu terminal.",
    description: "Prioriza incidencias, revisiones y trabajo de tu equipo dentro del alcance asignado.",
  },
  Tecnico: {
    eyebrow: "Técnico · Trabajo asignado",
    title: "Tus pendientes técnicos a la vista.",
    description: "Consulta operaciones, intervenciones y revisiones vinculadas a tu jornada.",
  },
  Auxiliar: {
    eyebrow: "Auxiliar · Apoyo operativo",
    title: "Tu trabajo y tus próximas inspecciones.",
    description: "Accede a tareas de apoyo, inspecciones y registros autorizados.",
  },
  Supervisor: {
    eyebrow: "Supervisor · Prioridades del turno",
    title: "Coordina los casos que requieren atención.",
    description: "Supervisa pendientes, incidencias e intervenciones de tu equipo visible.",
  },
  Consulta: {
    eyebrow: "Consulta · Información autorizada",
    title: "Encuentra activos e historial.",
    description: "Consulta inventario y trazabilidad sin herramientas de modificación.",
  },
};

interface RoleData {
  disks: DiskRecord[];
  incidents: IncidentRecord[];
  reviews: ReviewRecord[];
  orders: WorkOrderRecord[];
}

const emptyData: RoleData = { disks: [], incidents: [], reviews: [], orders: [] };

export default function RoleOperationsDashboard({ role }: { role: OperationalRole }) {
  const { user } = useAuth();
  const [data, setData] = useState(emptyData);
  const [period, setPeriod] = useState("Hoy");
  const today = new Date().toISOString().slice(0, 10);

  const refresh = useCallback(async () => {
    const [disks, incidents, reviews, orders] = await Promise.all([
      fetchDisks(),
      fetchIncidents(),
      fetchReviews(),
      fetchWorkOrders(),
    ]);
    setData({ disks, incidents, reviews, orders });
  }, []);
  const { lastUpdatedAt, error, isRefreshing, retry } = useApiPolling(refresh);

  const periodStart = useMemo(() => {
    const date = new Date();
    if (period === "Ayer") date.setDate(date.getDate() - 1);
    if (period === "Semana") date.setDate(date.getDate() - 7);
    if (period === "Mes") date.setMonth(date.getMonth() - 1);
    return date.toISOString().slice(0, 10);
  }, [period]);

  const ownTerminal = user?.terminalNombre ?? null;
  const scopedDisks = data.disks.filter((disk) => !ownTerminal || disk.terminal === ownTerminal);
  const periodMatches = (date: string) => period === "Hoy" ? date === today : date >= periodStart;
  const periodReviews = data.reviews.filter((review) =>
    periodMatches(review.fecha)
    && (!ownTerminal || data.disks.find((disk) => disk.id === review.discoId)?.terminal === ownTerminal));
  const openIncidents = data.incidents.filter((incident) =>
    incident.estado !== "Solucionado"
    && (!ownTerminal || data.disks.find((disk) => disk.id === incident.discoId)?.terminal === ownTerminal));
  const openOrders = data.orders.filter((order) =>
    order.estado !== "Finalizada"
    && (!ownTerminal || order.terminal === ownTerminal));
  const overdueReviews = scopedDisks.filter((disk) =>
    disk.proximaRevision && disk.proximaRevision < today && disk.estado !== "Retirado");

  const presentation = rolePresentation[role];
  const readOnly = role === "Consulta";
  const actions = roleActions(role);
  const primaryMetric = role === "Tecnico"
    ? periodReviews.filter((review) => review.responsable === user?.nombre).length
    : role === "Auxiliar"
      ? periodReviews.length
      : openOrders.length;

  return (
    <div className="mx-auto max-w-[1500px]">
      <header className="mb-6 rounded-[24px] bg-slate-950 px-5 py-6 text-white shadow-[0_20px_45px_rgba(15,35,56,.16)] sm:px-7">
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-sky-300">{presentation.eyebrow}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">{presentation.title}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">{presentation.description}</p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {ownTerminal && <span className="rounded-full border border-white/15 px-3 py-2 text-xs text-slate-200">{ownTerminal}</span>}
          {["Hoy", "Ayer", "Semana", "Mes"].map((item) =>
            <button
              key={item}
              type="button"
              aria-pressed={period === item}
              onClick={() => setPeriod(item)}
              className={`rounded-full border px-3 py-2 text-xs font-semibold ${period === item ? "border-sky-300 bg-sky-300/20 text-white" : "border-white/15 text-slate-300 hover:text-white"}`}
            >
              {item}
            </button>)}
        </div>
      </header>

      {error && (
        <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <span>{error}</span><button type="button" onClick={retry} className="font-bold underline">Reintentar</button>
        </div>
      )}

      <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumen del rol">
        <RoleKpi label={role === "Tecnico" ? "Mis revisiones" : role === "Auxiliar" ? "Actividad revisada" : "Órdenes abiertas"} value={primaryMetric} />
        <RoleKpi label="Incidencias abiertas" value={openIncidents.length} tone="red" />
        <RoleKpi label="Revisiones vencidas" value={overdueReviews.length} tone="amber" />
        <RoleKpi label="Discos visibles" value={scopedDisks.filter((disk) => disk.estado !== "Retirado").length} />
      </section>

      <div className="mb-5 grid gap-5 xl:grid-cols-[1.3fr_.7fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-700">Accesos de tu perfil</p>
          <h2 className="mt-1 text-lg font-bold text-slate-950">Herramientas principales</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {actions.map((action) =>
              <Link key={action.to} to={action.to} className="group rounded-xl border border-slate-200 p-4 hover:border-blue-300 hover:bg-blue-50">
                <p className="text-sm font-bold text-slate-900">{action.label}</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">{action.description}</p>
                <p className="mt-3 text-xs font-bold text-blue-700">Abrir →</p>
              </Link>)}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-red-700">Atención prioritaria</p>
          <h2 className="mt-1 text-lg font-bold text-slate-950">Excepciones visibles</h2>
          <div className="mt-4 space-y-2">
            {openIncidents.slice(0, 5).map((incident) =>
              <Link key={incident.id} to="/incidencias" className="block rounded-xl border border-red-100 bg-red-50/60 p-3">
                <p className="text-xs font-bold text-red-700">{incident.prioridad ?? "Incidencia"}</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{incident.tipo}</p>
              </Link>)}
            {!openIncidents.length && <p className="py-8 text-center text-sm text-slate-500">No hay incidencias abiertas visibles.</p>}
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-700">Actividad registrada</p>
            <h2 className="mt-1 text-lg font-bold text-slate-950">{readOnly ? "Consultas recientes" : "Pendientes y actividad del periodo"}</h2>
          </div>
          <span className="text-xs text-slate-500">{period}</span>
        </div>
        <div className="mt-4 space-y-3">
          {periodReviews.slice(0, 8).map((review) =>
            <div key={review.id} className="flex items-start gap-3 border-b border-slate-100 pb-3 last:border-0">
              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-sky-500" />
              <div>
                <p className="text-sm font-semibold text-slate-900">{review.responsable} · Revisión {review.resultado}</p>
                <p className="mt-1 text-xs text-slate-500">{review.fecha} · disco {review.discoId}</p>
              </div>
            </div>)}
          {!periodReviews.length && <p className="py-8 text-center text-sm text-slate-500">No hay actividad registrada en el periodo seleccionado.</p>}
        </div>
      </section>

      <p className="mt-5 text-right text-[10px] text-slate-400">
        {lastUpdatedAt ? `Datos actualizados ${lastUpdatedAt.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}${isRefreshing ? " · actualizando…" : ""}` : "Cargando datos del servidor…"}
      </p>
    </div>
  );
}

function roleActions(role: OperationalRole) {
  if (role === "Coordinador") return [
    { label: "Mi jornada", to: "/mi-jornada", description: "Consulta tareas y órdenes asignadas a tu cuenta." },
    { label: "Control de mi terminal", to: "/campo", description: "Prioriza pendientes y trabajo operativo de tu terminal." },
    { label: "Personal", to: "/usuarios", description: "Consulta el equipo asignado." },
    { label: "Incidencias", to: "/incidencias", description: "Seguimiento y atención de problemas." },
    { label: "Órdenes de trabajo", to: "/ordenes", description: "Coordina tareas y responsables." },
  ];
  if (role === "Tecnico") return [
    { label: "Mi jornada", to: "/mi-jornada", description: "Consulta tus tareas y órdenes asignadas." },
    { label: "Operación rápida", to: "/operacion-rapida", description: "Busca el activo y elige la siguiente acción." },
    { label: "Escanear equipo", to: "/captura-rapida", description: "Usa cámara o identificador físico." },
    { label: "Nueva revisión", to: "/revisiones/nueva", description: "Escoge el disco y registra la lectura." },
    { label: "Cambio D1/D2", to: "/operacion-diaria", description: "Registra instalación, retiro o cambio." },
    { label: "Reportar incidencia", to: "/incidencias?new=1", description: "Documenta el problema desde el activo." },
    { label: "Intervenciones", to: "/intervenciones", description: "Consulta o continúa trabajos técnicos." },
  ];
  if (role === "Auxiliar") return [
    { label: "Mi jornada", to: "/mi-jornada", description: "Consulta tus tareas asignadas." },
    { label: "Escanear para consultar", to: "/captura-rapida", description: "Identifica un activo sin modificarlo." },
    { label: "Inspección física", to: "/auxiliar/inspecciones", description: "Completa la inspección asignada." },
    { label: "Mi actividad", to: "/auxiliar/actividad", description: "Revisa tu actividad registrada." },
    { label: "Solicitar corrección", to: "/auxiliar/correcciones", description: "Envía una solicitud de corrección." },
  ];
  if (role === "Supervisor") return [
    { label: "Mi jornada", to: "/mi-jornada", description: "Consulta tus tareas y seguimiento." },
    { label: "Pendientes del turno", to: "/campo", description: "Prioriza trabajo vencido y sin asignar." },
    { label: "Intervenciones", to: "/intervenciones", description: "Coordina intervenciones técnicas." },
    { label: "Solicitudes", to: "/solicitudes", description: "Da seguimiento a solicitudes del equipo." },
    { label: "Incidencias", to: "/incidencias", description: "Supervisa problemas abiertos." },
  ];
  return [
    { label: "Inventario", to: "/inventario", description: "Consulta activos dentro de tu alcance." },
    { label: "Ubicación de discos", to: "/ubicaciones-discos", description: "Consulta ubicación administrativa e historial." },
    { label: "Trazabilidad", to: "/trazabilidad", description: "Consulta movimientos e historial." },
  ];
}

function RoleKpi({ label, value, tone }: { label: string; value: number; tone?: "red" | "amber" }) {
  return (
    <article className={`rounded-2xl border p-4 shadow-sm ${tone === "red" ? "border-red-200 bg-red-50" : tone === "amber" ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-white"}`}>
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{label}</p>
      <p className={`mt-2 text-3xl font-black ${tone === "red" ? "text-red-700" : tone === "amber" ? "text-amber-700" : "text-slate-950"}`}>{value}</p>
    </article>
  );
}
