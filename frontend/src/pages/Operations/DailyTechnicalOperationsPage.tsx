import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useOperations, type DiskRecord } from "../../context/OperationsContext";
import Button from "../../components/ui/Button";
import SearchableCatalogField from "../../components/common/SearchableCatalogField";
import { createCaptureUnit, createDailyTechnicalOperation, fetchActiveUnits, fetchBandejas, fetchDailyTechnicalOperations, fetchDisks, fetchTerminalOptions, reconcileBandejaAssignment, type ActiveUnitOption, type BandejaRecord, type DailyOperationObservation, type DailyTechnicalOperationRecord, type TerminalOption } from "../../services/api";
import { isValidCaptureUnitKey, validateDailyOperationDraft, type DailyOperationField } from "../../utils/dailyOperationValidation";

const observationOptions: { value: DailyOperationObservation; label: string }[] = [
  { value: "INSTALACION_NORMAL", label: "Instalación normal" },
  { value: "REEMPLAZO_POR_FALLA", label: "Reemplazo por falla" },
  { value: "MANTENIMIENTO_PREVENTIVO", label: "Mantenimiento preventivo" },
  { value: "MANTENIMIENTO_CORRECTIVO", label: "Mantenimiento correctivo" },
  { value: "OTRA", label: "Otra (especificar)" },
];

const observationLabels = new Map(observationOptions.map((option) => [option.value, option.label]));
const isUsableDisk = (disk: DiskRecord) => disk.activo !== false && disk.estado !== "Retirado" && disk.estado !== "Destruido";
const slotFromTrayPosition = (position: string | null | undefined): "D1" | "D2" | "" => {
  const normalized = position?.trim().toUpperCase().match(/^D0?([12])$/)?.[1];
  return normalized === "1" ? "D1" : normalized === "2" ? "D2" : "";
};

function DailyTechnicalOperationsPage() {
  const { data, setData } = useOperations();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const requestedDiskId = searchParams.get("discoId") ?? searchParams.get("discoBajaId") ?? "";
  const [units, setUnits] = useState<ActiveUnitOption[]>([]);
  const [terminals, setTerminals] = useState<TerminalOption[]>([]);
  const [captureTerminalId, setCaptureTerminalId] = useState("");
  const [trays, setTrays] = useState<BandejaRecord[]>([]);
  const [operations, setOperations] = useState<DailyTechnicalOperationRecord[]>([]);
  const [unitId, setUnitId] = useState(() => searchParams.get("unidadId") ?? "");
  const [trayCode, setTrayCode] = useState(() => searchParams.get("bandeja") ?? "");
  const [diskDownId, setDiskDownId] = useState("");
  const [diskUpId, setDiskUpId] = useState("");
  const [diskPosition, setDiskPosition] = useState<"D1" | "D2" | "">("");
  const [driver, setDriver] = useState("");
  const [destination, setDestination] = useState("");
  const [storageLocation, setStorageLocation] = useState("");
  const [observation, setObservation] = useState<DailyOperationObservation>("INSTALACION_NORMAL");
  const [observationDetail, setObservationDetail] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [creatingUnit, setCreatingUnit] = useState(false);
  const [reconciliationDiskId, setReconciliationDiskId] = useState("");
  const [reconciliationReason, setReconciliationReason] = useState("");
  const [physicalVerificationConfirmed, setPhysicalVerificationConfirmed] = useState(false);
  const [reconciliationSaving, setReconciliationSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [historyQuery, setHistoryQuery] = useState("");
  const [validationAttempted, setValidationAttempted] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([fetchActiveUnits(), fetchDisks(), fetchDailyTechnicalOperations(), fetchBandejas(), fetchTerminalOptions()])
      .then(([activeUnits, disks, dailyOperations, trayCatalog, terminalOptions]) => {
        if (!active) return;
        setUnits(activeUnits);
        const activeTerminals = terminalOptions.filter((terminal) => terminal.activo);
        setTerminals(activeTerminals);
        if (activeTerminals.length === 1) setCaptureTerminalId(activeTerminals[0].id);
        setData((current) => ({ ...current, discos: disks }));
        setOperations(dailyOperations);
        setTrays(trayCatalog);
        if (requestedDiskId) {
          const requestedDisk = disks.find((disk) => disk.id === requestedDiskId);
          if (requestedDisk) {
            const unit = activeUnits.find((item) =>
              item.clave.trim().toLocaleLowerCase("es-MX") === requestedDisk.unidad.trim().toLocaleLowerCase("es-MX"));
            const tray = trayCatalog.find((item) =>
              item.activa && item.discoId === requestedDisk.id);
            if (tray) {
              setUnitId(tray.unidadId ?? unit?.id ?? "");
              setTrayCode(tray.codigoQr);
              setDiskDownId(requestedDisk.id);
              setDiskPosition(slotFromTrayPosition(tray.posicion));
            } else if (unit) {
              setUnitId(unit.id);
              setDiskDownId(requestedDisk.id);
              setDiskPosition(slotFromTrayPosition(requestedDisk.bahia));
            } else {
              setDiskDownId(requestedDisk.id);
            }
          }
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar las operaciones técnicas.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [requestedDiskId, setData]);

  const selectedUnit = units.find((unit) => unit.id === unitId);
  const canReconcileTray = user?.rol === "Administrador" || user?.rol === "Supervisor";
  const usableDisks = useMemo(() => data.discos.filter(isUsableDisk), [data.discos]);
  const unitHasTrays = trays.some((tray) => tray.unidadId === unitId);
  const unitTrays = useMemo(
    () => trays.filter((tray) => tray.activa && tray.unidadId === unitId),
    [trays, unitId],
  );
  const selectedTray = unitTrays.find((tray) => tray.codigoQr === trayCode);
  const effectiveDiskDownId = unitHasTrays ? selectedTray?.discoId ?? "" : diskDownId;
  const selectedDiskDown = usableDisks.find((disk) => disk.id === effectiveDiskDownId);
  const selectedDiskUp = usableDisks.find((disk) => disk.id === diskUpId);
  const assignedDiskIds = useMemo(
    () => new Set(trays.flatMap((tray) => tray.discoId ? [tray.discoId] : [])),
    [trays],
  );
  const reconciliationDiskOptions = useMemo(() => usableDisks
    .filter((disk) => selectedUnit
      && disk.unidad.trim().toLocaleLowerCase("es-MX") === selectedUnit.clave.toLocaleLowerCase("es-MX")
      && !assignedDiskIds.has(disk.id)
      && (!selectedTray || !disk.grabadorId || disk.grabadorId === selectedTray.grabadorId)
      && (!selectedTray || !disk.bahia || disk.bahia.toLocaleLowerCase("es-MX") === selectedTray.posicion.toLocaleLowerCase("es-MX")))
    .map((disk) => ({
      value: disk.id,
      label: `${disk.clave} · Serie ${disk.numeroSerie || "sin registrar"} · ${disk.estado}`,
    })), [assignedDiskIds, selectedTray, selectedUnit, usableDisks]);
  const disksDown = useMemo(
    () => selectedUnit
      ? unitHasTrays
        ? selectedTray?.discoId
          ? usableDisks.filter((disk) => disk.id === selectedTray.discoId)
          : []
        : usableDisks.filter((disk) => disk.unidad.trim().toLocaleLowerCase("es-MX") === selectedUnit.clave.toLocaleLowerCase("es-MX"))
      : [],
    [selectedUnit, selectedTray, unitHasTrays, usableDisks],
  );
  const disksUp = useMemo(
    () => usableDisks.filter((disk) => !disk.unidad.trim() && !disk.grabadorId && !assignedDiskIds.has(disk.id) && disk.id !== effectiveDiskDownId),
    [assignedDiskIds, effectiveDiskDownId, usableDisks],
  );
  const diskDownOptions = useMemo(() => usableDisks.map((disk) => {
    const assignedToUnit = Boolean(selectedUnit)
      && disk.unidad.trim().toLocaleLowerCase("es-MX") === selectedUnit?.clave.toLocaleLowerCase("es-MX");
    const assignedToTray = Boolean(selectedTray?.discoId) && selectedTray?.discoId === disk.id;
    const eligible = unitHasTrays ? assignedToTray : assignedToUnit;
    const assignment = disk.unidad.trim()
      ? `Asignado a ${disk.unidad}`
      : disk.grabadorId ? "Asignado a grabador" : "Disponible";
    return {
      value: disk.id,
      label: `${disk.clave} · ${disk.numeroSerie || "Sin serie"} · ${disk.estado}${eligible ? "" : ` · ${assignment}`}`,
      disabled: !eligible,
    };
  }), [selectedTray, selectedUnit, unitHasTrays, usableDisks]);
  const diskUpOptions = useMemo(() => usableDisks.map((disk) => {
    const eligible = !disk.unidad.trim() && !disk.grabadorId && !assignedDiskIds.has(disk.id)
      && disk.id !== effectiveDiskDownId;
    const assignment = disk.unidad.trim()
      ? `Asignado a ${disk.unidad}`
      : disk.grabadorId ? "Asignado a grabador"
        : assignedDiskIds.has(disk.id) ? "Asignado a bandeja"
          : disk.id === effectiveDiskDownId ? "Es el disco que baja" : "No disponible";
    return {
      value: disk.id,
      label: `${disk.clave} · ${disk.numeroSerie || "Sin serie"} · ${disk.estado}${eligible ? "" : ` · ${assignment}`}`,
      disabled: !eligible,
    };
  }), [assignedDiskIds, effectiveDiskDownId, usableDisks]);
  const expectedTrayPosition = slotFromTrayPosition(selectedTray?.posicion);
  const validationIssues = validateDailyOperationDraft({
    selectedUnit: Boolean(selectedUnit),
    unitHasTrays,
    activeTrayCount: unitTrays.length,
    selectedTray: Boolean(selectedTray),
    trayHasDisk: Boolean(selectedTray?.discoId),
    diskDownId: effectiveDiskDownId,
    diskDownAssigned: disksDown.some((disk) => disk.id === effectiveDiskDownId),
    diskUpId,
    diskUpAvailable: disksUp.some((disk) => disk.id === diskUpId),
    diskPosition,
    expectedTrayPosition,
    driver,
    destination,
    storageLocation,
    observation,
    observationDetail,
  });
  const fieldError = (field: DailyOperationField) => validationAttempted
    ? validationIssues.find((issue) => issue.field === field)?.message
    : undefined;
  const filteredOperations = useMemo(() => {
    const query = historyQuery.trim().toLocaleLowerCase("es-MX");
    if (!query) return operations;
    return operations.filter((operation) => [
      operation.unidadClave,
      operation.unidadNombre,
      operation.posicionDisco,
      operation.chofer,
      operation.destino,
      operation.bandejaCodigoQr,
      operation.discoBajaClave,
      operation.discoSubeClave,
      operation.ubicacionResguardo,
      observationLabels.get(operation.observacion),
      operation.responsable,
    ].some((value) => value?.toLocaleLowerCase("es-MX").includes(query)));
  }, [historyQuery, operations]);

  async function registerUnitFromSelector(rawKey: string) {
    if (terminals.length > 1 && !captureTerminalId) {
      setError("Selecciona la terminal donde quedará registrada la unidad.");
      return;
    }
    setCreatingUnit(true);
    setError("");
    setNotice("");
    try {
      const created = await createCaptureUnit(rawKey.toUpperCase(), captureTerminalId || undefined);
      setUnits((current) => current.some((unit) => unit.id === created.id)
        ? current.map((unit) => unit.id === created.id ? created : unit)
        : [...current, created].sort((first, second) => first.clave.localeCompare(second.clave, "es-MX")));
      setUnitId(created.id);
      setTrayCode("");
      setDiskDownId("");
      setDiskUpId("");
      setDiskPosition("");
      setStorageLocation("");
      setReconciliationDiskId("");
      setReconciliationReason("");
      setPhysicalVerificationConfirmed(false);
      setDriver(created.operador?.trim() ?? "");
      setNotice(created.terminalNombre
        ? `La unidad ${created.clave} quedó registrada y vinculada a ${created.terminalNombre}.`
        : `La unidad ${created.clave} quedó registrada sin terminal; asígnala desde el catálogo antes de operarla con otra terminal.`);
    } catch (createError: unknown) {
      setError(createError instanceof Error ? createError.message : "No se pudo registrar la unidad.");
    } finally {
      setCreatingUnit(false);
    }
  }

  async function reconcileSelectedTray() {
    if (!selectedTray || selectedTray.discoId || !canReconcileTray) return;
    if (!reconciliationDiskId || !reconciliationReason.trim() || !physicalVerificationConfirmed) {
      setError("Selecciona el disco, escribe el motivo y confirma que verificaste físicamente la etiqueta antes de conciliar.");
      return;
    }

    setReconciliationSaving(true);
    setError("");
    setNotice("");
    try {
      const savedTray = await reconcileBandejaAssignment(selectedTray.id, {
        discoId: reconciliationDiskId,
        motivo: reconciliationReason.trim(),
      });
      setTrays((current) => current.map((tray) => tray.id === savedTray.id ? savedTray : tray));
      setReconciliationDiskId("");
      setReconciliationReason("");
      setPhysicalVerificationConfirmed(false);
      setNotice(`Asignación conciliada: ${savedTray.discoClave} quedó registrado en ${savedTray.codigoQr}.`);
      try {
        const disks = await fetchDisks();
        setData((current) => ({ ...current, discos: disks }));
      } catch (refreshError: unknown) {
        setError(`La asignación quedó guardada, pero no se pudo actualizar la ficha del disco. Actualiza esta pantalla. ${refreshError instanceof Error ? refreshError.message : ""}`);
      }
    } catch (reconciliationError: unknown) {
      setError(reconciliationError instanceof Error ? reconciliationError.message : "No se pudo conciliar la asignación del disco.");
    } finally {
      setReconciliationSaving(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setValidationAttempted(true);
    if (validationIssues.length) {
      document.getElementById(validationIssues[0].inputId)?.focus();
      return;
    }
    if (!selectedUnit || !diskPosition) {
      setError("Selecciona un autobús del catálogo y una posición D1/D2 antes de guardar.");
      return;
    }

    setSaving(true);
    try {
      const created = await createDailyTechnicalOperation({
        unidadId: selectedUnit.id,
        discoBajaId: effectiveDiskDownId,
        discoSubeId: diskUpId,
        posicionDisco: diskPosition,
        chofer: driver.trim(),
        destino: destination.trim(),
        ubicacionResguardo: storageLocation.trim(),
        observacion: observation,
        detalleObservacion: observation === "OTRA" ? observationDetail.trim() : undefined,
        bandejaCodigoQr: selectedTray?.codigoQr,
      });
      const savedFieldsMatch = created.posicionDisco === diskPosition
        && created.unidadId === unitId
        && created.discoBajaId === effectiveDiskDownId
        && created.discoSubeId === diskUpId
        && created.chofer?.trim() === driver.trim()
        && created.destino?.trim() === destination.trim()
        && created.ubicacionResguardo?.trim() === storageLocation.trim();
      setOperations((current) => [created, ...current].slice(0, 100));
      setDiskDownId("");
      setDiskUpId("");
      setDiskPosition("");
      setStorageLocation("");
      setUnitId(created.unidadId);
      setDriver(created.chofer);
      setDestination("");
      setObservationDetail("");
      setValidationAttempted(false);
      if (savedFieldsMatch) {
        setNotice(`Operación guardada: ${created.unidadClave}, posición ${created.posicionDisco}, chofer ${created.chofer}, destino ${created.destino}; resguardo del disco ${created.ubicacionResguardo}.`);
      } else {
        setError("El servidor guardó el intercambio, pero no confirmó todos los datos, incluido el resguardo del disco. No registres de nuevo este cambio; reinicia el backend actualizado y verifica el movimiento en el historial.");
      }
      try {
        const [dailyOperations, disks, trayCatalog, activeUnits] = await Promise.all([
          fetchDailyTechnicalOperations(),
          fetchDisks(),
          fetchBandejas(),
          fetchActiveUnits(),
        ]);
        setOperations(dailyOperations);
        setData((current) => ({ ...current, discos: disks }));
        setTrays(trayCatalog);
        setUnits(activeUnits);
      } catch (refreshError: unknown) {
        setError(refreshError instanceof Error
          ? `La operación se guardó, pero no se pudo actualizar el inventario: ${refreshError.message}`
          : "La operación se guardó, pero no se pudo actualizar el inventario.");
      }
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar la operación.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Operaciones · captura técnica</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-950">Operación diaria técnica</h1>
        <p className="mt-2 text-sm text-slate-600">Registra el cambio de disco por autobús. La fecha y el responsable se toman de la sesión y el inventario se actualiza al guardar.</p>
      </header>

      {error && <p role="alert" className="border-l-4 border-rose-500 bg-rose-50 px-4 py-3 text-sm text-rose-900">{error}</p>}
      {notice && <p role="status" className="border-l-4 border-emerald-500 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{notice}</p>}
      {validationAttempted && validationIssues.length > 0 && <div role="alert" className="border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        <p className="font-bold">Revisa estos datos para poder guardar:</p>
        <ul className="mt-1 list-inside list-disc space-y-1">
          {validationIssues.map((issue) => <li key={issue.field}>{issue.message}</li>)}
        </ul>
      </div>}

      <form noValidate onSubmit={submit} className="space-y-5 border-y border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-700 text-sm font-bold text-white">1</span>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Datos del autobús y del servicio</h2>
            <p className="mt-1 text-sm text-slate-600">Indica la unidad, la posición que se atenderá, el chofer y el destino.</p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <SearchableCatalogField
            id="daily-operation-unit"
            label="Autobús / número económico"
            value={unitId}
            options={units.map((unit) => ({
              value: unit.id,
              label: `${unit.clave} · ${unit.nombre}${unit.terminalNombre ? ` · ${unit.terminalNombre}` : ""}`,
            }))}
            placeholder="Busca por número o clave"
            required
            disabled={loading || creatingUnit}
            errorMessage={fieldError("unit")}
            createOptionLabel={(query) => isValidCaptureUnitKey(query)
              ? `Registrar autobús ${query.toUpperCase()}`
              : null}
            createOptionPending={creatingUnit}
            onCreateOption={registerUnitFromSelector}
            onChange={(value) => {
              if (value === unitId) return;
              setUnitId(value);
              setDriver(units.find((unit) => unit.id === value)?.operador?.trim() ?? "");
              setDestination("");
              setStorageLocation("");
              setTrayCode("");
              setDiskDownId("");
              setDiskUpId("");
              setDiskPosition("");
              setObservationDetail("");
            }}
          />
          {terminals.length > 1 && <label className="block text-sm font-semibold text-slate-800">
            Terminal para nuevas unidades
            <select className="input mt-1" value={captureTerminalId} onChange={(event) => setCaptureTerminalId(event.target.value)}>
              <option value="">Selecciona terminal</option>
              {terminals.map((terminal) => <option key={terminal.id} value={terminal.id}>{terminal.nombre}</option>)}
            </select>
          </label>}
          <p className="text-xs font-normal text-slate-500 md:col-span-2">Selecciona el número exacto del catálogo. Si el autobús no aparece, puedes registrarlo aquí con letras, números y separadores . - _ / (máximo 50 caracteres).</p>
          <label className="block text-sm font-semibold text-slate-800">
            Observación
            <select className="input mt-1" required value={observation} onChange={(event) => {
              const next = event.target.value as DailyOperationObservation;
              setObservation(next);
              if (next !== "OTRA") setObservationDetail("");
            }}>
              {observationOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            Posición del disco
            <select
              id="daily-operation-position"
              className={`input mt-1${fieldError("position") ? " border-rose-500" : ""}`}
              required
              aria-invalid={Boolean(fieldError("position"))}
              aria-describedby={fieldError("position") ? "daily-operation-position-error" : undefined}
              value={diskPosition}
              onChange={(event) => setDiskPosition(event.target.value as "D1" | "D2" | "")}
            >
              <option value="">Selecciona D1 o D2</option>
              <option value="D1">D1</option>
              <option value="D2">D2</option>
            </select>
            {fieldError("position") && <span id="daily-operation-position-error" className="mt-1 block text-xs font-medium text-rose-800">{fieldError("position")}</span>}
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            Chofer a cargo
            <input
              id="daily-operation-driver"
              className={`input mt-1${fieldError("driver") ? " border-rose-500" : ""}`}
              autoComplete="name"
              required
              maxLength={150}
              aria-invalid={Boolean(fieldError("driver"))}
              aria-describedby={fieldError("driver") ? "daily-operation-driver-help daily-operation-driver-error" : "daily-operation-driver-help"}
              value={driver}
              onChange={(event) => setDriver(event.target.value)}
            />
            <span id="daily-operation-driver-help" className="mt-1 block text-xs font-normal text-slate-500">Se propone el operador registrado para el autobús. Si lo cambias, también se actualizará el operador actual del autobús y quedará en auditoría.</span>
            {fieldError("driver") && <span id="daily-operation-driver-error" className="mt-1 block text-xs font-medium text-rose-800">{fieldError("driver")}</span>}
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            Destino del autobús
            <input
              id="daily-operation-destination"
              className={`input mt-1${fieldError("destination") ? " border-rose-500" : ""}`}
              required
              maxLength={150}
              aria-invalid={Boolean(fieldError("destination"))}
              aria-describedby={fieldError("destination") ? "daily-operation-destination-error" : undefined}
              value={destination}
              onChange={(event) => setDestination(event.target.value)}
            />
            {fieldError("destination") && <span id="daily-operation-destination-error" className="mt-1 block text-xs font-medium text-rose-800">{fieldError("destination")}</span>}
          </label>
          <label className="block text-sm font-semibold text-slate-800">
            Ubicación de resguardo del disco que baja
            <input
              id="daily-operation-storage-location"
              className={`input mt-1${fieldError("storageLocation") ? " border-rose-500" : ""}`}
              required
              maxLength={150}
              aria-invalid={Boolean(fieldError("storageLocation"))}
              aria-describedby={fieldError("storageLocation") ? "daily-operation-storage-help daily-operation-storage-error" : "daily-operation-storage-help"}
              value={storageLocation}
              onChange={(event) => setStorageLocation(event.target.value)}
              placeholder="Almacén · área · estante"
            />
            <span id="daily-operation-storage-help" className="mt-1 block text-xs font-normal text-slate-500">Es dónde quedará físicamente el disco; no es el destino del autobús.</span>
            {fieldError("storageLocation") && <span id="daily-operation-storage-error" className="mt-1 block text-xs font-medium text-rose-800">{fieldError("storageLocation")}</span>}
          </label>
          {observation === "OTRA" && <label className="block text-sm font-semibold text-slate-800 md:col-span-2">
            Detalle de la observación
            <textarea
              id="daily-operation-observation-detail"
              className={`input mt-1${fieldError("observationDetail") ? " border-rose-500" : ""}`}
              required
              minLength={1}
              maxLength={500}
              aria-invalid={Boolean(fieldError("observationDetail"))}
              aria-describedby={fieldError("observationDetail") ? "daily-operation-observation-detail-error" : undefined}
              rows={3}
              value={observationDetail}
              onChange={(event) => setObservationDetail(event.target.value)}
            />
            {fieldError("observationDetail") && <span id="daily-operation-observation-detail-error" className="mt-1 block text-xs font-medium text-rose-800">{fieldError("observationDetail")}</span>}
          </label>}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <section aria-labelledby="disk-down-heading" className="space-y-4 border border-blue-200 bg-blue-50/60 p-4 sm:p-5">
            <header className="flex items-start gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-700 text-sm font-bold text-white">2</span>
              <div>
                <h3 id="disk-down-heading" className="font-bold text-slate-950">Disco que baja · se registra</h3>
                <p className="mt-1 text-xs text-slate-600">Confirma el disco que se retira del autobús.</p>
              </div>
            </header>
            <SearchableCatalogField
              id="daily-operation-disk-down"
              label="Disco instalado actualmente"
              value={effectiveDiskDownId}
              options={diskDownOptions}
              placeholder={unitHasTrays ? "Elige la bandeja para identificar el disco" : "Busca por clave o número de serie"}
              required
              errorMessage={fieldError("diskDown")}
              disabled={!selectedUnit || unitHasTrays}
              className="input mt-1 bg-white"
              onChange={(value) => {
                setDiskDownId(value);
                setStorageLocation("");
                if (value === diskUpId) setDiskUpId("");
              }}
            />
            {selectedUnit && !unitHasTrays && disksDown.length === 0 && <p role="status" className="border-t border-blue-200 pt-3 text-xs leading-5 text-amber-900">
              No hay un disco activo asignado a la unidad {selectedUnit.clave}. En Inventario, edita el disco que está instalado físicamente y asigna esta misma clave de unidad antes de registrar el intercambio. <Link className="font-semibold underline" to="/discos">Abrir Inventario</Link>.
            </p>}
            {selectedDiskDown ? <dl className="grid grid-cols-2 gap-3 border-t border-blue-200 pt-3 text-sm">
              <div><dt className="text-xs text-slate-500">Clave / QR</dt><dd className="font-semibold text-slate-900">{selectedDiskDown.clave}</dd></div>
              <div><dt className="text-xs text-slate-500">Número de serie</dt><dd className="font-medium text-slate-800">{selectedDiskDown.numeroSerie || "Sin serie"}</dd></div>
              <div><dt className="text-xs text-slate-500">Marca / modelo</dt><dd className="font-medium text-slate-800">{[selectedDiskDown.marca, selectedDiskDown.modelo].filter(Boolean).join(" ") || "Sin datos"}</dd></div>
              <div><dt className="text-xs text-slate-500">Tipo / capacidad</dt><dd className="font-medium text-slate-800">{selectedDiskDown.tipoDisco ?? "Tipo sin registrar"} · {selectedDiskDown.capacidadGb || "Capacidad sin registrar"}{selectedDiskDown.capacidadGb ? " GB" : ""}</dd></div>
              <div><dt className="text-xs text-slate-500">Estado actual</dt><dd className="font-medium text-slate-800">{selectedDiskDown.estado}</dd></div>
              <div><dt className="text-xs text-slate-500">Grabador / bahía</dt><dd className="font-medium text-slate-800">{[selectedDiskDown.dvr, selectedDiskDown.bahia].filter(Boolean).join(" · ") || "Sin datos"}</dd></div>
            </dl> : <p className="border-t border-blue-200 pt-3 text-xs text-slate-600">Selecciona un autobús para identificar el disco instalado que se va a retirar.</p>}
          </section>

          <section aria-labelledby="disk-up-heading" className="space-y-4 border border-emerald-200 bg-emerald-50/60 p-4 sm:p-5">
            <header className="flex items-start gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-700 text-sm font-bold text-white">3</span>
              <div>
                <h3 id="disk-up-heading" className="font-bold text-slate-950">Disco que sube · se instala</h3>
                <p className="mt-1 text-xs text-slate-600">Elige el disco disponible que quedará en el autobús.</p>
              </div>
            </header>
            <SearchableCatalogField
              id="daily-operation-disk-up"
              label="Disco de reemplazo"
              value={diskUpId}
              options={diskUpOptions}
              placeholder="Busca por clave o número de serie"
              required
              errorMessage={fieldError("diskUp")}
              disabled={!selectedUnit}
              className="input mt-1 bg-white"
              onChange={setDiskUpId}
            />
            {selectedDiskUp ? <dl className="grid grid-cols-2 gap-3 border-t border-emerald-200 pt-3 text-sm">
              <div><dt className="text-xs text-slate-500">Clave / QR</dt><dd className="font-semibold text-slate-900">{selectedDiskUp.clave}</dd></div>
              <div><dt className="text-xs text-slate-500">Número de serie</dt><dd className="font-medium text-slate-800">{selectedDiskUp.numeroSerie || "Sin serie"}</dd></div>
              <div><dt className="text-xs text-slate-500">Marca / modelo</dt><dd className="font-medium text-slate-800">{[selectedDiskUp.marca, selectedDiskUp.modelo].filter(Boolean).join(" ") || "Sin datos"}</dd></div>
              <div><dt className="text-xs text-slate-500">Tipo / capacidad</dt><dd className="font-medium text-slate-800">{selectedDiskUp.tipoDisco ?? "Tipo sin registrar"} · {selectedDiskUp.capacidadGb || "Capacidad sin registrar"}{selectedDiskUp.capacidadGb ? " GB" : ""}</dd></div>
              <div><dt className="text-xs text-slate-500">Estado actual</dt><dd className="font-medium text-slate-800">{selectedDiskUp.estado}</dd></div>
              <div><dt className="text-xs text-slate-500">Ubicación en inventario</dt><dd className="font-medium text-slate-800">{selectedDiskUp.ubicacionResguardo || selectedDiskUp.terminal || "Sin ubicación registrada"}</dd></div>
            </dl> : <p className="border-t border-emerald-200 pt-3 text-xs text-slate-600">Al seleccionar el disco se mostrarán aquí sus datos antes de guardar el intercambio.</p>}
            {selectedUnit && disksUp.length === 0 && <p className="text-xs text-amber-900">No hay discos disponibles según el inventario para este autobús. Revisa el inventario antes de continuar.</p>}
          </section>
        </div>
        {selectedUnit && unitHasTrays && <div className="space-y-3 border border-blue-100 bg-blue-50 p-4">
          {!unitTrays.length && <p role="alert" className="text-sm text-amber-900">Esta unidad tiene bandejas registradas, pero ninguna está activa.</p>}
          <SearchableCatalogField
            id="daily-operation-tray"
            label="Bandeja física"
            value={trayCode}
            options={unitTrays.map((tray) => ({ value: tray.codigoQr, label: `${tray.codigoQr} · ${tray.posicion}` }))}
            placeholder="Escribe o escanea el código QR de bandeja"
            required
            errorMessage={fieldError("tray")}
            onChange={(value) => {
              const nextTray = unitTrays.find((tray) => tray.codigoQr === value);
              setTrayCode(value);
              setDiskDownId(nextTray?.discoId ?? "");
              setDiskUpId("");
              setStorageLocation("");
              setReconciliationDiskId("");
              setReconciliationReason("");
              setPhysicalVerificationConfirmed(false);
              const trayPosition = slotFromTrayPosition(nextTray?.posicion);
              setDiskPosition(trayPosition);
            }}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <p className={selectedTray && !selectedTray.discoId ? "font-semibold text-amber-900" : "text-slate-700"}>{selectedTray?.discoClave
              ? `Disco registrado actualmente: ${selectedTray.discoClave}`
              : selectedTray ? "Esta bandeja no tiene un disco conciliado. No registres el intercambio; solicita verificación física a un Supervisor o Administrador." : "La unidad tiene bandejas registradas; identifica una para continuar."}</p>
            {unitTrays.length > 0 && <Link
              className="border border-blue-700 bg-white px-3 py-2 font-semibold text-blue-800"
              to={`/captura-rapida?target=bandeja&unidadId=${encodeURIComponent(unitId)}&camera=1`}
            >
              Escanear con cámara
            </Link>}
          </div>
          {selectedTray && !selectedTray.discoId && canReconcileTray && <section className="space-y-3 border-t border-blue-200 pt-4" aria-labelledby="tray-reconciliation-heading">
            <div>
              <h3 id="tray-reconciliation-heading" className="text-sm font-bold text-slate-900">Conciliar asignación inicial</h3>
              <p className="mt-1 text-xs leading-5 text-slate-600">Solo para una bandeja vacía en el sistema. Compara la etiqueta/serie con el disco instalado en persona; no se infiere ni se reemplaza una asignación existente.</p>
            </div>
            <SearchableCatalogField
              id="tray-reconciliation-disk"
              label="Disco identificado físicamente"
              value={reconciliationDiskId}
              options={reconciliationDiskOptions}
              placeholder="Busca por clave o número de serie"
              required
              className="input mt-1 bg-white"
              onChange={setReconciliationDiskId}
            />
            {reconciliationDiskOptions.length === 0 && <p className="text-xs text-amber-800">No hay discos disponibles asociados a esta unidad. Revisa primero su ficha o solicita apoyo a Administración.</p>}
            <label className="block text-xs font-semibold text-slate-700">
              Motivo de la conciliación
              <textarea
                className="input mt-1"
                required
                minLength={5}
                maxLength={500}
                rows={2}
                value={reconciliationReason}
                onChange={(event) => setReconciliationReason(event.target.value)}
                placeholder="Ej. Inventario inicial verificado en sitio"
              />
            </label>
            <label className="flex items-start gap-2 text-xs leading-5 text-slate-700">
              <input
                type="checkbox"
                checked={physicalVerificationConfirmed}
                onChange={(event) => setPhysicalVerificationConfirmed(event.target.checked)}
              />
              Confirmo que leí la etiqueta/serie y verifiqué físicamente que este disco está instalado en esta bandeja.
            </label>
            <button
              type="button"
              disabled={reconciliationSaving || !reconciliationDiskId || reconciliationReason.trim().length < 5 || !physicalVerificationConfirmed}
              onClick={() => void reconcileSelectedTray()}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {reconciliationSaving ? "Guardando conciliación…" : "Conciliar bandeja"}
            </button>
          </section>}
        </div>}
        <section aria-labelledby="operation-review-heading" className="space-y-3 border border-slate-200 bg-slate-50 p-4">
          <div>
            <h3 id="operation-review-heading" className="font-bold text-slate-900">4. Confirma los datos antes de guardar</h3>
            <p aria-live="polite" className={`mt-1 text-xs font-medium ${validationIssues.length ? "text-amber-900" : "text-emerald-800"}`}>
              {validationIssues.length
                ? `Falta completar o verificar ${validationIssues.length} dato${validationIssues.length === 1 ? "" : "s"}. Puedes guardar cuando todo esté listo.`
                : "Todo está listo para guardar. Revisa que los discos y el autobús correspondan al cambio físico."}
            </p>
          </div>
          <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <div><dt className="text-xs text-slate-500">Autobús</dt><dd className="font-semibold text-slate-900">{selectedUnit ? `${selectedUnit.clave} · ${selectedUnit.nombre}` : "Pendiente"}</dd></div>
            <div><dt className="text-xs text-slate-500">Posición</dt><dd className="font-semibold text-slate-900">{diskPosition || "Pendiente"}</dd></div>
            <div><dt className="text-xs text-slate-500">Chofer</dt><dd className="font-semibold text-slate-900">{driver.trim() || "Pendiente"}</dd></div>
            <div><dt className="text-xs text-slate-500">Destino</dt><dd className="font-semibold text-slate-900">{destination.trim() || "Pendiente"}</dd></div>
            <div><dt className="text-xs text-slate-500">Disco que baja</dt><dd className="font-semibold text-slate-900">{selectedDiskDown?.clave || "Pendiente"}</dd></div>
            <div><dt className="text-xs text-slate-500">Disco que sube</dt><dd className="font-semibold text-slate-900">{selectedDiskUp?.clave || "Pendiente"}</dd></div>
            <div><dt className="text-xs text-slate-500">Resguardo físico</dt><dd className="font-semibold text-slate-900">{storageLocation.trim() || "Pendiente"}</dd></div>
          </dl>
        </section>
        <p className="text-xs text-slate-500">El estado de ambos discos se toma del inventario y se guarda como una fotografía del momento del cambio. La posición seleccionada se valida contra la bandeja cuando esta está identificada como D1 o D2.</p>
        <p className="text-xs text-slate-500">En unidades con bandejas, el disco que baja debe coincidir con la asignación actual de la bandeja identificada; en unidades sin bandejas se conserva el flujo existente. El responsable autenticado queda registrado automáticamente.</p>
        <div className="flex justify-end border-t border-slate-100 pt-4">
          <Button type="submit" className="w-full sm:w-auto" disabled={loading || saving || creatingUnit}>
            {creatingUnit ? "Registrando autobús…" : saving ? "Guardando…" : "Guardar operación"}
          </Button>
        </div>
        {!loading && !units.length && <p className="text-sm text-amber-800">No hay autobuses activos en el catálogo de Unidades.</p>}
        {!loading && unitId && !disksDown.length && <p className="text-sm text-amber-800">El autobús no tiene un disco asignado en el inventario para registrar la baja.</p>}
        {!loading && unitId && !disksUp.length && <p className="text-sm text-amber-800">No hay discos disponibles sin asignación para subir.</p>}
      </form>

      <section className="border-y border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-bold text-slate-900">Historial de operaciones</h2>
          <p className="mt-1 text-xs text-slate-500">Consulta los intercambios con estados capturados, destino del autobús y resguardo físico del disco retirado. Los registros anteriores a esta mejora pueden no tener ubicación de resguardo.</p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label htmlFor="daily-operation-history-search" className="min-w-[220px] flex-1 text-sm font-semibold text-slate-800">
              Buscar en el historial
              <input
                id="daily-operation-history-search"
                className="input mt-1"
                type="search"
                value={historyQuery}
                onChange={(event) => setHistoryQuery(event.target.value)}
                placeholder="Autobús, chofer, destino o disco"
              />
            </label>
            <p aria-live="polite" className="pb-2 text-sm text-slate-600">{filteredOperations.length} de {operations.length} operaciones</p>
            {historyQuery && <button type="button" className="pb-2 text-sm font-semibold text-blue-700 underline" onClick={() => setHistoryQuery("")}>Limpiar búsqueda</button>}
          </div>
        </div>
        {loading ? <p className="p-5 text-sm text-slate-500">Cargando catálogo e historial…</p> : filteredOperations.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1500px] border-collapse text-left text-sm">
              <thead><tr className="border-b border-slate-200 text-xs text-slate-500"><th className="px-4 py-3">Fecha</th><th className="px-4 py-3">Autobús</th><th className="px-4 py-3">Posición</th><th className="px-4 py-3">Chofer</th><th className="px-4 py-3">Destino del autobús</th><th className="px-4 py-3">Bandeja</th><th className="px-4 py-3">Disco que baja</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3">Resguardo del disco que baja</th><th className="px-4 py-3">Disco que sube</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3">Observación</th><th className="px-4 py-3">Responsable</th></tr></thead>
              <tbody>{filteredOperations.map((operation) => <tr key={operation.id} className="border-b border-slate-100">
                <td className="px-4 py-3">{new Date(operation.fecha).toLocaleString("es-MX")}</td>
                <td className="px-4 py-3">{operation.unidadClave} · {operation.unidadNombre}</td>
                <td className="px-4 py-3 font-semibold">{operation.posicionDisco || "No capturado"}</td>
                <td className="px-4 py-3">{operation.chofer || "No capturado"}</td>
                <td className="px-4 py-3">{operation.destino || "No capturado"}</td>
                <td className="px-4 py-3">{operation.bandejaCodigoQr ?? "Sin bandeja (legado)"}</td>
                <td className="px-4 py-3 font-semibold">{operation.discoBajaClave}</td>
                <td className="px-4 py-3">{operation.estadoDiscoBaja}</td>
                <td className="px-4 py-3">{operation.ubicacionResguardo || "Sin registrar (histórico)"}</td>
                <td className="px-4 py-3 font-semibold">{operation.discoSubeClave}</td>
                <td className="px-4 py-3">{operation.estadoDiscoSube}</td>
                <td className="px-4 py-3">{observationLabels.get(operation.observacion) ?? operation.observacion}{operation.detalleObservacion ? `: ${operation.detalleObservacion}` : ""}</td>
                <td className="px-4 py-3">{operation.responsable}</td>
              </tr>)}</tbody>
            </table>
          </div>
        ) : <p className="p-5 text-sm text-slate-500">{operations.length ? "No hay operaciones que coincidan con la búsqueda." : "Aún no hay operaciones técnicas registradas."}</p>}
      </section>
    </div>
  );
}

export default DailyTechnicalOperationsPage;
