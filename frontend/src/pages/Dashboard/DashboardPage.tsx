import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { getDiskRisk, useOperations } from "../../context/OperationsContext";
import { fetchDisks, fetchIncidents, fetchReviews, fetchWorkOrders } from "../../services/api";
import { useApiPolling } from "../../hooks/useApiPolling";
import { createDiskCaptureQrUrl } from "../../utils/diskQr";
import { useAuth } from "../../context/AuthContext";
import { defaultRoleWorkspace, roleWorkspaces, type DashboardMetricKey } from "../../config/roleWorkspace";
import { isRouteAllowedForRole } from "../../config/roleAccess";
import ManagerActivitySummaryDashboard from "./ManagerActivitySummaryDashboard";
import ChiefDashboard from "./ChiefDashboard";
import RoleOperationsDashboard from "./RoleOperationsDashboard";

const filters = ["Pendientes", "Todo", "Alta prioridad"];

function DashboardPage() {
  const { user } = useAuth();
  if (user?.rol === "Gerente") return <ManagerActivitySummaryDashboard />;
  if (user?.rol === "Jefe") return <ChiefDashboard />;
  if (["Coordinador", "Tecnico", "Auxiliar", "Supervisor", "Consulta"].includes(user?.rol ?? "")) {
    return <RoleOperationsDashboard role={user!.rol as "Coordinador" | "Tecnico" | "Auxiliar" | "Supervisor" | "Consulta"} />;
  }
  return <OperationsDashboard />;
}

function OperationsDashboard() {
  const { user } = useAuth();
  const workspace = roleWorkspaces[user?.rol ?? ""] ?? defaultRoleWorkspace;
  const { data, setData } = useOperations();
  const [activeFilter, setActiveFilter] = useState("Pendientes");
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const refreshDashboard = useCallback(async () => {
    const [discos, revisiones, incidencias, ordenesTrabajo] = await Promise.all([fetchDisks(), fetchReviews(), fetchIncidents(), fetchWorkOrders()]);
    setData((current) => ({ ...current, discos, revisiones, incidencias, ordenesTrabajo }));
  }, [setData]);
  const { lastUpdatedAt, error: refreshError, isRefreshing, retry } = useApiPolling(refreshDashboard);
  const isConnected = lastUpdatedAt !== null;
  const dataStatus = isConnected ? "connected" : refreshError ? "error" : "loading";
  const discos = isConnected ? data.discos : [];
  const revisiones = isConnected ? data.revisiones : [];
  const incidencias = isConnected ? data.incidencias : [];
  const ordenesTrabajo = isConnected ? data.ordenesTrabajo : [];
  const disk = discos[0];
  const activeAssets = discos.filter((item) => item.estado !== "Retirado" && item.estado !== "Destruido").length;
  const nowTimestamp = now.getTime();
  const todayKey = now.toISOString().slice(0, 10);
  const monthKey = todayKey.slice(0, 7);
  const overdueReviewCount = discos.filter((item) => item.proximaRevision && item.proximaRevision < todayKey && item.estado !== "Retirado" && item.estado !== "Destruido").length;
  const activeIncidentCount = incidencias.filter((incident) => incident.estado !== "Solucionado").length;
  const activeOrderCount = ordenesTrabajo.filter((order) => order.estado !== "Finalizada").length;
  const metricValues: Record<DashboardMetricKey, number> = {
    disks: activeAssets,
    incidents: activeIncidentCount,
    overdueReviews: overdueReviewCount,
    orders: activeOrderCount,
    recentReviews: revisiones.filter((review) => review.fecha.startsWith(monthKey)).length,
  };
  const activity = [
    ...revisiones.map((review) => ({ id: `review-${review.id}`, date: review.fecha, title: `${review.responsable} · Revisión ${review.resultado}`, detail: `${discos.find((item) => item.id === review.discoId)?.clave ?? "Disco"} · ${review.observaciones}` })),
    ...incidencias.map((incident) => ({ id: `incident-${incident.id}`, date: incident.fecha, title: `${incident.responsable} · Incidencia ${incident.estado}`, detail: `${incident.tipo} · ${incident.descripcion}` })),
    ...ordenesTrabajo.map((order) => ({ id: `order-${order.id}`, date: order.fecha, title: `Orden ${order.id}`, detail: `${order.titulo} · ${order.estado}` })),
  ].sort((first, second) => second.date.localeCompare(first.date)).slice(0, 4);
  const monthlyIncidents = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(nowTimestamp);
    date.setDate(1);
    date.setMonth(date.getMonth() - (5 - index));
    const prefix = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const month = new Intl.DateTimeFormat("es-MX", { month: "short" }).format(date);
    return { month, count: incidencias.filter((incident) => incident.fecha.startsWith(prefix)).length };
  });
  const tallestBar = Math.max(1, ...monthlyIncidents.map((item) => item.count));
  const visibleOrders = ordenesTrabajo.filter((order) => {
    if (activeFilter === "Pendientes") return order.estado !== "Finalizada";
    if (activeFilter === "Alta prioridad") return order.estado !== "Finalizada" && (order.prioridad === "Alta" || order.prioridad === "Critica");
    return true;
  });
  const displayedOrders = visibleOrders.slice(0, 5);
  const sevenDaysKey = new Date(nowTimestamp + 7 * 86_400_000).toISOString().slice(0, 10);
  const reminders = [
    ...discos.filter((item) => item.proximaRevision && item.proximaRevision <= sevenDaysKey && item.estado !== "Retirado" && item.estado !== "Destruido").map((item) => ({ id: `review-${item.id}`, title: `Revisar ${item.clave}`, detail: `${item.terminal} · ${item.proximaRevision}`, due: item.proximaRevision, to: `/revisiones/nueva?disk=${item.id}`, late: item.proximaRevision < todayKey })),
    ...ordenesTrabajo.filter((item) => item.estado !== "Finalizada" && item.vencimiento && item.vencimiento <= sevenDaysKey).map((item) => ({ id: item.id, title: item.titulo, detail: `${item.id} · ${item.responsable}`, due: item.vencimiento!, to: "/ordenes", late: item.vencimiento! < todayKey })),
  ].sort((first, second) => first.due.localeCompare(second.due)).slice(0, 4);
  const urgentItems = [
    ...incidencias.filter((incident) => incident.estado !== "Solucionado").map((incident) => {
      const overdue = incident.slaHoras !== undefined && nowTimestamp > new Date(`${incident.fecha}T12:00:00`).getTime() + incident.slaHoras * 3_600_000;
      const critical = incident.prioridad === "Critica" || overdue;
      return critical ? { id: incident.id, key: `incident-${incident.id}`, label: `${overdue ? "SLA vencido" : "Crítica"} · ${incident.id}`, detail: `${incident.tipo} · ${incident.responsable}`, to: "/campo", severity: 0 } : null;
    }).filter((item): item is NonNullable<typeof item> => item !== null),
    ...ordenesTrabajo.filter((order) => order.estado !== "Finalizada" && order.vencimiento && order.vencimiento < todayKey).map((order) => ({ id: order.id, key: `order-${order.id}`, label: `Orden vencida · ${order.id}`, detail: `${order.titulo} · ${order.terminal}`, to: "/campo", severity: 1 })),
    ...discos.filter((item) => item.estado !== "Retirado" && item.estado !== "Destruido").map((item) => ({ item, risk: getDiskRisk(item, incidencias.filter((incident) => incident.discoId === item.id).length) })).filter(({ risk }) => risk.label === "Alto").map(({ item, risk }) => ({ id: item.id, key: `disk-${item.id}`, label: `Riesgo alto · ${item.clave}`, detail: `${risk.score}/100 · ${item.terminal}`, to: `/asistente-tecnico?disk=${item.id}`, severity: 2 })),
  ].sort((first, second) => first.severity - second.severity).slice(0, 4);

  return (
    <div className="dashboard-screen mx-auto max-w-[1500px]">
      <div className="mb-6 flex flex-wrap items-center gap-2 text-[11px] text-stone-500">
        <Link to="/dashboard" className="text-stone-500">Inicio</Link><span>/</span><span className="text-stone-700">Centro de operaciones</span>
        <span className="ml-auto inline-flex items-center gap-2 rounded-full border border-stone-900/10 bg-white/75 px-3 py-1.5 text-stone-700"><span className={`h-2 w-2 rounded-full ${dataStatus === "connected" ? refreshError ? "bg-amber-500" : "bg-emerald-500" : dataStatus === "error" ? "bg-rose-500" : "animate-pulse bg-amber-500"}`} />{dataStatus === "connected" ? refreshError ? "Datos conectados · sincronización pendiente" : `PostgreSQL · actualizado ${lastUpdatedAt?.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}${isRefreshing ? " · actualizando…" : ""}` : dataStatus === "error" ? "Sin conexión a datos" : "Cargando datos del servidor…"}</span>
      </div>

      {refreshError && <div role="alert" className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${isConnected ? "border-amber-400/35 bg-amber-50 text-amber-900" : "border-rose-300 bg-rose-50 text-rose-900"}`}><span className="min-w-0 flex-1">{refreshError}{isConnected ? " Se conserva la última información cargada." : " Verifica que el backend esté encendido y que hayas iniciado sesión con una cuenta del servidor."}</span><button type="button" onClick={retry} className="font-semibold text-orange-800 underline underline-offset-2">Reintentar</button></div>}

      <header className="dashboard-hero mb-7 flex flex-col justify-between gap-6 p-5 sm:p-7 xl:flex-row xl:items-end">
        <div className="relative z-10 max-w-2xl">
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-cyan-200">{workspace.eyebrow}</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">{workspace.title}</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">{workspace.description}</p>
          <Link to="/activos" className="mt-5 inline-flex items-center gap-2 rounded-full border border-emerald-200/15 bg-slate-950/25 px-3.5 py-2 text-xs font-medium text-emerald-100 transition hover:border-emerald-200/30 hover:bg-emerald-300/10">
            <span className={`h-2 w-2 rounded-full ${dataStatus === "connected" ? refreshError ? "bg-amber-300" : "bg-emerald-400" : dataStatus === "error" ? "bg-rose-400" : "animate-pulse bg-amber-300"}`} />
            {isConnected ? `${activeAssets} discos activos` : dataStatus === "loading" ? "Conectando con inventario…" : "Inventario sin conexión"}
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </header>

      <section className="dashboard-panel mb-4 p-5 sm:p-6" aria-labelledby="role-workspace-title">
        <div className="mb-4">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-300">{workspace.eyebrow}</p>
          <h2 id="role-workspace-title" className="mt-2 text-xl font-bold text-white">{workspace.dashboardTitle}</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">{workspace.dashboardDescription}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {workspace.shortcuts.filter((action) => isRouteAllowedForRole(user?.rol ?? "", action.to)).map((action, index) => (
            <Link key={action.to} to={action.to} className="group flex min-h-32 items-start gap-4 rounded-2xl border border-white/10 bg-slate-950/30 p-4 transition hover:border-emerald-200/30 hover:bg-emerald-300/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-300">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-emerald-200/15 bg-emerald-300/10 text-lg text-emerald-100" aria-hidden="true">{action.icon}</span>
              <span className="min-w-0">
                <span className="block text-xs font-bold uppercase tracking-wider text-emerald-200">Acción {index + 1}</span>
                <span className="mt-1 block text-base font-semibold text-white">{action.label}</span>
                <span className="mt-1 block text-sm leading-5 text-slate-400">{action.description}</span>
                <span className="mt-3 inline-block text-xs font-semibold text-cyan-300 group-hover:text-cyan-200">Abrir herramienta <span aria-hidden="true">→</span></span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className={`mb-4 grid gap-3 sm:grid-cols-2 ${workspace.metrics.length === 4 ? "xl:grid-cols-4" : "xl:grid-cols-3"}`} aria-label="Indicadores de tu espacio">
        {workspace.metrics.map((metric) => (
          <DashboardKpi key={metric.key} label={metric.label} value={isConnected ? String(metricValues[metric.key]) : "—"} detail={metric.detail} tone={metric.tone} />
        ))}
      </section>

      <section className="dashboard-panel mb-4 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-rose-300">Atención inmediata</p><h2 className="mt-1 text-sm font-semibold text-white">Urgencias operativas</h2></div><Link to="/inteligencia-operativa" className="text-xs font-semibold text-cyan-300">Análisis preventivo →</Link></div>
        {!isConnected ? <p className="px-4 py-5 text-xs text-slate-400">{dataStatus === "loading" ? "Cargando urgencias…" : "Las urgencias no están disponibles hasta conectar con el servidor."}</p> : urgentItems.length ? <div className="grid gap-2 p-3 sm:grid-cols-2 xl:grid-cols-4">{urgentItems.map((item) => <Link key={item.key} to={item.to} className="border border-white/10 bg-slate-950/30 p-3 hover:bg-white/5"><p className="text-xs font-bold text-rose-200">{item.label}</p><p className="mt-1 text-[10px] text-slate-400">{item.detail}</p></Link>)}</div> : <p className="px-4 py-5 text-xs text-slate-400">No hay elementos de alta prioridad con los registros actuales.</p>}
      </section>

      <div className={`grid gap-4 ${workspace.showWorkQueue ? "xl:grid-cols-[minmax(0,1.65fr)_minmax(290px,0.85fr)]" : ""}`}>
        {workspace.showWorkQueue && <section className="dashboard-panel min-w-0 p-4 sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-xs uppercase tracking-[0.16em] text-blue-300">Seguimiento</p><h2 className="mt-1 text-lg font-semibold text-white">Órdenes de trabajo</h2><p className="mt-1 text-xs text-slate-400">Consulta prioridades, responsables y fechas de atención.</p></div>
            <div className="flex flex-wrap gap-3">
              <Link to="/campo" className="text-xs font-semibold text-cyan-300">Abrir bandeja unificada ↗</Link>
              <Link to="/ordenes" className="text-xs font-semibold text-cyan-300">Tablero de órdenes ↗</Link>
            </div>
          </div>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {filters.map((filter) => <button key={filter} aria-pressed={activeFilter === filter} onClick={() => setActiveFilter(filter)} className={`min-h-10 rounded-full border px-4 py-2 text-xs font-medium transition ${activeFilter === filter ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200" : "border-white/10 bg-slate-950/20 text-slate-300 hover:text-white"}`}>{filter === "Todo" && <span className="mr-1.5 text-emerald-400">●</span>}{filter}</button>)}
            <Link to="/revisiones/nueva" className="ml-auto rounded-full bg-blue-600 px-4 py-2 text-[11px] font-semibold text-white shadow-lg shadow-blue-600/25 hover:bg-blue-500">Nueva revisión</Link>
          </div>
          <div className="space-y-3">
            {!isConnected ? <div className="rounded-xl border border-dashed border-white/15 px-4 py-9 text-center text-sm text-slate-400">{dataStatus === "loading" ? "Cargando órdenes desde PostgreSQL…" : "Inicia sesión y conecta el servidor para consultar órdenes."}</div> : displayedOrders.map((order, index) => <article key={order.id} className={`dashboard-task p-4 sm:p-5 ${index === 0 ? "dashboard-task-featured" : ""}`}>
              <div className="flex flex-wrap items-start gap-3">
                <span className={`mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full border ${order.estado === "Finalizada" ? "border-emerald-400 bg-emerald-400 text-slate-950" : "border-slate-500 text-transparent"}`}>✓</span>
                <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-cyan-200">{order.id}</span><span className={`rounded-full px-2 py-0.5 text-[10px] ${order.prioridad === "Critica" ? "bg-red-400/15 text-red-200" : order.prioridad === "Alta" ? "bg-orange-400/15 text-orange-200" : "bg-white/10 text-slate-300"}`}>{order.prioridad}</span></div><h3 className="mt-1 text-sm font-semibold text-white">{order.titulo}</h3><p className="mt-1 text-xs text-slate-400">{order.activo} · {order.terminal} · {order.responsable}</p><div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] text-slate-400"><span>◷ Vence {order.vencimiento}</span><span className="rounded-full border border-white/10 px-2 py-1">{order.estado}</span><Link to="/ordenes" className="ml-auto font-semibold text-cyan-300">Abrir tarea →</Link></div></div>
              </div>
            </article>)}
            {isConnected && !visibleOrders.length && <div className="rounded-xl border border-dashed border-white/15 px-4 py-9 text-center text-sm text-slate-400">No hay tareas en este filtro.</div>}
          </div>
          {visibleOrders.length > displayedOrders.length && <p className="mt-3 text-center text-xs text-slate-400">Mostrando {displayedOrders.length} de {visibleOrders.length}. Abre la bandeja para revisar el resto.</p>}
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4"><span className="mr-auto text-xs text-slate-400">Atajos técnicos</span><Link to="/asistente-tecnico" className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/5">Diagnóstico experto</Link><Link to="/incidencias?new=1" className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/5">Abrir incidencia</Link><Link to="/movimientos" className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/5">Registrar movimiento</Link></div>
        </section>}

        <div className={`grid content-start gap-4 ${workspace.showWorkQueue ? "" : "sm:grid-cols-2"}`}>
          <section className="dashboard-panel overflow-hidden p-5"><div className="flex items-center justify-between"><div><p className="text-xs uppercase tracking-wider text-blue-200">Nota del día</p><p className="mt-1 text-[10px] text-slate-500">{new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "short", year: "numeric" }).format(new Date())}</p></div><span className="grid h-9 w-9 place-items-center rounded-full bg-blue-500/15 text-cyan-200">✎</span></div><h2 className="mt-5 text-base font-semibold">Seguimiento de inventario</h2><p className="mt-2 text-xs leading-5 text-slate-400">{disk ? `${disk.clave} · ${disk.terminal}. SMART ${disk.smart}, ${disk.temperaturaC} °C y próxima revisión ${disk.proximaRevision}.` : isConnected ? "No hay discos registrados todavía." : "Conecta con el servidor para consultar el inventario."}</p><Link to={disk ? `/discos?disk=${disk.id}` : "/discos?new=1"} className="mt-4 inline-flex items-center gap-2 rounded-full border border-blue-300/20 bg-blue-500/10 px-3 py-2 text-[11px] font-semibold text-blue-200">{disk ? "Abrir ficha" : "Registrar activo"} <span>↗</span></Link></section>

          <section className="dashboard-panel p-5"><div className="flex items-center justify-between"><div><p className="text-xs uppercase tracking-wider text-blue-200">Activo seleccionado</p><h2 className="mt-1 text-base font-semibold">Ficha del activo</h2></div><Link to="/activos" className="text-xs text-slate-400">Ver activos ↗</Link></div>{disk ? <div className="mt-4 flex items-center gap-3 rounded-xl border border-white/10 bg-slate-950/30 p-3"><QRCodeSVG value={createDiskCaptureQrUrl(disk.id)} size={54} bgColor="transparent" fgColor="#dbeafe" /><div className="min-w-0"><p className="truncate text-xs font-semibold text-slate-100">{disk.clave}</p><p className="mt-1 text-[10px] text-slate-500">{disk.marca} {disk.modelo} · {disk.capacidadGb} GB</p><p className="mt-1 text-[10px] text-slate-500">{disk.terminal} · {disk.rack}</p></div></div> : <p className="mt-4 rounded-xl border border-dashed border-white/10 p-5 text-center text-xs text-slate-500">{isConnected ? "No hay discos registrados." : "Inventario disponible al conectar con el servidor."}</p>}<Link to="/revisiones/nueva" className="mt-3 block text-right text-[11px] font-semibold text-cyan-300">Adjuntar evidencia de revisión →</Link></section>

          <section className="dashboard-panel p-5"><div className="flex items-center justify-between"><div><p className="text-xs uppercase tracking-wider text-blue-200">Recordatorios</p><h2 className="mt-1 text-base font-semibold">Próximos 7 días</h2></div><Link to="/mantenimiento" className="text-[10px] font-semibold text-cyan-300">Agenda ↗</Link></div><div className="mt-4 space-y-3">{reminders.length ? reminders.map((reminder) => <Link key={reminder.id} to={reminder.to} className="flex items-start gap-3 border-b border-white/10 pb-3 last:border-0 last:pb-0"><span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${reminder.late ? "bg-rose-400" : "bg-amber-300"}`} /><span className="min-w-0 flex-1"><strong className="block text-xs text-slate-200">{reminder.title}</strong><span className="mt-1 block text-[10px] text-slate-500">{reminder.detail}</span></span><span className={`shrink-0 text-[9px] font-semibold ${reminder.late ? "text-rose-300" : "text-amber-200"}`}>{reminder.late ? "Vencido" : "Próximo"}</span></Link>) : <p className="rounded-lg border border-dashed border-white/10 p-4 text-center text-xs text-slate-500">No hay mantenimientos próximos.</p>}</div></section>

          <section className="dashboard-panel p-5"><div className="flex items-center justify-between"><div><p className="text-xs uppercase tracking-wider text-blue-200">Actividad</p><h2 className="mt-1 text-base font-semibold">Últimos eventos</h2></div><Link to="/auditoria" className="rounded-full border border-white/10 px-3 py-1.5 text-[10px] text-slate-300">Ver bitácora ↗</Link></div><div className="mt-4 space-y-3">{!isConnected ? <p className="text-xs text-slate-500">La actividad estará disponible al conectar.</p> : activity.length ? activity.slice(0, 3).map((event) => <div key={event.id} className="flex gap-3 border-b border-white/10 pb-3 last:border-0 last:pb-0"><span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-cyan-300 shadow-[0_0_10px_rgba(103,232,249,.6)]" /><div className="min-w-0"><p className="text-xs font-medium text-slate-200">{event.title}</p><p className="mt-1 line-clamp-2 text-[10px] leading-4 text-slate-500">{event.detail}</p><p className="mt-1 text-[9px] text-slate-600">{event.date}</p></div></div>) : <p className="text-xs text-slate-500">Aún no hay actividad registrada.</p>}</div></section>
        </div>
      </div>

      <section className="dashboard-panel mt-4 p-5"><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs uppercase tracking-wider text-blue-200">Actividad mensual</p><h2 className="mt-1 text-base font-semibold">Incidencias registradas</h2><p className="mt-1 text-[10px] text-slate-500">{isConnected ? "Conteo calculado con las incidencias del servidor." : "La gráfica se mostrará al conectar con el servidor."}</p></div><Link to="/reportes/ejecutivos" className="rounded-full border border-white/10 px-3 py-2 text-[10px] text-slate-300">Ver reporte →</Link></div><div className="mt-5 flex h-24 items-end gap-2 sm:gap-4">{monthlyIncidents.map((month) => <div key={`${month.month}-${month.count}`} className="flex h-full flex-1 flex-col items-center justify-end gap-1"><div className={`w-full max-w-12 rounded-t-md ${month.count ? "bg-gradient-to-t from-blue-700 to-cyan-300 shadow-[0_0_18px_rgba(59,130,246,.25)]" : "bg-white/10"}`} style={{ height: `${Math.max(8, month.count / Math.max(1, tallestBar) * 76)}%` }} /><span className="text-[9px] text-slate-500">{month.month}</span></div>)}</div></section>
    </div>
  );
}

function DashboardKpi({ label, value, detail, tone }: { label: string; value: string; detail: string; tone: "blue" | "red" | "amber" | "violet" }) {
  const colors = { blue: "bg-emerald-500/15 text-emerald-200", red: "bg-red-500/15 text-red-200", amber: "bg-amber-500/15 text-amber-200", violet: "bg-violet-500/15 text-violet-200" };
  return <article className="dashboard-panel dashboard-kpi p-4"><span className={`inline-grid h-9 w-9 place-items-center rounded-xl text-sm font-bold ${colors[tone]}`} aria-hidden="true">{tone === "blue" ? "▦" : tone === "red" ? "!" : tone === "amber" ? "◷" : "☷"}</span><p className="mt-4 text-xs font-bold uppercase tracking-[0.12em] text-slate-300">{label}</p><p className="mt-1 text-2xl font-bold text-white">{value}</p><p className="mt-1 text-xs leading-5 text-slate-400">{detail}</p></article>;
}

export default DashboardPage;
