import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useOperations } from "../../context/OperationsContext";

interface Notice {
  id: string;
  category: keyof NotificationPreferences;
  title: string;
  detail: string;
  date: string;
  severity: "critical" | "warning" | "info";
  to: string;
}

const readStorageKey = "gho-read-notifications-v1";
const preferencesStorageKey = "gho-notification-preferences-v1";
type NotificationPreferences = { salud: boolean; revisiones: boolean; garantias: boolean; incidencias: boolean; ordenes: boolean };
const defaultPreferences: NotificationPreferences = { salud: true, revisiones: true, garantias: true, incidencias: true, ordenes: true };

function readPreferences(): NotificationPreferences {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(preferencesStorageKey) ?? "null");
    if (!stored || typeof stored !== "object") return defaultPreferences;
    return Object.fromEntries(Object.keys(defaultPreferences).map((key) => [
      key,
      typeof (stored as Record<string, unknown>)[key] === "boolean"
        ? (stored as Record<string, boolean>)[key]
        : defaultPreferences[key as keyof NotificationPreferences],
    ])) as NotificationPreferences;
  } catch {
    return defaultPreferences;
  }
}

function readIds(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(readStorageKey) ?? "[]");
    return Array.isArray(parsed) && parsed.every((item) => typeof item === "string") ? parsed : [];
  } catch {
    return [];
  }
}

function NotificationCenter() {
  const { data } = useOperations();
  const [isOpen, setIsOpen] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [preferences, setPreferences] = useState<NotificationPreferences>(readPreferences);
  const [readIdsState, setReadIdsState] = useState<string[]>(readIds);
  const today = new Date().toISOString().slice(0, 10);
  const notices = useMemo<Notice[]>(() => {
    const inSevenDays = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
    const diskNotices = data.discos.flatMap((disk) => {
      const items: Notice[] = [];
      if ((disk.smart === "Critico" || disk.sectoresDanados > 0) && disk.estado !== "Retirado" && disk.estado !== "Destruido") {
        items.push({ id: `smart:${disk.id}`, category: "salud", title: `Salud crítica · ${disk.clave}`, detail: `SMART ${disk.smart}; ${disk.sectoresDanados} sectores dañados.`, date: disk.ultimaRevision || today, severity: "critical", to: `/asistente-tecnico?disk=${encodeURIComponent(disk.id)}` });
      }
      if (disk.proximaRevision && disk.proximaRevision <= inSevenDays && disk.estado !== "Retirado" && disk.estado !== "Destruido") {
        const overdue = disk.proximaRevision < today;
        items.push({ id: `review:${disk.id}`, category: "revisiones", title: `${overdue ? "Revisión vencida" : "Revisión próxima"} · ${disk.clave}`, detail: `${overdue ? "Debió realizarse" : "Programada para"} ${disk.proximaRevision}.`, date: disk.proximaRevision, severity: overdue ? "critical" : "warning", to: `/revisiones/nueva?disk=${encodeURIComponent(disk.id)}` });
      }
      if (disk.fechaGarantia && disk.fechaGarantia >= today && disk.fechaGarantia <= inSevenDays && disk.estado !== "Retirado") {
        items.push({ id: `warranty:${disk.id}`, category: "garantias", title: `Garantía próxima · ${disk.clave}`, detail: `Vence el ${disk.fechaGarantia}.`, date: disk.fechaGarantia, severity: "warning", to: `/discos?disk=${encodeURIComponent(disk.id)}` });
      }
      return items;
    });
    const incidentNotices = data.incidencias.filter((incident) => incident.estado !== "Solucionado").map((incident) => ({ id: `incident:${incident.id}`, category: "incidencias" as const, title: `Incidencia ${incident.estado.toLocaleLowerCase("es-MX")} · ${incident.id}`, detail: `${incident.tipo} · Responsable: ${incident.responsable}.`, date: incident.fecha, severity: incident.tipo.toLocaleLowerCase("es-MX").includes("falla") ? "critical" as const : "warning" as const, to: "/incidencias" }));
    const workNotices = data.ordenesTrabajo.filter((order) => order.estado !== "Finalizada" && order.vencimiento && order.vencimiento <= inSevenDays).map((order) => ({ id: `order:${order.id}`, category: "ordenes" as const, title: `${order.vencimiento! < today ? "Orden vencida" : "Orden próxima"} · ${order.id}`, detail: `${order.titulo} · ${order.responsable}.`, date: order.vencimiento!, severity: order.prioridad === "Critica" || order.vencimiento! < today ? "critical" as const : "warning" as const, to: "/ordenes" }));
    return [...diskNotices, ...incidentNotices, ...workNotices].filter((notice) => preferences[notice.category]).sort((first, second) => second.date.localeCompare(first.date));
  }, [data, preferences, today]);
  const unreadCount = notices.filter((notice) => !readIdsState.includes(notice.id)).length;

  useEffect(() => {
    localStorage.setItem(readStorageKey, JSON.stringify(readIdsState));
  }, [readIdsState]);

  useEffect(() => {
    localStorage.setItem(preferencesStorageKey, JSON.stringify(preferences));
  }, [preferences]);

  function markRead(id: string) {
    setReadIdsState((current) => current.includes(id) ? current : [...current, id]);
  }

  function markAllRead() {
    setReadIdsState((current) => Array.from(new Set([...current, ...notices.map((notice) => notice.id)])));
  }

  return <div className="relative">
    <button type="button" className="relative grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-slate-900/50 text-slate-200 transition hover:bg-white/10" aria-label={`Notificaciones, ${unreadCount} sin leer`} aria-expanded={isOpen} onClick={() => setIsOpen((open) => !open)}>
      <span aria-hidden="true">♧</span>{unreadCount > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">{unreadCount > 9 ? "9+" : unreadCount}</span>}
    </button>
    {isOpen && <>
      <button type="button" className="fixed inset-0 z-30 cursor-default" aria-label="Cerrar notificaciones" onClick={() => setIsOpen(false)} />
      <section className="notification-popover dashboard-panel absolute right-0 top-12 z-40 w-[min(24rem,calc(100vw-2rem))] overflow-hidden text-slate-100" aria-label="Centro de notificaciones">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3"><div><h2 className="text-sm font-bold">Centro de notificaciones</h2><p className="mt-0.5 text-[10px] text-slate-400">Avisos locales según tus preferencias</p></div><div className="flex gap-3"><button type="button" aria-expanded={showPreferences} className="text-[10px] font-semibold text-cyan-200" onClick={() => setShowPreferences((shown) => !shown)}>Preferencias</button><button type="button" className="text-[10px] font-semibold text-cyan-200 disabled:text-slate-600" disabled={!unreadCount} onClick={markAllRead}>Marcar leídas</button></div></div>
        {showPreferences && <fieldset className="grid grid-cols-2 gap-2 border-b border-white/10 px-4 py-3 text-xs"><legend className="sr-only">Preferencias de notificaciones</legend>{([["salud", "Salud crítica"], ["revisiones", "Revisiones"], ["garantias", "Garantías"], ["incidencias", "Incidencias"], ["ordenes", "Órdenes"]] as const).map(([key, label]) => <label key={key} className="flex items-center gap-2 text-slate-300"><input type="checkbox" checked={preferences[key]} onChange={(event) => setPreferences((current) => ({ ...current, [key]: event.target.checked }))} />{label}</label>)}</fieldset>}
        <div className="max-h-[65vh] overflow-y-auto">{notices.length ? notices.map((notice) => {
          const isRead = readIdsState.includes(notice.id);
          const dot = notice.severity === "critical" ? "bg-rose-400" : notice.severity === "warning" ? "bg-amber-300" : "bg-cyan-300";
          return <Link key={notice.id} to={notice.to} onClick={() => { markRead(notice.id); setIsOpen(false); }} className={`notification-item flex gap-3 border-b border-white/5 px-4 py-3 last:border-0 ${isRead ? "opacity-60" : ""}`}><span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot}`} /><span className="min-w-0 flex-1"><strong className="block text-xs text-slate-100">{notice.title}</strong><span className="mt-1 block text-[10px] leading-4 text-slate-400">{notice.detail}</span><span className="mt-1 block text-[9px] text-slate-500">{notice.date}</span></span>{!isRead && <span className="mt-1 text-[9px] font-bold uppercase text-cyan-200">Nuevo</span>}</Link>;
        }) : <div className="px-5 py-10 text-center"><span className="mx-auto grid h-9 w-9 place-items-center rounded-full bg-emerald-400/10 text-emerald-200">✓</span><p className="mt-3 text-sm font-semibold">Todo tranquilo</p><p className="mt-1 text-xs text-slate-400">No hay avisos pendientes con los datos actuales.</p></div>}</div>
      </section>
    </>}
  </div>;
}

export default NotificationCenter;
