import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { daySinceReview, REVIEW_REMINDER_AFTER_DAYS, wasReviewAttendedAfter } from "../../utils/reviewReminder";
import { useOperations } from "../../context/OperationsContext";
import { useAuth } from "../../context/AuthContext";
import { fetchMentionNotifications, fetchOperationalNotifications, fetchQrReviewAttentions, fetchRefacciones, fetchSlaEscalations, markMentionNotificationRead, markOperationalNotificationRead, type MentionNotification, type OperationalNotification, type QrReviewAttention, type RefaccionRecord, type SlaEscalation } from "../../services/api";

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
type NotificationPreferences = { salud: boolean; revisiones: boolean; garantias: boolean; incidencias: boolean; ordenes: boolean; sla: boolean; refacciones: boolean };
type NotificationView = "all" | "unread" | "mentions";
const defaultPreferences: NotificationPreferences = { salud: true, revisiones: true, garantias: true, incidencias: true, ordenes: true, sla: true, refacciones: true };

function storageKey(base: string, username: string): string {
  return `${base}:${encodeURIComponent(username)}`;
}

function readPreferences(username: string): NotificationPreferences {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey(preferencesStorageKey, username)) ?? "null");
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

function readIds(username: string): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey(readStorageKey, username)) ?? "[]");
    return Array.isArray(parsed) && parsed.every((item) => typeof item === "string") ? parsed : [];
  } catch {
    return [];
  }

}



function NotificationCenter() {
  const { data } = useOperations();
  const { user } = useAuth();
  const storageOwner = user?.username || "anonymous";
  const [isOpen, setIsOpen] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [notificationView, setNotificationView] = useState<NotificationView>("all");
  const [loadedStorageOwner, setLoadedStorageOwner] = useState(storageOwner);
  const [preferences, setPreferences] = useState<NotificationPreferences>(() => readPreferences(storageOwner));
  const [readIdsState, setReadIdsState] = useState<string[]>(() => readIds(storageOwner));
  const [mentionNotifications, setMentionNotifications] = useState<MentionNotification[]>([]);
  const [mentionError, setMentionError] = useState("");
  const [operationalNotifications, setOperationalNotifications] = useState<OperationalNotification[]>([]);
  const [operationalError, setOperationalError] = useState("");
  const [markReadError, setMarkReadError] = useState("");
  const [toastNotification, setToastNotification] = useState<OperationalNotification | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [qrAttentions, setQrAttentions] = useState<QrReviewAttention[]>([]);
  const [qrAttentionError, setQrAttentionError] = useState("");
  const [qrAttentionLoading, setQrAttentionLoading] = useState(true);
  const [slaEscalations, setSlaEscalations] = useState<SlaEscalation[]>([]);
  const [slaError, setSlaError] = useState("");
  const [lowStockParts, setLowStockParts] = useState<RefaccionRecord[]>([]);
  const [partsError, setPartsError] = useState("");
  const canViewSla = user?.rol === "Administrador" || user?.rol === "Supervisor";
  const canViewParts = ["Administrador", "Coordinador", "Supervisor", "Tecnico", "Jefe"].includes(user?.rol ?? "");
  const today = now.toISOString().slice(0, 10);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const notices = useMemo<Notice[]>(() => {
    const inSevenDays = new Date(now.getTime() + 7 * 86_400_000).toISOString().slice(0, 10);
    const diskNotices = data.discos.flatMap((disk) => {
      const items: Notice[] = [];
      const elapsedDays = daySinceReview(disk.ultimaRevision, now);
      const lastAttention = qrAttentions.find((attention) => String(attention.discoId) === disk.id);
      const attendedAfterReview = Boolean(
        lastAttention && wasReviewAttendedAfter(disk.ultimaRevision, lastAttention.fechaAtencion),
      );
      if (
        !qrAttentionLoading &&
        elapsedDays !== null &&
        elapsedDays >= REVIEW_REMINDER_AFTER_DAYS &&
        !attendedAfterReview &&
        disk.estado !== "Retirado" &&
        disk.estado !== "Destruido"
      ) {
        items.push({
          id: `review-elapsed:${disk.id}:${disk.ultimaRevision}`,
          category: "revisiones",
          title: `Revisión pendiente · ${disk.clave}`,
          detail: `Han pasado ${elapsedDays} días desde la última revisión (${disk.ultimaRevision}).`,
          date: today,
          severity: "warning",
          to: `/revisiones/nueva?disk=${encodeURIComponent(disk.id)}`,
        });
      }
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
    const slaNotices = canViewSla ? slaEscalations.map((escalation) => ({ id: `sla:${escalation.id}`, category: "sla" as const, title: `Escalamiento SLA · ${escalation.entidadTipo === "INCIDENCIA" ? "incidencia" : "orden"} ${escalation.entidadId}`, detail: `${escalation.fase === "RESPUESTA" ? "Sin primera respuesta" : "Sin resolver"} · ${escalation.responsable} · ${escalation.terminal}.`, date: escalation.fechaEscalamiento.slice(0, 10), severity: "critical" as const, to: "/sla" })) : [];
    const stockNotices = lowStockParts.filter((part) => part.estadoStock !== "NORMAL").map((part) => ({
      id: `stock:${part.id}:${part.estadoStock}`,
      category: "refacciones" as const,
      title: `${part.estadoStock === "SIN_STOCK" ? "Sin existencias" : "Reabastecimiento requerido"} · ${part.nombre}`,
      detail: `${part.codigo} · ${part.terminal} · Disponible: ${part.stockDisponible}; sugerido: ${part.cantidadSugeridaReposicion}.`,
      date: today,
      severity: part.estadoStock === "SIN_STOCK" ? "critical" as const : "warning" as const,
      to: "/refacciones",
    }));
    return [...diskNotices, ...incidentNotices, ...workNotices, ...slaNotices, ...stockNotices].filter((notice) => preferences[notice.category]).sort((first, second) => second.date.localeCompare(first.date));
  }, [canViewSla, data, lowStockParts, now, preferences, qrAttentionLoading, qrAttentions, slaEscalations, today]);
  const unreadCount = notices.filter((notice) => !readIdsState.includes(notice.id)).length
    + mentionNotifications.filter((notice) => !notice.leida).length
    + operationalNotifications.filter((notice) => !notice.leida).length;
  const visibleMentions = notificationView === "unread"
    ? mentionNotifications.filter((notice) => !notice.leida)
    : mentionNotifications;
  const visibleOperationalNotifications = notificationView === "mentions"
    ? []
    : notificationView === "unread"
      ? operationalNotifications.filter((notice) => !notice.leida)
      : operationalNotifications;
  const visibleNotices = notificationView === "mentions"
    ? []
    : notificationView === "unread"
      ? notices.filter((notice) => !readIdsState.includes(notice.id))
      : notices;

  useEffect(() => {
    let active = true;
    async function refreshMentions() {
      try {
        const loaded = await fetchMentionNotifications();
        if (active) {
          setMentionNotifications(loaded);
          setMentionError("");
        }
      } catch (loadError) {
        if (active) setMentionError(loadError instanceof Error ? loadError.message : "No se pudieron cargar las menciones.");
      }
    }
    void refreshMentions();
    const timer = window.setInterval(() => { void refreshMentions(); }, 30_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    let active = true;
    let initialized = false;
    let previousIds = new Set<number>();
    async function refreshOperationalNotifications() {
      try {
        const loaded = await fetchOperationalNotifications();
        if (!active) return;
        const incoming = loaded.find((notification) => !notification.leida && !previousIds.has(notification.id));
        if (initialized && incoming) setToastNotification(incoming);
        previousIds = new Set(loaded.map((notification) => notification.id));
        initialized = true;
        setOperationalNotifications(loaded);
        setOperationalError("");
      } catch (loadError) {
        if (active) setOperationalError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los avisos operativos.");
      }
    }
    void refreshOperationalNotifications();
    const timer = window.setInterval(() => { void refreshOperationalNotifications(); }, 30_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [user?.username]);

  useEffect(() => {
    let active = true;
    async function refreshSlaEscalations() {
      if (!canViewSla) {
        setSlaEscalations([]);
        setSlaError("");
        return;
      }
      try {
        const loaded = await fetchSlaEscalations(100);
        if (active) {
          setSlaEscalations(loaded);
          setSlaError("");
        }
      } catch (loadError: unknown) {
        if (active) setSlaError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los escalamientos SLA.");
      }
    }
    void refreshSlaEscalations();
    const timer = window.setInterval(() => { void refreshSlaEscalations(); }, 30_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [canViewSla]);

  useEffect(() => {
    let active = true;
    async function refreshLowStockParts() {
      if (!canViewParts) {
        setLowStockParts([]);
        setPartsError("");
        return;
      }
      try {
        const parts = await fetchRefacciones();
        if (active) {
          setLowStockParts(parts);
          setPartsError("");
        }
      } catch (loadError: unknown) {
        if (active) setPartsError(loadError instanceof Error ? loadError.message : "No se pudo consultar el inventario de refacciones.");
      }
    }
    void refreshLowStockParts();
    const timer = window.setInterval(() => { void refreshLowStockParts(); }, 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [canViewParts, user?.username]);

  useEffect(() => {
    if (loadedStorageOwner === storageOwner) return;
    setLoadedStorageOwner(storageOwner);
    setPreferences(readPreferences(storageOwner));
    setReadIdsState(readIds(storageOwner));
  }, [loadedStorageOwner, storageOwner]);

  useEffect(() => {
    let active = true;
    async function refreshQrAttentions() {
      try {
        const loaded = await fetchQrReviewAttentions();
        if (active) {
          setQrAttentions(loaded);
          setQrAttentionError("");
        }
      } catch (loadError) {
        if (active) setQrAttentionError(loadError instanceof Error ? loadError.message : "No se pudieron cargar las atenciones de revisión.");
      } finally {
        if (active) setQrAttentionLoading(false);
      }
    }

    void refreshQrAttentions();
    window.addEventListener("gho:qr-review-attention-updated", refreshQrAttentions);
    const timer = window.setInterval(() => { void refreshQrAttentions(); }, 30_000);
    return () => {
      active = false;
      window.removeEventListener("gho:qr-review-attention-updated", refreshQrAttentions);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (loadedStorageOwner === storageOwner) {
      localStorage.setItem(storageKey(readStorageKey, storageOwner), JSON.stringify(readIdsState));
    }
  }, [loadedStorageOwner, readIdsState, storageOwner]);

  useEffect(() => {
    if (loadedStorageOwner === storageOwner) {
      localStorage.setItem(storageKey(preferencesStorageKey, storageOwner), JSON.stringify(preferences));
    }
  }, [loadedStorageOwner, preferences, storageOwner]);

  function markRead(id: string) {
    setReadIdsState((current) => current.includes(id) ? current : [...current, id]);
  }

  async function markAllRead() {
    setReadIdsState((current) => Array.from(new Set([...current, ...notices.map((notice) => notice.id)])));
    try {
      await Promise.all([
        ...mentionNotifications.filter((notice) => !notice.leida).map((notice) => markMentionNotificationRead(notice.id)),
        ...operationalNotifications.filter((notice) => !notice.leida).map((notice) => markOperationalNotificationRead(notice.id)),
      ]);
      setMentionNotifications((current) => current.map((notice) => ({ ...notice, leida: true })));
      setOperationalNotifications((current) => current.map((notice) => ({ ...notice, leida: true })));
      setMentionError("");
      setOperationalError("");
      setMarkReadError("");
    } catch (markError) {
      setMarkReadError(markError instanceof Error ? markError.message : "No se pudieron marcar las notificaciones como leídas.");
    }
  }

  async function markMentionRead(id: number) {
    try {
      await markMentionNotificationRead(id);
      setMentionNotifications((current) => current.map((notice) => notice.id === id ? { ...notice, leida: true } : notice));
    } catch (markError) {
      setMentionError(markError instanceof Error ? markError.message : "No se pudo marcar la mención como leída.");
    }
  }

  async function markOperationalRead(id: number) {
    try {
      await markOperationalNotificationRead(id);
      setOperationalNotifications((current) => current.map((notice) => notice.id === id ? { ...notice, leida: true } : notice));
      setOperationalError("");
    } catch (markError) {
      setOperationalError(markError instanceof Error ? markError.message : "No se pudo marcar el aviso operativo como leído.");
    }
  }

  function operationalTarget(notification: OperationalNotification) {
    return user?.rol === "Jefe" ? `/discos?disk=${encodeURIComponent(String(notification.discoId))}` : "/";
  }

  function mentionTarget(notification: MentionNotification) {
    const id = encodeURIComponent(notification.idRegistro);
    if (notification.tipo === "DISCO") return `/discos?disk=${id}`;
    if (notification.tipo === "SOLICITUD") return `/solicitudes?solicitud=${id}`;
    if (notification.tipo === "INCIDENCIA") return "/incidencias";
    if (notification.tipo === "ORDEN_TRABAJO") return "/ordenes";
    if (notification.tipo === "REEMPLAZO") return "/reemplazos";
    if (notification.tipo === "REVISION") return "/revisiones";
    if (notification.tipo === "RECEPCION") return "/recepciones-discos";
    if (notification.tipo === "MOVIMIENTO") return "/movimientos";
    return "/";
  }

  return <div className="relative">
    {toastNotification && <div className="notification-toast fixed right-4 top-[86px] z-[60] w-[min(23rem,calc(100vw-2rem))] rounded-2xl border p-4 shadow-xl" role="status" aria-live="polite" aria-atomic="true">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-500/15 text-emerald-300" aria-hidden="true">✓</span>
        <div className="min-w-0 flex-1">
          <strong className="block text-sm">Nuevo disco registrado</strong>
          <p className="mt-1 text-xs">{toastNotification.clave} · {toastNotification.terminal}</p>
          <p className="mt-0.5 text-[11px] opacity-75">Registrado por {toastNotification.autor}</p>
          <Link to={operationalTarget(toastNotification)} onClick={() => { void markOperationalRead(toastNotification.id); setToastNotification(null); }} className="mt-3 inline-flex text-xs font-bold underline underline-offset-2">Ver aviso</Link>
        </div>
        <button type="button" className="rounded-lg px-2 py-1 text-xs" aria-label="Cerrar aviso de disco registrado" onClick={() => setToastNotification(null)}>×</button>
      </div>
    </div>}
    <button type="button" className="relative grid h-10 w-10 place-items-center rounded-full border border-stone-900/10 bg-white/75 text-stone-700 transition hover:border-orange-300 hover:bg-orange-50" aria-label={`Notificaciones, ${unreadCount} sin leer`} aria-expanded={isOpen} onClick={() => setIsOpen((open) => !open)}>
      <span aria-hidden="true">♧</span>{unreadCount > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">{unreadCount > 9 ? "9+" : unreadCount}</span>}
    </button>
    {isOpen && <>
      <button type="button" className="fixed inset-0 z-30 cursor-default" aria-label="Cerrar notificaciones" onClick={() => setIsOpen(false)} />
      <section className="notification-popover dashboard-panel absolute right-0 top-12 z-40 w-[min(24rem,calc(100vw-2rem))] overflow-hidden text-slate-100" aria-label="Centro de notificaciones">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3"><div><h2 className="text-sm font-bold">Centro de notificaciones</h2><p className="mt-0.5 text-[10px] text-slate-400">Avisos del sistema y menciones recibidas</p></div><div className="flex gap-3"><button type="button" aria-expanded={showPreferences} className="text-[10px] font-semibold text-cyan-200" onClick={() => setShowPreferences((shown) => !shown)}>Preferencias</button><button type="button" className="text-[10px] font-semibold text-cyan-200 disabled:text-slate-600" disabled={!unreadCount} onClick={() => void markAllRead()}>Marcar leídas</button></div></div>
        <div className="flex gap-1 border-b border-white/10 px-3 py-2" role="tablist" aria-label="Filtro de notificaciones">
          {([
            ["all", "Todas"],
            ["unread", "Sin leer"],
            ["mentions", "Menciones"],
          ] as const).map(([value, label]) => <button
            key={value}
            type="button"
            role="tab"
            aria-selected={notificationView === value}
            onClick={() => setNotificationView(value)}
            className={`rounded-lg px-3 py-1.5 text-[10px] font-bold transition ${notificationView === value ? "bg-pink-300/90 text-slate-950" : "text-slate-400 hover:bg-white/[0.05] hover:text-white"}`}
          >{label}</button>)}
        </div>
        {showPreferences && <fieldset className="grid grid-cols-2 gap-2 border-b border-white/10 px-4 py-3 text-xs"><legend className="sr-only">Preferencias de notificaciones</legend>{([["salud", "Salud crítica"], ["revisiones", "Revisiones"], ["garantias", "Garantías"], ["incidencias", "Incidencias"], ["ordenes", "Órdenes"], ["sla", "Escalamientos SLA"], ["refacciones", "Stock de refacciones"]] as const).map(([key, label]) => <label key={key} className="flex items-center gap-2 text-slate-300"><input type="checkbox" checked={preferences[key]} onChange={(event) => setPreferences((current) => ({ ...current, [key]: event.target.checked }))} />{label}</label>)}</fieldset>}
        {mentionError && <p role="alert" className="border-b border-rose-300/20 px-4 py-2 text-xs text-rose-200">{mentionError}</p>}
        {operationalError && <p role="alert" className="border-b border-rose-300/20 px-4 py-2 text-xs text-rose-200">{operationalError}</p>}
        {markReadError && <p role="alert" className="border-b border-rose-300/20 px-4 py-2 text-xs text-rose-200">{markReadError}</p>}
        {qrAttentionError && <p role="alert" className="border-b border-rose-300/20 px-4 py-2 text-xs text-rose-200">No se pudo verificar si las revisiones fueron atendidas: {qrAttentionError}</p>}
        {partsError && <p role="alert" className="border-b border-rose-300/20 px-4 py-2 text-xs text-rose-200">No se pudo consultar el stock de refacciones: {partsError}</p>}
        {slaError && <p role="alert" className="border-b border-rose-300/20 px-4 py-2 text-xs text-rose-200">No se pudieron actualizar los escalamientos SLA: {slaError}</p>}
        <div className="max-h-[65vh] overflow-y-auto">
          {(notificationView === "all" || notificationView === "mentions" || notificationView === "unread") && visibleMentions.map((notice) => <Link key={`mention:${notice.id}`} to={mentionTarget(notice)} onClick={() => { void markMentionRead(notice.id); setIsOpen(false); }} className={`block border-b border-white/5 px-4 py-3 hover:bg-white/5 ${notice.leida ? "opacity-60" : ""}`}>
            <p className="text-xs font-semibold text-cyan-100">@mención de {notice.autor} · {notice.tipo}</p>
            <p className="mt-1 text-[11px] text-slate-300">{notice.resumen}</p>
            <time className="mt-1 block text-[10px] text-slate-500">{new Date(notice.fecha).toLocaleString("es-MX")}</time>
          </Link>)}
          {visibleOperationalNotifications.map((notice) => <Link key={`operational:${notice.id}`} to={operationalTarget(notice)} onClick={() => { void markOperationalRead(notice.id); setToastNotification(null); setIsOpen(false); }} className={`notification-item flex gap-3 border-b border-white/5 px-4 py-3 ${notice.leida ? "opacity-60" : ""}`}>
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-300" />
            <span className="min-w-0 flex-1"><strong className="block text-xs text-slate-100">Nuevo disco registrado · {notice.clave}</strong><span className="mt-1 block text-[10px] leading-4 text-slate-400">{notice.terminal} · Registrado por {notice.autor}</span><time className="mt-1 block text-[9px] text-slate-500">{new Date(notice.fecha).toLocaleString("es-MX")}</time></span>
            {!notice.leida && <span className="mt-1 text-[9px] font-bold uppercase text-emerald-200">Nuevo</span>}
          </Link>)}
          {visibleNotices.length ? visibleNotices.map((notice) => {
          const isRead = readIdsState.includes(notice.id);
          const dot = notice.severity === "critical" ? "bg-rose-400" : notice.severity === "warning" ? "bg-amber-300" : "bg-cyan-300";
          return <Link key={notice.id} to={notice.to} onClick={() => { markRead(notice.id); setIsOpen(false); }} className={`notification-item flex gap-3 border-b border-white/5 px-4 py-3 last:border-0 ${isRead ? "opacity-60" : ""}`}><span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dot}`} /><span className="min-w-0 flex-1"><strong className="block text-xs text-slate-100">{notice.title}</strong><span className="mt-1 block text-[10px] leading-4 text-slate-400">{notice.detail}</span><span className="mt-1 block text-[9px] text-slate-500">{notice.date}</span></span>{!isRead && <span className="mt-1 text-[9px] font-bold uppercase text-cyan-200">Nuevo</span>}</Link>;
          }) : !visibleMentions.length && !visibleOperationalNotifications.length && <div className="px-5 py-10 text-center"><span className="mx-auto grid h-9 w-9 place-items-center rounded-full bg-emerald-400/10 text-emerald-200">✓</span><p className="mt-3 text-sm font-semibold">{notificationView === "unread" ? "Sin pendientes" : "Todo tranquilo"}</p><p className="mt-1 text-xs text-slate-400">{notificationView === "unread" ? "No tienes avisos ni menciones sin leer." : "No hay avisos en esta categoría."}</p></div>}
        </div>
      </section>
    </>}
  </div>;
}


export default NotificationCenter;
