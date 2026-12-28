import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { roleRoutes } from "../../config/roleAccess";
import { getOfflineDiskCaptures, type OfflineDiskCapture } from "../../utils/offlineDiskCaptures";
import { getOfflineDiskDrafts, type OfflineDiskDraft } from "../../utils/offlineDiskDrafts";
import { getOfflineInterventionDrafts, type OfflineInterventionDraft } from "../../utils/offlineInterventionDrafts";

interface QueueSnapshot {
  captures: OfflineDiskCapture[];
  diskDrafts: OfflineDiskDraft[];
  interventions: OfflineInterventionDraft[];
  errors: string[];
}

interface PwaInstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

function OfflineSyncPage() {
  const { user } = useAuth();
  const username = user?.username;
  const [snapshot, setSnapshot] = useState<QueueSnapshot>({
    captures: [],
    diskDrafts: [],
    interventions: [],
    errors: [],
  });
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState<PwaInstallPrompt | null>(null);
  const [installMessage, setInstallMessage] = useState("");
  const [installError, setInstallError] = useState("");
  const roleRoutesForUser = user?.rol ? roleRoutes[user.rol] : undefined;

  useEffect(() => {
    const handleInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as PwaInstallPrompt);
    };
    const handleInstalled = () => {
      setInstallPrompt(null);
      setInstallMessage("La aplicación quedó instalada en este dispositivo.");
    };
    window.addEventListener("beforeinstallprompt", handleInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  useEffect(() => {
    const refresh = () => setSnapshot(readQueues(username));
    refresh();
    const updateConnection = () => setOnline(navigator.onLine);
    window.addEventListener("storage", refresh);
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
    };
  }, [username]);

  const total = snapshot.captures.length + snapshot.diskDrafts.length + snapshot.interventions.length;
  const canOpen = (path: string) => user?.rol === "Administrador" || roleRoutesForUser?.has(path) === true;

  async function installApplication() {
    if (!installPrompt) return;
    setInstallError("");
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      setInstallMessage(choice.outcome === "accepted"
        ? "Se inició la instalación de la aplicación."
        : "Puedes instalarla después desde las opciones del navegador.");
    } catch (error: unknown) {
      setInstallError(error instanceof Error ? error.message : "No se pudo iniciar la instalación.");
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Operación confiable</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-950">Sincronización offline</h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-600">Consulta únicamente las capturas y borradores guardados en este dispositivo para tu cuenta. Los elementos con conflicto requieren revisión en su módulo de origen.</p>
          <p className="mt-2 max-w-3xl text-xs text-slate-500">En dispositivos compatibles, el shell estático puede abrirse sin conexión; los datos del servidor y la sincronización requieren internet. Las respuestas API autenticadas no se guardan en la caché offline.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {installPrompt && <button type="button" className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800" onClick={() => void installApplication()}>Instalar en este dispositivo</button>}
          <button type="button" className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50" onClick={() => setSnapshot(readQueues(username))}>Actualizar colas</button>
        </div>
      </header>

      {installMessage && <p role="status" className="border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{installMessage}</p>}
      {installError && <p role="alert" className="border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-800">{installError}</p>}
      <section className="grid gap-3 sm:grid-cols-3" aria-label="Estado de sincronización">
        <Metric label="Conectividad" value={online ? "Con conexión" : "Sin conexión"} tone={online ? "text-emerald-800" : "text-amber-800"} />
        <Metric label="Elementos locales" value={String(total)} />
        <Metric label="Revisión manual" value={String(snapshot.diskDrafts.filter((draft) => draft.status === "conflict").length + snapshot.interventions.filter((draft) => draft.status === "conflict").length)} tone="text-amber-800" />
      </section>

      {!online && <p role="status" className="border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-950">Sin conexión: los registros permanecen en este dispositivo y no se han enviado al servidor.</p>}
      {online && total > 0 && <p role="status" className="border-l-4 border-blue-500 bg-blue-50 px-4 py-3 text-sm text-blue-950">Hay elementos locales pendientes. Abre el módulo de origen para reintentar su sincronización o atender conflictos.</p>}
      {snapshot.errors.map((message) => <p key={message} role="alert" className="border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm text-red-900">{message}</p>)}

      <section className="space-y-4">
        <QueueSection
          title="Capturas QR"
          count={snapshot.captures.length}
          description="Identificadores capturados sin conexión."
          empty="No hay capturas QR pendientes."
          action={canOpen("/captura-rapida") ? <Link className="text-sm font-semibold text-blue-800 underline" to="/captura-rapida">Abrir lector y registro</Link> : undefined}
        >
          {snapshot.captures.map((capture) => <QueueRow key={capture.id} title={capture.identificador} detail={`${capture.tipoIdentificador} · ${formatDate(capture.fechaCaptura)}`} status="Pendiente de revisión" />)}
        </QueueSection>

        <QueueSection
          title="Registros de discos"
          count={snapshot.diskDrafts.length}
          description="Formularios de registro guardados localmente."
          empty="No hay registros de discos pendientes."
          action={canOpen("/captura-rapida") ? <Link className="text-sm font-semibold text-blue-800 underline" to="/captura-rapida">Abrir registro rápido</Link> : undefined}
        >
          {snapshot.diskDrafts.map((draft) => <QueueRow
            key={draft.id}
            title={`${draft.request.identificador} · ${draft.request.marca} ${draft.request.modelo}`}
            detail={`${draft.request.terminal} · ${formatDate(draft.createdAt)}${draft.message ? ` · ${draft.message}` : ""}`}
            status={draft.status === "conflict" ? "Revisión manual requerida" : "Pendiente de sincronizar"}
            warning={draft.status === "conflict"}
          />)}
        </QueueSection>

        <QueueSection
          title="Intervenciones"
          count={snapshot.interventions.length}
          description="Intervenciones preparadas mientras el dispositivo estaba sin conexión."
          empty="No hay intervenciones pendientes."
          action={canOpen("/intervenciones") ? <Link className="text-sm font-semibold text-blue-800 underline" to="/intervenciones">Abrir intervenciones</Link> : undefined}
        >
          {snapshot.interventions.map((draft) => <QueueRow
            key={draft.id}
            title={`${draft.request.actividad} · Unidad ${draft.request.unidadId}`}
            detail={`${draft.request.motivo} · ${formatDate(draft.queuedAt)}${draft.message ? ` · ${draft.message}` : ""}`}
            status={draft.status === "conflict" ? "Revisión manual requerida" : "Pendiente de sincronizar"}
            warning={draft.status === "conflict"}
          />)}
        </QueueSection>
      </section>
    </div>
  );
}

function readQueues(username?: string): QueueSnapshot {
  if (!username) {
    return { captures: [], diskDrafts: [], interventions: [], errors: ["No se pudo identificar la cuenta para consultar sus colas locales."] };
  }
  const result: QueueSnapshot = { captures: [], diskDrafts: [], interventions: [], errors: [] };
  try {
    result.captures = getOfflineDiskCaptures(undefined, username);
  } catch (error: unknown) {
    result.errors.push(error instanceof Error ? error.message : "No se pudo leer la cola de capturas QR.");
  }
  try {
    result.diskDrafts = getOfflineDiskDrafts(undefined, username);
  } catch (error: unknown) {
    result.errors.push(error instanceof Error ? error.message : "No se pudo leer la cola de discos.");
  }
  try {
    result.interventions = getOfflineInterventionDrafts(undefined, username);
  } catch (error: unknown) {
    result.errors.push(error instanceof Error ? error.message : "No se pudo leer la cola de intervenciones.");
  }
  return result;
}

function QueueSection({ title, count, description, empty, action, children }: {
  title: string;
  count: number;
  description: string;
  empty: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="border-y border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <div>
          <h2 className="font-bold text-slate-900">{title} <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{count}</span></h2>
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>
        {action}
      </div>
      {count ? <div className="divide-y divide-slate-100">{children}</div> : <p className="px-4 py-5 text-sm text-slate-500">{empty}</p>}
    </section>
  );
}

function QueueRow({ title, detail, status, warning = false }: { title: string; detail: string; status: string; warning?: boolean }) {
  return (
    <article className="flex flex-wrap items-start justify-between gap-2 px-4 py-3">
      <div className="min-w-0">
        <h3 className="break-words text-sm font-semibold text-slate-900">{title}</h3>
        <p className="mt-1 break-words text-xs text-slate-600">{detail}</p>
      </div>
      <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${warning ? "bg-amber-100 text-amber-900" : "bg-blue-50 text-blue-800"}`}>{status}</span>
    </article>
  );
}

function Metric({ label, value, tone = "text-slate-950" }: { label: string; value: string; tone?: string }) {
  return <article className="border-y border-slate-200 bg-white p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className={`mt-2 text-xl font-black ${tone}`}>{value}</p></article>;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Fecha no válida" : date.toLocaleString("es-MX");
}

export default OfflineSyncPage;
