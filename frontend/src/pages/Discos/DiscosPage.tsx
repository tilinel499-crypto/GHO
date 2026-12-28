import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { QRCodeSVG } from "qrcode.react";
import { createDiskCaptureQrUrl } from "../../utils/diskQr";
import type { ReactNode } from "react";
import { useOperations, getDiskRisk, type DiskRecord, type DiskStatus, type LifecycleStage } from "../../context/OperationsContext";
import Button from "../../components/ui/Button";
import AssetWorkspaceNav from "../../components/common/AssetWorkspaceNav";
import AssetPhotoGallery from "../../components/common/AssetPhotoGallery";
import SharedCatalogField from "../../components/common/SharedCatalogField";
import DiskGovernancePanel from "./DiskGovernancePanel";
import DiskActivityReport, { type DiskActivityDossier } from "./DiskActivityReport";
import DiskFavoriteButton from "./DiskFavoriteButton";
import { applyComparedDiskImport, createDisk, createDiskWithIdentifier, deleteUserPreference, fetchDiskEvents, fetchDisks, fetchIncidents, fetchMovements, fetchRecorderOptions, fetchReviews, fetchUserPreferences, fetchWorkOrders, importDisks, previewExcelDiskImport, saveUserPreference, updateDisk, updateDiskLifecycle, updateDisksInBulk, type BulkDiskUpdate, type RecorderOption } from "../../services/api";
import { useApiPolling } from "../../hooks/useApiPolling";
import { diskCsvTemplate, diskImportFields, parseDiskRows, readDiskCsvRows, readDiskPasteRows, suggestDiskImportMapping, type DiskImportMapping, type DiskImportRow } from "../../utils/diskCsvImport";

const statusOptions: DiskStatus[] = ["Nuevo", "Operativo", "En observacion", "Proximo a reemplazo", "Retirado", "Destruido"];
const lifecycleStages: LifecycleStage[] = ["Disponible", "Asignado", "Pendiente de revisión", "En revisión", "Con incidencia", "En reparación", "Retirado"];
const smartTone: Record<string, string> = { Excelente: "bg-emerald-100 text-emerald-800", Bueno: "bg-green-100 text-green-800", Advertencia: "bg-amber-100 text-amber-800", Critico: "bg-red-100 text-red-800" };
const statusTone: Record<string, string> = { Nuevo: "bg-sky-100 text-sky-800", Operativo: "bg-emerald-100 text-emerald-800", "En observacion": "bg-amber-100 text-amber-800", "Proximo a reemplazo": "bg-orange-100 text-orange-800", Retirado: "bg-slate-200 text-slate-700", Destruido: "bg-red-100 text-red-800" };

const blankDisk = (): DiskRecord => ({ id: crypto.randomUUID(), clave: "", marca: "", modelo: "", capacidadGb: 0, tipoDisco: "HDD", numeroSerie: "", unidad: "", terminal: "", edificio: "", cuarto: "", rack: "", dvr: "", bahia: "", grabadorId: "", fechaCompra: "", fechaInstalacion: "", fechaGarantia: "", vidaUtilAnios: 4, fechaRetiro: "", motivoRetiro: "", estado: "Nuevo", temperaturaC: 0, horasUso: 0, smart: "Bueno", sectoresDanados: 0, ultimaRevision: "", proximaRevision: "", responsableRevision: "", resultadoRevision: "", proveedor: "", factura: "", costoCompra: 0 });
type BulkEditableField = Exclude<keyof BulkDiskUpdate, "discoIds" | "motivo">;
type SavedDiskFilters = { query: string; status: string; terminal: string; brand: string; capacityMin: string; capacityMax: string; purchaseFrom: string; purchaseTo: string };
type SavedExportPreset = { id: string; name: string; columns: (keyof DiskRecord)[]; filters: SavedDiskFilters };

const exportableDiskFields: { key: keyof DiskRecord; label: string }[] = [
  { key: "clave", label: "Clave" },
  { key: "numeroSerie", label: "Número de serie" },
  { key: "marca", label: "Marca" },
  { key: "modelo", label: "Modelo" },
  { key: "capacidadGb", label: "Capacidad (GB)" },
  { key: "tipoDisco", label: "Tipo de disco" },
  { key: "terminal", label: "Terminal actual (ubicación)" },
  { key: "unidad", label: "Unidad" },
  { key: "ubicacionResguardo", label: "Ubicación de resguardo" },
  { key: "estado", label: "Estado" },
  { key: "etapaCicloVida", label: "Etapa de ciclo de vida" },
  { key: "responsableRevision", label: "Responsable" },
  { key: "proveedor", label: "Proveedor" },
  { key: "factura", label: "Factura" },
  { key: "fechaCompra", label: "Fecha de compra" },
  { key: "fechaInstalacion", label: "Fecha de instalación" },
  { key: "fechaGarantia", label: "Fin de garantía" },
  { key: "costoCompra", label: "Costo de compra" },
];

function isSavedExportPreset(value: unknown): value is SavedExportPreset {
  if (typeof value !== "object" || value === null || !("id" in value) || !("name" in value)
    || !("columns" in value) || !("filters" in value)) return false;
  const candidate = value as { id: unknown; name: unknown; columns: unknown; filters: unknown };
  if (typeof candidate.id !== "string" || typeof candidate.name !== "string" || !Array.isArray(candidate.columns)
    || !candidate.columns.every((column: unknown) => exportableDiskFields.some((field) => field.key === column))
    || typeof candidate.filters !== "object" || candidate.filters === null) return false;
  const filters = candidate.filters as Record<string, unknown>;
  return ["query", "status", "terminal", "brand", "capacityMin", "capacityMax", "purchaseFrom", "purchaseTo"]
    .every((key) => typeof filters[key] === "string");
}

function BulkTextControl({ label, value, onToggle, onChange }: {
  label: string;
  value: string | undefined;
  onToggle: (enabled: boolean) => void;
  onChange: (value: string) => void;
}) {
  return <div className="space-y-1">
    <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
      <input type="checkbox" checked={value !== undefined} onChange={(event) => onToggle(event.target.checked)} />
      {label}
    </label>
    {value !== undefined && <input className="input" value={value} onChange={(event) => onChange(event.target.value)} />}
  </div>;
}

function BulkNumberControl({ label, value, min, max, step = 1, onToggle, onChange }: {
  label: string;
  value: number | undefined;
  min: number;
  max?: number;
  step?: number;
  onToggle: (enabled: boolean) => void;
  onChange: (value: number) => void;
}) {
  return <div className="space-y-1">
    <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
      <input type="checkbox" checked={value !== undefined} onChange={(event) => onToggle(event.target.checked)} />
      {label}
    </label>
    {value !== undefined && <input className="input" type="number" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />}
  </div>;
}

export function DiscosPage() {
  const { data, setData } = useOperations();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("Todos");
  const [terminalFilter, setTerminalFilter] = useState("Todas");
  const [brandFilter, setBrandFilter] = useState("Todas");
  const [capacityMin, setCapacityMin] = useState("");
  const [capacityMax, setCapacityMax] = useState("");
  const [purchaseFrom, setPurchaseFrom] = useState("");
  const [purchaseTo, setPurchaseTo] = useState("");
  const [selectedDiskIds, setSelectedDiskIds] = useState<Set<string>>(new Set());
  const [bulkDraft, setBulkDraft] = useState<Partial<Pick<BulkDiskUpdate, BulkEditableField>>>({});
  const [bulkReason, setBulkReason] = useState("");
  const [bulkEditorOpen, setBulkEditorOpen] = useState(false);
  const [bulkPreviewOpen, setBulkPreviewOpen] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [exportColumns, setExportColumns] = useState<(keyof DiskRecord)[]>(["clave", "numeroSerie", "marca", "modelo", "capacidadGb", "terminal", "estado"]);
  const [exportPresetName, setExportPresetName] = useState("");
  const [savedExportState, setSavedExportState] = useState<{ presets: SavedExportPreset[]; error: string }>({ presets: [], error: "" });
  const [selected, setSelected] = useState<DiskRecord | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<DiskRecord>(blankDisk);
  const [recorderOptions, setRecorderOptions] = useState<RecorderOption[]>([]);
  const [databaseDiskIds, setDatabaseDiskIds] = useState<Set<string>>(new Set());
  const [savingDisk, setSavingDisk] = useState(false);
  const [apiError, setApiError] = useState("");
  const [apiNotice, setApiNotice] = useState("");
  const [importRows, setImportRows] = useState<DiskImportRow[]>([]);
  const [rawImportRows, setRawImportRows] = useState<string[][]>([]);
  const [importMapping, setImportMapping] = useState<DiskImportMapping>([]);
  const [importFileName, setImportFileName] = useState("");
  const [selectedImportFile, setSelectedImportFile] = useState<File | null>(null);
  const [importMode, setImportMode] = useState<"create" | "compare">("create");
  const [importReason, setImportReason] = useState("");
  const [importError, setImportError] = useState("");
  const [importing, setImporting] = useState(false);
  const [pastedImportText, setPastedImportText] = useState("");
  const [keepLocationAfterSave, setKeepLocationAfterSave] = useState(false);
  const [lifecycleReason, setLifecycleReason] = useState("");
  const [lifecycleSubstituteId, setLifecycleSubstituteId] = useState("");
  const [savingLifecycle, setSavingLifecycle] = useState(false);
  const [lifecycleError, setLifecycleError] = useState("");
  const [savedDraft, setSavedDraft] = useState<DiskRecord | null>(null);
  const [draftError, setDraftError] = useState("");
  const [dossier, setDossier] = useState<DiskActivityDossier | null>(null);
  const [dossierLoading, setDossierLoading] = useState(false);
  const [dossierError, setDossierError] = useState("");
  const [activityRefreshSignal, setActivityRefreshSignal] = useState(0);
  const hasLoadedDisks = useRef(false);
  const selectedDiskId = selected?.id;
  const selectedDiskKey = selected?.clave;
  const identifierFromCapture = searchParams.get("identifier")?.trim() ?? "";
  const canRegisterWithIdentifier = user?.rol === "Administrador" || user?.rol === "Supervisor";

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
    let active = true;
    fetchUserPreferences("EXPORTACION").then((items) => {
      const presets = items.flatMap((item) => {
        try {
          const parsed: unknown = JSON.parse(item.valor);
          return isSavedExportPreset(parsed) ? [parsed] : [];
        } catch {
          return [];
        }
      });
      if (active) setSavedExportState({ presets, error: "" });
    }).catch((loadError: unknown) => {
      if (active) setSavedExportState({ presets: [], error: loadError instanceof Error ? `No se pudieron cargar configuraciones de tu cuenta: ${loadError.message}` : "No se pudieron cargar las configuraciones de tu cuenta." });
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetchRecorderOptions()
      .then((recorders) => {
        if (active) setRecorderOptions(recorders);
      })
      .catch((loadError: unknown) => {
        if (active) setApiError(loadError instanceof Error
          ? `No se pudieron cargar los grabadores para asociar bandejas: ${loadError.message}`
          : "No se pudieron cargar los grabadores para asociar bandejas.");
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetchUserPreferences("BORRADOR").then((items) => {
      const draft = items.find((item) => item.clave === "disco-nuevo");
      if (!draft) return;
      const parsed: unknown = JSON.parse(draft.valor);
      if (typeof parsed === "object" && parsed !== null && "clave" in parsed
        && typeof parsed.clave === "string" && "id" in parsed && typeof parsed.id === "string") {
        if (active) setSavedDraft(parsed as DiskRecord);
      }
    }).catch((loadError: unknown) => {
      if (active) setDraftError(loadError instanceof Error ? `No se pudo consultar el borrador: ${loadError.message}` : "No se pudo consultar el borrador guardado.");
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!editing || savingDisk || databaseDiskIds.has(form.id)) return;
    const timer = window.setTimeout(() => {
      saveUserPreference({ tipo: "BORRADOR", clave: "disco-nuevo", valor: JSON.stringify(form) })
        .then(() => setSavedDraft(form))
        .catch((saveError: unknown) => {
          setDraftError(saveError instanceof Error ? `No se pudo guardar el borrador: ${saveError.message}` : "No se pudo guardar el borrador en tu cuenta.");
        });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [databaseDiskIds, editing, form, savingDisk]);

  useEffect(() => {
    const diskId = searchParams.get("disk");
    const disk = data.discos.find((item) => item.id === diskId);
    if (disk) setSelected(disk);
    if (searchParams.get("new") === "1") {
      if (identifierFromCapture && !canRegisterWithIdentifier) {
        setEditing(false);
        setApiError("Solo Administración o Supervisión puede registrar un disco desde un identificador no reconocido.");
        return;
      }
      setForm(blankDisk());
      setEditing(true);
    }
  }, [canRegisterWithIdentifier, data.discos, identifierFromCapture, searchParams]);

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

  const filterValidationError = capacityMin && capacityMax && Number(capacityMin) > Number(capacityMax)
    ? "La capacidad mínima no puede ser mayor que la máxima."
    : purchaseFrom && purchaseTo && purchaseFrom > purchaseTo
      ? "La fecha inicial de compra no puede ser posterior a la fecha final."
      : "";
  const visibleDisks = useMemo(() => data.discos.filter((disk) => {
    if (filterValidationError) return false;
    const text = `${disk.clave} ${disk.numeroSerie} ${disk.marca} ${disk.modelo} ${disk.dvr} ${disk.ubicacionResguardo ?? ""}`.toLowerCase();
    const matchesCapacity = (!capacityMin || disk.capacidadGb >= Number(capacityMin))
      && (!capacityMax || disk.capacidadGb <= Number(capacityMax));
    const matchesPurchaseDate = (!purchaseFrom || Boolean(disk.fechaCompra && disk.fechaCompra >= purchaseFrom))
      && (!purchaseTo || Boolean(disk.fechaCompra && disk.fechaCompra <= purchaseTo));
    return text.includes(query.toLowerCase())
      && (statusFilter === "Todos" || disk.estado === statusFilter)
      && (terminalFilter === "Todas" || disk.terminal === terminalFilter)
      && (brandFilter === "Todas" || disk.marca === brandFilter)
      && matchesCapacity && matchesPurchaseDate;
  }), [data.discos, query, statusFilter, terminalFilter, brandFilter, capacityMin, capacityMax, purchaseFrom, purchaseTo, filterValidationError]);
  function openNew() {
    setForm(blankDisk());
    setSelected(null);
    setEditing(true);
    setSearchParams({ new: "1" }, { replace: true });
  }

  function openDuplicate(disk: DiskRecord) {
    const draft = blankDisk();
    setForm({
      ...draft,
      marca: disk.marca,
      modelo: disk.modelo,
      capacidadGb: disk.capacidadGb,
      tipoDisco: disk.tipoDisco ?? "HDD",
      vidaUtilAnios: disk.vidaUtilAnios,
      proveedor: disk.proveedor,
      factura: disk.factura,
      costoCompra: disk.costoCompra,
    });
    setSelected(null);
    setEditing(true);
    setSearchParams({}, { replace: true });
  }

  function resumeDraft() {
    if (!savedDraft) return;
    setForm(savedDraft);
    setSelected(null);
    setEditing(true);
    setSearchParams({}, { replace: true });
  }

  async function discardDraft() {
    try {
      await deleteUserPreference("BORRADOR", "disco-nuevo");
      setSavedDraft(null);
      setDraftError("");
    } catch (error) {
      setDraftError(error instanceof Error ? `No se pudo descartar el borrador: ${error.message}` : "No se pudo descartar el borrador.");
    }
  }

  async function saveDisk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.grabadorId && !recorderOptions.some((recorder) => recorder.id === form.grabadorId)) {
      setApiError("No se pudo validar el grabador asociado. Espera a que cargue el catálogo o vuelve a intentarlo.");
      return;
    }
    setSavingDisk(true);
    setApiError("");
    setApiNotice("");
    const isExisting = databaseDiskIds.has(form.id);
    try {
      const savedDisk = isExisting
        ? await updateDisk(form)
        : identifierFromCapture
          ? await createDiskWithIdentifier(form, "ETIQUETA", identifierFromCapture)
          : await createDisk(form);
      setData((current) => ({
        ...current,
        discos: isExisting ? current.discos.map((disk) => disk.id === savedDisk.id ? savedDisk : disk) : [savedDisk, ...current.discos],
        auditoria: [{ id: crypto.randomUUID(), usuario: "Carlos Cruz", accion: isExisting ? "Ficha de disco actualizada" : "Disco registrado en PostgreSQL", activo: savedDisk.clave, fecha: `${today} 12:00`, antes: isExisting ? "Ficha previa" : "—", despues: `${savedDisk.estado} · ${savedDisk.terminal}` }, ...current.auditoria],
        historial: [{ id: crypto.randomUUID(), discoId: savedDisk.id, fecha: today, accion: isExisting ? "Ficha actualizada" : "Disco registrado", usuario: "Carlos Cruz", descripcion: `${savedDisk.clave} · ${savedDisk.terminal} · ${savedDisk.dvr || "Grabador pendiente"}` }, ...current.historial],
      }));
      setDatabaseDiskIds((current) => new Set(current).add(savedDisk.id));
      if (!isExisting && keepLocationAfterSave) {
        setForm({ ...blankDisk(), terminal: savedDisk.terminal, unidad: savedDisk.unidad, edificio: savedDisk.edificio, cuarto: savedDisk.cuarto, rack: savedDisk.rack, dvr: savedDisk.dvr, grabadorId: savedDisk.grabadorId ?? "", bahia: "", tipoDisco: "HDD" });
        setEditing(true);
        setSelected(null);
      } else {
        setEditing(false);
        setSelected(savedDisk);
      }
      setSearchParams({}, { replace: true });
      setApiNotice(isExisting
        ? "Cambios guardados en PostgreSQL."
        : identifierFromCapture
          ? "Disco e identificador físico guardados en PostgreSQL."
          : "Disco guardado en PostgreSQL.");
      if (!isExisting) {
        try {
          await deleteUserPreference("BORRADOR", "disco-nuevo");
          setSavedDraft(null);
          setDraftError("");
        } catch (draftCleanupError) {
          setDraftError(draftCleanupError instanceof Error
            ? `El disco se guardó, pero el borrador no pudo limpiarse: ${draftCleanupError.message}`
            : "El disco se guardó, pero el borrador no pudo limpiarse.");
        }
      }
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "No se pudo guardar el disco.");
    } finally {
      setSavingDisk(false);
    }
  }

  async function readImportFile(file?: File, mode: "create" | "compare" = importMode) {
    setImportRows([]);
    setRawImportRows([]);
    setImportMapping([]);
    setImportError("");
    setSelectedImportFile(file ?? null);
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
      const rows = extension === "xlsx" ? await previewExcelDiskImport(file) : readDiskCsvRows(await file.text());
      const mapping = suggestDiskImportMapping(rows[0] ?? []);
      setRawImportRows(rows);
      setImportMapping(mapping);
      setImportRows(parseDiskRows(rows, data.discos, mode, mapping));
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "No se pudo leer el archivo CSV.");
    }
  }

  function processPastedImport() {
    setImportRows([]);
    setImportError("");
    setSelectedImportFile(null);
    try {
      const rows = readDiskPasteRows(pastedImportText);
      const mapping = suggestDiskImportMapping(rows[0] ?? []);
      setRawImportRows(rows);
      setImportMapping(mapping);
      setImportFileName("Pegado desde Excel");
      setImportRows(parseDiskRows(rows, data.discos, importMode, mapping));
    } catch (error) {
      setRawImportRows([]);
      setImportMapping([]);
      setImportFileName("");
      setImportError(error instanceof Error ? error.message : "No se pudo procesar la tabla pegada.");
    }
  }

  function updatePastedCell(rowIndex: number, columnIndex: number, value: string) {
    const updatedRows = rawImportRows.map((row) => [...row]);
    updatedRows[rowIndex][columnIndex] = value;
    setRawImportRows(updatedRows);
    try {
      setImportRows(parseDiskRows(updatedRows, data.discos, importMode, importMapping));
      setImportError("");
    } catch (error) {
      setImportRows([]);
      setImportError(error instanceof Error ? error.message : "No se pudo validar la tabla editada.");
    }
  }

  function updateImportMapping(index: number, field: DiskImportMapping[number]) {
    const mapping = [...importMapping];
    mapping[index] = field;
    setImportMapping(mapping);
    try {
      setImportRows(parseDiskRows(rawImportRows, data.discos, importMode, mapping));
      setImportError("");
    } catch (error) {
      setImportRows([]);
      setImportError(error instanceof Error ? error.message : "No se pudo aplicar la asignación de columnas.");
    }
  }

  async function confirmImport() {
    const applicableRows = importRows.filter((row) => !row.errors.length && row.action !== "unchanged");
    if (!applicableRows.length || importRows.some((row) => row.errors.length)
      || (importMode === "compare" && importReason.trim().length < 5)) return;
    setImporting(true);
    setImportError("");
    try {
      const saved = importMode === "compare"
        ? await applyComparedDiskImport(
          applicableRows.filter((row) => row.action === "create").map((row) => row.disk),
          applicableRows.filter((row): row is DiskImportRow & { existingDiskId: string } =>
            row.action === "update" && Boolean(row.existingDiskId))
            .map((row) => ({ discoId: row.existingDiskId, disco: row.disk })),
          importReason.trim(),
        )
        : await importDisks(applicableRows.map((row) => row.disk));
      const savedById = new Map(saved.map((disk) => [disk.id, disk]));
      setData((current) => {
        const updatedDisks = current.discos.map((disk) => savedById.get(disk.id) ?? disk);
        const existingIds = new Set(current.discos.map((disk) => disk.id));
        const newDisks = saved.filter((disk) => !existingIds.has(disk.id));
        return { ...current, discos: [...newDisks, ...updatedDisks] };
      });
      setDatabaseDiskIds((current) => new Set([...current, ...saved.map((disk) => disk.id)]));
      setApiNotice(importMode === "compare"
        ? `Importación aplicada: ${applicableRows.filter((row) => row.action === "create").length} altas y ${applicableRows.filter((row) => row.action === "update").length} actualizaciones. Los ausentes no se modificaron.`
        : `${saved.length} discos se importaron correctamente.`);
      setImportRows([]);
      setImportFileName("");
      setSelectedImportFile(null);
      setImportReason("");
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

  function setBulkTextField(field: Exclude<BulkEditableField, "estado" | "vidaUtilAnios" | "costoCompra" | "fechaCompra" | "fechaInstalacion" | "fechaGarantia">, enabled: boolean, value?: string) {
    setBulkDraft((current) => {
      const next = { ...current };
      if (!enabled) delete next[field];
      else next[field] = value ?? "";
      return next;
    });
    setBulkPreviewOpen(false);
  }

  function setBulkNumberField(field: "vidaUtilAnios" | "costoCompra", enabled: boolean, value?: number) {
    setBulkDraft((current) => {
      const next = { ...current };
      if (!enabled) delete next[field];
      else next[field] = value ?? (field === "vidaUtilAnios" ? 4 : 0);
      return next;
    });
    setBulkPreviewOpen(false);
  }

  function setBulkStatus(enabled: boolean, value?: DiskStatus) {
    setBulkDraft((current) => {
      const next = { ...current };
      if (!enabled) delete next.estado;
      else next.estado = value ?? "Operativo";
      return next;
    });
    setBulkPreviewOpen(false);
  }

  function toggleVisibleSelection(checked: boolean) {
    const newSelectionCount = selectedDiskIds.size + visibleDisks.filter((disk) =>
      databaseDiskIds.has(disk.id) && !selectedDiskIds.has(disk.id),
    ).length;
    if (checked && newSelectionCount > 250) {
      setApiError("La edición masiva permite seleccionar hasta 250 discos por operación.");
      return;
    }
    setSelectedDiskIds((current) => {
      const next = new Set(current);
      visibleDisks.filter((disk) => databaseDiskIds.has(disk.id)).forEach((disk) => {
        if (checked) next.add(disk.id);
        else next.delete(disk.id);
      });
      return next;
    });
  }

  async function confirmBulkUpdate() {
    const disksToUpdate = data.discos.filter((disk) => selectedDiskIds.has(disk.id) && databaseDiskIds.has(disk.id));
    if (!disksToUpdate.length || !Object.keys(bulkDraft).length || !bulkReason.trim()) return;
    setBulkSaving(true);
    setApiError("");
    setApiNotice("");
    try {
      const updated = await updateDisksInBulk({
        discoIds: disksToUpdate.map((disk) => Number(disk.id)),
        ...bulkDraft,
        motivo: bulkReason.trim(),
      });
      const updatedById = new Map(updated.map((disk) => [disk.id, disk]));
      setData((current) => ({ ...current, discos: current.discos.map((disk) => updatedById.get(disk.id) ?? disk) }));
      setSelectedDiskIds(new Set());
      setBulkDraft({});
      setBulkReason("");
      setBulkEditorOpen(false);
      setBulkPreviewOpen(false);
      setApiNotice(`Se actualizaron ${updated.length} discos. Cada cambio quedó registrado en la bitácora.`);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "No se pudo completar la edición masiva.");
    } finally {
      setBulkSaving(false);
    }
  }

  function downloadFilteredExport() {
    const columns = exportableDiskFields.filter((field) => exportColumns.includes(field.key));
    if (!columns.length) {
      setApiError("Selecciona al menos una columna para exportar.");
      return;
    }
    const csvCell = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const rows = [
      columns.map((field) => field.label),
      ...visibleDisks.map((disk) => columns.map(({ key }) =>
        key === "etapaCicloVida" ? inferredLifecycleStage(disk) : disk[key] ?? "",
      )),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `inventario-discos-filtrado-${today}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function copyFilteredRows() {
    const columns = exportableDiskFields.filter((field) => exportColumns.includes(field.key));
    if (!columns.length) {
      setApiError("Selecciona al menos una columna para copiar.");
      return;
    }
    const rows = [
      columns.map((field) => field.label),
      ...visibleDisks.map((disk) => columns.map(({ key }) =>
        String(key === "etapaCicloVida" ? inferredLifecycleStage(disk) : disk[key] ?? "").replaceAll("\t", " ").replaceAll("\r", " ").replaceAll("\n", " "),
      )),
    ];
    try {
      await navigator.clipboard.writeText(rows.map((row) => row.join("\t")).join("\n"));
      setApiError("");
      setApiNotice(`Se copiaron ${visibleDisks.length} filas filtradas al portapapeles.`);
    } catch (error) {
      setApiError(error instanceof Error ? `No se pudieron copiar las filas: ${error.message}` : "El navegador no permitió copiar las filas.");
    }
  }

  async function saveExportPreset() {
    const name = exportPresetName.trim();
    if (!name || !exportColumns.length) {
      setApiError("Escribe un nombre y selecciona al menos una columna antes de guardar la configuración.");
      return;
    }
    const existing = savedExportState.presets.find((preset) => preset.name.toLocaleLowerCase("es-MX") === name.toLocaleLowerCase("es-MX"));
    const preset: SavedExportPreset = {
      id: existing?.id ?? crypto.randomUUID(),
      name,
      columns: exportColumns,
      filters: { query, status: statusFilter, terminal: terminalFilter, brand: brandFilter, capacityMin, capacityMax, purchaseFrom, purchaseTo },
    };
    try {
      await saveUserPreference({ tipo: "EXPORTACION", clave: preset.id, valor: JSON.stringify(preset) });
      const nextPresets = [...savedExportState.presets.filter((item) => item.id !== preset.id), preset];
      setSavedExportState({ presets: nextPresets, error: "" });
      setExportPresetName("");
      setApiError("");
      setApiNotice(`Configuración "${name}" guardada en tu cuenta con columnas y filtros.`);
    } catch (error) {
      setApiError(error instanceof Error ? `No se pudo guardar la configuración de exportación: ${error.message}` : "No se pudo guardar la configuración de exportación.");
    }
  }

  function applyExportPreset(id: string) {
    const preset = savedExportState.presets.find((item) => item.id === id);
    if (!preset) return;
    setExportColumns(preset.columns);
    setQuery(preset.filters.query ?? "");
    setStatusFilter(preset.filters.status ?? "Todos");
    setTerminalFilter(preset.filters.terminal ?? "Todas");
    setBrandFilter(preset.filters.brand ?? "Todas");
    setCapacityMin(preset.filters.capacityMin ?? "");
    setCapacityMax(preset.filters.capacityMax ?? "");
    setPurchaseFrom(preset.filters.purchaseFrom ?? "");
    setPurchaseTo(preset.filters.purchaseTo ?? "");
  }

  function updateField<K extends keyof DiskRecord>(key: K, value: DiskRecord[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const selectedRecorder = recorderOptions.find((recorder) => recorder.id === form.grabadorId);
  const availableBays = selectedRecorder
    ? Array.from({ length: selectedRecorder.capacidadMaxima }, (_, index) => String(index + 1))
      .filter((bay) => !data.discos.some((disk) => disk.id !== form.id
        && disk.grabadorId === selectedRecorder.id && disk.bahia === bay))
    : [];
  const today = new Date().toISOString().slice(0, 10);
  const dueCount = data.discos.filter((disk) => disk.proximaRevision && disk.proximaRevision <= today).length;
  const selectedDisks = data.discos.filter((disk) => selectedDiskIds.has(disk.id) && databaseDiskIds.has(disk.id));
  const visiblePersistedDisks = visibleDisks.filter((disk) => databaseDiskIds.has(disk.id));
  const allVisibleSelected = visiblePersistedDisks.length > 0 && visiblePersistedDisks.every((disk) => selectedDiskIds.has(disk.id));
  const bulkChanges = [
    ...(bulkDraft.terminal !== undefined ? [`Terminal actual: ${bulkDraft.terminal || "Sin asignar"}`] : []),
    ...(bulkDraft.unidad !== undefined ? [`Unidad: ${bulkDraft.unidad || "Sin asignar"}`] : []),
    ...(bulkDraft.estado !== undefined ? [`Estado: ${bulkDraft.estado}`] : []),
    ...(bulkDraft.responsableRevision !== undefined ? [`Responsable: ${bulkDraft.responsableRevision || "Sin asignar"}`] : []),
    ...(bulkDraft.proveedor !== undefined ? [`Proveedor: ${bulkDraft.proveedor || "Sin asignar"}`] : []),
    ...(bulkDraft.factura !== undefined ? [`Factura: ${bulkDraft.factura || "Sin asignar"}`] : []),
    ...(bulkDraft.vidaUtilAnios !== undefined ? [`Vida útil estimada: ${bulkDraft.vidaUtilAnios} años`] : []),
    ...(bulkDraft.costoCompra !== undefined ? [`Costo de compra: $${bulkDraft.costoCompra.toLocaleString("es-MX")} MXN`] : []),
  ];

  return (
    <div className="mx-auto max-w-7xl">
      <header className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">Inventario técnico · {data.discos.length} registros</p><h1 className="mt-2 text-3xl font-bold text-slate-950">Discos de videovigilancia</h1><p className="mt-2 text-sm text-slate-500">Ubicación, ciclo de vida, salud y mantenimiento en una sola vista.</p><p className={`mt-2 text-xs font-semibold ${apiError ? "text-amber-700" : "text-emerald-700"}`}>{apiError ? `Modo local: ${apiError}` : apiNotice || (loadingDisks ? "Conectando con el backend…" : "Conectado al inventario del servidor")}</p></div>
        <Button icon="+" data-shortcut-new onClick={openNew}>Registrar disco</Button>
      </header>

      <AssetWorkspaceNav workspace="inventory" />

      {((savedDraft && !editing) || draftError) && <section className="mb-5 flex flex-wrap items-center justify-between gap-3 border-l-4 border-amber-400 bg-amber-50 px-4 py-3">
        <div><p className="text-sm font-semibold text-amber-900">{savedDraft ? `Hay un borrador de disco pendiente: ${savedDraft.clave || "sin clave"}.` : "No se pudo sincronizar el borrador."}</p>{draftError && <p role="alert" className="mt-1 text-xs text-red-700">{draftError}</p>}</div>
        {savedDraft && !editing && <div className="flex gap-2"><button type="button" className="bg-amber-700 px-3 py-2 text-xs font-semibold text-white" onClick={resumeDraft}>Continuar captura</button><button type="button" className="border border-amber-400 px-3 py-2 text-xs font-semibold text-amber-900" onClick={() => void discardDraft()}>Descartar borrador</button></div>}
      </section>}

      <section className="mb-5 space-y-3 border-y border-slate-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="sr-only" htmlFor="disk-search">Buscar disco</label><input id="disk-search" data-shortcut-search value={query} onChange={(event) => setQuery(event.target.value)} className="input" placeholder="Buscar clave, serie, DVR, resguardo... · /" />
          <label className="sr-only" htmlFor="disk-status">Filtrar estado</label><select id="disk-status" className="input" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="Todos">Todos los estados</option>{statusOptions.map((status) => <option key={status}>{status}</option>)}</select>
          <label className="sr-only" htmlFor="disk-terminal">Filtrar ubicación actual por terminal</label><select id="disk-terminal" className="input" value={terminalFilter} onChange={(event) => setTerminalFilter(event.target.value)}><option value="Todas">Todas las terminales</option>{Array.from(new Set(data.discos.map((disk) => disk.terminal))).filter(Boolean).map((terminal) => <option key={terminal}>{terminal}</option>)}</select>
          <label className="sr-only" htmlFor="disk-brand">Filtrar marca</label><select id="disk-brand" className="input" value={brandFilter} onChange={(event) => setBrandFilter(event.target.value)}><option value="Todas">Todas las marcas</option>{Array.from(new Set(data.discos.map((disk) => disk.marca))).filter(Boolean).map((brand) => <option key={brand}>{brand}</option>)}</select>
          <label className="text-xs font-semibold text-slate-600">Capacidad mínima (GB)<input className="input mt-1" type="number" min="0" value={capacityMin} onChange={(event) => setCapacityMin(event.target.value)} /></label>
          <label className="text-xs font-semibold text-slate-600">Capacidad máxima (GB)<input className="input mt-1" type="number" min="0" value={capacityMax} onChange={(event) => setCapacityMax(event.target.value)} /></label>
          <label className="text-xs font-semibold text-slate-600">Compra desde<input className="input mt-1" type="date" value={purchaseFrom} onChange={(event) => setPurchaseFrom(event.target.value)} /></label>
          <label className="text-xs font-semibold text-slate-600">Compra hasta<input className="input mt-1" type="date" value={purchaseTo} onChange={(event) => setPurchaseTo(event.target.value)} /></label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className={filterValidationError ? "text-red-700" : "text-slate-500"} role={filterValidationError ? "alert" : undefined}>{filterValidationError || `${visibleDisks.length} resultados · ${dueCount} revisiones vencidas`}</span>
          <button type="button" className="text-xs font-semibold text-blue-700 underline" onClick={() => { setQuery(""); setStatusFilter("Todos"); setTerminalFilter("Todas"); setBrandFilter("Todas"); setCapacityMin(""); setCapacityMax(""); setPurchaseFrom(""); setPurchaseTo(""); }}>Limpiar filtros</button>
        </div>
      </section>

      <section className="mb-5 space-y-3 border-y border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="font-bold text-slate-900">Exportar resultados filtrados</h2><p className="mt-1 text-xs text-slate-500">El CSV incluirá los {visibleDisks.length} discos que coinciden con los filtros y las columnas seleccionadas.</p></div>
          <div className="flex gap-2"><button type="button" className="border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50" onClick={() => void copyFilteredRows()} disabled={!visibleDisks.length}>Copiar filas</button><button type="button" className="bg-blue-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50" onClick={downloadFilteredExport} disabled={!visibleDisks.length}>Descargar CSV</button></div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {exportableDiskFields.map((field) => <label key={field.key} className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={exportColumns.includes(field.key)} onChange={(event) => setExportColumns((current) => event.target.checked ? [...new Set([...current, field.key])] : current.filter((key) => key !== field.key))} />
            {field.label}
          </label>)}
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <select className="input max-w-xs" aria-label="Configuración de exportación guardada" defaultValue="" onChange={(event) => applyExportPreset(event.target.value)}>
            <option value="">Usar configuración guardada…</option>
            {savedExportState.presets.map((preset) => <option key={preset.id} value={preset.id}>{preset.name}</option>)}
          </select>
          <input className="input max-w-xs" aria-label="Nombre de configuración de exportación" placeholder="Nombre para guardar columnas" value={exportPresetName} onChange={(event) => setExportPresetName(event.target.value)} />
          <button type="button" className="border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700" onClick={saveExportPreset}>Guardar configuración</button>
          {savedExportState.error && <p role="status" className="text-xs text-amber-700">{savedExportState.error}</p>}
          <p className="w-full text-xs text-slate-500">Cada configuración conserva columnas y filtros en tu cuenta, disponible al iniciar sesión desde otro dispositivo.</p>
        </div>
      </section>

      <section className="mb-5 border-y border-slate-200 bg-white p-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h2 className="font-bold text-slate-900">Importación controlada · CSV y Excel</h2><p className="mt-1 text-xs text-slate-500">Revisa altas, cambios y registros sin cambios antes de confirmar. Se validan claves, series, estados, números y fechas. Límite: 250 filas / 5 MB.</p><p className="mt-1 text-xs text-slate-500">Los registros ausentes en el archivo se marcan como discrepancias potenciales; nunca se dan de baja automáticamente.</p></div><button type="button" className="text-sm font-semibold text-blue-700 underline" onClick={downloadImportTemplate}>Descargar plantilla CSV</button></div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="block text-sm font-semibold text-slate-700">Modo de importación
            <select className="input mt-1" value={importMode} onChange={(event) => {
              const mode = event.target.value as "create" | "compare";
              setImportMode(mode);
              if (selectedImportFile) void readImportFile(selectedImportFile, mode);
              else if (rawImportRows.length) {
                try {
                  setImportRows(parseDiskRows(rawImportRows, data.discos, mode, importMapping));
                  setImportError("");
                } catch (error) {
                  setImportRows([]);
                  setImportError(error instanceof Error ? error.message : "No se pudo validar la tabla pegada.");
                }
              } else setImportRows([]);
            }}>
              <option value="create">Solo altas nuevas</option><option value="compare">Comparar y proponer actualizaciones</option>
            </select>
          </label>
          <label className="self-end text-sm font-semibold text-slate-700">Archivo CSV o XLSX<input className="ml-3 text-xs" type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(event) => void readImportFile(event.target.files?.[0])} /></label>
          {importFileName && <span className="self-end text-xs text-slate-500">{importFileName}</span>}
          {importMode === "compare" && <label className="min-w-64 flex-1 text-xs font-semibold text-slate-700">Motivo de actualización<input className="input mt-1" maxLength={500} minLength={5} value={importReason} onChange={(event) => setImportReason(event.target.value)} placeholder="Explica la procedencia y motivo de los cambios" /></label>}
          {importRows.length > 0 && <button type="button" disabled={importing || importRows.some((row) => row.errors.length > 0) || !importRows.some((row) => row.action !== "unchanged") || (importMode === "compare" && importReason.trim().length < 5)} onClick={() => void confirmImport()} className="self-end bg-blue-700 px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{importing ? "Aplicando…" : `Confirmar ${importRows.filter((row) => !row.errors.length && row.action !== "unchanged").length} cambios`}</button>}
          {importRows.some((row) => row.errors.length) && <button type="button" className="self-end text-xs font-semibold text-red-700 underline" onClick={downloadImportErrors}>Descargar errores CSV</button>}
        </div>
        <div className="mt-4 border-t border-slate-100 pt-4">
          <label className="block text-sm font-semibold text-slate-700" htmlFor="disk-excel-paste">Pegar filas copiadas desde Excel</label>
          <p className="mt-1 text-xs text-slate-500">Incluye la fila de encabezados. Se aceptan columnas tabuladas de Excel; edita las celdas antes de confirmar.</p>
          <textarea id="disk-excel-paste" className="input mt-2 font-mono text-xs" rows={4} value={pastedImportText} onChange={(event) => setPastedImportText(event.target.value)} placeholder="clave&#9;estado&#9;marca&#10;GHO-001&#9;Operativo&#9;Seagate" />
          <button type="button" className="mt-2 border border-blue-700 px-3 py-2 text-xs font-bold text-blue-800 disabled:opacity-50" onClick={processPastedImport} disabled={!pastedImportText.trim() || importing}>Preparar tabla pegada</button>
        </div>
        {rawImportRows[0]?.length > 0 && <div className="mt-4 border-t border-slate-100 pt-4">
          <div className="mb-3"><h3 className="text-sm font-bold text-slate-800">Asignación de columnas</h3><p className="mt-1 text-xs text-slate-500">Confirma las coincidencias sugeridas o elige el campo de destino. Las columnas irrelevantes se pueden ignorar; Clave interna y Estado son obligatorios.</p></div>
          <div className="grid max-h-64 gap-3 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
            {rawImportRows[0].map((header, index) => <label key={`${index}:${header}`} className="block text-xs font-semibold text-slate-700">
              <span className="block truncate" title={header || `Columna ${index + 1}`}>Archivo: {header || `Columna ${index + 1}`}</span>
              <select className="input mt-1" value={importMapping[index] ?? ""} disabled={importing} onChange={(event) => updateImportMapping(index, event.target.value as DiskImportMapping[number])}>
                <option value="">Ignorar columna</option>
                {diskImportFields.map((field) => <option key={field.key} value={field.key} disabled={importMapping.some((mapped, mappedIndex) => mappedIndex !== index && mapped === field.key)}>{field.label}</option>)}
              </select>
            </label>)}
          </div>
        </div>}
        {rawImportRows.length > 1 && <div className="mt-4 max-h-80 overflow-auto border border-slate-200">
          <table className="min-w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 bg-slate-100"><tr><th className="border-b border-slate-200 px-2 py-2">Fila</th>{rawImportRows[0].map((header, index) => <th key={`${header}-${index}`} className="min-w-36 border-b border-slate-200 px-2 py-2">{header || `Columna ${index + 1}`}</th>)}</tr></thead>
            <tbody>{rawImportRows.slice(1).map((cells, rowIndex) => {
              const parsedRow = importRows.find((row) => row.line === rowIndex + 2);
              return <tr key={`paste-row-${rowIndex}`} className="align-top">
                <th className="border-b border-slate-100 px-2 py-1 text-left">{rowIndex + 2}</th>
                {rawImportRows[0].map((_, columnIndex) => {
                  const field = importMapping[columnIndex];
                  const cellError = field ? parsedRow?.errors.find((error) => error.startsWith(`${field}:`)) : undefined;
                  return <td key={`paste-cell-${rowIndex}-${columnIndex}`} className="border-b border-slate-100 p-1">
                    <input className={`w-full min-w-32 border px-2 py-1 ${cellError ? "border-red-500 bg-red-50" : "border-slate-200"}`} aria-label={`Fila ${rowIndex + 2}, ${rawImportRows[0][columnIndex] || `columna ${columnIndex + 1}`}`} aria-invalid={Boolean(cellError)} title={cellError ?? ""} value={cells[columnIndex] ?? ""} disabled={importing} onChange={(event) => updatePastedCell(rowIndex + 1, columnIndex, event.target.value)} />
                    {cellError && <span className="mt-1 block max-w-48 text-[10px] leading-4 text-red-700">{cellError}</span>}
                  </td>;
                })}
              </tr>;
            })}</tbody>
          </table>
        </div>}
        {importError && <p role="alert" className="mt-3 border-l-4 border-red-500 bg-red-50 px-3 py-2 text-sm text-red-800">{importError}</p>}
        {importRows.length > 0 && <div className="mt-4 max-h-64 overflow-auto border border-slate-200">
          <div className="sticky top-0 flex flex-wrap justify-between gap-2 bg-slate-100 px-3 py-2 text-xs font-bold"><span>Vista previa · {importRows.length} filas</span><span className="text-emerald-700">Altas: {importRows.filter((row) => row.action === "create" && !row.errors.length).length}</span><span className="text-blue-700">Actualizaciones: {importRows.filter((row) => row.action === "update" && !row.errors.length).length}</span><span className="text-slate-600">Sin cambios: {importRows.filter((row) => row.action === "unchanged" && !row.errors.length).length}</span><span className="text-red-700">Rechazadas: {importRows.filter((row) => row.errors.length).length}</span></div>
          {importRows.map((row) => {
            const previous = row.existingDiskId ? data.discos.find((disk) => disk.id === row.existingDiskId) : undefined;
            const changes = previous ? row.providedFields.filter((field) => previous[field] !== row.disk[field]) : [];
            return <div key={row.line} className="grid gap-1 border-t border-slate-100 px-3 py-2 text-xs sm:grid-cols-[5rem_1fr_1fr_2fr]">
              <strong>Fila {row.line}</strong><span>{row.disk.clave || "Sin clave"} · {row.disk.numeroSerie || "Sin serie"}</span>
              <span className={row.action === "create" ? "text-emerald-700" : row.action === "update" ? "text-blue-700" : "text-slate-500"}>{row.action === "create" ? "Alta nueva" : row.action === "update" ? `Actualizar: ${changes.join(", ")}` : "Sin cambios"}</span>
              <span className={row.errors.length ? "text-red-700" : "text-slate-600"}>{row.errors.length ? row.errors.join(" ") : "Validación correcta"}</span>
            </div>;
          })}
        </div>}
      </section>

      <section className="mb-5 space-y-4 border-y border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-bold text-slate-900">Edición masiva</h2><p className="mt-1 text-xs text-slate-500">Seleccionados: {selectedDisks.length}. Solo se pueden editar registros guardados en el servidor.</p></div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700" onClick={() => toggleVisibleSelection(!allVisibleSelected)} disabled={!visiblePersistedDisks.length}>{allVisibleSelected ? "Quitar selección visible" : `Seleccionar ${visiblePersistedDisks.length} visibles`}</button>
            <button type="button" className="bg-blue-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50" onClick={() => { setBulkEditorOpen((open) => !open); setBulkPreviewOpen(false); }} disabled={!selectedDisks.length}>{bulkEditorOpen ? "Cerrar edición" : `Editar ${selectedDisks.length} seleccionados`}</button>
            {selectedDiskIds.size > 0 && <button type="button" className="px-3 py-2 text-xs font-semibold text-slate-600 underline" onClick={() => { setSelectedDiskIds(new Set()); setBulkDraft({}); setBulkReason(""); setBulkEditorOpen(false); setBulkPreviewOpen(false); }}>Limpiar selección</button>}
          </div>
        </div>
        {bulkEditorOpen && <div className="space-y-4 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-600">Marca únicamente los campos que quieres cambiar. Los valores en blanco quitarán el dato actual. Para retirar discos usa el flujo individual de ciclo de vida.</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <BulkTextControl label="Terminal actual (ubicación)" value={bulkDraft.terminal} onToggle={(enabled) => setBulkTextField("terminal", enabled)} onChange={(value) => setBulkTextField("terminal", true, value)} />
            <BulkTextControl label="Unidad" value={bulkDraft.unidad} onToggle={(enabled) => setBulkTextField("unidad", enabled)} onChange={(value) => setBulkTextField("unidad", true, value)} />
            <div className="space-y-1">
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" checked={bulkDraft.estado !== undefined} onChange={(event) => setBulkStatus(event.target.checked)} />Estado</label>
              {bulkDraft.estado !== undefined && <select className="input" value={bulkDraft.estado} onChange={(event) => setBulkStatus(true, event.target.value as DiskStatus)}>{statusOptions.filter((status) => status !== "Retirado" && status !== "Destruido").map((status) => <option key={status}>{status}</option>)}</select>}
            </div>
            <BulkTextControl label="Responsable de revisión" value={bulkDraft.responsableRevision} onToggle={(enabled) => setBulkTextField("responsableRevision", enabled)} onChange={(value) => setBulkTextField("responsableRevision", true, value)} />
            <BulkTextControl label="Proveedor" value={bulkDraft.proveedor} onToggle={(enabled) => setBulkTextField("proveedor", enabled)} onChange={(value) => setBulkTextField("proveedor", true, value)} />
            <BulkTextControl label="Factura / folio" value={bulkDraft.factura} onToggle={(enabled) => setBulkTextField("factura", enabled)} onChange={(value) => setBulkTextField("factura", true, value)} />
            <BulkNumberControl label="Vida útil estimada (años)" value={bulkDraft.vidaUtilAnios} min={1} max={100} onToggle={(enabled) => setBulkNumberField("vidaUtilAnios", enabled)} onChange={(value) => setBulkNumberField("vidaUtilAnios", true, value)} />
            <BulkNumberControl label="Costo de compra (MXN)" value={bulkDraft.costoCompra} min={0} step={0.01} onToggle={(enabled) => setBulkNumberField("costoCompra", enabled)} onChange={(value) => setBulkNumberField("costoCompra", true, value)} />
          </div>
          <label className="block text-sm font-semibold text-slate-700">Motivo de la actualización<input className="input mt-1" maxLength={500} value={bulkReason} onChange={(event) => { setBulkReason(event.target.value); setBulkPreviewOpen(false); }} placeholder="Indica por qué se aplicarán estos cambios" /></label>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="border border-blue-700 px-4 py-2 text-sm font-bold text-blue-800 disabled:opacity-50" disabled={!selectedDisks.length || !bulkChanges.length || !bulkReason.trim()} onClick={() => setBulkPreviewOpen(true)}>Vista previa</button>
            {bulkPreviewOpen && <div className="w-full space-y-2 border border-amber-300 bg-amber-50 p-4 text-sm text-slate-800" role="region" aria-label="Vista previa de edición masiva">
              <p className="font-bold">Se modificarán {selectedDisks.length} discos. Revisa antes de confirmar:</p>
              <ul className="list-inside list-disc text-xs">{bulkChanges.map((change) => <li key={change}>{change}</li>)}</ul>
              <p className="text-xs">Motivo: {bulkReason.trim()}</p>
              <ul className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">{selectedDisks.slice(0, 10).map((disk) => <li key={disk.id}>{disk.clave} · {disk.terminal || "Sin terminal"} · {disk.estado}</li>)}</ul>
              {selectedDisks.length > 10 && <p className="text-xs text-slate-600">y {selectedDisks.length - 10} discos más.</p>}
              <button type="button" className="bg-emerald-700 px-4 py-2 font-bold text-white disabled:opacity-50" disabled={bulkSaving} onClick={() => void confirmBulkUpdate()}>{bulkSaving ? "Aplicando cambios…" : `Confirmar y actualizar ${selectedDisks.length} discos`}</button>
            </div>}
          </div>
        </div>}
      </section>

      {(apiError || syncError) && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-900"><span>{apiError || syncError}{lastUpdatedAt ? " Se conserva la última información cargada." : " No se muestran los datos demo en este módulo."}</span><button type="button" className="font-semibold underline" onClick={() => { setApiError(""); retry(); }}>Reintentar conexión</button></div>}
      {lastUpdatedAt && <p className="mb-3 text-right text-xs text-slate-500" aria-live="polite">{isRefreshing ? "Actualizando inventario…" : `Última sincronización: ${lastUpdatedAt.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}`}</p>}

      <div className="overflow-x-auto border-y border-slate-200 bg-white">
        <table className="w-full min-w-[1040px] border-collapse text-left text-sm">
          <thead><tr><th><input type="checkbox" aria-label="Seleccionar todos los discos visibles guardados" checked={allVisibleSelected} onChange={(event) => toggleVisibleSelection(event.target.checked)} disabled={!visiblePersistedDisks.length} /></th><th>Disco</th><th>Ubicación actual</th><th>DVR / bahía</th><th>Estado</th><th>SMART / salud</th><th>Uso</th><th>Próxima revisión</th><th>Riesgo</th><th>Acciones</th></tr></thead>
          <tbody>{visibleDisks.map((disk) => {
            const risk = getDiskRisk(disk);
            return <tr key={disk.id} className="group cursor-pointer hover:bg-slate-50" onClick={() => { setSelected(disk); }}>
              <td><input type="checkbox" aria-label={`Seleccionar ${disk.clave}`} checked={selectedDiskIds.has(disk.id)} disabled={!databaseDiskIds.has(disk.id)} onClick={(event) => event.stopPropagation()} onChange={(event) => {
                if (event.target.checked && selectedDiskIds.size >= 250) {
                  setApiError("La edición masiva permite seleccionar hasta 250 discos por operación.");
                  return;
                }
                setSelectedDiskIds((current) => { const next = new Set(current); if (event.target.checked) next.add(disk.id); else next.delete(disk.id); return next; });
              }} /></td>
              <td><strong className="block text-slate-900">{disk.clave}</strong><span className="text-xs text-slate-500">{disk.marca} {disk.modelo} · {disk.capacidadGb} GB · {disk.tipoDisco ?? "HDD"}</span><span className="block text-xs text-slate-400">S/N {disk.numeroSerie || "No asignado"}</span></td>
              <td>{disk.unidad || disk.ubicacionResguardo || disk.terminal}<span className="block text-xs text-slate-500">{disk.unidad ? `${disk.edificio} · ${disk.cuarto} · ${disk.rack}` : `Resguardo: ${disk.ubicacionResguardo || "Sin registrar"}`}</span></td><td>{disk.dvr}<span className="block text-xs text-slate-500">{disk.grabadorId ? `Bandeja ${disk.bahia}` : disk.bahia}</span></td>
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
            {identifierFromCapture && <aside className="border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <p className="font-bold">Registro desde identificador físico</p>
              <p className="mt-1">Al guardar, <strong>{identifierFromCapture}</strong> se vinculará al nuevo disco como etiqueta física. Completa los datos obligatorios y confirma que no exista ya en otra ficha.</p>
            </aside>}
            <FieldGroup title="Identificacion"><div className="grid gap-3 sm:grid-cols-2"><Field label="Clave" value={form.clave} required onChange={(value) => updateField("clave", value)} /><Field label="Numero de serie" value={form.numeroSerie} onChange={(value) => updateField("numeroSerie", value)} /><SharedCatalogField id="disk-brand" label="Marca" catalog="disco.marca" value={form.marca} suggestions={[...new Set(data.discos.map((disk) => disk.marca).filter(Boolean))]} maxLength={100} onChange={(value) => updateField("marca", value)} /><SharedCatalogField id="disk-model" label="Modelo" catalog="disco.modelo" value={form.modelo} suggestions={[...new Set(data.discos.map((disk) => disk.modelo).filter(Boolean))]} maxLength={100} onChange={(value) => updateField("modelo", value)} /><Field label="Capacidad (GB)" type="number" min={1} value={String(form.capacidadGb || "")} onChange={(value) => updateField("capacidadGb", Number(value))} /><label className="block text-sm font-semibold text-slate-700">Tipo de disco<select className="input mt-1" value={form.tipoDisco ?? "HDD"} onChange={(event) => updateField("tipoDisco", event.target.value as "HDD" | "SSD")}><option value="HDD">HDD (mecánico)</option><option value="SSD">SSD (estado sólido)</option></select></label></div></FieldGroup>
            <FieldGroup title="Propiedad del activo"><Info label="Terminal propietaria (fija)" value={form.terminalPropietaria || (databaseDiskIds.has(form.id) ? "Pendiente de migración" : "Atlacomulco (asignación automática)")} /></FieldGroup>
            <FieldGroup title="Ubicación actual"><div className="grid gap-3 sm:grid-cols-2"><Field label="Terminal actual" value={form.terminal} onChange={(value) => updateField("terminal", value)} /><Field label="Unidad" value={form.unidad} onChange={(value) => updateField("unidad", value)} />{!form.unidad.trim() && <label className="block text-sm font-semibold text-slate-700">Resguardo físico (almacén / área / estante)<input className="input mt-1" maxLength={150} value={form.ubicacionResguardo ?? ""} disabled={user?.rol !== "Administrador" && user?.rol !== "Supervisor"} onChange={(event) => updateField("ubicacionResguardo", event.target.value)} placeholder="Ej. Almacén · Área A · Estante 2" /><span className="mt-1 block text-xs font-normal text-slate-500">La ubicación del disco no debe confundirse con el destino del autobús.</span></label>}<Field label="Edificio" value={form.edificio} onChange={(value) => updateField("edificio", value)} /><Field label="Cuarto" value={form.cuarto} onChange={(value) => updateField("cuarto", value)} /><Field label="Rack" value={form.rack} onChange={(value) => updateField("rack", value)} /><label className="block text-sm font-semibold text-slate-700">Grabador registrado<select className="input mt-1" value={form.grabadorId ?? ""} onChange={(event) => { const recorder = recorderOptions.find((option) => option.id === event.target.value); setForm((current) => ({ ...current, grabadorId: recorder?.id ?? "", dvr: recorder?.nombre ?? current.dvr, terminal: recorder?.terminal || current.terminal, bahia: "" })); }}><option value="">Sin asociación estructurada</option>{recorderOptions.map((recorder) => <option key={recorder.id} value={recorder.id} disabled={!recorder.activo && recorder.id !== form.grabadorId}>{recorder.nombre} · {recorder.terminal || "Sin terminal"} · {recorder.capacidadMaxima} bahías{recorder.activo ? "" : " · inactivo"}</option>)}</select></label>{selectedRecorder ? <label className="block text-sm font-semibold text-slate-700">Bandeja<select className="input mt-1" required value={form.bahia} onChange={(event) => updateField("bahia", event.target.value)}><option value="">Selecciona bandeja disponible</option>{Array.from({ length: selectedRecorder.capacidadMaxima }, (_, index) => String(index + 1)).map((bay) => { const occupied = !availableBays.includes(bay); const disabledByStatus = !selectedRecorder.activo && bay !== form.bahia; return <option key={bay} value={bay} disabled={occupied || disabledByStatus}>Bandeja {bay}{occupied ? " · ocupada" : disabledByStatus ? " · grabador inactivo" : ""}</option>; })}</select><span className="mt-1 block text-xs font-normal text-slate-500">{availableBays.length} de {selectedRecorder.capacidadMaxima} bandejas disponibles.</span></label> : <><Field label="DVR/NVR (texto legado)" value={form.dvr} onChange={(value) => updateField("dvr", value)} /><Field label="Bahía (texto legado)" value={form.bahia} onChange={(value) => updateField("bahia", value)} /></>}</div></FieldGroup>
            <FieldGroup title="Ciclo de vida y garantia"><div className="grid gap-3 sm:grid-cols-2"><Field label="Fecha de compra" type="date" value={form.fechaCompra} onChange={(value) => updateField("fechaCompra", value)} /><Field label="Fecha de instalacion" type="date" value={form.fechaInstalacion} onChange={(value) => updateField("fechaInstalacion", value)} /><Field label="Fin de garantia" type="date" value={form.fechaGarantia} onChange={(value) => updateField("fechaGarantia", value)} /><SharedCatalogField id="disk-provider" label="Proveedor" catalog="disco.proveedor" value={form.proveedor ?? ""} suggestions={[...new Set(data.discos.map((disk) => disk.proveedor ?? "").filter(Boolean))]} maxLength={150} onChange={(value) => updateField("proveedor", value)} /><Field label="Factura / folio" value={form.factura ?? ""} onChange={(value) => updateField("factura", value)} /><Field label="Costo de compra (MXN)" type="number" value={String(form.costoCompra ?? 0)} onChange={(value) => updateField("costoCompra", Number(value))} /><Field label="Vida util estimada (anios)" type="number" value={String(form.vidaUtilAnios)} onChange={(value) => updateField("vidaUtilAnios", Number(value))} /><Field label="Fecha de retiro" type="date" value={form.fechaRetiro} onChange={(value) => updateField("fechaRetiro", value)} /><Field label="Motivo de retiro" value={form.motivoRetiro} onChange={(value) => updateField("motivoRetiro", value)} /><label className="block text-sm font-semibold text-slate-700">Estado<select className="input mt-1" value={form.estado} onChange={(event) => updateField("estado", event.target.value as DiskStatus)}>{statusOptions.map((status) => <option key={status}>{status}</option>)}</select></label></div></FieldGroup>
            <FieldGroup title="Salud y mantenimiento"><div className="grid gap-3 sm:grid-cols-2"><Field label="Temperatura (C)" type="number" value={String(form.temperaturaC)} onChange={(value) => updateField("temperaturaC", Number(value))} /><Field label="Horas de uso" type="number" value={String(form.horasUso)} onChange={(value) => updateField("horasUso", Number(value))} /><Field label="Sectores danados" type="number" value={String(form.sectoresDanados)} onChange={(value) => updateField("sectoresDanados", Number(value))} /><label className="block text-sm font-semibold text-slate-700">Estado SMART<select className="input mt-1" value={form.smart} onChange={(event) => updateField("smart", event.target.value as DiskRecord["smart"])}>{["Excelente", "Bueno", "Advertencia", "Critico"].map((smart) => <option key={smart}>{smart}</option>)}</select></label><Field label="Ultima revision" type="date" value={form.ultimaRevision} onChange={(value) => updateField("ultimaRevision", value)} /><Field label="Proxima revision" type="date" value={form.proximaRevision} onChange={(value) => updateField("proximaRevision", value)} /><Field label="Intervalo aprobado (días)" type="number" min={1} max={3650} value={String(form.periodoRevisionDias ?? "")} onChange={(value) => updateField("periodoRevisionDias", value ? Number(value) : undefined)} /><Field label="Responsable" value={form.responsableRevision} onChange={(value) => updateField("responsableRevision", value)} /><Field label="Resultado" value={form.resultadoRevision} onChange={(value) => updateField("resultadoRevision", value)} /></div><p className="mt-2 text-xs text-slate-500">Registra un intervalo solo cuando esté aprobado por GHO. La fecha de próxima revisión puede capturarse según la política vigente sin configurar un intervalo aquí.</p></FieldGroup>
            {!databaseDiskIds.has(form.id) && <label className="flex items-center gap-2 border-t border-slate-100 pt-4 text-sm text-slate-700"><input type="checkbox" checked={keepLocationAfterSave} onChange={(event) => setKeepLocationAfterSave(event.target.checked)} />Guardar y capturar otro disco conservando la ubicación</label>}
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4"><Button type="button" variant="secondary" onClick={() => setEditing(false)} disabled={savingDisk}>Cancelar</Button><Button type="submit" disabled={savingDisk || !form.clave.trim()}>{savingDisk ? "Guardando…" : keepLocationAfterSave && !databaseDiskIds.has(form.id) ? "Guardar y siguiente" : "Guardar en PostgreSQL"}</Button></div>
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
            <FieldGroup title="Propiedad del activo"><Info label="Terminal propietaria (fija)" value={selected.terminalPropietaria || "Pendiente de migración"} /></FieldGroup>
            <FieldGroup title="Identificacion del disco"><div className="grid gap-3 sm:grid-cols-2"><Info label="Serie" value={selected.numeroSerie || "No asignada"} /><Info label="Capacidad" value={`${selected.capacidadGb} GB`} /><Info label="Tipo" value={selected.tipoDisco ?? "HDD"} /></div></FieldGroup>
            <FieldGroup title="Ubicación actual"><div className="grid gap-3 sm:grid-cols-2"><Info label="Terminal actual" value={selected.terminal} /><Info label="Unidad" value={selected.unidad} /><Info label="Resguardo físico" value={selected.unidad ? "No aplica: disco asignado a autobús" : selected.ubicacionResguardo || "Sin ubicación registrada"} /><Info label="Edificio / cuarto" value={`${selected.edificio} / ${selected.cuarto}`} /><Info label="Rack" value={selected.rack} /><Info label="DVR / bandeja" value={`${selected.dvr} / ${selected.grabadorId ? `Bandeja ${selected.bahia}` : selected.bahia}`} /></div></FieldGroup>
            <FieldGroup title="Salud actual"><div className="grid gap-3 sm:grid-cols-4"><Info label="Temperatura" value={`${selected.temperaturaC} °C`} /><Info label="Horas de uso" value={`${selected.horasUso.toLocaleString("es-MX")} h`} /><Info label="Sectores danados" value={String(selected.sectoresDanados)} /><Info label="Revision proxima" value={selected.proximaRevision} /></div></FieldGroup>
            <FieldGroup title="Ciclo de vida"><div className="grid gap-3 sm:grid-cols-2"><Info label="Compra" value={selected.fechaCompra} /><Info label="Instalacion" value={selected.fechaInstalacion} /><Info label="Garantia" value={selected.fechaGarantia} /><Info label="Vida util" value={`${selected.vidaUtilAnios} anios`} /><Info label="Retiro" value={selected.fechaRetiro || "Activo"} /><Info label="Motivo" value={selected.motivoRetiro || "—"} /></div></FieldGroup>
            <div className="flex flex-wrap gap-2"><Link className="inline-flex items-center rounded-xl border border-blue-700 px-4 py-2.5 text-sm font-semibold text-blue-800" to={`/expedientes/disco/${selected.id}`}>Abrir expediente digital</Link><Button variant="secondary" onClick={() => { setForm(selected); setEditing(true); }}>Editar ficha</Button><Button variant="secondary" onClick={() => openDuplicate(selected)}>Duplicar como nuevo</Button><DiskFavoriteButton diskId={selected.id} /><Button variant="warning" onClick={() => { const request = { id: `REP-${new Date().getFullYear()}-${String(data.reemplazos.length + 1).padStart(3, "0")}`, discoId: selected.id, etapa: "Solicitud" as const, responsable: "Tecnico asignado", fecha: today, costoEstimado: selected.costoCompra }; setData((current) => ({ ...current, reemplazos: [request, ...current.reemplazos], historial: [{ id: crypto.randomUUID(), discoId: selected.id, fecha: today, accion: "Reemplazo solicitado", usuario: "Tecnico asignado", descripcion: `Solicitud ${request.id} creada.` }, ...current.historial] })); }}>Solicitar reemplazo</Button></div>
            <FieldGroup title="Codigo QR"><div className="flex flex-wrap items-center gap-4"><div className="border border-slate-200 bg-white p-3"><QRCodeSVG value={createDiskCaptureQrUrl(selected.id)} size={112} level="M" /></div><p className="max-w-sm text-sm text-slate-600">Escanea con el teléfono para abrir el formulario de operación. Los datos del disco se consultan automáticamente; el registro requiere confirmar y guardar.</p></div></FieldGroup>
            <FieldGroup title="Expediente digital">
              {dossierLoading && <p role="status" className="text-sm text-slate-500">Consultando revisiones, incidencias y órdenes relacionadas…</p>}
              {dossierError && <p role="alert" className="border-l-4 border-red-500 bg-red-50 px-3 py-2 text-sm text-red-800">{dossierError}</p>}
              {dossier && <>
                <div className="grid gap-3 sm:grid-cols-3"><Info label="Revisiones" value={String(dossier.reviews.length)} /><Info label="Incidencias" value={String(dossier.incidents.length)} /><Info label="Órdenes relacionadas" value={String(dossier.orders.length)} /></div>
                <DiskActivityReport
                  key={selected.id}
                  disk={selected}
                  dossier={dossier}
                  canViewVersions={user?.rol === "Administrador" || user?.rol === "Supervisor"}
                  refreshSignal={activityRefreshSignal}
                />
                {dossier.reviews.length > 0 && <div className="mt-5 space-y-3"><h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Evidencia de revisiones</h4>{dossier.reviews.map((review) => <article key={review.id} className="border border-slate-200 px-3 py-2"><p className="text-xs font-semibold text-slate-900">{review.fecha} · {review.resultado} · {review.responsable}</p><p className="mt-1 text-xs text-slate-600">{review.observaciones || "Sin observaciones"}</p><AssetPhotoGallery assetId={`review:${review.id}`} assetLabel={`revisión ${review.id}`} /></article>)}</div>}
                {dossier.incidents.length > 0 && <div className="mt-5 space-y-3"><h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Incidencias y seguimiento</h4>{dossier.incidents.map((incident) => <article key={incident.id} className="border border-slate-200 px-3 py-2"><p className="text-xs font-semibold text-slate-900">{incident.id} · {incident.tipo} · {incident.estado}</p><p className="mt-1 text-xs text-slate-600">{incident.descripcion}</p><AssetPhotoGallery assetId={`incidencia:${incident.id}`} assetLabel={`incidencia ${incident.id}`} /></article>)}</div>}
                {dossier.orders.length > 0 && <div className="mt-5 space-y-3"><h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Órdenes de trabajo</h4>{dossier.orders.map((order) => <article key={order.id} className="border border-slate-200 px-3 py-2"><p className="text-xs font-semibold text-slate-900">{order.id} · {order.titulo} · {order.estado}</p><p className="mt-1 text-xs text-slate-600">{order.responsable} · Vence {order.vencimiento}</p><AssetPhotoGallery assetId={`orden_trabajo:${order.id}`} assetLabel={`orden ${order.id}`} /></article>)}</div>}
              </>}
            </FieldGroup>
            <AssetPhotoGallery assetId={`disk:${selected.id}`} assetLabel={selected.clave} />
            <DiskGovernancePanel
              disk={selected}
              onUpdated={(updated) => {
                setSelected(updated);
                setData((current) => ({ ...current, discos: current.discos.map((item) => item.id === updated.id ? updated : item) }));
              }}
              onDeleted={() => {
                const deletedId = selected.id;
                setData((current) => ({ ...current, discos: current.discos.filter((item) => item.id !== deletedId) }));
                setDatabaseDiskIds((current) => { const next = new Set(current); next.delete(deletedId); return next; });
                setSelected(null);
                setApiNotice(`${selected.clave} se envió a la papelera.`);
              }}
              onActivityChanged={() => setActivityRefreshSignal((current) => current + 1)}
            />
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
