import { useCallback, useState, type FormEvent } from "react";
import { getDiskRisk, useOperations } from "../../context/OperationsContext";
import Button from "../../components/ui/Button";
import { fetchDisks, fetchIncidents, scheduleDiskReview } from "../../services/api";
import { useApiPolling } from "../../hooks/useApiPolling";

function ReviewSchedulePage() {
  const { data, setData } = useOperations();
  const [selectedDiskId, setSelectedDiskId] = useState("");
  const [scheduledDate, setScheduledDate] = useState("");
  const [responsible, setResponsible] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [terminalFilter, setTerminalFilter] = useState("Todas");
  const [riskFilter, setRiskFilter] = useState("Todos");
  const refreshSchedule = useCallback(async () => {
    const [discos, incidencias] = await Promise.all([fetchDisks(), fetchIncidents()]);
    setData((current) => ({ ...current, discos, incidencias }));
  }, [setData]);
  const { lastUpdatedAt, error: syncError, isRefreshing, retry } = useApiPolling(refreshSchedule);
  const today = new Date().toISOString().slice(0, 10);
  const disks = lastUpdatedAt ? data.discos.filter((disk) => disk.proximaRevision && disk.estado !== "Retirado" && disk.estado !== "Destruido") : [];
  const daysLate = (date: string) => Math.max(0, Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86_400_000));
  const riskFor = (disk: typeof disks[number]) => getDiskRisk(disk, data.incidencias.filter((incident) => incident.discoId === disk.id).length);
  const agenda = [...disks].sort((first, second) =>
    riskFor(second).score - riskFor(first).score
    || daysLate(second.proximaRevision) - daysLate(first.proximaRevision)
    || first.proximaRevision.localeCompare(second.proximaRevision)
    || first.terminal.localeCompare(second.terminal, "es-MX"));
  const terminals = [...new Set(agenda.map((disk) => disk.terminal || "Sin terminal"))].sort((first, second) => first.localeCompare(second, "es-MX"));
  const visibleAgenda = agenda.filter((disk) => (terminalFilter === "Todas" || (disk.terminal || "Sin terminal") === terminalFilter)
    && (riskFilter === "Todos" || riskFor(disk).label === riskFilter));
  const selectedDisk = agenda.find((disk) => disk.id === selectedDiskId);
  const overdueCount = agenda.filter((disk) => disk.proximaRevision < today).length;
  const nextWeek = new Date();
  nextWeek.setDate(nextWeek.getDate() + 7);
  const horizon = nextWeek.toISOString().slice(0, 10);
  const upcomingCount = agenda.filter((disk) => disk.proximaRevision >= today && disk.proximaRevision <= horizon).length;
  const calendarDays = (() => {
    const current = new Date();
    const year = current.getFullYear();
    const month = current.getMonth();
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
    const monthLength = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: 42 }, (_, index) => {
      const day = index - firstWeekday + 1;
      const date = day >= 1 && day <= monthLength ? `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}` : "";
      return { day: date ? day : "", date, count: date ? disks.filter((disk) => disk.proximaRevision === date).length : 0 };
    });
  })();

  function openReschedule(disk: typeof agenda[number]) {
    setSelectedDiskId(disk.id);
    setScheduledDate(disk.proximaRevision >= today ? disk.proximaRevision : today);
    setResponsible(disk.responsableRevision || "");
    setReason("");
    setActionError("");
  }

  async function saveSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedDisk || saving) return;
    setSaving(true);
    setActionError("");
    try {
      const saved = await scheduleDiskReview(selectedDisk.id, {
        proximaRevision: scheduledDate,
        responsable: responsible.trim(),
        motivo: reason.trim(),
      });
      setData((current) => ({ ...current, discos: current.discos.map((disk) => disk.id === saved.id ? saved : disk) }));
      setSelectedDiskId("");
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "No se pudo reprogramar la revisión.");
    } finally {
      setSaving(false);
    }
  }

  return <div className="mx-auto max-w-7xl">
    <header className="mb-6">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Gestión técnica · agenda de activos</p>
      <h1 className="mt-2 text-3xl font-bold text-slate-950">Planificador de revisiones</h1>
      <p className="mt-2 text-sm text-slate-500">Agenda basada en las fechas de revisión registradas. Solo se sugiere un intervalo cuando está configurado.</p>
      <p className="mt-1 text-xs text-slate-500">La criticidad es un indicador heurístico para priorizar; no representa una probabilidad de falla ni una política técnica aprobada.</p>
      <p className="mt-2 text-xs text-slate-500" aria-live="polite">{lastUpdatedAt ? `Sincronizado ${isRefreshing ? "· actualizando…" : `a las ${lastUpdatedAt.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}`}` : syncError ? "No se pudo cargar la agenda del servidor." : "Cargando agenda del servidor…"}</p>
    </header>
    {(syncError || actionError) && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-900"><span>{actionError || syncError}</span>{syncError && <button type="button" className="font-semibold underline" onClick={retry}>Reintentar</button>}</div>}
    <section className="mb-5 grid gap-3 sm:grid-cols-3" aria-label="Resumen de revisiones programadas">
      <ScheduleMetric label="Discos programados" value={lastUpdatedAt ? String(agenda.length) : "—"} />
      <ScheduleMetric label="Vencidas" value={lastUpdatedAt ? String(overdueCount) : "—"} />
      <ScheduleMetric label="Próximas en 7 días" value={lastUpdatedAt ? String(upcomingCount) : "—"} />
    </section>
    <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
      <section className="border-y border-slate-200 bg-white p-4">
        <div className="border-b border-slate-200 pb-3">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700">{new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric" }).format(new Date())}</p>
          <h2 className="mt-1 font-bold text-slate-900">Calendario preventivo</h2>
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase text-slate-400">{["L", "M", "X", "J", "V", "S", "D"].map((day) => <span key={day} className="py-2">{day}</span>)}</div>
        <div className="grid grid-cols-7 gap-1">{calendarDays.map((item, index) => <div key={index} className={`min-h-14 border p-1 text-left text-xs ${item.date ? "border-slate-200" : "border-transparent text-slate-300"}`}><span>{item.day}</span>{item.count > 0 && <span className="mt-1 block bg-amber-100 px-1 py-0.5 font-semibold text-amber-800">{item.count} disco(s)</span>}</div>)}</div>
      </section>
      <section className="border-y border-slate-200 bg-white">
        <h2 className="border-b border-slate-200 px-4 py-4 font-bold text-slate-900">Agenda y asignaciones</h2>
        {!lastUpdatedAt ? <p className="p-5 text-sm text-slate-500">{syncError ? "La agenda requiere conexión con el servidor." : "Consultando discos…"} </p>
          : <><div className="grid gap-3 border-b border-slate-200 p-4 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-600">Terminal<select className="input mt-1" value={terminalFilter} onChange={(event) => setTerminalFilter(event.target.value)}><option>Todas</option>{terminals.map((terminal) => <option key={terminal}>{terminal}</option>)}</select></label><label className="text-xs font-semibold text-slate-600">Criticidad heurística<select className="input mt-1" value={riskFilter} onChange={(event) => setRiskFilter(event.target.value)}><option>Todos</option><option>Alto</option><option>Medio</option><option>Bajo</option></select></label></div>{visibleAgenda.length ? <div className="divide-y divide-slate-100">{visibleAgenda.map((disk) => <article key={disk.id} className="px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold text-slate-900">{disk.clave} · {disk.terminal || "Sin terminal"}</p><p className="mt-1 text-xs text-slate-500">{disk.responsableRevision || "Responsable pendiente"} · {disk.periodoRevisionDias ? `Intervalo registrado: ${disk.periodoRevisionDias} días` : "Sin intervalo configurado"} · Indicador {riskFor(disk).label}</p></div><div className="text-right"><time className={`text-sm font-semibold ${disk.proximaRevision < today ? "text-red-700" : "text-slate-700"}`}>{disk.proximaRevision}</time><p className="text-[10px] text-slate-500">{disk.proximaRevision < today ? `Vencida hace ${daysLate(disk.proximaRevision)} día(s)` : "Programada"}</p></div><Button variant="secondary" onClick={() => openReschedule(disk)}>Reprogramar</Button></div>
            {selectedDiskId === disk.id && <form onSubmit={saveSchedule} className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-600">Nueva fecha<input className="input mt-1" type="date" min={today} required value={scheduledDate} onChange={(event) => setScheduledDate(event.target.value)} /></label>
              <label className="text-xs font-semibold text-slate-600">Responsable<input className="input mt-1" required maxLength={100} value={responsible} onChange={(event) => setResponsible(event.target.value)} /></label>
              <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Motivo de reprogramación<textarea className="input mt-1" required minLength={10} maxLength={500} rows={2} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Explica el cambio para conservar la trazabilidad" /></label>
              <div className="flex gap-2 sm:col-span-2"><Button type="submit" disabled={saving}>{saving ? "Guardando…" : "Guardar cambio"}</Button><Button type="button" variant="secondary" disabled={saving} onClick={() => setSelectedDiskId("")}>Cancelar</Button></div>
            </form>}
          </article>)}</div> : <p className="p-5 text-sm text-slate-500">{agenda.length ? "No hay discos que coincidan con los filtros." : "No hay discos activos con próxima revisión programada."}</p>}</>}
      </section>
    </div>
  </div>;
}

function ScheduleMetric({ label, value }: { label: string; value: string }) {
  return <div className="border-y border-slate-200 bg-white p-4"><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold text-slate-900">{value}</p></div>;
}

export default ReviewSchedulePage;
