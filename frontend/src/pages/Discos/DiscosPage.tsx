import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import type { ReactNode } from "react";
import { useOperations, getDiskRisk, type DiskRecord, type DiskStatus, type IncidentRecord, type LifecycleStage, type MovementRecord, type ReviewRecord, type WorkOrderRecord } from "../../context/OperationsContext";
import Button from "../../components/ui/Button";
import AssetPhotoGallery from "../../components/common/AssetPhotoGallery";
import { createDisk, fetchDiskEvents, fetchDisks, fetchIncidents, fetchMovements, fetchReviews, fetchWorkOrders, importDisks, previewExcelDiskImport, updateDisk, updateDiskLifecycle, type OperationalEvent } from "../../services/api";
import { useApiPolling } from "../../hooks/useApiPolling";
import { diskCsvTemplate, parseDiskCsv, parseDiskRows, type DiskImportRow } from "../../utils/diskCsvImport";

const statusOptions: DiskStatus[] = ["Nuevo", "Operativo", "En observacion", "Proximo a reemplazo", "Retirado", "Destruido"];
const lifecycleStages: LifecycleStage[] = ["Disponible", "Asignado", "Pendiente de revisión", "En revisión", "Con incidencia", "En reparación", "Retirado"];
const smartTone: Record<string, string> = { Excelente: "bg-emerald-100 text-emerald-800", Bueno: "bg-green-100 text-green-800", Advertencia: "bg-amber-100 text-amber-800", Critico: "bg-red-100 text-red-800" };
const statusTone: Record<string, string> = { Nuevo: "bg-sky-100 text-sky-800", Operativo: "bg-emerald-100 text-emerald-800", "En observacion": "bg-amber-100 text-amber-800", "Proximo a reemplazo": "bg-orange-100 text-orange-800", Retirado: "bg-slate-200 text-slate-700", Destruido: "bg-red-100 text-red-800" };

const blankDisk = (): DiskRecord => ({ id: crypto.randomUUID(), clave: "", marca: "", modelo: "", capacidadGb: 0, numeroSerie: "", unidad: "", terminal: "", edificio: "", cuarto: "", rack: "", dvr: "", bahia: "", fechaCompra: "", fechaInstalacion: "", fechaGarantia: "", vidaUtilAnios: 4, fechaRetiro: "", motivoRetiro: "", estado: "Nuevo", temperaturaC: 0, horasUso: 0, smart: "Bueno", sectoresDanados: 0, ultimaRevision: "", proximaRevision: "", responsableRevision: "", resultadoRevision: "", proveedor: "", factura: "", costoCompra: 0 });
type DiskDossier = { reviews: ReviewRecord[]; incidents: IncidentRecord[]; orders: WorkOrderRecord[]; movements: MovementRecord[]; events: OperationalEvent[] };
type DiskTimelineEvent = { key: string; date: string; title: string; detail: string };

export function DiscosPage() {
  const { data, setData } = useOperations();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("Todos");
  const [terminalFilter, setTerminalFilter] = useState("Todas");
  const [selected, setSelected] = useState<DiskRecord | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<DiskRecord>(blankDisk);
  const [databaseDiskIds, setDatabaseDiskIds] = useState<Set<string>>(new Set());
  const [savingDisk, setSavingDisk] = useState(false);
  const [apiError, setApiError] = useState("");
  const [apiNotice, setApiNotice] = useState("");
  const [importRows, setImportRows] = useState<DiskImportRow[]>([]);
  const [importFileName, setImportFileName] = useState("");
  const [importError, setImportError] = useState("");
  const [importing, setImporting] = useState(false);
  const [lifecycleReason, setLifecycleReason] = useState("");
  const [lifecycleSubstituteId, setLifecycleSubstituteId] = useState("");
  const [savingLifecycle, setSavingLifecycle] = useState(false);
  const [lifecycleError, setLifecycleError] = useState("");
  const [dossier, setDossier] = useState<DiskDossier | null>(null);
  const [dossierLoading, setDossierLoading] = useState(false);
  const [dossierError, setDossierError] = useState("");
  const hasLoadedDisks = useRef(false);
  const selectedDiskId = selected?.id;
  const selectedDiskKey = selected?.clave;

  const refreshDisks = useCallback(async () => {
    try {
      const disks = await fetchDisks();
      setData((current) => ({ ...current, discos: disks }));
      setDatabaseDiskIds(new Set(disks.map((disk) => disk.id)));
      hasLoadedDisks.current = true;
      setApiNotice("Inventario sincronizado con el servidor.");
    } catch (error) {
      if (!hasLoadedDisks.current) {
        setData((current) => ({ ...current, discos: [] }));
        setDatabaseDiskIds(new Set());
      }
      throw error;
    }
  }, [setData]);
  const canRefreshDisks = useCallback(() => !editing && !savingDisk, [editing, savingDisk]);
  const { lastUpdatedAt, error: syncError, isRefreshing, retry } = useApiPolling(refreshDisks, { canRefresh: canRefreshDisks });
  const loadingDisks = !lastUpdatedAt && !syncError;

  useEffect(() => {
    const diskId = searchParams.get("disk");
    const disk = data.discos.find((item) => item.id === diskId);
    if (disk) setSelected(disk);
    if (searchParams.get("new") === "1") {
      setForm(blankDisk());
      setEditing(true);
    }
  }, [data.discos, searchParams]);

  useEffect(() => {
    if (!selectedDiskId || !selectedDiskKey) {
      setDossier(null);
      setDossierError("");
      return;
    }
    let active = true;
    setDossierLoading(true);
    setDossier(null);
    setDossierError("");
    Promise.all([fetchReviews(selectedDiskId), fetchIncidents(), fetchWorkOrders(), fetchMovements(selectedDiskId), fetchDiskEvents(selectedDiskId)]).then(([reviews, incidents, orders, movements, events]) => {
      if (!active) return;
      setDossier({
        reviews,
        incidents: incidents.filter((incident) => incident.discoId === selectedDiskId),
        orders: orders.filter((order) => order.activo === selectedDiskKey),
        movements,
        events,
      });
    }).catch((error: unknown) => {
      if (active) setDossierError(error instanceof Error ? error.message : "No se pudo cargar el expediente digital.");
    }).finally(() => {
      if (active) setDossierLoading(false);
    });
    return () => { active = false; };
  }, [selectedDiskId, selectedDiskKey]);

  const visibleDisks = useMemo(() => data.discos.filter((disk) => {
    const text = `${disk.clave} ${disk.numeroSerie} ${disk.marca} ${disk.modelo} ${disk.dvr}`.toLowerCase();
    return text.includes(query.toLowerCase()) && (statusFilter === "Todos" || disk.estado === statusFilter) && (terminalFilter === "Todas" || disk.terminal === terminalFilter);
  }), [data.discos, query, statusFilter, terminalFilter]);
  const dossierTimeline = useMemo<DiskTimelineEvent[]>(() => {
    if (!dossier) return [];
    const reviews = dossier.reviews.map((review) => ({
      key: `review-${review.id}`,
      date: review.fecha,
      title: `Revisión ${review.resultado}`,
      detail: `${review.responsable}${review.observaciones ? ` · ${review.observaciones}` : ""}`,
    }));
    const incidents = dossier.incidents.flatMap((incident) => (incident.actualizaciones?.length ? incident.actualizaciones : [{
      fecha: incident.fecha,
      responsable: incident.responsable,
      estado: incident.estado,
      nota: incident.descripcion,
    }]).map((event, index) => ({
      key: `incident-${incident.id}-${index}`,
      date: event.fecha,
      title: `Incidencia ${incident.id} · ${event.estado}`,
      detail: `${event.responsable}${event.nota ? ` · ${event.nota}` : ""}`,
    })));
    const orders = dossier.orders.flatMap((order) => (order.actualizaciones?.length ? order.actualizaciones : [{
      fecha: order.fecha,
      responsable: order.responsable,
      estado: order.estado,
      nota: order.titulo,
    }]).map((event, index) => ({
      key: `order-${order.id}-${index}`,
      date: event.fecha,
      title: `Orden ${order.id} · ${event.estado}`,
      detail: `${event.responsable}${event.nota ? ` · ${event.nota}` : ""}`,
    })));
    const movements = dossier.movements.map((movement) => ({
      key: `movement-${movement.id}`,
      date: movement.fecha,
      title: `Movimiento ${movement.tipo ?? "de inventario"}`,
      detail: `${movement.antes} → ${movement.ahora} · ${movement.responsable}${movement.motivo ? ` · ${movement.motivo}` : ""}`,
    }));
    const operationalEvents = dossier.events.map((event) => ({
      key: `event-${event.id}`,
      date: event.fecha,
      title: event.accion.replaceAll("_", " "),
      detail: `${event.usuario}${event.nota ? ` · ${event.nota}` : ""}${event.valorNuevo ? ` · ${event.valorNuevo}` : ""}`,
    }));
    return [...reviews, ...incidents, ...orders, ...movements, ...operationalEvents].sort((first, second) => second.date.localeCompare(first.date));
  }, [dossier]);

  function openNew() {
    setForm(blankDisk());
    setSelected(null);
    setEditing(true);
    setSearchParams({ new: "1" }, { replace: true });
  }

  async function saveDisk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingDisk(true);
    setApiError("");
    setApiNotice("");
    const isExisting = databaseDiskIds.has(form.id);
    try {
      const savedDisk = isExisting ? await updateDisk(form) : await createDisk(form);
      setData((current) => ({
        ...current,
        discos: isExisting ? current.discos.map((disk) => disk.id === savedDisk.id ? savedDisk : disk) : [savedDisk, ...current.discos],
        auditoria: [{ id: crypto.randomUUID(), usuario: "Carlos Cruz", accion: isExisting ? "Ficha de disco actualizada" : "Disco registrado en PostgreSQL", activo: savedDisk.clave, fecha: `${today} 12:00`, antes: isExisting ? "Ficha previa" : "—", despues: `${savedDisk.estado} · ${savedDisk.terminal}` }, ...current.auditoria],
        historial: [{ id: crypto.randomUUID(), discoId: savedDisk.id, fecha: today, accion: isExisting ? "Ficha actualizada" : "Disco registrado", usuario: "Carlos Cruz", descripcion: `${savedDisk.clave} · ${savedDisk.terminal} · ${savedDisk.dvr || "Grabador pendiente"}` }, ...current.historial],
      }));
      setDatabaseDiskIds((current) => new Set(current).add(savedDisk.id));
      setEditing(false);
      setSelected(savedDisk);
      setSearchParams({}, { replace: true });
      setApiNotice(isExisting ? "Cambios guardados en PostgreSQL." : "Disco guardado en PostgreSQL.");
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "No se pudo guardar el disco.");
    } finally {
      setSavingDisk(false);
    }
  }

  async function readImportFile(file?: File) {
    setImportRows([]);
    setImportError("");
    setImportFileName(file?.name ?? "");
    if (!file) return;
    const extension = file.name.toLocaleLowerCase("es-MX").split(".").pop();
    if (extension !== "csv" && extension !== "xlsx") {
      setImportError("Selecciona un archivo CSV o un libro Excel .xlsx.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setImportError("El archivo no puede superar 5 MB.");
      return;
    }
    try {
      if (extension === "xlsx") {
        const rows = await previewExcelDiskImport(file);
        setImportRows(parseDiskRows(rows, data.discos));
      } else {
        setImportRows(parseDiskCsv(await file.text(), data.discos));
      }
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "No se pudo leer el archivo CSV.");
    }
  }

  async function confirmImport() {
    if (!importRows.length || importRows.some((row) => row.errors.length)) return;
    setImporting(true);
    setImportError("");
    try {
      const created = await importDisks(importRows.map((row) => row.disk));
      setData((current) => ({ ...current, discos: [...created, ...current.discos] }));
      setDatabaseDiskIds((current) => new Set([...current, ...created.map((disk) => disk.id)]));
      setApiNotice(`${created.length} discos se importaron correctamente.`);
      setImportRows([]);
      setImportFileName("");
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "La importación no se completó.");
    } finally {
      setImporting(false);
    }
  }

  function downloadImportTemplate() {
    const url = URL.createObjectURL(new Blob([diskCsvTemplate()], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "plantilla-importacion-discos-gho.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  function downloadImportErrors() {
    const csvCell = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const rows = [
      ["fila", "clave", "numeroSerie", "errores"],
      ...importRows.filter((row) => row.errors.length).map((row) => [String(row.line), row.disk.clave, row.disk.numeroSerie, row.errors.join(" ")]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "errores-importacion-discos-gho.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  function updateField<K extends keyof DiskRecord>(key: K, value: DiskRecord[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const today = new Date().toISOString().slice(0, 10);
  const dueCount = data.discos.filter((disk) => disk.proximaRevision && disk.proximaRevision <= today).length;

  return (
    <div className="mx-auto max-w-7xl">
      <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">Inventario técnico · {data.discos.length} registros</p><h1 className="mt-2 text-3xl font-bold text-slate-950">Discos de videovigilancia</h1><p className="mt-2 text-sm text-slate-500">Ubicación, ciclo de vida, salud y mantenimiento en una sola vista.</p><p className={`mt-2 text-xs font-semibold ${apiError ? "text-amber-700" : "text-emerald-700"}`}>{apiError ? `Modo local: ${apiError}` : apiNotice || (loadingDisks ? "Conectando con el backend…" : "Conectado al inventario del servidor")}</p></div>
        <Button icon="+" data-shortcut-new onClick={openNew}>Registrar disco</Button>
      </header>

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="sr-only" htmlFor="disk-search">Buscar disco</label><input id="disk-search" data-shortcut-search value={query} onChange={(event) => setQuery(event.target.value)} className="input" placeholder="Buscar clave, serie, DVR... · /" />
        <label className="sr-only" htmlFor="disk-status">Filtrar estado</label><select id="disk-status" className="input" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>Todos</option>{statusOptions.map((status) => <option key={status}>{status}</option>)}</select>
        <label className="sr-only" htmlFor="disk-terminal">Filtrar terminal</label><select id="disk-terminal" className="input" value={terminalFilter} onChange={(event) => setTerminalFilter(event.target.value)}><option>Todas</option>{Array.from(new Set(data.discos.map((disk) => disk.terminal))).filter(Boolean).map((terminal) => <option key={terminal}>{terminal}</option>)}</select>
        <div className="flex items-center justify-between border-y border-slate-200 px-3 text-sm"><span className="text-slate-500">Pendientes de revision</span><strong className={dueCount ? "text-amber-700" : "text-emerald-700"}>{dueCount}</strong></div>
      </div>

      <section className="mb-5 border-y border-slate-200 bg-white p-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h2 className="font-bold text-slate-900">Importación controlada · CSV y Excel</h2><p className="mt-1 text-xs text-slate-500">Primero se genera una vista previa. Se validan claves, series, columnas, estados, números y fechas antes de confirmar. Límite: 250 filas / 5 MB.</p><p className="mt-1 text-xs text-slate-500">En esta versión solo se crean discos nuevos; las filas duplicadas se rechazan para evitar sobrescribir fichas y movimientos.</p></div><button type="button" className="text-sm font-semibold text-blue-700 underline" onClick={downloadImportTemplate}>Descargar plantilla CSV</button></div>
        <div className="mt-3 flex flex-wrap items-center gap-3"><label className="text-sm font-semibold text-slate-700">Archivo CSV o XLSX<input className="ml-3 text-xs" type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(event) => void readImportFile(event.target.files?.[0])} /></label>{importFileName && <span className="text-xs text-slate-500">{importFileName}</span>}{importRows.length > 0 && <button type="button" disabled={importing || importRows.some((row) => row.errors.length > 0)} onClick={() => void confirmImport()} className="bg-blue-700 px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{importing ? "Importando…" : `Confirmar importación (${importRows.filter((row) => !row.errors.length).length})`}</button>}{importRows.some((row) => row.errors.length) && <button type="button" className="text-xs font-semibold text-red-700 underline" onClick={downloadImportErrors}>Descargar errores CSV</button>}</div>
        {importError && <p role="alert" className="mt-3 border-l-4 border-red-500 bg-red-50 px-3 py-2 text-sm text-red-800">{importError}</p>}
        {importRows.length > 0 && <div className="mt-4 max-h-64 overflow-auto border border-slate-200"><div className="sticky top-0 flex flex-wrap justify-between gap-2 bg-slate-100 px-3 py-2 text-xs font-bold"><span>Vista previa · {importRows.length} filas</span><span className="text-emerald-700">Se crearán: {importRows.filter((row) => !row.errors.length).length}</span><span className="text-blue-700">Se actualizarán: 0</span><span className="text-red-700">Se rechazarán: {importRows.filter((row) => row.errors.length).length}</span></div>{importRows.map((row) => <div key={row.line} className="grid gap-1 border-t border-slate-100 px-3 py-2 text-xs sm:grid-cols-[5rem_1fr_2fr]"><strong>Fila {row.line}</strong><span>{row.disk.clave || "Sin clave"} · {row.disk.numeroSerie || "Sin serie"}</span><span className={row.errors.length ? "text-red-700" : "text-emerald-700"}>{row.errors.length ? row.errors.join(" ") : "Lista para importar"}</span></div>)}</div>}
      </section>

      {(apiError || syncError) && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-900"><span>{apiError || syncError}{lastUpdatedAt ? " Se conserva la última información cargada." : " No se muestran los datos demo en este módulo."}</span><button type="button" className="font-semibold underline" onClick={() => { setApiError(""); retry(); }}>Reintentar conexión</button></div>}
      {lastUpdatedAt && <p className="mb-3 text-right text-xs text-slate-500" aria-live="polite">{isRefreshing ? "Actualizando inventario…" : `Última sincronización: ${lastUpdatedAt.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}`}</p>}

      <div className="overflow-x-auto border-y border-slate-200 bg-white">
        <table className="w-full min-w-[1040px] border-collapse text-left text-sm">
          <thead><tr><th>Disco</th><th>Terminal / ubicacion</th><th>DVR / bahia</th><th>Estado</th><th>SMART / salud</th><th>Uso</th><th>Proxima revision</th><th>Riesgo</th><th>Acciones</th></tr></thead>
          <tbody>{visibleDisks.map((disk) => {
            const risk = getDiskRisk(disk);
            return <tr key={disk.id} className="group cursor-pointer hover:bg-slate-50" onClick={() => { setSelected(disk); }}>
              <td><strong className="block text-slate-900">{disk.clave}</strong><span className="text-xs text-slate-500">{disk.marca} {disk.modelo} · {disk.capacidadGb} GB</span><span className="block text-xs text-slate-400">S/N {disk.numeroSerie || "No asignado"}</span></td>
              <td>{disk.terminal}<span className="block text-xs text-slate-500">{disk.edificio} · {disk.cuarto} · {disk.rack}</span></td><td>{disk.dvr}<span className="block text-xs text-slate-500">{disk.bahia}</span></td>
              <td><span className={`rounded px-2 py-1 text-xs font-semibold ${statusTone[disk.estado]}`}>{disk.estado}</span></td>
              <td><span className={`rounded px-2 py-1 text-xs font-semibold ${smartTone[disk.smart]}`}>{disk.smart}</span><span className="mt-1 block text-xs text-slate-500">{disk.temperaturaC} °C · {disk.sectoresDanados} sectores</span></td>
              <td>{disk.horasUso.toLocaleString("es-MX")} h</td><td>{disk.proximaRevision || "Sin programar"}<span className="block text-xs text-slate-500">{disk.responsableRevision || "Sin responsable"}</span></td>
              <td><span className={`font-semibold ${risk.label === "Alto" ? "text-red-700" : risk.label === "Medio" ? "text-amber-700" : "text-emerald-700"}`}>{risk.label}</span></td>
              <td><div className="flex items-center gap-1 opacity-100 transition-opacity sm:opacity-60 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                <button type="button" className="rounded p-2 text-blue-700 hover:bg-blue-50" aria-label={`Ver ${disk.clave}`} title="Ver ficha" onClick={(event) => { event.stopPropagation(); setSelected(disk); }}>Ver</button>
                <button type="button" className="rounded p-2 text-slate-700 hover:bg-slate-100" aria-label={`Editar ${disk.clave}`} title="Editar ficha" onClick={(event) => { event.stopPropagation(); setSelected(disk); setForm(disk); setEditing(true); }}>✎</button>
                <Link className="rounded p-2 text-cyan-800 hover:bg-cyan-50" aria-label={`Registrar revisión de ${disk.clave}`} title="Registrar revisión" to={`/revisiones/nueva?disk=${encodeURIComponent(disk.id)}`} onClick={(event) => event.stopPropagation()}>↻</Link>
                <Link className="rounded p-2 text-rose-700 hover:bg-rose-50" aria-label={`Reportar incidencia de ${disk.clave}`} title="Reportar incidencia" to={`/incidencias?new=1&disk=${encodeURIComponent(disk.id)}`} onClick={(event) => event.stopPropagation()}>!</Link>
              </div></td>
            </tr>;
          })}</tbody>
        </table>
        {!visibleDisks.length && <p className="p-10 text-center text-sm text-slate-500">No hay discos que coincidan con los filtros.</p>}
      </div>

      {(selected || editing || searchParams.get("new") === "1") && <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/40" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) { setSelected(null); setEditing(false); setSearchParams({}, { replace: true }); } }}>
        <aside className="h-full w-full max-w-3xl overflow-y-auto bg-white shadow-2xl" role="dialog" aria-modal="true" aria-label={editing ? "Formulario de disco" : `Detalle ${selected?.clave}`}>
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-blue-700">{editing ? "Inventario" : "Ficha tecnica"}</p><h2 className="mt-1 text-xl font-bold text-slate-950">{editing ? (form.clave || "Nuevo disco") : selected?.clave}</h2></div><button className="rounded p-2 text-slate-500 hover:bg-slate-100" aria-label="Cerrar" onClick={() => { setSelected(null); setEditing(false); setSearchParams({}, { replace: true }); }}>✕</button></div>
          {editing ? <form onSubmit={saveDisk} className="space-y-6 p-6">
            <FieldGroup title="Identificacion"><div className="grid gap-3 sm:grid-cols-2"><Field label="Clave" value={form.clave} required onChange={(value) => updateField("clave", value)} /><Field label="Numero de serie" value={form.numeroSerie} onChange={(value) => updateField("numeroSerie", value)} /><Field label="Marca" value={form.marca} onChange={(value) => updateField("marca", value)} /><Field label="Modelo" value={form.modelo} onChange={(value) => updateField("modelo", value)} /><Field label="Capacidad (GB)" type="number" value={String(form.capacidadGb || "")} onChange={(value) => updateField("capacidadGb", Number(value))} /></div></FieldGroup>
            <FieldGroup title="Ubicacion fisica"><div className="grid gap-3 sm:grid-cols-2"><Field label="Terminal" value={form.terminal} onChange={(value) => updateField("terminal", value)} /><Field label="Unidad" value={form.unidad} onChange={(value) => updateField("unidad", value)} /><Field label="Edificio" value={form.edificio} onChange={(value) => updateField("edificio", value)} /><Field label="Cuarto" value={form.cuarto} onChange={(value) => updateField("cuarto", value)} /><Field label="Rack" value={form.rack} onChange={(value) => updateField("rack", value)} /><Field label="DVR/NVR" value={form.dvr} onChange={(value) => updateField("dvr", value)} /><Field label="Bahia" value={form.bahia} onChange={(value) => updateField("bahia", value)} /></div></FieldGroup>
            <FieldGroup title="Ciclo de vida y garantia"><div className="grid gap-3 sm:grid-cols-2"><Field label="Fecha de compra" type="date" value={form.fechaCompra} onChange={(value) => updateField("fechaCompra", value)} /><Field label="Fecha de instalacion" type="date" value={form.fechaInstalacion} onChange={(value) => updateField("fechaInstalacion", value)} /><Field label="Fin de garantia" type="date" value={form.fechaGarantia} onChange={(value) => updateField("fechaGarantia", value)} /><Field label="Proveedor" value={form.proveedor ?? ""} onChange={(value) => updateField("proveedor", value)} /><Field label="Factura / folio" value={form.factura ?? ""} onChange={(value) => updateField("factura", value)} /><Field label="Costo de compra (MXN)" type="number" value={String(form.costoCompra ?? 0)} onChange={(value) => updateField("costoCompra", Number(value))} /><Field label="Vida util estimada (anios)" type="number" value={String(form.vidaUtilAnios)} onChange={(value) => updateField("vidaUtilAnios", Number(value))} /><Field label="Fecha de retiro" type="date" value={form.fechaRetiro} onChange={(value) => updateField("fechaRetiro", value)} /><Field label="Motivo de retiro" value={form.motivoRetiro} onChange={(value) => updateField("motivoRetiro", value)} /><label className="block text-sm font-semibold text-slate-700">Estado<select className="input mt-1" value={form.estado} onChange={(event) => updateField("estado", event.target.value as DiskStatus)}>{statusOptions.map((status) => <option key={status}>{status}</option>)}</select></label></div></FieldGroup>
            <FieldGroup title="Salud y mantenimiento"><div className="grid gap-3 sm:grid-cols-2"><Field label="Temperatura (C)" type="number" value={String(form.temperaturaC)} onChange={(value) => updateField("temperaturaC", Number(value))} /><Field label="Horas de uso" type="number" value={String(form.horasUso)} onChange={(value) => updateField("horasUso", Number(value))} /><Field label="Sectores danados" type="number" value={String(form.sectoresDanados)} onChange={(value) => updateField("sectoresDanados", Number(value))} /><label className="block text-sm font-semibold text-slate-700">Estado SMART<select className="input mt-1" value={form.smart} onChange={(event) => updateField("smart", event.target.value as DiskRecord["smart"])}>{["Excelente", "Bueno", "Advertencia", "Critico"].map((smart) => <option key={smart}>{smart}</option>)}</select></label><Field label="Ultima revision" type="date" value={form.ultimaRevision} onChange={(value) => updateField("ultimaRevision", value)} /><Field label="Proxima revision" type="date" value={form.proximaRevision} onChange={(value) => updateField("proximaRevision", value)} /><Field label="Intervalo aprobado (días)" type="number" min={1} max={3650} value={String(form.periodoRevisionDias ?? "")} onChange={(value) => updateField("periodoRevisionDias", value ? Number(value) : undefined)} /><Field label="Responsable" value={form.responsableRevision} onChange={(value) => updateField("responsableRevision", value)} /><Field label="Resultado" value={form.resultadoRevision} onChange={(value) => updateField("resultadoRevision", value)} /></div><p className="mt-2 text-xs text-slate-500">Registra un intervalo solo cuando esté aprobado por GHO. La fecha de próxima revisión puede capturarse según la política vigente sin configurar un intervalo aquí.</p></FieldGroup>
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4"><Button type="button" variant="secondary" onClick={() => setEditing(false)} disabled={savingDisk}>Cancelar</Button><Button type="submit" disabled={savingDisk || !form.clave.trim()}>{savingDisk ? "Guardando…" : "Guardar en PostgreSQL"}</Button></div>
          </form> : selected && <div className="space-y-6 p-6">
            <div className="grid gap-3 sm:grid-cols-3"><Info label="Estado técnico" value={selected.estado} /><Info label="Ciclo de vida" value={selected.etapaCicloVida ?? inferredLifecycleStage(selected)} /><Info label="Índice heurístico" value={`${getDiskRisk(selected).label} · ${getDiskRisk(selected).score}/100; no es probabilidad`} /></div>
            <LifecycleControls key={`${selected.id}:${selected.etapaCicloVida ?? inferredLifecycleStage(selected)}`} disk={selected} disks={data.discos} saving={savingLifecycle} error={lifecycleError} reason={lifecycleReason} substituteId={lifecycleSubstituteId} onReasonChange={setLifecycleReason} onSubstituteChange={setLifecycleSubstituteId} onSave={async (stage, reason, substituteId) => {
              setSavingLifecycle(true);
              setLifecycleError("");
              try {
                const updated = await updateDiskLifecycle(selected.id, { etapa: stage, motivo: reason, discoSustitutoId: substituteId || undefined });
                setSelected(updated);
                setData((current) => ({ ...current, discos: current.discos.map((disk) => disk.id === updated.id ? updated : disk) }));
                setLifecycleReason("");
                setLifecycleSubstituteId("");
              } catch (error) {
                setLifecycleError(error instanceof Error ? error.message : "No se pudo actualizar el ciclo de vida.");
              } finally {
                setSavingLifecycle(false);
              }
            }} />
            <FieldGroup title="Ubicacion fisica"><div className="grid gap-3 sm:grid-cols-2"><Info label="Terminal" value={selected.terminal} /><Info label="Unidad" value={selected.unidad} /><Info label="Edificio / cuarto" value={`${selected.edificio} / ${selected.cuarto}`} /><Info label="Rack" value={selected.rack} /><Info label="DVR / bahia" value={`${selected.dvr} / ${selected.bahia}`} /><Info label="Serie" value={selected.numeroSerie} /></div></FieldGroup>
            <FieldGroup title="Salud actual"><div className="grid gap-3 sm:grid-cols-4"><Info label="Temperatura" value={`${selected.temperaturaC} °C`} /><Info label="Horas de uso" value={`${selected.horasUso.toLocaleString("es-MX")} h`} /><Info label="Sectores danados" value={String(selected.sectoresDanados)} /><Info label="Revision proxima" value={selected.proximaRevision} /></div></FieldGroup>
            <FieldGroup title="Ciclo de vida"><div className="grid gap-3 sm:grid-cols-2"><Info label="Compra" value={selected.fechaCompra} /><Info label="Instalacion" value={selected.fechaInstalacion} /><Info label="Garantia" value={selected.fechaGarantia} /><Info label="Vida util" value={`${selected.vidaUtilAnios} anios`} /><Info label="Retiro" value={selected.fechaRetiro || "Activo"} /><Info label="Motivo" value={selected.motivoRetiro || "—"} /></div></FieldGroup>
            <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => { setForm(selected); setEditing(true); }}>Editar ficha</Button><Button variant="warning" onClick={() => { const request = { id: `REP-${new Date().getFullYear()}-${String(data.reemplazos.length + 1).padStart(3, "0")}`, discoId: selected.id, etapa: "Solicitud" as const, responsable: "Tecnico asignado", fecha: today, costoEstimado: selected.costoCompra }; setData((current) => ({ ...current, reemplazos: [request, ...current.reemplazos], historial: [{ id: crypto.randomUUID(), discoId: selected.id, fecha: today, accion: "Reemplazo solicitado", usuario: "Tecnico asignado", descripcion: `Solicitud ${request.id} creada.` }, ...current.historial] })); }}>Solicitar reemplazo</Button></div>
            <FieldGroup title="Codigo QR"><div className="flex flex-wrap items-center gap-4"><div className="border border-slate-200 bg-white p-3"><QRCodeSVG value={`${window.location.origin}/discos?disk=${encodeURIComponent(selected.id)}`} size={112} level="M" /></div><p className="max-w-sm text-sm text-slate-600">El QR identifica esta ficha. Al abrirlo en esta aplicacion se podra consultar ubicacion, revisiones e historial.</p></div></FieldGroup>
            <FieldGroup title="Expediente digital">
              {dossierLoading && <p role="status" className="text-sm text-slate-500">Consultando revisiones, incidencias y órdenes relacionadas…</p>}
              {dossierError && <p role="alert" className="border-l-4 border-red-500 bg-red-50 px-3 py-2 text-sm text-red-800">{dossierError}</p>}
              {dossier && <>
                <div className="grid gap-3 sm:grid-cols-3"><Info label="Revisiones" value={String(dossier.reviews.length)} /><Info label="Incidencias" value={String(dossier.incidents.length)} /><Info label="Órdenes relacionadas" value={String(dossier.orders.length)} /></div>
                <h4 className="mt-5 text-xs font-bold uppercase tracking-wider text-slate-500">Línea de tiempo</h4>
                {dossierTimeline.length ? <ol className="mt-2 space-y-3 border-l-2 border-blue-100 pl-4">{dossierTimeline.map((event) => <li key={event.key} className="relative"><span className="absolute -left-[1.35rem] top-1.5 h-2 w-2 rounded-full bg-blue-600" /><p className="text-xs font-semibold text-slate-900">{event.title}</p><p className="mt-1 text-[11px] text-slate-500">{event.date} · {event.detail}</p></li>)}</ol> : <p className="mt-2 text-sm text-slate-500">Este disco todavía no tiene revisiones, incidencias ni órdenes registradas.</p>}
                {dossier.reviews.length > 0 && <div className="mt-5 space-y-3"><h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Evidencia de revisiones</h4>{dossier.reviews.map((review) => <article key={review.id} className="border border-slate-200 px-3 py-2"><p className="text-xs font-semibold text-slate-900">{review.fecha} · {review.resultado} · {review.responsable}</p><p className="mt-1 text-xs text-slate-600">{review.observaciones || "Sin observaciones"}</p><AssetPhotoGallery assetId={`review:${review.id}`} assetLabel={`revisión ${review.id}`} /></article>)}</div>}
                {dossier.incidents.length > 0 && <div className="mt-5 space-y-3"><h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Incidencias y seguimiento</h4>{dossier.incidents.map((incident) => <article key={incident.id} className="border border-slate-200 px-3 py-2"><p className="text-xs font-semibold text-slate-900">{incident.id} · {incident.tipo} · {incident.estado}</p><p className="mt-1 text-xs text-slate-600">{incident.descripcion}</p><AssetPhotoGallery assetId={`incidencia:${incident.id}`} assetLabel={`incidencia ${incident.id}`} /></article>)}</div>}
                {dossier.orders.length > 0 && <div className="mt-5 space-y-3"><h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Órdenes de trabajo</h4>{dossier.orders.map((order) => <article key={order.id} className="border border-slate-200 px-3 py-2"><p className="text-xs font-semibold text-slate-900">{order.id} · {order.titulo} · {order.estado}</p><p className="mt-1 text-xs text-slate-600">{order.responsable} · Vence {order.vencimiento}</p><AssetPhotoGallery assetId={`orden_trabajo:${order.id}`} assetLabel={`orden ${order.id}`} /></article>)}</div>}
              </>}
            </FieldGroup>
            <AssetPhotoGallery assetId={`disk:${selected.id}`} assetLabel={selected.clave} />
          </div>}
        </aside>
      </div>}
    </div>
  );
}

function inferredLifecycleStage(disk: DiskRecord): LifecycleStage {
  if (disk.estado === "Retirado" || disk.estado === "Destruido") return "Retirado";
  return disk.terminal || disk.unidad ? "Asignado" : "Disponible";
}

function LifecycleControls({
  disk, disks, saving, error, reason, substituteId, onReasonChange, onSubstituteChange, onSave,
}: {
  disk: DiskRecord;
  disks: DiskRecord[];
  saving: boolean;
  error: string;
  reason: string;
  substituteId: string;
  onReasonChange: (value: string) => void;
  onSubstituteChange: (value: string) => void;
  onSave: (stage: LifecycleStage, reason: string, substituteId: string) => Promise<void>;
}) {
  const currentStage = disk.etapaCicloVida ?? inferredLifecycleStage(disk);
  const [nextStage, setNextStage] = useState<LifecycleStage>(currentStage);

  const transitions: Record<LifecycleStage, LifecycleStage[]> = {
    Disponible: ["Asignado", "Pendiente de revisión", "Con incidencia", "Retirado"],
    Asignado: ["Disponible", "Pendiente de revisión", "En revisión", "Con incidencia", "En reparación", "Retirado"],
    "Pendiente de revisión": ["Asignado", "En revisión", "Con incidencia", "Retirado"],
    "En revisión": ["Asignado", "Pendiente de revisión", "Con incidencia", "En reparación", "Retirado"],
    "Con incidencia": ["Asignado", "Pendiente de revisión", "En revisión", "En reparación", "Retirado"],
    "En reparación": ["Asignado", "Pendiente de revisión", "En revisión", "Con incidencia", "Retirado"],
    Retirado: [],
  };
  const allowedStages = disk.etapaCicloVida ? transitions[currentStage] : lifecycleStages.filter((stage) => stage !== currentStage);
  const replacements = disks.filter((item) => item.id !== disk.id && item.estado !== "Retirado" && item.estado !== "Destruido");

  return <FieldGroup title="Gestión del ciclo de vida">
    <div className="grid gap-3 sm:grid-cols-2">
      <Info label="Etapa actual" value={currentStage} />
      <Info label="Desde" value={disk.fechaInicioEtapa || "Sin fecha registrada"} />
      {disk.fechaInicioEtapa && <Info label="Días en etapa" value={String(daysInLifecycleStage(disk.fechaInicioEtapa))} />}
      {disk.discoSustitutoId && <Info label="Disco sustituto" value={disks.find((item) => item.id === disk.discoSustitutoId)?.clave ?? disk.discoSustitutoId} />}
      <label className="block text-sm font-semibold text-slate-700">Nueva etapa
        <select className="input mt-1" value={nextStage} disabled={!allowedStages.length || saving} onChange={(event) => setNextStage(event.target.value as LifecycleStage)}>
          <option value={currentStage}>{currentStage}</option>
          {allowedStages.map((stage) => <option key={stage} value={stage}>{stage}</option>)}
        </select>
      </label>
      <label className="block text-sm font-semibold text-slate-700">Motivo del cambio
        <textarea className="input mt-1" rows={2} minLength={5} maxLength={500} required value={reason} disabled={!allowedStages.length || saving} onChange={(event) => onReasonChange(event.target.value)} placeholder="Describe el motivo operativo" />
      </label>
      {nextStage === "Retirado" && <label className="block text-sm font-semibold text-slate-700 sm:col-span-2">Disco sustituto (opcional)
        <select className="input mt-1" value={substituteId} disabled={saving} onChange={(event) => onSubstituteChange(event.target.value)}>
          <option value="">Sin sustituto</option>
          {replacements.map((item) => <option key={item.id} value={item.id}>{item.clave}</option>)}
        </select>
      </label>}
    </div>
    {!allowedStages.length && <p className="mt-3 text-sm text-slate-500">Un disco retirado no admite nuevas transiciones.</p>}
    <p className="mt-3 text-xs text-slate-500">El tiempo en etapa queda registrado; las alertas por permanencia requieren un umbral aprobado por GHO.</p>
    {error && <p role="alert" className="mt-3 border-l-4 border-red-500 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
    <div className="mt-3 flex justify-end"><Button disabled={saving || !allowedStages.length || nextStage === currentStage || reason.trim().length < 5} onClick={() => void onSave(nextStage, reason.trim(), substituteId)}>{saving ? "Guardando etapa…" : "Actualizar ciclo de vida"}</Button></div>
  </FieldGroup>;
}

function daysInLifecycleStage(startedAt: string): number {
  const start = new Date(`${startedAt.slice(0, 10)}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.max(0, Math.floor((today.getTime() - start.getTime()) / 86_400_000));
}

function Field({ label, value, onChange, type = "text", required = false, min, max }: { label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean; min?: number; max?: number }) {
  return <label className="block text-sm font-semibold text-slate-700">{label}<input className="input mt-1" type={type} value={value} onChange={(event) => onChange(event.target.value)} required={required} min={min} max={max} /></label>;
}

function FieldGroup({ title, children }: { title: string; children: ReactNode }) {
  return <section className="border-t border-slate-200 pt-4"><h3 className="mb-3 text-sm font-bold text-slate-900">{title}</h3>{children}</section>;
}

function Info({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 border-l-2 border-slate-200 pl-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 truncate text-sm font-semibold text-slate-900">{value || "—"}</p></div>;
}
