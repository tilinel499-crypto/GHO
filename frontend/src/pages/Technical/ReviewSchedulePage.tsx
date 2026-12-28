import { useCallback, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { getDiskRisk, useOperations, type DiskRecord, type ReviewRecord, type WorkOrderRecord } from "../../context/OperationsContext";
import Button from "../../components/ui/Button";
import { fetchDisks, fetchIncidents, fetchReviews, fetchWorkOrders, scheduleDiskReview } from "../../services/api";
import { useApiPolling } from "../../hooks/useApiPolling";
import {
  differenceInCalendarDays,
  getCalendarDates,
  parseDateKey,
  shiftCalendarAnchor,
  toLocalDateKey,
  type ReviewCalendarView,
} from "../../utils/reviewCalendar";
import { findResponsibleWorkloadConflicts } from "../../utils/workloadConflicts";

type DueTone = "overdue" | "soon" | "scheduled";

function ReviewSchedulePage() {
  const { data, setData } = useOperations();
  const [selectedDate, setSelectedDate] = useState(() => toLocalDateKey(new Date()));
  const [viewDate, setViewDate] = useState(() => new Date());
  const [view, setView] = useState<ReviewCalendarView>("month");
  const [selectedDiskId, setSelectedDiskId] = useState("");
  const [scheduledDate, setScheduledDate] = useState("");
  const [responsible, setResponsible] = useState("");
  const [reason, setReason] = useState("");
  const [search, setSearch] = useState("");
  const [terminalFilter, setTerminalFilter] = useState("Todas");
  const [riskFilter, setRiskFilter] = useState("Todos");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [unscheduledOpen, setUnscheduledOpen] = useState(false);
  const [today] = useState(() => new Date());
  const todayKey = toLocalDateKey(today);

  const refreshSchedule = useCallback(async () => {
    const [discos, incidencias, ordenesTrabajo, revisiones] = await Promise.all([
      fetchDisks(),
      fetchIncidents(),
      fetchWorkOrders(),
      fetchReviews(),
    ]);
    setData((current) => ({ ...current, discos, incidencias, ordenesTrabajo, revisiones }));
  }, [setData]);
  const { lastUpdatedAt, error: syncError, isRefreshing, retry } = useApiPolling(refreshSchedule);

  const activeDisks = useMemo(() => lastUpdatedAt
    ? data.discos.filter((disk) => disk.estado !== "Retirado" && disk.estado !== "Destruido" && disk.activo !== false)
    : [], [data.discos, lastUpdatedAt]);
  const incidentCountByDisk = useMemo(() => {
    const counts = new Map<string, number>();
    for (const incident of data.incidencias) {
      if (incident.estado !== "Solucionado") counts.set(incident.discoId, (counts.get(incident.discoId) ?? 0) + 1);
    }
    return counts;
  }, [data.incidencias]);
  const ordersByDisk = useMemo(() => {
    const grouped = new Map<string, WorkOrderRecord[]>();
    for (const order of data.ordenesTrabajo) {
      if (order.estado === "Finalizada") continue;
      const current = grouped.get(order.activo) ?? [];
      current.push(order);
      grouped.set(order.activo, current);
    }
    return grouped;
  }, [data.ordenesTrabajo]);
  const reviewsByDisk = useMemo(() => {
    const grouped = new Map<string, ReviewRecord[]>();
    for (const review of data.revisiones) {
      const current = grouped.get(review.discoId) ?? [];
      current.push(review);
      grouped.set(review.discoId, current);
    }
    for (const reviews of grouped.values()) reviews.sort((first, second) => second.fecha.localeCompare(first.fecha));
    return grouped;
  }, [data.revisiones]);

  const riskFor = useCallback((disk: DiskRecord) => getDiskRisk(disk, incidentCountByDisk.get(disk.id) ?? 0), [incidentCountByDisk]);
  const disksWithSchedule = useMemo(() => activeDisks
    .filter((disk) => Boolean(parseDateKey(disk.proximaRevision)))
    .sort((first, second) => first.proximaRevision.localeCompare(second.proximaRevision)
      || riskFor(second).score - riskFor(first).score
      || first.terminal.localeCompare(second.terminal, "es-MX")),
  [activeDisks, riskFor]);
  const unscheduledDisks = useMemo(() => activeDisks
    .filter((disk) => !parseDateKey(disk.proximaRevision))
    .sort((first, second) => riskFor(second).score - riskFor(first).score
      || first.clave.localeCompare(second.clave, "es-MX")),
  [activeDisks, riskFor]);

  const terminals = useMemo(() => [...new Set(activeDisks.map((disk) => disk.terminal || "Sin terminal"))]
    .sort((first, second) => first.localeCompare(second, "es-MX")), [activeDisks]);
  const normalizedSearch = search.trim().toLocaleLowerCase("es-MX");
  const matchesFilters = useCallback((disk: DiskRecord) => {
    const text = `${disk.clave} ${disk.numeroSerie} ${disk.marca} ${disk.modelo} ${disk.unidad} ${disk.terminal}`.toLocaleLowerCase("es-MX");
    const matchesText = !normalizedSearch || text.includes(normalizedSearch);
    const matchesTerminal = terminalFilter === "Todas" || (disk.terminal || "Sin terminal") === terminalFilter;
    const matchesRisk = riskFilter === "Todos" || riskFor(disk).label === riskFilter;
    return matchesText && matchesTerminal && matchesRisk;
  }, [normalizedSearch, riskFilter, riskFor, terminalFilter]);
  const visibleAgenda = useMemo(() => disksWithSchedule.filter(matchesFilters), [disksWithSchedule, matchesFilters]);
  const visibleUnscheduled = useMemo(() => unscheduledDisks.filter(matchesFilters), [matchesFilters, unscheduledDisks]);
  const dates = useMemo(() => getCalendarDates(view, viewDate), [view, viewDate]);
  const activeOrdersByDate = useMemo(() => {
    const grouped = new Map<string, WorkOrderRecord[]>();
    for (const order of data.ordenesTrabajo) {
      if (order.estado === "Finalizada" || !order.vencimiento) continue;
      const current = grouped.get(order.vencimiento) ?? [];
      current.push(order);
      grouped.set(order.vencimiento, current);
    }
    return grouped;
  }, [data.ordenesTrabajo]);
  const visibleOrdersByDate = useMemo(() => {
    const grouped = new Map<string, WorkOrderRecord[]>();
    for (const [date, orders] of activeOrdersByDate) {
      const visibleOrders = orders.filter((order) => {
        const text = `${order.id} ${order.titulo} ${order.responsable} ${order.terminal}`.toLocaleLowerCase("es-MX");
        const matchesText = !normalizedSearch || text.includes(normalizedSearch);
        const matchesTerminal = terminalFilter === "Todas" || (order.terminal || "Sin terminal") === terminalFilter;
        return matchesText && matchesTerminal;
      });
      if (visibleOrders.length > 0) grouped.set(date, visibleOrders);
    }
    return grouped;
  }, [activeOrdersByDate, normalizedSearch, terminalFilter]);
  const calendarDays = useMemo(() => {
    const byDate = new Map<string, DiskRecord[]>();
    for (const disk of visibleAgenda) {
      const group = byDate.get(disk.proximaRevision) ?? [];
      group.push(disk);
      byDate.set(disk.proximaRevision, group);
    }
    return dates.map((date) => {
      const key = toLocalDateKey(date);
      return { date, key, disks: byDate.get(key) ?? [], orders: visibleOrdersByDate.get(key) ?? [] };
    });
  }, [dates, visibleOrdersByDate, visibleAgenda]);
  const selectedDateDisks = visibleAgenda.filter((disk) => disk.proximaRevision === selectedDate);
  const scheduleTarget = activeDisks.find((disk) => disk.id === selectedDiskId);
  const selectedDisk = selectedDateDisks.find((disk) => disk.id === selectedDiskId) ?? selectedDateDisks[0];
  const selectedIncidents = selectedDisk
    ? data.incidencias.filter((incident) => incident.discoId === selectedDisk.id && incident.estado !== "Solucionado")
    : [];
  const selectedOrders = selectedDisk ? ordersByDisk.get(selectedDisk.clave) ?? [] : [];
  const selectedReviews = selectedDisk ? reviewsByDisk.get(selectedDisk.id) ?? [] : [];
  const linkedTeamActivity = useMemo(() => [
    ...data.revisiones
      .filter((review) => review.fecha.slice(0, 10) === selectedDate)
      .map((review) => ({
        id: `review-${review.id}`,
        type: "Revisión",
        title: review.resultado,
        responsible: review.responsable,
        tone: "blue",
      })),
    ...data.incidencias
      .filter((incident) => incident.fecha.slice(0, 10) === selectedDate)
      .map((incident) => ({
        id: `incident-${incident.id}`,
        type: "Incidencia",
        title: `${incident.tipo} · ${incident.estado}`,
        responsible: incident.responsable,
        tone: incident.estado === "Solucionado" ? "green" : incident.prioridad === "Critica" ? "red" : "amber",
      })),
    ...data.ordenesTrabajo
      .filter((order) => order.fecha.slice(0, 10) === selectedDate || order.vencimiento === selectedDate)
      .map((order) => ({
        id: `order-${order.id}`,
        type: "Orden",
        title: `${order.titulo} · ${order.estado}`,
        responsible: order.responsable,
        tone: order.estado === "Finalizada" ? "green" : order.prioridad === "Critica" ? "red" : "amber",
      })),
  ].sort((first, second) => first.type.localeCompare(second.type, "es-MX")
    || first.title.localeCompare(second.title, "es-MX")),
  [data.incidencias, data.ordenesTrabajo, data.revisiones, selectedDate]);
  const workloadConflicts = useMemo(() => findResponsibleWorkloadConflicts([
      ...selectedDateDisks.map((disk) => ({
        responsible: disk.responsableRevision.trim(),
        item: `Revisión ${disk.clave}`,
      })),
      ...(visibleOrdersByDate.get(selectedDate) ?? []).map((order) => ({
        responsible: order.responsable.trim(),
        item: `Orden ${order.id}: ${order.titulo}`,
      })),
    ]),
  [selectedDate, selectedDateDisks, visibleOrdersByDate]);

  const overdueCount = disksWithSchedule.filter((disk) => disk.proximaRevision < todayKey).length;
  const nextWeekKey = toLocalDateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7, 12));
  const upcomingCount = disksWithSchedule.filter((disk) => disk.proximaRevision >= todayKey && disk.proximaRevision <= nextWeekKey).length;
  const activeIncidentCount = activeDisks.filter((disk) => (incidentCountByDisk.get(disk.id) ?? 0) > 0).length;
  const monthLabel = new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric" }).format(viewDate);
  const calendarLabel = view === "month"
    ? monthLabel
    : `${new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short" }).format(dates[0])} - ${new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric" }).format(dates[6])}`;
  const selectedDateLabel = new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    .format(parseDateKey(selectedDate) ?? today);

  function changeRange(amount: number) {
    const shifted = shiftCalendarAnchor(view, viewDate, amount);
    setViewDate(shifted);
    setSelectedDate(toLocalDateKey(shifted));
    setSelectedDiskId("");
    setActionError("");
  }

  function changeView(nextView: ReviewCalendarView) {
    setView(nextView);
    const selected = parseDateKey(selectedDate) ?? today;
    setViewDate(selected);
  }

  function goToToday() {
    setViewDate(today);
    setSelectedDate(todayKey);
    setSelectedDiskId("");
  }

  function selectCalendarDate(date: Date, disks: DiskRecord[]) {
    const key = toLocalDateKey(date);
    setSelectedDate(key);
    setSelectedDiskId(disks[0]?.id ?? "");
    setActionError("");
    if (view === "month" && date.getMonth() !== viewDate.getMonth()) setViewDate(date);
  }

  function openSchedule(disk: DiskRecord) {
    setSelectedDiskId(disk.id);
    const suggestedDate = disk.proximaRevision >= todayKey ? disk.proximaRevision : todayKey;
    setScheduledDate(parseDateKey(suggestedDate) ? suggestedDate : selectedDate);
    setResponsible(disk.responsableRevision || "");
    setReason("");
    setActionError("");
  }

  async function saveSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!scheduleTarget || saving) return;
    setSaving(true);
    setActionError("");
    try {
      const saved = await scheduleDiskReview(scheduleTarget.id, {
        proximaRevision: scheduledDate,
        responsable: responsible.trim(),
        motivo: reason.trim(),
      });
      setData((current) => ({ ...current, discos: current.discos.map((disk) => disk.id === saved.id ? saved : disk) }));
      setSelectedDate(scheduledDate);
      setViewDate(parseDateKey(scheduledDate) ?? today);
      setSelectedDiskId("");
      setReason("");
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "No se pudo reprogramar la revisión.");
    } finally {
      setSaving(false);
    }
  }

  return <div className="mx-auto max-w-[1500px] space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">Operación técnica · seguimiento</p>
        <h1 className="mt-1 text-3xl font-black text-white">Agenda de revisiones</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-400">Organiza las fechas objetivo, responsables y pendientes de cada disco. Las fechas y lecturas provienen de los registros de HDO; no se asignan horas de cita automáticamente.</p>
        <p className="mt-2 text-xs text-slate-500" aria-live="polite">
          {lastUpdatedAt
            ? `Sincronizado ${isRefreshing ? "· actualizando…" : `a las ${lastUpdatedAt.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}`}`
            : syncError ? "No se pudo cargar el seguimiento desde el servidor." : "Cargando seguimiento de revisiones…"}
        </p>
      </div>
      <button
        type="button"
        className="rounded-xl border border-white/10 bg-white/[0.05] px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 disabled:opacity-50"
        onClick={retry}
        disabled={isRefreshing}
      >
        {isRefreshing ? "Actualizando…" : "Actualizar agenda"}
      </button>
    </header>

    {(syncError || actionError) && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-400/20 bg-red-500/10 px-4 py-3 text-sm text-red-100">
      <span>{actionError || syncError}</span>
      {syncError && <button type="button" className="font-semibold underline" onClick={retry}>Reintentar</button>}
    </div>}

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumen de seguimiento">
      <ScheduleMetric label="Discos con fecha objetivo" value={lastUpdatedAt ? String(disksWithSchedule.length) : "—"} detail="Fechas registradas" tone="blue" />
      <ScheduleMetric label="Revisiones vencidas" value={lastUpdatedAt ? String(overdueCount) : "—"} detail="Requieren atención" tone="red" />
      <ScheduleMetric label="En los próximos 7 días" value={lastUpdatedAt ? String(upcomingCount) : "—"} detail="Según fecha objetivo" tone="amber" />
      <ScheduleMetric label="Sin fecha programada" value={lastUpdatedAt ? String(unscheduledDisks.length) : "—"} detail={`${activeIncidentCount} disco(s) con incidencias abiertas`} tone="violet" />
    </section>

    <section className="schedule-panel grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-[minmax(15rem,1fr)_minmax(12rem,.55fr)_minmax(12rem,.55fr)]" aria-label="Filtros de agenda">
      <label className="block text-xs font-semibold text-slate-300">
        Buscar disco
        <input className="schedule-input mt-1.5" type="search" placeholder="Clave, serie, unidad o terminal" value={search} onChange={(event) => setSearch(event.target.value)} />
      </label>
      <label className="block text-xs font-semibold text-slate-300">
        Terminal
        <select className="schedule-input mt-1.5" value={terminalFilter} onChange={(event) => setTerminalFilter(event.target.value)}>
          <option>Todas</option>{terminals.map((terminal) => <option key={terminal}>{terminal}</option>)}
        </select>
      </label>
      <label className="block text-xs font-semibold text-slate-300">
        Indicador heurístico
        <select className="schedule-input mt-1.5" value={riskFilter} onChange={(event) => setRiskFilter(event.target.value)}>
          <option>Todos</option><option>Alto</option><option>Medio</option><option>Bajo</option>
        </select>
      </label>
    </section>

    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(20rem,.8fr)]">
      <section className="schedule-panel min-w-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-4 sm:px-5">
          <div className="flex items-center gap-3">
            <div className="flex gap-1">
              <button type="button" aria-label="Periodo anterior" className="schedule-icon-button" onClick={() => changeRange(-1)}>‹</button>
              <button type="button" aria-label="Periodo siguiente" className="schedule-icon-button" onClick={() => changeRange(1)}>›</button>
            </div>
            <div>
              <h2 className="text-lg font-bold capitalize text-white">{calendarLabel}</h2>
              <p className="text-xs text-slate-500">{view === "month" ? "Mes calendario" : "Semana de lunes a domingo"}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.06]" onClick={goToToday}>Hoy</button>
            <div className="flex rounded-xl border border-white/10 bg-black/20 p-1" role="group" aria-label="Vista del calendario">
              {(["month", "week"] as const).map((option) => <button
                key={option}
                type="button"
                aria-pressed={view === option}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${view === option ? "bg-indigo-500 text-white shadow" : "text-slate-400 hover:text-white"}`}
                onClick={() => changeView(option)}
              >{option === "month" ? "Mes" : "Semana"}</button>)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 border-b border-white/[0.08] px-4 py-3 text-[11px] text-slate-400 sm:px-5">
          <LegendDot tone="red" label="Vencida" />
          <LegendDot tone="amber" label="Próxima en 7 días" />
          <LegendDot tone="blue" label="Programada" />
          <span className="ml-auto">Cada fecha representa el siguiente objetivo de revisión, no una cita con hora.</span>
        </div>

        {!lastUpdatedAt
          ? <div className="grid min-h-80 place-items-center p-8 text-sm text-slate-400">{syncError ? "La agenda requiere conexión con el servidor." : "Consultando discos y seguimiento…"}</div>
          : <div className={view === "month" ? "overflow-x-auto" : "p-3 sm:p-4"}>
            {view === "month"
              ? <div className="min-w-[700px] px-3 pb-4 sm:px-5">
                <div className="grid grid-cols-7 border-b border-white/[0.08] text-center text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((day) => <span key={day} className="py-3">{day}</span>)}
                </div>
                <div className="grid grid-cols-7">
                  {calendarDays.map(({ date, key, disks, orders }) => {
                    const isOutsideMonth = date.getMonth() !== viewDate.getMonth();
                    const isSelected = selectedDate === key;
                    const isToday = todayKey === key;
                    return <button
                      type="button"
                      key={key}
                      aria-label={`${key}: ${disks.length} revisión(es) y ${orders.length} orden(es) pendientes`}
                      aria-pressed={isSelected}
                      onClick={() => selectCalendarDate(date, disks)}
                      className={`min-h-[6.6rem] border-b border-r border-white/[0.06] p-1.5 text-left transition hover:bg-white/[0.045] sm:min-h-[7.5rem] sm:p-2 ${isSelected ? "bg-indigo-500/[0.13] ring-1 ring-inset ring-indigo-400/35" : ""} ${isOutsideMonth ? "opacity-45" : ""}`}
                    >
                      <span className={`grid h-7 w-7 place-items-center rounded-full text-xs ${isToday ? "bg-indigo-500 font-bold text-white" : isSelected ? "font-bold text-indigo-200" : "text-slate-400"}`}>{date.getDate()}</span>
                      <span className="mt-1 block space-y-1">
                        {disks.slice(0, 2).map((disk) => <span key={disk.id} className={`block truncate rounded-md px-1.5 py-1 text-[9px] font-semibold sm:text-[10px] ${dueChipTone(disk, todayKey)}`} title={`${disk.clave} · ${disk.proximaRevision}`}>
                          {disk.clave}
                        </span>)}
                        {disks.length > 2 && <span className="block px-1 text-[9px] font-semibold text-slate-400">+{disks.length - 2} más</span>}
                        {orders.slice(0, 1).map((order) => <span key={order.id} className="block truncate rounded-md bg-amber-500/15 px-1.5 py-1 text-[9px] font-semibold text-amber-200 sm:text-[10px]" title={`${order.id} · ${order.titulo}`}>
                          Orden {order.id}
                        </span>)}
                        {orders.length > 1 && <span className="block px-1 text-[9px] font-semibold text-amber-200">+{orders.length - 1} orden(es)</span>}
                      </span>
                    </button>;
                  })}
                </div>
              </div>
              : <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-7">
                {calendarDays.map(({ date, key, disks, orders }) => <button
                  type="button"
                  key={key}
                  aria-pressed={selectedDate === key}
                  onClick={() => selectCalendarDate(date, disks)}
                  className={`min-h-36 rounded-xl border p-3 text-left transition ${selectedDate === key ? "border-indigo-400/40 bg-indigo-500/[0.12]" : "border-white/[0.07] bg-black/10 hover:bg-white/[0.04]"}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase text-slate-400">{new Intl.DateTimeFormat("es-MX", { weekday: "short" }).format(date)}</span>
                    <span className={`grid h-7 w-7 place-items-center rounded-full text-xs ${todayKey === key ? "bg-indigo-500 font-bold text-white" : "bg-white/[0.06] text-slate-200"}`}>{date.getDate()}</span>
                  </span>
                  <span className="mt-3 block space-y-1.5">
                    {disks.length ? disks.slice(0, 3).map((disk) => <span key={disk.id} className={`block truncate rounded-lg px-2 py-1.5 text-[10px] font-semibold ${dueChipTone(disk, todayKey)}`}>
                      {disk.clave} · {disk.terminal || "Sin terminal"}
                    </span>) : orders.length === 0 ? <span className="block pt-2 text-[11px] text-slate-600">Sin actividades</span> : null}
                    {disks.length > 3 && <span className="block text-[10px] text-slate-500">+{disks.length - 3} más</span>}
                    {orders.slice(0, 2).map((order) => <span key={order.id} className="block truncate rounded-lg bg-amber-500/15 px-2 py-1.5 text-[10px] font-semibold text-amber-200">
                      Orden {order.id} · {order.responsable || "Sin asignar"}
                    </span>)}
                    {orders.length > 2 && <span className="block text-[10px] text-amber-200">+{orders.length - 2} orden(es)</span>}
                  </span>
                </button>)}
              </div>}
          </div>}
      </section>

      <aside className="schedule-panel overflow-hidden">
        <div className="border-b border-white/[0.08] px-4 py-4 sm:px-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-indigo-300">Seguimiento diario</p>
          <h2 className="mt-1 text-lg font-bold capitalize text-white">{selectedDateLabel}</h2>
          <p className="mt-1 text-xs text-slate-400">{selectedDateDisks.length} revisión(es) · {(visibleOrdersByDate.get(selectedDate) ?? []).length} orden(es) con fecha objetivo</p>
        </div>

        {!lastUpdatedAt
          ? <p className="p-5 text-sm text-slate-400">El seguimiento estará disponible al sincronizar la agenda.</p>
          : <div className="max-h-[70vh] space-y-4 overflow-y-auto p-4 sm:p-5">
            {selectedDateDisks.length > 0
              ? <div className="space-y-2">
                {selectedDateDisks.map((disk) => <button
                  key={disk.id}
                  type="button"
                  aria-pressed={selectedDisk?.id === disk.id}
                  onClick={() => setSelectedDiskId(disk.id)}
                  className={`w-full rounded-xl border p-3 text-left transition ${selectedDisk?.id === disk.id ? "border-indigo-400/35 bg-indigo-500/[0.12]" : "border-white/[0.07] bg-black/10 hover:bg-white/[0.04]"}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">{disk.clave}</span>
                    <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${dueBadgeTone(disk, todayKey)}`}>{dueLabel(disk, todayKey)}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{disk.marca} {disk.modelo} · {disk.terminal || "Terminal sin registrar"} · {disk.unidad || "Sin unidad"}</p>
                  <p className="mt-2 text-[11px] text-slate-500">{disk.responsableRevision || "Responsable pendiente"} · Indicador heurístico {riskFor(disk).label}</p>
                </button>)}
              </div>
              : <p className="rounded-xl border border-dashed border-white/10 px-4 py-5 text-sm text-slate-500">No hay revisiones programadas para esta fecha. Selecciona otra fecha o usa la lista de discos sin programar.</p>}

            {workloadConflicts.length > 0 && <section className="rounded-xl border border-amber-400/25 bg-amber-500/[0.08] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-200">Carga coincidente · revisar asignación</p>
              <p className="mt-1 text-[10px] text-amber-100/70">Se detectan varios compromisos el mismo día para una persona. Es una sugerencia de coordinación; no implica horarios ni capacidad estimada.</p>
              <div className="mt-3 space-y-3">
                {workloadConflicts.map(([responsibleName, items]) => <div key={responsibleName} className="text-xs text-amber-50">
                  <p className="font-bold">{responsibleName} · {items.length} actividades</p>
                  <ul className="mt-1 list-inside list-disc text-[10px] text-amber-100/80">{items.map((item) => <li key={item}>{item}</li>)}</ul>
                </div>)}
              </div>
            </section>}

            {linkedTeamActivity.length > 0 && <section className="rounded-xl border border-white/[0.08] bg-black/15 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">Actividad vinculada del equipo</p>
              <div className="mt-3 space-y-2">
                {linkedTeamActivity.map((item) => <div key={item.id} className="flex items-start gap-2 rounded-lg border border-white/[0.06] px-3 py-2">
                  <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${item.tone === "red" ? "bg-red-400" : item.tone === "green" ? "bg-emerald-400" : item.tone === "amber" ? "bg-amber-300" : "bg-cyan-300"}`} />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase text-slate-400">{item.type}</p>
                    <p className="mt-0.5 text-xs font-semibold text-slate-200">{item.title}</p>
                    <p className="mt-1 text-[10px] text-slate-500">{item.responsible || "Sin responsable"}</p>
                  </div>
                </div>)}
              </div>
            </section>}

            {selectedDisk && <article className="rounded-xl border border-white/[0.08] bg-black/15 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Ficha de seguimiento</p>
                  <h3 className="mt-1 text-base font-bold text-white">{selectedDisk.clave}</h3>
                  <p className="text-xs text-slate-400">{selectedDisk.marca} {selectedDisk.modelo} · {selectedDisk.numeroSerie || "Serie no registrada"}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${riskTone(riskFor(selectedDisk).label)}`}>Indicador {riskFor(selectedDisk).label}</span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <DetailTile label="Terminal / unidad" value={`${selectedDisk.terminal || "Sin terminal"} / ${selectedDisk.unidad || "Sin asignar"}`} />
                <DetailTile label="Fecha objetivo" value={selectedDisk.proximaRevision} />
                <DetailTile label="Última revisión" value={selectedDisk.ultimaRevision || "Sin fecha registrada"} />
                <DetailTile label="Responsable" value={selectedDisk.responsableRevision || "Pendiente"} />
                <DetailTile label="SMART / horas" value={`${selectedDisk.smart} · ${selectedDisk.horasUso.toLocaleString("es-MX")} h`} />
                <DetailTile label="Temperatura / sectores" value={`${selectedDisk.temperaturaC} °C · ${selectedDisk.sectoresDanados}`} />
              </div>
              {selectedDisk.periodoRevisionDias
                ? <p className="mt-3 text-[11px] text-slate-500">Intervalo registrado: {selectedDisk.periodoRevisionDias} días.</p>
                : <p className="mt-3 text-[11px] text-slate-500">No hay un intervalo aprobado registrado; el calendario solo muestra la fecha guardada.</p>}

              <div className="mt-4 space-y-3 border-t border-white/[0.08] pt-3">
                <FollowUpList title="Incidencias abiertas" items={selectedIncidents.map((incident) => `${incident.id} · ${incident.tipo} · ${incident.estado}`)} empty="Sin incidencias abiertas." />
                <FollowUpList title="Órdenes activas" items={selectedOrders.map((order) => `${order.id} · ${order.titulo} · ${order.estado}`)} empty="Sin órdenes activas." />
                <div>
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Última revisión registrada</h4>
                  {selectedReviews[0]
                    ? <p className="mt-1 text-xs leading-5 text-slate-300">{selectedReviews[0].fecha} · {selectedReviews[0].resultado} · {selectedReviews[0].responsable}{selectedReviews[0].observaciones ? ` — ${selectedReviews[0].observaciones}` : ""}</p>
                    : <p className="mt-1 text-xs text-slate-500">{selectedDisk.ultimaRevision ? `Última fecha en ficha: ${selectedDisk.ultimaRevision}` : "No hay revisiones históricas registradas."}</p>}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={() => openSchedule(selectedDisk)}>Reprogramar</Button>
                <Link className="inline-flex items-center rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.06] hover:text-white" to={`/discos?disk=${encodeURIComponent(selectedDisk.id)}`}>Abrir ficha completa</Link>
              </div>

              {selectedDiskId === selectedDisk.id && <ScheduleForm
                disk={selectedDisk}
                scheduledDate={scheduledDate}
                responsible={responsible}
                reason={reason}
                today={todayKey}
                saving={saving}
                onDateChange={setScheduledDate}
                onResponsibleChange={setResponsible}
                onReasonChange={setReason}
                onSubmit={saveSchedule}
                onCancel={() => { setSelectedDiskId(""); setActionError(""); }}
              />}
            </article>}
          </div>}
      </aside>
    </div>

    <section className="schedule-panel overflow-hidden">
      <button type="button" className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left sm:px-5" aria-expanded={unscheduledOpen} onClick={() => setUnscheduledOpen((open) => !open)}>
        <span>
          <span className="block text-sm font-bold text-white">Discos sin fecha programada</span>
          <span className="mt-1 block text-xs text-slate-500">Discos activos que aún no tienen una fecha objetivo registrada.</span>
        </span>
        <span className="flex items-center gap-3">
          <span className="rounded-full bg-amber-400/10 px-2.5 py-1 text-xs font-bold text-amber-200">{lastUpdatedAt ? visibleUnscheduled.length : "—"}</span>
          <svg className={`h-4 w-4 text-slate-400 transition-transform ${unscheduledOpen ? "rotate-180" : ""}`} viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3.5 6 4.5 4 4.5-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
      </button>
      {unscheduledOpen && <div className="border-t border-white/[0.08]">
        {!lastUpdatedAt
          ? <p className="p-5 text-sm text-slate-400">Conecta con el servidor para consultar los discos sin fecha.</p>
          : visibleUnscheduled.length
            ? <div className="divide-y divide-white/[0.06]">{visibleUnscheduled.map((disk) => <div key={disk.id} className="px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">{disk.clave} · {disk.marca} {disk.modelo}</p>
                  <p className="mt-1 text-xs text-slate-400">{disk.terminal || "Sin terminal"} · {disk.unidad || "Sin unidad"} · SMART {disk.smart} · {disk.responsableRevision || "Responsable pendiente"}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${riskTone(riskFor(disk).label)}`}>Indicador {riskFor(disk).label}</span>
                  <button type="button" className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/[0.06]" onClick={() => {
                    setSelectedDate(todayKey);
                    setViewDate(today);
                    openSchedule(disk);
                  }}>Programar fecha</button>
                </div>
              </div>
              {selectedDiskId === disk.id && <div className="mt-3 max-w-xl rounded-xl border border-white/[0.08] bg-black/15 p-4">
                <ScheduleForm
                  disk={disk}
                  scheduledDate={scheduledDate}
                  responsible={responsible}
                  reason={reason}
                  today={todayKey}
                  saving={saving}
                  onDateChange={setScheduledDate}
                  onResponsibleChange={setResponsible}
                  onReasonChange={setReason}
                  onSubmit={saveSchedule}
                  onCancel={() => { setSelectedDiskId(""); setActionError(""); }}
                />
              </div>}
            </div>)}</div>
            : <p className="p-5 text-sm text-slate-400">{unscheduledDisks.length ? "No hay discos que coincidan con los filtros." : "Todos los discos activos tienen una fecha objetivo registrada."}</p>}
      </div>}
    </section>

    <p className="text-[11px] leading-5 text-slate-500">
      El indicador de criticidad es heurístico y sirve solo para ordenar el seguimiento; no es una probabilidad de falla ni una política técnica aprobada. HDO muestra las fechas registradas y no inventa horas de cita ni periodicidades.
    </p>
  </div>;
}

function dueTone(disk: DiskRecord, today: string): DueTone {
  const days = differenceInCalendarDays(disk.proximaRevision, today);
  if (days !== undefined && days < 0) return "overdue";
  if (days !== undefined && days <= 7) return "soon";
  return "scheduled";
}

function dueLabel(disk: DiskRecord, today: string): string {
  const days = differenceInCalendarDays(disk.proximaRevision, today);
  if (days === undefined) return "Fecha no válida";
  if (days < 0) return `Vencida hace ${Math.abs(days)} día(s)`;
  if (days === 0) return "Vence hoy";
  if (days === 1) return "Vence mañana";
  return `En ${days} días`;
}

function dueChipTone(disk: DiskRecord, today: string): string {
  const tone = dueTone(disk, today);
  if (tone === "overdue") return "border-l-2 border-red-400 bg-red-500/15 text-red-100";
  if (tone === "soon") return "border-l-2 border-amber-300 bg-amber-400/15 text-amber-100";
  return "border-l-2 border-sky-300 bg-sky-400/15 text-sky-100";
}

function dueBadgeTone(disk: DiskRecord, today: string): string {
  const tone = dueTone(disk, today);
  if (tone === "overdue") return "bg-red-500/15 text-red-200";
  if (tone === "soon") return "bg-amber-400/15 text-amber-100";
  return "bg-sky-400/15 text-sky-100";
}

function riskTone(label: string): string {
  if (label === "Alto") return "bg-red-500/15 text-red-200";
  if (label === "Medio") return "bg-amber-400/15 text-amber-100";
  return "bg-emerald-400/15 text-emerald-100";
}

function ScheduleMetric({ label, value, detail, tone }: {
  label: string;
  value: string;
  detail: string;
  tone: "blue" | "red" | "amber" | "violet";
}) {
  const accent = {
    blue: "text-sky-300",
    red: "text-red-300",
    amber: "text-amber-200",
    violet: "text-violet-300",
  }[tone];
  return <article className="schedule-panel p-4">
    <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-slate-500">{label}</p>
    <p className={`mt-2 text-3xl font-black ${accent}`}>{value}</p>
    <p className="mt-1 text-[11px] text-slate-500">{detail}</p>
  </article>;
}

function LegendDot({ tone, label }: { tone: "red" | "amber" | "blue"; label: string }) {
  const color = tone === "red" ? "bg-red-400" : tone === "amber" ? "bg-amber-300" : "bg-sky-300";
  return <span className="inline-flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${color}`} />{label}</span>;
}

function DetailTile({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border border-white/[0.06] bg-white/[0.025] p-2.5">
    <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
    <p className="mt-1 break-words text-xs font-medium text-slate-200">{value}</p>
  </div>;
}

function FollowUpList({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return <div>
    <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{title} <span className="text-slate-400">({items.length})</span></h4>
    {items.length
      ? <ul className="mt-1 space-y-1">{items.map((item) => <li key={item} className="rounded-md bg-white/[0.035] px-2 py-1.5 text-xs leading-5 text-slate-300">{item}</li>)}</ul>
      : <p className="mt-1 text-xs text-slate-500">{empty}</p>}
  </div>;
}

function ScheduleForm({
  disk,
  scheduledDate,
  responsible,
  reason,
  today,
  saving,
  onDateChange,
  onResponsibleChange,
  onReasonChange,
  onSubmit,
  onCancel,
}: {
  disk: DiskRecord;
  scheduledDate: string;
  responsible: string;
  reason: string;
  today: string;
  saving: boolean;
  onDateChange: (value: string) => void;
  onResponsibleChange: (value: string) => void;
  onReasonChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
}) {
  return <form onSubmit={onSubmit} className="mt-4 space-y-3 border-t border-white/[0.08] pt-4">
    <h4 className="text-sm font-bold text-white">{disk.proximaRevision ? "Reprogramar fecha objetivo" : "Programar fecha objetivo"}</h4>
    <label className="block text-xs font-semibold text-slate-300">Fecha objetivo
      <input className="schedule-input mt-1" type="date" min={today} required value={scheduledDate} onChange={(event) => onDateChange(event.target.value)} />
    </label>
    <label className="block text-xs font-semibold text-slate-300">Responsable
      <input className="schedule-input mt-1" required maxLength={100} value={responsible} onChange={(event) => onResponsibleChange(event.target.value)} />
    </label>
    <label className="block text-xs font-semibold text-slate-300">Motivo para trazabilidad
      <textarea className="schedule-input mt-1" required minLength={10} maxLength={500} rows={3} value={reason} onChange={(event) => onReasonChange(event.target.value)} placeholder="Explica el cambio o el motivo para programar" />
    </label>
    <div className="flex flex-wrap gap-2">
      <Button type="submit" size="sm" disabled={saving}>{saving ? "Guardando…" : "Guardar programación"}</Button>
      <button type="button" disabled={saving} onClick={onCancel} className="rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/[0.06] disabled:opacity-50">Cancelar</button>
    </div>
  </form>;
}

export default ReviewSchedulePage;
