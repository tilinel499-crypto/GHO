import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { BrowserQRCodeReader } from "@zxing/browser";
import { DecodeHintType } from "@zxing/library";
import { createWorker } from "tesseract.js";
import { useAuth } from "../../context/AuthContext";
import { useOperations, type DiskRecord } from "../../context/OperationsContext";
import {
  addDiskIdentifier,
  fetchBandejas,
  fetchDailyTechnicalOperations,
  fetchDiskIdentifiers,
  fetchDisks,
  resolveDiskIdentifier,
  fetchPendingIdentifierValidations,
  fetchTerminalOptions,
  registerDiskQuick,
  ApiResponseError,
  type BandejaRecord,
  type DailyTechnicalOperationRecord,
  type DiskIdentifierRecord,
  type DiskIdentifierType,
  type IdentifierValidationRecord,
  type QuickDiskRegistrationResponse,
  type TerminalOption,
} from "../../services/api";
import { resolveDiskCaptureQr } from "../../utils/diskQr";
import { getOcrIdentifierCandidate } from "../../utils/ocrText";
import {
  deleteOfflineDiskCapture,
  getOfflineDiskCaptures,
  saveOfflineDiskCapture,
  type OfflineDiskCapture,
} from "../../utils/offlineDiskCaptures";
import {
  deleteOfflineDiskDraft,
  getOfflineDiskDrafts,
  updateOfflineDiskDraft,
  type OfflineDiskDraft,
} from "../../utils/offlineDiskDrafts";
import QuickDiskRegistrationForm from "./QuickDiskRegistrationForm";

interface BarcodeResult {
  rawValue: string;
  format: string;
}

interface BarcodeDetectorInstance {
  detect(source: HTMLVideoElement): Promise<BarcodeResult[]>;
}

interface BarcodeDetectorConstructor {
  new(options?: { formats?: string[] }): BarcodeDetectorInstance;
  getSupportedFormats?: () => Promise<string[]>;
}

interface OcrWorker {
  recognize(source: HTMLCanvasElement): Promise<{ data: { text: string } }>;
  terminate(): Promise<unknown>;
}

interface DiskIntakeDraft {
  tipoIdentificador: DiskIdentifierType;
  marca: string;
  modelo: string;
  numeroSerie: string;
  terminal: string;
}

interface DiskIntakeEntry extends DiskIntakeDraft {
  identificador: string;
  estado: "NUEVO" | "EXISTENTE" | "CREADO" | "PENDIENTE_VALIDACION" | "ERROR" | "PROCESANDO";
  disco: DiskRecord | null;
  reportarDiscrepancia?: boolean;
  mensaje?: string;
}

function createIntakeEntry(
  identificador: string,
  disk: DiskRecord | null = null,
  tipoIdentificador: DiskIdentifierType = "ETIQUETA",
): DiskIntakeEntry {
  return {
    identificador,
    tipoIdentificador,
    estado: disk ? "EXISTENTE" : "NUEVO",
    disco: disk,
    marca: disk?.marca ?? "",
    modelo: disk?.modelo ?? "",
    numeroSerie: disk?.numeroSerie ?? "",
    terminal: disk?.terminal ?? "",
  };
}

function normalizeIdentifier(value: string) {
  return value.trim().toLocaleUpperCase("en-US").replace(/[\s._-]+/g, "");
}

function getVideoOcrFrame(video: HTMLVideoElement): HTMLCanvasElement | null {
  if (!video.videoWidth || !video.videoHeight) return null;
  const viewportAspect = window.innerWidth / window.innerHeight;
  const videoAspect = video.videoWidth / video.videoHeight;
  let visibleX = 0;
  let visibleY = 0;
  let visibleWidth = video.videoWidth;
  let visibleHeight = video.videoHeight;
  if (videoAspect > viewportAspect) {
    visibleWidth = video.videoHeight * viewportAspect;
    visibleX = (video.videoWidth - visibleWidth) / 2;
  } else {
    visibleHeight = video.videoWidth / viewportAspect;
    visibleY = (video.videoHeight - visibleHeight) / 2;
  }
  const sourceWidth = Math.round(visibleWidth * 0.85);
  const sourceHeight = Math.round(visibleHeight * 0.34);
  const sourceX = Math.round(visibleX + visibleWidth * 0.075);
  const sourceY = Math.round(visibleY + visibleHeight * 0.33);
  const scale = Math.min(1, 960 / sourceWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sourceWidth * scale);
  canvas.height = Math.round(sourceHeight * scale);
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.drawImage(video, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function createImageCanvas(image: HTMLImageElement, degrees: number): HTMLCanvasElement {
  const scale = Math.min(1, 2200 / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.round(image.naturalWidth * scale);
  const height = Math.round(image.naturalHeight * scale);
  const swapDimensions = degrees === 90 || degrees === 270;
  const canvas = document.createElement("canvas");
  canvas.width = swapDimensions ? height : width;
  canvas.height = swapDimensions ? width : height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No se pudo preparar la imagen para leer el identificador.");
  if (degrees !== 0) {
    context.translate(canvas.width / 2, canvas.height / 2);
    context.rotate((degrees * Math.PI) / 180);
    context.drawImage(image, -width / 2, -height / 2, width, height);
  } else {
    context.drawImage(image, 0, 0, width, height);
  }
  return canvas;
}

async function decodeQrFromImage(image: HTMLImageElement): Promise<string> {
  const reader = new BrowserQRCodeReader(new Map([[DecodeHintType.TRY_HARDER, true]]));
  let lastError: unknown;

  for (const degrees of [0, 90, 180, 270]) {
    try {
      const canvas = createImageCanvas(image, degrees);
      return (await reader.decodeFromImageUrl(canvas.toDataURL("image/png"))).getText();
    } catch (error: unknown) {
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("No se detectó un QR legible en la imagen.");
}

function readOfflineQueueOnLoad(owner?: string): { captures: OfflineDiskCapture[]; error: string } {
  try {
    return { captures: getOfflineDiskCaptures(undefined, owner), error: "" };
  } catch (error: unknown) {
    return {
      captures: [],
      error: error instanceof Error ? error.message : "No se pudo leer la cola local.",
    };
  }
}

function readOfflineDraftsOnLoad(owner?: string): { drafts: OfflineDiskDraft[]; error: string } {
  try {
    return { drafts: getOfflineDiskDrafts(undefined, owner), error: "" };
  } catch (error: unknown) {
    return {
      drafts: [],
      error: error instanceof Error ? error.message : "No se pudo leer la cola local de borradores.",
    };
  }
}

function DiskScannerPage() {
  const { data, setData } = useOperations();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [identificationMethod, setIdentificationMethod] = useState<"qr" | "manual" | "ocr">("qr");
  const [scanValue, setScanValue] = useState("");
  const [activeDisk, setActiveDisk] = useState<DiskRecord | null>(null);
  const [notFoundValue, setNotFoundValue] = useState("");
  const [notFoundIdentifierType, setNotFoundIdentifierType] = useState<DiskIdentifierType>("ETIQUETA");
  const [resolvedIdentifierValue, setResolvedIdentifierValue] = useState("");
  const [showSingleDiscrepancyForm, setShowSingleDiscrepancyForm] = useState(false);
  const [searching, setSearching] = useState(false);
  const [trays, setTrays] = useState<BandejaRecord[]>([]);
  const [operationHistory, setOperationHistory] = useState<DailyTechnicalOperationRecord[]>([]);
  const [operationHistoryError, setOperationHistoryError] = useState("");
  const [batchIds, setBatchIds] = useState<string[]>([]);
  const [intakeBatch, setIntakeBatch] = useState<DiskIntakeEntry[]>([]);
  const [batchTerminals, setBatchTerminals] = useState<TerminalOption[]>([]);
  const [batchTerminalError, setBatchTerminalError] = useState("");
  const [processingIntakeBatch, setProcessingIntakeBatch] = useState(false);
  const [pendingValidations, setPendingValidations] = useState<IdentifierValidationRecord[]>([]);
  const [validationError, setValidationError] = useState("");
  const [batchMode, setBatchMode] = useState(false);
  const [scanError, setScanError] = useState("");
  const [cameraError, setCameraError] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [mobileCapture, setMobileCapture] = useState(false);
  const [cameraScanStatus, setCameraScanStatus] = useState("");
  const [mobileRegistrationComplete, setMobileRegistrationComplete] = useState(false);
  const [ocrCandidateValue, setOcrCandidateValue] = useState("");
  const [isCompactViewport, setIsCompactViewport] = useState(() => window.innerWidth < 768);
  const [inventoryLoading, setInventoryLoading] = useState(true);
  const [inventoryError, setInventoryError] = useState("");
  const [diskIdentifiers, setDiskIdentifiers] = useState<DiskIdentifierRecord[]>([]);
  const [identifierValue, setIdentifierValue] = useState("");
  const [identifierType, setIdentifierType] = useState<DiskIdentifierType>("ETIQUETA");
  const [identifierTargetDiskId, setIdentifierTargetDiskId] = useState("");
  const [identifierBusy, setIdentifierBusy] = useState(false);
  const [identifierMessage, setIdentifierMessage] = useState("");
  const [ocrText, setOcrText] = useState("");
  const [ocrError, setOcrError] = useState("");
  const [imageMessage, setImageMessage] = useState("");
  const [ocrBusy, setOcrBusy] = useState(false);
  const [imageIdentifierType, setImageIdentifierType] = useState<DiskIdentifierType>("ETIQUETA");
  const [initialOfflineQueue] = useState(() => readOfflineQueueOnLoad(user?.username));
  const [offlineCaptures, setOfflineCaptures] = useState(initialOfflineQueue.captures);
  const [offlineQueueError, setOfflineQueueError] = useState(initialOfflineQueue.error);
  const [offlineQueueMessage, setOfflineQueueMessage] = useState("");
  const [initialOfflineDrafts] = useState(() => readOfflineDraftsOnLoad(user?.username));
  const [offlineDiskDrafts, setOfflineDiskDrafts] = useState(initialOfflineDrafts.drafts);
  const [offlineDraftError, setOfflineDraftError] = useState(initialOfflineDrafts.error);
  const [offlineDraftMessage, setOfflineDraftMessage] = useState("");
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [isSyncingOfflineDrafts, setIsSyncingOfflineDrafts] = useState(false);
  const [syncingOfflineCaptureId, setSyncingOfflineCaptureId] = useState("");
  const syncingOfflineDraftsRef = useRef(false);
  const canManageIdentifiers = user?.rol === "Administrador" || user?.rol === "Supervisor";
  const isAuxiliary = user?.rol === "Auxiliar";
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ocrWorkerRef = useRef<OcrWorker | null>(null);
  const detectorIntervalRef = useRef<number | null>(null);
  const lastCameraValueRef = useRef({ value: "", time: 0 });
  const lastOcrTimeRef = useRef(0);
  const batchModeRef = useRef(batchMode);
  const detectingRef = useRef(false);
  const cameraStartingRef = useRef(false);
  const cameraRequestIdRef = useRef(0);
  const autoStartRequestedRef = useRef(false);
  const scanTarget = searchParams.get("target") === "bandeja" ? "bandeja" : "disco";
  const autoStartCamera = (scanTarget === "disco" && isCompactViewport) || searchParams.get("camera") === "1";
  const unitId = searchParams.get("unidadId") ?? "";
  const canScan = !inventoryLoading && !inventoryError
    && (scanTarget === "bandeja" ? trays.some((tray) => tray.activa && (!unitId || tray.unidadId === unitId)) : true);
  const canStartCapture = scanTarget === "disco" || canScan;
  const canSubmitScan = scanTarget === "disco" || canScan;
  const batchDisks = batchIds.flatMap((id) => {
    const disk = data.discos.find((item) => item.id === id);
    return disk ? [disk] : [];
  });
  const lastDiskOperation = activeDisk
    ? operationHistory.find((operation) => operation.discoBajaId === activeDisk.id || operation.discoSubeId === activeDisk.id)
    : undefined;
  const manufacturers = [...new Set(data.discos.map((disk) => disk.marca.trim()).filter(Boolean))].sort();
  const modelsByBrand = data.discos.reduce<Record<string, string[]>>((models, disk) => {
    if (!disk.marca || !disk.modelo) return models;
    const current = models[disk.marca] ?? [];
    if (!current.includes(disk.modelo)) models[disk.marca] = [...current, disk.modelo].sort();
    return models;
  }, {});

  useEffect(() => () => {
    cameraRequestIdRef.current += 1;
    cameraStartingRef.current = false;
    if (detectorIntervalRef.current !== null) window.clearInterval(detectorIntervalRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    if (ocrWorkerRef.current) {
      void ocrWorkerRef.current.terminate().catch((error: unknown) => {
        console.error("No se pudo cerrar el lector OCR al salir del escáner.", error);
      });
    }
  }, []);

  useEffect(() => {
    const updateViewport = () => setIsCompactViewport(window.innerWidth < 768);
    window.addEventListener("resize", updateViewport);
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  useEffect(() => {
    const updateConnection = () => setIsOnline(navigator.onLine);
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadInventory() {
      try {
        if (scanTarget === "bandeja") {
          const trayCatalog = await fetchBandejas();
          if (!active) return;
          setTrays(trayCatalog);
        } else {
          const disks = await fetchDisks();
          if (!active) return;
          setData((current) => ({ ...current, discos: disks }));
        }
        if (!active) return;
        setInventoryError("");
      } catch (error: unknown) {
        if (active) setInventoryError(error instanceof Error ? error.message : "No se pudo cargar el catálogo del servidor.");
      } finally {
        if (active) setInventoryLoading(false);
      }
    }
    void loadInventory();
    return () => { active = false; };
  }, [scanTarget, setData]);

  useEffect(() => {
    let active = true;
    fetchTerminalOptions().then((items) => {
      if (active) {
        setBatchTerminals(items.filter((item) => item.activo));
        setBatchTerminalError("");
      }
    }).catch((error: unknown) => {
      if (active) setBatchTerminalError(error instanceof Error ? error.message : "No se pudieron cargar las terminales.");
    });
    if (canManageIdentifiers) {
      fetchPendingIdentifierValidations().then((items) => {
        if (active) {
          setPendingValidations(items);
          setValidationError("");
        }
      }).catch((error: unknown) => {
        if (active) setValidationError(error instanceof Error ? error.message : "No se pudieron cargar las validaciones pendientes.");
      });
    }
    return () => { active = false; };
  }, [canManageIdentifiers]);

  useEffect(() => {
    if (!isAuxiliary) return;
    let active = true;
    fetchDailyTechnicalOperations().then((items) => {
      if (active) {
        setOperationHistory(items);
        setOperationHistoryError("");
      }
    }).catch((error: unknown) => {
      if (active) setOperationHistoryError(error instanceof Error ? error.message : "No se pudo consultar el historial del disco.");
    });
    return () => { active = false; };
  }, [isAuxiliary]);

  const stopCamera = useCallback(() => {
    cameraRequestIdRef.current += 1;
    cameraStartingRef.current = false;
    if (detectorIntervalRef.current !== null) window.clearInterval(detectorIntervalRef.current);
    detectorIntervalRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    const worker = ocrWorkerRef.current;
    ocrWorkerRef.current = null;
    if (worker) {
      void worker.terminate().catch((error: unknown) => {
        setCameraError(error instanceof Error ? `No se pudo cerrar el lector OCR: ${error.message}` : "No se pudo cerrar el lector OCR.");
      });
    }
    setCameraActive(false);
    setCameraScanStatus("");
  }, []);

  const loadIdentifiers = useCallback(async (diskId: string) => {
    setDiskIdentifiers([]);
    if (!canManageIdentifiers) return;
    try {
      setDiskIdentifiers(await fetchDiskIdentifiers(diskId));
    } catch (error: unknown) {
      setIdentifierMessage(error instanceof Error ? error.message : "No se pudieron cargar los identificadores del disco.");
    }
  }, [canManageIdentifiers]);

  const queueOfflineCapture = useCallback((value: string, type: DiskIdentifierType) => {
    const captures = saveOfflineDiskCapture(value, type, undefined, user?.username);
    setOfflineCaptures(captures);
    setOfflineQueueError("");
    setOfflineQueueMessage("El identificador quedó guardado en este dispositivo y requiere validación cuando el servidor esté disponible.");
  }, [user?.username]);

  const syncOfflineDiskDrafts = useCallback(async () => {
    if (!navigator.onLine || syncingOfflineDraftsRef.current) return;
    syncingOfflineDraftsRef.current = true;
    setIsSyncingOfflineDrafts(true);
    try {
      const queuedDrafts = getOfflineDiskDrafts(undefined, user?.username).filter((draft) => draft.status === "queued");
      for (const draft of queuedDrafts) {
        try {
          const result = await registerDiskQuick(draft.request);
          if (result.resultado === "EXISTENTE") {
            const updated = updateOfflineDiskDraft(draft.id, {
              status: "conflict",
              message: result.mensaje,
              existingDiskId: result.disk?.id,
              existingDiskKey: result.disk?.clave,
            }, undefined, user?.username);
            setOfflineDiskDrafts(updated);
          } else {
            setOfflineDiskDrafts(deleteOfflineDiskDraft(draft.id, undefined, user?.username));
            setOfflineDraftMessage(result.resultado === "CREADO"
              ? `Borrador sincronizado: ${result.disk?.clave ?? draft.request.identificador}.`
              : `Registro recibido para validación manual${result.validacionId ? ` · folio ${result.validacionId}` : ""}.`);
          }
        } catch (syncError: unknown) {
          const message = syncError instanceof Error ? syncError.message : "No se pudo sincronizar el borrador.";
          const isConflict = syncError instanceof ApiResponseError && syncError.status < 500;
          const updated = updateOfflineDiskDraft(draft.id, {
            status: isConflict ? "conflict" : "queued",
            message,
          }, undefined, user?.username);
          setOfflineDiskDrafts(updated);
          if (!navigator.onLine || message.startsWith("No se pudo conectar con el backend.")) break;
        }
      }
    } catch (loadError: unknown) {
      setOfflineDraftError(loadError instanceof Error ? loadError.message : "No se pudo leer la cola de borradores.");
    } finally {
      syncingOfflineDraftsRef.current = false;
      setIsSyncingOfflineDrafts(false);
    }
  }, [user?.username]);

  useEffect(() => {
    if (isOnline) void syncOfflineDiskDrafts();
  }, [isOnline, syncOfflineDiskDrafts]);

  const processScan = useCallback(async (
    rawValue: string,
    source: "camera" | "manual" | "ocr" | "image" = "manual",
    capturedType?: DiskIdentifierType,
  ): Promise<boolean> => {
    setOfflineQueueMessage("");
    const capturedIdentifierType = capturedType ?? (source === "camera" ? "QR" : "ETIQUETA");
    if (scanTarget === "bandeja") {
      const normalizedCode = rawValue.trim().toLocaleUpperCase("es-MX");
      const tray = trays.find((item) => item.activa
        && item.codigoQr.trim().toLocaleUpperCase("es-MX") === normalizedCode
        && (!unitId || item.unidadId === unitId));
      setScanValue("");
      if (!tray) {
        setScanError(`No se encontró una bandeja activa para el código "${rawValue.trim()}".`);
        if (source === "manual") inputRef.current?.focus();
        return false;
      }
      setScanError("");
      stopCamera();
      navigate(`/operacion-diaria?unidadId=${encodeURIComponent(tray.unidadId ?? unitId)}&bandeja=${encodeURIComponent(tray.codigoQr)}`);
      return true;
    }

    setScanValue("");
    setScanError("");
    setIdentifierMessage("");
    setNotFoundValue("");
    setSearching(true);
    if (!navigator.onLine) {
      if (isAuxiliary) {
        setScanError("Necesitas conexión para consultar el inventario. Esta búsqueda no se guarda como captura.");
        setSearching(false);
        return false;
      }
      try {
        queueOfflineCapture(rawValue, capturedIdentifierType);
        return true;
      } catch (error: unknown) {
        setOfflineQueueError(error instanceof Error ? error.message : "No se pudo guardar la captura sin conexión.");
        return false;
      } finally {
        setSearching(false);
      }
    }
    try {
      const disk = (source === "camera" || source === "image" ? resolveDiskCaptureQr(rawValue, data.discos) : undefined)
        ?? (await resolveDiskIdentifier(rawValue)).disk;
      if (!disk) {
        setActiveDisk(null);
        setResolvedIdentifierValue("");
        setNotFoundIdentifierType(capturedIdentifierType);
        setShowSingleDiscrepancyForm(false);
        setDiskIdentifiers([]);
        setNotFoundValue(rawValue.trim());
        if (batchModeRef.current) {
          setIntakeBatch((current) => current.some((item) => normalizeIdentifier(item.identificador) === normalizeIdentifier(rawValue))
            ? current
            : [...current, createIntakeEntry(rawValue.trim(), null, capturedIdentifierType)]);
        }
        setScanError(source === "camera"
          ? "El QR no corresponde a un disco registrado. Puedes buscar su etiqueta manualmente."
          : source === "ocr" || source === "image"
            ? `No se encontró un disco para "${rawValue.trim()}". Confirma o corrige el identificador antes de registrarlo.`
          : `No se encontró un disco para "${rawValue.trim()}". Revisa el código o solicita vincularlo.`);
        if (source === "manual") inputRef.current?.focus();
        return false;
      }
      setScanError("");
      setNotFoundValue("");
      setResolvedIdentifierValue(rawValue.trim());
      setShowSingleDiscrepancyForm(false);
      if (!batchModeRef.current && source === "camera") {
        stopCamera();
        navigate(`/operacion-diaria?discoId=${encodeURIComponent(disk.id)}`);
        return true;
      }
      setActiveDisk(disk);
      setIdentifierValue("");
      if (batchModeRef.current) {
        setBatchIds((current) => current.includes(disk.id) ? current : [...current, disk.id]);
        setIntakeBatch((current) => {
          const existing = current.find((item) => normalizeIdentifier(item.identificador) === normalizeIdentifier(rawValue));
          if (existing) return current.map((item) => item === existing
            ? { ...item, estado: "EXISTENTE", disco: disk, mensaje: "El disco ya existe; no se creará otro." }
            : item);
          return [...current, createIntakeEntry(rawValue.trim(), disk, capturedIdentifierType)];
        });
      }
      await loadIdentifiers(disk.id);
      inputRef.current?.focus();
      return true;
    } catch (error: unknown) {
      setActiveDisk(null);
      setDiskIdentifiers([]);
      const connectionUnavailable = !navigator.onLine
        || (error instanceof Error && error.message.startsWith("No se pudo conectar con el backend."));
      if (connectionUnavailable && !isAuxiliary) {
        try {
          queueOfflineCapture(rawValue, capturedIdentifierType);
          setScanError("");
          return false;
        } catch (queueError: unknown) {
          setOfflineQueueError(queueError instanceof Error ? queueError.message : "No se pudo guardar la captura sin conexión.");
        }
      }
      setScanError(error instanceof Error ? error.message : "No se pudo consultar el identificador en el servidor.");
      return false;
    } finally {
      setSearching(false);
    }
  }, [data.discos, isAuxiliary, loadIdentifiers, navigate, queueOfflineCapture, scanTarget, stopCamera, trays, unitId]);

  function submitScan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const isImageCapture = identificationMethod === "ocr";
    void processScan(scanValue, isImageCapture ? "image" : "manual", isImageCapture ? imageIdentifierType : undefined);
  }

  async function retryOfflineCapture(capture: OfflineDiskCapture) {
    if (!navigator.onLine || syncingOfflineCaptureId) return;
    setSyncingOfflineCaptureId(capture.id);
    setOfflineQueueError("");
    try {
      const validated = await processScan(capture.identificador, "manual", capture.tipoIdentificador);
      if (!validated) {
        setOfflineQueueMessage("El identificador no está en el inventario; la captura se conserva para completar el registro manual.");
        return;
      }
      setOfflineCaptures(deleteOfflineDiskCapture(capture.id, undefined, user?.username));
      setOfflineQueueMessage("La captura se consultó con el servidor. Si no existe, puedes completar el registro manual desde el formulario.");
    } catch (error: unknown) {
      setOfflineQueueError(error instanceof Error ? error.message : "No se pudo validar la captura pendiente.");
    } finally {
      setSyncingOfflineCaptureId("");
    }
  }

  function discardOfflineCapture(id: string) {
    try {
      setOfflineCaptures(deleteOfflineDiskCapture(id, undefined, user?.username));
      setOfflineQueueError("");
    } catch (error: unknown) {
      setOfflineQueueError(error instanceof Error ? error.message : "No se pudo descartar la captura pendiente.");
    }
  }

  function discardOfflineDiskDraft(id: string) {
    try {
      setOfflineDiskDrafts(deleteOfflineDiskDraft(id, undefined, user?.username));
      setOfflineDraftError("");
    } catch (error: unknown) {
      setOfflineDraftError(error instanceof Error ? error.message : "No se pudo descartar el borrador.");
    }
  }

  async function addIdentifierToDisk(diskId: string, value: string) {
    setIdentifierBusy(true);
    setIdentifierMessage("");
    try {
      await addDiskIdentifier(diskId, identifierType, value);
      setIdentifierValue("");
      setNotFoundValue("");
      setIdentifierMessage("Identificador vinculado al disco.");
      await loadIdentifiers(diskId);
      if (identifierTargetDiskId) {
        const target = data.discos.find((disk) => disk.id === diskId);
        if (target) setActiveDisk(target);
      }
    } catch (error: unknown) {
      setIdentifierMessage(error instanceof Error ? error.message : "No se pudo vincular el identificador.");
    } finally {
      setIdentifierBusy(false);
    }
  }

  function updateIntakeField<Field extends keyof DiskIntakeDraft>(
    identifier: string,
    field: Field,
    value: DiskIntakeDraft[Field],
  ) {
    const key = normalizeIdentifier(identifier);
    setIntakeBatch((current) => current.map((item) => normalizeIdentifier(item.identificador) === key
      ? { ...item, [field]: value }
      : item));
  }

  function toggleDiscrepancyReport(identifier: string) {
    const key = normalizeIdentifier(identifier);
    setIntakeBatch((current) => current.map((item) => normalizeIdentifier(item.identificador) === key
      ? { ...item, reportarDiscrepancia: !item.reportarDiscrepancia, mensaje: undefined }
      : item));
  }

  async function processIntakeBatch() {
    if (processingIntakeBatch) return;
    const ready = intakeBatch.filter((item) => (
      item.estado === "NUEVO" || item.estado === "ERROR"
      || (item.estado === "EXISTENTE" && item.reportarDiscrepancia)
    ) && item.marca.trim() && item.modelo.trim() && item.terminal.trim());
    if (!ready.length) return;
    setProcessingIntakeBatch(true);
    for (const item of ready) {
      const key = normalizeIdentifier(item.identificador);
      setIntakeBatch((current) => current.map((entry) => normalizeIdentifier(entry.identificador) === key
        ? { ...entry, estado: "PROCESANDO", mensaje: undefined }
        : entry));
      try {
        const result = await registerDiskQuick({
          identificador: item.identificador,
          tipoIdentificador: item.tipoIdentificador,
          marca: item.marca.trim(),
          modelo: item.modelo.trim(),
          numeroSerie: item.numeroSerie.trim() || undefined,
          terminal: item.terminal,
          reportarDiscrepancia: item.reportarDiscrepancia ?? false,
        });
        setIntakeBatch((current) => current.map((entry) => normalizeIdentifier(entry.identificador) === key
          ? {
            ...entry,
            estado: result.resultado,
            disco: result.disk,
            mensaje: result.mensaje,
            reportarDiscrepancia: false,
          }
          : entry));
        const resultDisk = result.disk;
        if (result.resultado === "CREADO" && resultDisk) {
          setData((current) => ({
            ...current,
            discos: [resultDisk, ...current.discos.filter((disk) => disk.id !== resultDisk.id)],
          }));
          setBatchIds((current) => current.includes(resultDisk.id) ? current : [...current, resultDisk.id]);
        }
        if (result.resultado === "PENDIENTE_VALIDACION") {
          try {
            setPendingValidations(await fetchPendingIdentifierValidations());
          } catch (error: unknown) {
            setValidationError(error instanceof Error ? error.message : "No se pudieron actualizar las validaciones pendientes.");
          }
        }
      } catch (error: unknown) {
        setIntakeBatch((current) => current.map((entry) => normalizeIdentifier(entry.identificador) === key
          ? { ...entry, estado: "ERROR", mensaje: error instanceof Error ? error.message : "No se pudo procesar este identificador." }
          : entry));
      }
    }
    setProcessingIntakeBatch(false);
  }

  function handleQuickRegistrationComplete(result: QuickDiskRegistrationResponse) {
    if (mobileCapture) setMobileRegistrationComplete(true);
    const resultDisk = result.disk;
    if (resultDisk) {
      setData((current) => ({
        ...current,
        discos: [resultDisk, ...current.discos.filter((disk) => disk.id !== resultDisk.id)],
      }));
    }
    if (result.resultado === "PENDIENTE_VALIDACION") {
      fetchPendingIdentifierValidations().then(setPendingValidations).catch((error: unknown) => {
        setValidationError(error instanceof Error ? error.message : "No se pudieron actualizar las validaciones pendientes.");
      });
    }
  }

  async function recognizeLabel(event: ChangeEvent<HTMLInputElement>) {
    const image = event.target.files?.[0];
    event.target.value = "";
    if (!image) return;
    if (image.size > 10 * 1024 * 1024) {
      setOcrError("La imagen no puede superar 10 MB.");
      return;
    }
    setOcrBusy(true);
    setOcrError("");
    setImageMessage("");
    setOcrText("");
    setScanValue("");
    const imageUrl = URL.createObjectURL(image);
    try {
      const sourceImage = new Image();
      sourceImage.src = imageUrl;
      await sourceImage.decode();
      try {
        const qrValue = await decodeQrFromImage(sourceImage);
        setScanValue(qrValue);
        setImageIdentifierType("QR");
        setImageMessage("QR leído. Verifica el identificador y pulsa Buscar para validarlo.");
        return;
      } catch {
        setImageIdentifierType("ETIQUETA");
      }

      const worker = await createWorker("eng");
      try {
        let recognizedText = "";
        let candidate = "";
        for (const degrees of [0, 90, 270, 180]) {
          const result = await worker.recognize(createImageCanvas(sourceImage, degrees));
          recognizedText = result.data.text.trim();
          candidate = getOcrIdentifierCandidate(recognizedText);
          if (candidate) break;
        }
        setOcrText(recognizedText);
        setScanValue(candidate);
        const isPhysicalLabel = candidate && (/^U\.?\s*\d+/i.test(candidate) || /^[a-z]{2,6}\s+\d{4,}\s+D\d{1,2}$/i.test(candidate));
        setImageIdentifierType(candidate && !isPhysicalLabel ? "SERIE_FISICA" : "ETIQUETA");
        if (!candidate) setOcrError("No se detectó un identificador con suficiente confianza. Captúralo manualmente y pulsa Buscar.");
        else setImageMessage("Texto sugerido por OCR. Verifícalo o corrígelo antes de pulsar Buscar.");
      } finally {
        await worker.terminate();
      }
    } catch (error: unknown) {
      setOcrError(error instanceof Error
        ? `No se pudo leer el QR ni cargar el OCR: ${error.message}. Puedes capturar el identificador manualmente.`
        : "No se pudo leer el QR ni el texto de la imagen. Puedes capturar el identificador manualmente.");
    } finally {
      URL.revokeObjectURL(imageUrl);
      setOcrBusy(false);
    }
  }

  const startCamera = useCallback(async () => {
    if (cameraStartingRef.current || streamRef.current) return;
    cameraStartingRef.current = true;
    const requestId = cameraRequestIdRef.current + 1;
    cameraRequestIdRef.current = requestId;
    setCameraError("");
    setCameraScanStatus("Solicitando permiso de cámara…");
    setMobileRegistrationComplete(false);
    setMobileCapture(scanTarget === "disco" && !batchModeRef.current);
    setActiveDisk(null);
    setNotFoundValue("");
    setResolvedIdentifierValue("");
    setOcrCandidateValue("");
    setScanError("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("La cámara requiere un navegador compatible y una conexión HTTPS o localhost.");
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } } });
      if (requestId !== cameraRequestIdRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      if (!videoRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        throw new Error("No se pudo iniciar la vista previa de la cámara.");
      }
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      if (requestId !== cameraRequestIdRef.current) return;

      const Detector = (window as Window & { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
      let detector: BarcodeDetectorInstance | null = null;
      if (Detector) {
        try {
          const supportedFormats = Detector.getSupportedFormats
            ? await Detector.getSupportedFormats()
            : ["qr_code"];
          if (supportedFormats.includes("qr_code")) detector = new Detector({ formats: ["qr_code"] });
          else setCameraError("Este navegador no permite leer QR; HDO intentará reconocer la etiqueta física.");
        } catch (error: unknown) {
          setCameraError(error instanceof Error
            ? `No se pudo preparar la lectura QR: ${error.message}. Se intentará OCR.`
            : "No se pudo preparar la lectura QR. Se intentará OCR.");
        }
      } else {
        setCameraError("Este navegador no incluye lector QR integrado; HDO intentará reconocer la etiqueta física.");
      }
      if (scanTarget === "bandeja" && !detector) {
        throw new Error("Este navegador no permite leer códigos QR con la cámara.");
      }
      setCameraActive(true);
      if (scanTarget === "disco") {
        setCameraScanStatus(detector ? "Preparando lectura local de etiquetas…" : "Preparando OCR local…");
        try {
          const worker = await createWorker("eng");
          if (requestId !== cameraRequestIdRef.current) {
            await worker.terminate();
            return;
          }
          ocrWorkerRef.current = worker;
        } catch (error: unknown) {
          setCameraError(error instanceof Error
            ? `El OCR no pudo iniciarse: ${error.message}${detector ? " La lectura QR sigue disponible." : ""}`
            : `El OCR no pudo iniciarse.${detector ? " La lectura QR sigue disponible." : ""}`);
        }
      }
      if (requestId !== cameraRequestIdRef.current) return;
      setCameraScanStatus(detector
        ? "Enfoca el QR o la etiqueta dentro del marco."
        : "Enfoca la etiqueta física dentro del marco.");
      detectorIntervalRef.current = window.setInterval(() => {
        const video = videoRef.current;
        if (detectingRef.current || !video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
        detectingRef.current = true;
        void (async () => {
          if (detector) {
            try {
              const codes = await detector.detect(video);
              if (requestId !== cameraRequestIdRef.current) return;
              const code = codes.find((item) => item.format === "qr_code");
              if (code?.rawValue) {
                const now = Date.now();
                if (code.rawValue === lastCameraValueRef.current.value && now - lastCameraValueRef.current.time < 1800) return;
                lastCameraValueRef.current = { value: code.rawValue, time: now };
                if (!batchModeRef.current) stopCamera();
                await processScan(code.rawValue, "camera");
                return;
              }
            } catch (error: unknown) {
              if (requestId !== cameraRequestIdRef.current) return;
              detector = null;
              setCameraError(error instanceof Error
                ? `No se pudo leer el QR: ${error.message}. Se intentará OCR.`
                : "No se pudo leer el QR. Se intentará OCR.");
            }
          }
          if (scanTarget !== "disco" || batchModeRef.current || !ocrWorkerRef.current) return;
          const now = Date.now();
          if (now - lastOcrTimeRef.current < 1400) return;
          lastOcrTimeRef.current = now;
          const frame = getVideoOcrFrame(video);
          if (!frame) return;
          const result = await ocrWorkerRef.current.recognize(frame);
          if (requestId !== cameraRequestIdRef.current) return;
          const candidate = getOcrIdentifierCandidate(result.data.text);
          if (!candidate) return;
          lastCameraValueRef.current = { value: candidate, time: Date.now() };
          setOcrText(result.data.text.trim());
          setScanValue(candidate);
          setOcrCandidateValue(candidate);
          stopCamera();
        })().catch((error: unknown) => {
          if (requestId !== cameraRequestIdRef.current) return;
          setCameraError(error instanceof Error
            ? `Falló la lectura automática: ${error.message}`
            : "Falló la lectura automática de la cámara.");
          stopCamera();
        }).finally(() => { detectingRef.current = false; });
      }, 300);
    } catch (error: unknown) {
      if (requestId !== cameraRequestIdRef.current) return;
      stopCamera();
      setCameraError(error instanceof Error ? `No se pudo iniciar la cámara: ${error.message}` : "No se pudo iniciar la cámara.");
    } finally {
      if (requestId === cameraRequestIdRef.current) cameraStartingRef.current = false;
    }
  }, [processScan, scanTarget, stopCamera]);

  useEffect(() => {
    if (!autoStartCamera || !canStartCapture || autoStartRequestedRef.current) return;
    autoStartRequestedRef.current = true;
    void startCamera();
  }, [autoStartCamera, canStartCapture, startCamera]);

  function closeMobileCapture() {
    stopCamera();
    setMobileCapture(false);
  }

  function retryMobileCapture() {
    setActiveDisk(null);
    setNotFoundValue("");
    setOcrCandidateValue("");
    setScanError("");
    setCameraError("");
    setMobileRegistrationComplete(false);
    void startCamera();
  }

  function confirmOcrCandidate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const confirmedValue = scanValue.trim();
    if (!confirmedValue) return;
    setOcrCandidateValue("");
    void processScan(confirmedValue, "ocr");
  }

  function startBatch(action: "review" | "incident" | "movement") {
    if (!batchDisks.length) return;
    const diskIds = batchDisks.map((disk) => disk.id);
    const encodedIds = encodeURIComponent(diskIds.join(","));
    if (action === "review") navigate(`/revisiones/nueva?disk=${encodeURIComponent(diskIds[0])}&diskIds=${encodedIds}`);
    else {
      const path = action === "incident" ? "/incidencias" : "/movimientos";
      navigate(`${path}?new=1&disk=${encodeURIComponent(diskIds[0])}&batch=${encodedIds}`);
    }
  }

  return <div className="mx-auto max-w-5xl">
    <header className="mb-6">
      <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Operación en campo</p>
      <h1 className="mt-1 text-3xl font-bold text-slate-950">{scanTarget === "bandeja" ? "Escaneo de bandeja" : "Escaneo rápido de discos"}</h1>
      <p className="mt-2 text-sm text-slate-600">{isAuxiliary && scanTarget === "disco"
        ? "Consulta el estado y la ubicación del disco. Este modo no registra activos ni cambia identificadores."
        : scanTarget === "bandeja"
        ? "La cámara identifica bandejas por QR; también puedes capturar su código manualmente."
        : "Identifica discos por cámara, imagen QR, número de serie o captura manual. Las lecturas de imagen se confirman antes de validarse."}</p>
    </header>

    <aside className="mb-5 flex items-center gap-3 border border-blue-100 bg-blue-50 p-4 text-slate-800 sm:hidden">
      <img src="/camera-icon.svg" alt="" className="h-10 w-10" />
      <p className="text-xs leading-5">Agrega GHO a la pantalla principal desde el menú del navegador. El icono de cámara abrirá el escáner directamente.</p>
    </aside>

    <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
      <section className="space-y-4 border-y border-slate-200 bg-white p-5">
        {scanTarget === "disco" && <div className="flex flex-wrap gap-2" role="group" aria-label="Método de identificación">
          {([
            ["qr", "Escanear QR"],
            ["manual", "Captura manual"],
            ["ocr", "Subir imagen QR o serie"],
          ] as const).map(([method, label]) => <button
            key={method}
            type="button"
            aria-pressed={identificationMethod === method}
            className={identificationMethod === method
              ? "border border-blue-700 bg-blue-700 px-3 py-2 text-sm font-bold text-white"
              : "border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700"}
            onClick={() => {
              if (cameraActive) stopCamera();
              setIdentificationMethod(method);
              setScanError("");
              setOcrError("");
              setImageMessage("");
            }}
          >{label}</button>)}
        </div>}

        <form onSubmit={submitScan}>
          <label className="block text-sm font-semibold text-slate-800" htmlFor="disk-scan-input">{scanTarget === "bandeja"
            ? "Código de la bandeja"
            : identificationMethod === "qr" ? "QR, clave o identificador del disco" : "Identificador del disco"}</label>
          <div className="mt-2 flex gap-2">
            <input ref={inputRef} id="disk-scan-input" className="input min-w-0 flex-1" autoFocus autoComplete="off" value={scanValue} onChange={(event) => setScanValue(event.target.value)} placeholder={scanTarget === "bandeja" ? "Escanea o escribe el código QR" : identificationMethod === "ocr" ? "Revisa el texto leído o captura el identificador" : "Ej. U. 60109 D1 o número de serie"} disabled={!canSubmitScan} />
            <button type="submit" className="bg-blue-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50" disabled={!canSubmitScan || !scanValue.trim() || searching}>{searching ? "Buscando…" : "Buscar"}</button>
          </div>
        </form>

        {scanTarget === "disco" && identificationMethod === "ocr" && <div className="space-y-3 rounded border border-violet-100 bg-violet-50 p-4">
          <label className="block text-sm font-semibold text-violet-950" htmlFor="disk-label-photo">Subir o tomar foto del QR o número de serie
            <input id="disk-label-photo" type="file" accept="image/*" className="mt-2 block w-full text-sm" onChange={(event) => void recognizeLabel(event)} disabled={ocrBusy} />
          </label>
          <label className="block text-sm font-semibold text-violet-950">Tipo de identificador
            <select className="input mt-1" value={imageIdentifierType} onChange={(event) => setImageIdentifierType(event.target.value as DiskIdentifierType)}>
              <option value="QR">Código QR</option>
              <option value="SERIE_FISICA">Número de serie</option>
              <option value="ETIQUETA">Etiqueta física</option>
              <option value="OTRO">Otro identificador</option>
            </select>
          </label>
          <p className="text-xs leading-5 text-violet-900">El QR se decodifica localmente y la foto no se envía al servidor. El OCR puede requerir conexión si el modelo aún no está cargado. Verifica o corrige el texto antes de pulsar Buscar; si no se puede leer, captura el identificador manualmente arriba.</p>
          {ocrBusy && <p role="status" className="text-sm text-violet-900">Leyendo QR o reconociendo texto en este dispositivo…</p>}
          {imageMessage && <p role="status" className="text-sm text-violet-900">{imageMessage}</p>}
          {ocrError && <p role="alert" className="text-sm text-red-800">{ocrError}</p>}
          {ocrText && <details className="text-xs text-violet-950"><summary className="cursor-pointer font-semibold">Ver texto completo reconocido</summary><pre className="mt-2 whitespace-pre-wrap">{ocrText}</pre></details>}
        </div>}

        {inventoryLoading && <p role="status" className="text-sm text-slate-500">Cargando {scanTarget === "bandeja" ? "bandejas" : "discos"} del servidor…</p>}
        {inventoryError && <p role="alert" className="border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900">{scanTarget === "disco" ? "No se pudo actualizar el inventario. Puedes capturar el identificador; sin conexión quedará pendiente de validar." : "No se puede escanear sin el inventario actualizado."} {inventoryError}</p>}
        {!inventoryLoading && !inventoryError && scanTarget === "disco" && data.discos.length === 0 && <p role="status" className="border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900">El catálogo local está vacío; aun así puedes buscar un identificador en el servidor.</p>}
        {!inventoryLoading && !inventoryError && !canScan && <p role="alert" className="border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900">No hay bandejas activas para identificar en esta unidad.</p>}
        {scanTarget === "disco" && !isOnline && <p role="status" className="border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900">{isAuxiliary ? "Sin conexión: el escáner de consulta necesita conexión al inventario." : "Sin conexión: las capturas se guardarán localmente y deberán validarse al recuperar internet."}</p>}
        {scanTarget === "disco" && !isAuxiliary && (offlineDiskDrafts.length > 0 || offlineDraftError || offlineDraftMessage) && <section className="space-y-2 border border-blue-300 bg-blue-50 p-3" aria-label="Borradores de discos sin conexión">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-blue-950">Borradores de registro ({offlineDiskDrafts.length})</h2>
            <span className="text-xs font-medium text-blue-900">{!isOnline ? "Esperando conexión" : isSyncingOfflineDrafts ? "Sincronizando…" : "Sincronización automática activa"}</span>
          </div>
          <p className="text-xs text-blue-900">Solo se guardan los datos que capturaste para el nuevo disco; no se copia el inventario ni se guardan contraseñas. Los conflictos requieren revisión antes de retirar el borrador.</p>
          {offlineDiskDrafts.map((draft) => <div key={draft.id} className="flex flex-wrap items-start justify-between gap-3 border-t border-blue-200 pt-2 text-sm">
            <div className="min-w-0 flex-1">
              <p className="break-all font-semibold text-slate-900">{draft.request.identificador} · {draft.request.marca} {draft.request.modelo}</p>
              <p className="mt-1 text-xs text-slate-600">{draft.request.terminal} · {new Date(draft.createdAt).toLocaleString("es-MX")} · {draft.status === "conflict" ? "Revisión manual requerida" : "Pendiente de sincronizar"}</p>
              {draft.message && <p className={`mt-1 text-xs ${draft.status === "conflict" ? "text-rose-800" : "text-amber-800"}`}>{draft.message}</p>}
              {draft.existingDiskId && <Link className="mt-1 inline-block text-xs font-semibold text-blue-800 underline" to={`/discos?disk=${encodeURIComponent(draft.existingDiskId)}`}>Abrir disco existente {draft.existingDiskKey ? `(${draft.existingDiskKey})` : ""}</Link>}
            </div>
            <button type="button" className="shrink-0 font-semibold text-red-800 underline" onClick={() => discardOfflineDiskDraft(draft.id)}>
              {draft.status === "conflict" ? "Revisé; quitar borrador" : "Quitar borrador"}
            </button>
          </div>)}
          {offlineDraftError && <p role="alert" className="text-sm text-red-800">{offlineDraftError}</p>}
          {offlineDraftMessage && <p role="status" className="text-sm text-emerald-900">{offlineDraftMessage}</p>}
        </section>}
        {scanTarget === "disco" && !isAuxiliary && offlineCaptures.length > 0 && <section className="space-y-2 border border-amber-300 bg-amber-50 p-3" aria-label="Capturas pendientes sin conexión">
          <h2 className="font-bold text-amber-950">Capturas pendientes de validar ({offlineCaptures.length})</h2>
          <p className="text-xs text-amber-900">Solo se guarda el texto del identificador, no la imagen. Al recuperar conexión, valida cada captura para consultar el inventario o continuar con el registro manual.</p>
          {offlineCaptures.map((capture) => <div key={capture.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200 pt-2 text-sm">
            <span className="min-w-0 break-all"><strong>{capture.identificador}</strong> · {capture.tipoIdentificador}</span>
            <div className="flex gap-3">
              <button type="button" className="font-semibold text-blue-800 underline disabled:opacity-50" disabled={!isOnline || Boolean(syncingOfflineCaptureId)} onClick={() => void retryOfflineCapture(capture)}>
                {syncingOfflineCaptureId === capture.id ? "Validando…" : "Validar"}
              </button>
              <button type="button" className="font-semibold text-red-800 underline" onClick={() => discardOfflineCapture(capture.id)}>Descartar</button>
            </div>
          </div>)}
        </section>}
        {offlineQueueMessage && <p role="status" className="text-sm text-emerald-900">{offlineQueueMessage}</p>}
        {offlineQueueError && <p role="alert" className="text-sm text-red-800">{offlineQueueError}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          {scanTarget === "disco" && !isAuxiliary && <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input type="checkbox" checked={batchMode} onChange={(event) => { batchModeRef.current = event.target.checked; setBatchMode(event.target.checked); setActiveDisk(null); setScanError(""); }} />
            Capturar varios discos para operaciones o registro
          </label>}
          {(scanTarget === "bandeja" || identificationMethod === "qr") && <button type="button" className="border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50" onClick={cameraActive ? stopCamera : () => void startCamera()} disabled={!canStartCapture}>{cameraActive ? "Apagar cámara" : "Activar cámara"}</button>}
        </div>
        {cameraError && <p role="alert" className="border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900">{cameraError}</p>}
        <video
          ref={videoRef}
          className={cameraActive
            ? mobileCapture
              ? "fixed inset-0 z-[100] h-[100dvh] w-full bg-black object-cover"
              : "max-h-72 w-full bg-slate-950 object-contain"
            : "hidden"}
          muted
          playsInline
          aria-label="Vista de la cámara para identificar discos"
        />
        {scanError && <p role="alert" className="border-l-4 border-red-500 bg-red-50 px-3 py-2 text-sm text-red-800">{scanError}</p>}

        {notFoundValue && canManageIdentifiers && !batchMode && !mobileCapture && <section className="space-y-3 border border-amber-200 bg-amber-50 p-4">
          <h2 className="font-bold text-amber-950">Identificador no vinculado</h2>
          <p className="text-sm text-amber-900">Verifica el código y, si el disco ya está en el inventario, asígnalo a su ficha.</p>
          <label className="block text-sm font-semibold text-slate-800">Ficha del disco
            <select className="input mt-1" value={identifierTargetDiskId} onChange={(event) => setIdentifierTargetDiskId(event.target.value)}>
              <option value="">Selecciona un disco existente</option>
              {data.discos.map((disk) => <option key={disk.id} value={disk.id}>{disk.clave} · {disk.numeroSerie || "Sin serie"} · {disk.terminal || "Sin terminal"}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold text-slate-800">Tipo
            <select className="input mt-1" value={identifierType} onChange={(event) => setIdentifierType(event.target.value as DiskIdentifierType)}>
              <option value="ETIQUETA">Etiqueta física</option>
              <option value="SERIE_FISICA">Número de serie</option>
              <option value="OTRO">Otro</option>
            </select>
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="bg-blue-700 px-3 py-2 text-sm font-bold text-white disabled:opacity-50" disabled={!identifierTargetDiskId || identifierBusy} onClick={() => void addIdentifierToDisk(identifierTargetDiskId, notFoundValue)}>
              {identifierBusy ? "Vinculando…" : "Vincular a disco existente"}
            </button>
          </div>
          <QuickDiskRegistrationForm
            key={notFoundValue}
            identifier={notFoundValue}
            defaultIdentifierType={notFoundIdentifierType}
            brands={manufacturers}
            modelsByBrand={modelsByBrand}
            onComplete={handleQuickRegistrationComplete}
            onOfflineDraftSaved={(draft) => setOfflineDiskDrafts((current) => current.some((item) => item.id === draft.id) ? current : [...current, draft])}
          />
        </section>}
        {notFoundValue && !canManageIdentifiers && !mobileCapture && <p className="border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          No se encontró el disco. {isAuxiliary ? <Link className="font-bold underline" to="/auxiliar/inspecciones">Registra la observación de campo</Link> : "Solicita a Administración o Supervisión que vincule la etiqueta o registre el activo."}
        </p>}

        {scanTarget === "disco" && activeDisk && !mobileCapture && <article className="border border-emerald-200 bg-emerald-50 p-4" aria-live="polite">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">{batchMode ? "Disco agregado a la tanda" : "Disco localizado"}</p>
          <h2 className="mt-1 text-lg font-bold text-slate-950">{activeDisk.clave} · {activeDisk.numeroSerie || "Sin número de serie"}</h2>
          <p className="mt-1 text-sm text-slate-700">Unidad {activeDisk.unidad || "sin asignar"} · {activeDisk.terminal || "Sin terminal"} · {activeDisk.dvr || "Sin grabador"} · {activeDisk.bahia || "Sin bandeja"} · {activeDisk.estado}</p>
          {isAuxiliary && operationHistoryError && <p role="alert" className="mt-2 text-xs text-amber-900">{operationHistoryError}</p>}
          {isAuxiliary && (lastDiskOperation
            ? <p className="mt-2 text-xs text-slate-700">Último movimiento: {new Date(lastDiskOperation.fecha).toLocaleString("es-MX")} · Unidad {lastDiskOperation.unidadClave} · {lastDiskOperation.discoBajaClave} → {lastDiskOperation.discoSubeClave}</p>
            : <p className="mt-2 text-xs text-slate-600">No hay movimientos diarios previos para este disco.</p>)}
          {canManageIdentifiers && <div className="mt-3 border-t border-emerald-200 pt-3">
            <h3 className="text-sm font-bold text-emerald-950">Identificadores vinculados</h3>
            {diskIdentifiers.length > 0
              ? <ul className="mt-1 space-y-1 text-xs text-emerald-950">{diskIdentifiers.map((identifier) => <li key={identifier.id}>{identifier.tipo} · {identifier.valorOriginal}{identifier.principal ? " · principal" : ""}</li>)}</ul>
              : <p className="mt-1 text-xs text-emerald-900">No hay identificadores alternativos registrados.</p>}
            <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
              <input className="input" aria-label="Nuevo identificador del disco" value={identifierValue} maxLength={200} onChange={(event) => setIdentifierValue(event.target.value)} placeholder="Agregar número de serie o etiqueta" />
              <select className="input" aria-label="Tipo de nuevo identificador" value={identifierType} onChange={(event) => setIdentifierType(event.target.value as DiskIdentifierType)}>
                <option value="SERIE_FISICA">Número de serie</option>
                <option value="ETIQUETA">Etiqueta física</option>
                <option value="OTRO">Otro</option>
              </select>
              <button type="button" className="border border-emerald-800 px-3 py-2 text-sm font-bold text-emerald-950 disabled:opacity-50" disabled={!identifierValue.trim() || identifierBusy} onClick={() => void addIdentifierToDisk(activeDisk.id, identifierValue)}>
                Vincular
              </button>
            </div>
            {identifierMessage && <p role="status" className="mt-2 text-xs text-emerald-950">{identifierMessage}</p>}
          </div>}
          {!batchMode && isAuxiliary && <div className="mt-3 flex flex-wrap gap-2">
            <Link className="border border-violet-700 bg-violet-700 px-3 py-2 text-sm font-semibold text-white" to={`/auxiliar/inspecciones?discoId=${encodeURIComponent(activeDisk.id)}`}>Iniciar inspección física</Link>
            <Link className="border border-orange-700 bg-orange-700 px-3 py-2 text-sm font-semibold text-white" to="/auxiliar/correcciones">Solicitar corrección</Link>
            <Link className="border border-slate-300 bg-white px-3 py-2 text-sm font-semibold" to="/operacion-diaria">Abrir operación diaria</Link>
          </div>}
          {!batchMode && !isAuxiliary && <div className="mt-3 flex flex-wrap gap-2">
            <Link className="border border-slate-300 bg-white px-3 py-2 text-sm font-semibold" to={`/discos?disk=${encodeURIComponent(activeDisk.id)}`}>Abrir ficha</Link>
            <Link className="border border-blue-700 bg-blue-700 px-3 py-2 text-sm font-semibold text-white" to={`/operacion-diaria?discoId=${encodeURIComponent(activeDisk.id)}`}>Registrar operación del autobús</Link>
            <Link className="border border-slate-300 bg-white px-3 py-2 text-sm font-semibold" to={`/revisiones/nueva?disk=${encodeURIComponent(activeDisk.id)}`}>Registrar revisión</Link>
            <Link className="border border-slate-300 bg-white px-3 py-2 text-sm font-semibold" to={`/movimientos?new=1&disk=${encodeURIComponent(activeDisk.id)}`}>Registrar movimiento</Link>
            <Link className="border border-slate-300 bg-white px-3 py-2 text-sm font-semibold" to={`/incidencias?new=1&disk=${encodeURIComponent(activeDisk.id)}`}>Reportar incidencia</Link>
          </div>}
          {!batchMode && canManageIdentifiers && <div className="mt-3 border-t border-emerald-200 pt-3">
            {!showSingleDiscrepancyForm
              ? <button type="button" className="text-sm font-semibold text-amber-900 underline" onClick={() => setShowSingleDiscrepancyForm(true)}>Reportar datos contradictorios</button>
              : <QuickDiskRegistrationForm
                key={`validation-${resolvedIdentifierValue}`}
                identifier={resolvedIdentifierValue}
                reportConflicts
                brands={manufacturers}
                modelsByBrand={modelsByBrand}
                onComplete={handleQuickRegistrationComplete}
                onOfflineDraftSaved={(draft) => setOfflineDiskDrafts((current) => current.some((item) => item.id === draft.id) ? current : [...current, draft])}
              />}
          </div>}
        </article>}
      </section>

      {scanTarget === "disco" && !isAuxiliary && <section className="border-y border-slate-200 bg-white p-5">
        <div className="flex items-start justify-between gap-3">
          <div><h2 className="font-bold text-slate-900">Tanda de trabajo</h2><p className="mt-1 text-sm text-slate-600">{batchMode ? `${batchDisks.length} disco(s) escaneado(s)` : "Activa el escaneo por lotes para preparar una operación en serie."}</p></div>
          {batchIds.length > 0 && <button type="button" className="text-sm font-semibold text-red-700 underline" onClick={() => setBatchIds([])}>Limpiar</button>}
        </div>
        {batchDisks.length > 0 && <ol className="mt-4 max-h-64 divide-y divide-slate-100 overflow-y-auto border-y border-slate-100">
          {batchDisks.map((disk, index) => <li key={disk.id} className="flex items-center justify-between gap-2 py-2 text-sm"><span><strong>{index + 1}. {disk.clave}</strong><span className="ml-2 text-xs text-slate-500">{disk.terminal}</span></span><button type="button" className="text-xs text-red-700 underline" onClick={() => setBatchIds((current) => current.filter((id) => id !== disk.id))}>Quitar</button></li>)}
        </ol>}
        {batchDisks.length > 0 && <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="bg-blue-700 px-3 py-2 text-sm font-bold text-white" onClick={() => startBatch("review")}>Revisar en serie</button>
          <button type="button" className="border border-slate-300 px-3 py-2 text-sm font-semibold" onClick={() => startBatch("movement")}>Registrar traslados</button>
          <button type="button" className="border border-slate-300 px-3 py-2 text-sm font-semibold" onClick={() => startBatch("incident")}>Reportar incidencias</button>
        </div>}
        <p className="mt-4 text-xs leading-5 text-slate-500">El lector físico funciona como teclado: enfoca el campo, escanea y confirma con Enter. La cámara requiere permiso y HTTPS o localhost; QR usa BarcodeDetector y las etiquetas pueden leerse con OCR local.</p>
      </section>}

      {scanTarget === "disco" && !isAuxiliary && <section className="border-y border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-bold text-slate-900">Lote de identificadores</h2>
            <p className="mt-1 text-sm text-slate-600">
              {intakeBatch.length
                ? `${intakeBatch.length} etiqueta(s): se conservarán las existentes y solo se crearán las nuevas.`
                : "Activa la captura por lotes y busca cada etiqueta; HDO marca cuáles ya existen."}
            </p>
          </div>
          {intakeBatch.length > 0 && <button type="button" className="text-sm font-semibold text-red-700 underline" onClick={() => setIntakeBatch([])} disabled={processingIntakeBatch}>Limpiar lote</button>}
        </div>
        {intakeBatch.length > 0 && <ol className="mt-4 space-y-3">
          {intakeBatch.map((item, index) => {
            const isEditable = item.estado === "NUEVO" || item.estado === "ERROR" || item.reportarDiscrepancia;
            const complete = Boolean(item.marca.trim() && item.modelo.trim() && item.terminal.trim());
            return <li key={normalizeIdentifier(item.identificador)} className="border border-slate-200 p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">{index + 1}. {item.identificador}</p>
                  <p className="mt-1 text-xs text-slate-600">
                    {item.estado === "NUEVO" ? "Nuevo - listo para completar" : item.estado === "CREADO" ? "Registrado" : item.estado === "EXISTENTE" ? `Existente${item.disco ? ` · ${item.disco.clave}` : ""}` : item.estado === "PENDIENTE_VALIDACION" ? "Pendiente de validación" : item.estado === "PROCESANDO" ? "Procesando…" : item.estado === "ERROR" ? "Error de procesamiento" : item.estado}
                  </p>
                </div>
                {item.estado === "EXISTENTE" && !item.reportarDiscrepancia && canManageIdentifiers
                  && <button type="button" className="text-xs font-semibold text-amber-800 underline" onClick={() => toggleDiscrepancyReport(item.identificador)}>Reportar datos contradictorios</button>}
                <button type="button" className="text-xs text-red-700 underline" disabled={processingIntakeBatch} onClick={() => setIntakeBatch((current) => current.filter((entry) => normalizeIdentifier(entry.identificador) !== normalizeIdentifier(item.identificador)))}>Quitar</button>
              </div>
              {isEditable && canManageIdentifiers && <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <label className="text-xs font-semibold text-slate-700">Tipo de identificador
                  <select className="input mt-1" value={item.tipoIdentificador} onChange={(event) => updateIntakeField(item.identificador, "tipoIdentificador", event.target.value as DiskIdentifierType)}>
                    <option value="ETIQUETA">Etiqueta del disco</option>
                    <option value="QR">Código QR</option>
                    <option value="SERIE_FISICA">Número de serie</option>
                    <option value="OTRO">Otro identificador</option>
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-700">Fabricante
                  <input className="input mt-1" list="batch-disk-brands" value={item.marca} maxLength={100} onChange={(event) => updateIntakeField(item.identificador, "marca", event.target.value)} />
                </label>
                <label className="text-xs font-semibold text-slate-700">Modelo
                  <input className="input mt-1" list="batch-disk-models" value={item.modelo} maxLength={100} onChange={(event) => updateIntakeField(item.identificador, "modelo", event.target.value)} />
                </label>
                <label className="text-xs font-semibold text-slate-700">Número de serie (opcional)
                  <input className="input mt-1" value={item.numeroSerie} maxLength={150} onChange={(event) => updateIntakeField(item.identificador, "numeroSerie", event.target.value)} />
                </label>
                <label className="text-xs font-semibold text-slate-700">Terminal
                  <select className="input mt-1" value={item.terminal} onChange={(event) => updateIntakeField(item.identificador, "terminal", event.target.value)} disabled={Boolean(batchTerminalError) || !batchTerminals.length}>
                    <option value="">Selecciona terminal</option>
                    {batchTerminals.map((terminal) => <option key={terminal.id} value={terminal.nombre}>{terminal.nombre}</option>)}
                  </select>
                </label>
                {!complete && <p className="text-xs text-amber-800 sm:col-span-2">Completa fabricante, modelo y terminal para procesar este disco.</p>}
              </div>}
              {item.mensaje && <p role={item.estado === "ERROR" ? "alert" : "status"} className={`mt-2 text-xs ${item.estado === "ERROR" ? "text-red-800" : "text-slate-700"}`}>{item.mensaje}</p>}
              {item.estado === "EXISTENTE" && item.disco && <Link className="mt-2 inline-flex text-xs font-semibold text-blue-800 underline" to={`/discos?disk=${encodeURIComponent(item.disco.id)}`}>Abrir ficha existente</Link>}
            </li>;
          })}
        </ol>}
        <datalist id="batch-disk-brands">{manufacturers.map((brand) => <option key={brand} value={brand} />)}</datalist>
        <datalist id="batch-disk-models">{Object.values(modelsByBrand).flat().map((model) => <option key={model} value={model} />)}</datalist>
        {batchTerminalError && <p role="alert" className="mt-3 text-sm text-red-800">No se pueden registrar discos sin cargar las terminales: {batchTerminalError}</p>}
        {intakeBatch.length > 0 && canManageIdentifiers && <button
          type="button"
          className="mt-4 bg-blue-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
          onClick={() => void processIntakeBatch()}
          disabled={processingIntakeBatch || Boolean(batchTerminalError) || !intakeBatch.some((item) => (item.estado === "NUEVO" || item.estado === "ERROR" || (item.estado === "EXISTENTE" && item.reportarDiscrepancia)) && item.marca.trim() && item.modelo.trim() && item.terminal.trim())}
        >{processingIntakeBatch ? "Procesando lote…" : "Procesar registros"}</button>}
      </section>}

      {scanTarget === "disco" && canManageIdentifiers && <section className="border-y border-slate-200 bg-white p-5">
        <h2 className="font-bold text-slate-900">Identificadores pendientes de validación</h2>
        {validationError && <p role="alert" className="mt-2 text-sm text-red-800">{validationError}</p>}
        {!validationError && pendingValidations.length === 0 && <p className="mt-2 text-sm text-slate-600">No hay reportes pendientes.</p>}
        {pendingValidations.length > 0 && <ul className="mt-3 space-y-2">
          {pendingValidations.map((item) => <li key={item.id} className="border border-amber-200 bg-amber-50 p-3 text-sm">
            <strong>{item.identificador}</strong> · ficha {item.claveExistente ?? "sin disco asociado"} · datos reportados: {item.marcaPropuesta} {item.modeloPropuesto}, {item.terminalPropuesta}
            <span className="mt-1 block text-xs text-slate-600">Reportó {item.reportadoPor} · {new Date(item.fechaRegistro).toLocaleString()}</span>
          </li>)}
        </ul>}
      </section>}
    </div>

    {mobileCapture && cameraActive && <section
      role="dialog"
      aria-modal="true"
      aria-label="Identificación por cámara"
      className="camera-safe-area fixed inset-0 z-[101] text-white"
      style={{ height: "100dvh" }}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/70" />
      <header className="relative flex items-start justify-between gap-4 px-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-200">HDO · Identificación de discos</p>
          <h2 className="mt-1 text-xl font-bold">Enfoca el QR o la etiqueta</h2>
        </div>
        <button type="button" className="rounded-full border border-white/60 bg-black/40 px-4 py-2 text-sm font-semibold" onClick={closeMobileCapture}>Cerrar</button>
      </header>
      <div className="camera-frame" />
      <div className="absolute inset-x-0 bottom-0 px-5 pb-8 text-center">
        <p role="status" className="mx-auto max-w-sm rounded-full bg-black/55 px-4 py-2 text-sm">{cameraScanStatus || "Iniciando la cámara…"}</p>
        {cameraError && <p role="alert" className="mx-auto mt-3 max-w-lg rounded bg-amber-950/90 px-3 py-2 text-left text-xs">{cameraError}</p>}
        <p className="mt-3 text-xs text-white/80">El enfoque es automático cuando el teléfono lo permite. La lectura OCR se procesa en el dispositivo.</p>
      </div>
    </section>}

    {mobileCapture && !cameraActive && scanTarget === "disco" && <section
      role="dialog"
      aria-modal="true"
      aria-label="Resultado de identificación"
      className="camera-sheet-enter camera-safe-area fixed inset-0 z-[101] flex flex-col bg-white text-slate-900"
      style={{ height: "100dvh" }}
    >
      <header className="sticky top-0 flex items-start justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 pb-3 pt-1 backdrop-blur">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700">HDO · Identificación de discos</p>
          <h2 className="mt-1 text-xl font-bold">
            {activeDisk ? "Disco localizado" : notFoundValue ? isAuxiliary ? "No encontrado" : "Registro rápido" : searching ? "Consultando identificador…" : ocrCandidateValue ? "Confirma el identificador" : offlineQueueMessage ? "Captura pendiente" : cameraError ? "No se pudo abrir la cámara" : cameraScanStatus ? "Preparando cámara…" : "Identificador detectado"}
          </h2>
        </div>
        <div className="flex shrink-0 gap-2">
          {(activeDisk || notFoundValue || ocrCandidateValue || offlineQueueMessage || cameraError) && <button type="button" className="border border-blue-700 px-3 py-2 text-xs font-bold text-blue-800" onClick={retryMobileCapture}>Volver a escanear</button>}
          <button type="button" className="border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700" onClick={closeMobileCapture}>Cerrar</button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {cameraError && <p role="alert" className="mt-4 border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900">{cameraError}</p>}
        {scanError && <p role="alert" className="mt-4 border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900">{scanError}</p>}
        {offlineQueueMessage && <p role="status" className="mt-4 border-l-4 border-amber-500 bg-amber-50 px-3 py-2 text-sm text-amber-900">{offlineQueueMessage} Cierra esta vista para consultar las capturas pendientes.</p>}
        {offlineQueueError && <p role="alert" className="mt-4 border-l-4 border-red-500 bg-red-50 px-3 py-2 text-sm text-red-800">{offlineQueueError}</p>}
        {searching && <p role="status" className="mt-6 text-center text-sm text-slate-600">Buscando el identificador en el inventario…</p>}
        {!cameraError && !searching && !activeDisk && !notFoundValue && cameraScanStatus && <p role="status" className="mt-6 text-center text-sm text-slate-600">{cameraScanStatus}</p>}

        {ocrCandidateValue && <form className="camera-sheet-enter mt-4 space-y-3 rounded border border-violet-200 bg-violet-50 p-4" onSubmit={confirmOcrCandidate}>
          <p className="text-sm text-violet-950">Revisa el texto reconocido por la cámara. No se buscará ni registrará hasta que lo confirmes.</p>
          <label className="block text-sm font-semibold text-slate-800">Identificador detectado
            <input className="input mt-1" value={scanValue} onChange={(event) => setScanValue(event.target.value)} maxLength={200} autoCapitalize="characters" autoComplete="off" required />
          </label>
          <button type="submit" className="w-full bg-blue-700 px-4 py-3 text-sm font-bold text-white" disabled={!scanValue.trim()}>Confirmar y buscar</button>
        </form>}

        {activeDisk && <article className="camera-sheet-enter mt-4 space-y-3 rounded border border-emerald-200 bg-emerald-50 p-4" aria-live="polite">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">Identificador confirmado</p>
            <h3 className="mt-1 text-lg font-bold text-slate-950">{activeDisk.clave} · {activeDisk.numeroSerie || "Sin número de serie"}</h3>
            <p className="mt-1 text-sm text-slate-700">Unidad {activeDisk.unidad || "sin asignar"} · {activeDisk.terminal || "Sin terminal"} · {activeDisk.dvr || "Sin grabador"} · {activeDisk.bahia || "Sin bandeja"} · {activeDisk.estado}</p>
            {resolvedIdentifierValue && <p className="mt-1 break-all text-xs text-slate-600">Leído: {resolvedIdentifierValue}</p>}
            {isAuxiliary && lastDiskOperation && <p className="mt-1 text-xs text-slate-700">Último movimiento: {new Date(lastDiskOperation.fecha).toLocaleString("es-MX")} · Unidad {lastDiskOperation.unidadClave}</p>}
          </div>
          <div className="grid gap-2">
            {isAuxiliary
              ? <Link className="border border-violet-700 bg-violet-700 px-3 py-3 text-center text-sm font-bold text-white" to={`/auxiliar/inspecciones?discoId=${encodeURIComponent(activeDisk.id)}`}>Iniciar inspección física</Link>
              : <Link className="border border-slate-300 bg-white px-3 py-3 text-center text-sm font-semibold" to={`/discos?disk=${encodeURIComponent(activeDisk.id)}`}>Abrir ficha del disco</Link>}
            {!isAuxiliary && <>
            <Link className="bg-blue-700 px-3 py-3 text-center text-sm font-bold text-white" to={`/revisiones/nueva?disk=${encodeURIComponent(activeDisk.id)}`}>Registrar revisión</Link>
            <Link className="border border-slate-300 bg-white px-3 py-3 text-center text-sm font-semibold" to={`/operacion-diaria?discoId=${encodeURIComponent(activeDisk.id)}`}>Registrar operación del autobús</Link>
            <Link className="border border-slate-300 bg-white px-3 py-3 text-center text-sm font-semibold" to={`/movimientos?new=1&disk=${encodeURIComponent(activeDisk.id)}`}>Registrar movimiento</Link>
            <Link className="border border-slate-300 bg-white px-3 py-3 text-center text-sm font-semibold" to={`/incidencias?new=1&disk=${encodeURIComponent(activeDisk.id)}`}>Reportar incidencia</Link>
            </>}
            {isAuxiliary && <Link className="border border-orange-700 bg-orange-700 px-3 py-3 text-center text-sm font-bold text-white" to="/auxiliar/correcciones">Solicitar corrección</Link>}
          </div>
        </article>}

        {notFoundValue && canManageIdentifiers && !batchMode && <section className="camera-sheet-enter mt-4 rounded border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm text-amber-950">Confirma los datos detectados. El identificador se puede corregir antes de guardarlo.</p>
          <details className="mt-3 rounded border border-amber-200 bg-white p-3">
            <summary className="cursor-pointer text-sm font-semibold text-slate-800">Vincular la etiqueta a un disco existente</summary>
            <div className="mt-3 space-y-3">
              <label className="block text-sm font-semibold text-slate-800">Ficha del disco
                <select className="input mt-1" value={identifierTargetDiskId} onChange={(event) => setIdentifierTargetDiskId(event.target.value)}>
                  <option value="">Selecciona un disco existente</option>
                  {data.discos.map((disk) => <option key={disk.id} value={disk.id}>{disk.clave} · {disk.numeroSerie || "Sin serie"} · {disk.terminal || "Sin terminal"}</option>)}
                </select>
              </label>
              <label className="block text-sm font-semibold text-slate-800">Tipo
                <select className="input mt-1" value={identifierType} onChange={(event) => setIdentifierType(event.target.value as DiskIdentifierType)}>
                  <option value="ETIQUETA">Etiqueta física</option>
                  <option value="SERIE_FISICA">Número de serie</option>
                  <option value="OTRO">Otro</option>
                </select>
              </label>
              <button type="button" className="bg-blue-700 px-3 py-2 text-sm font-bold text-white disabled:opacity-50" disabled={!identifierTargetDiskId || identifierBusy} onClick={() => void addIdentifierToDisk(identifierTargetDiskId, notFoundValue)}>
                {identifierBusy ? "Vinculando…" : "Vincular a disco existente"}
              </button>
              {identifierMessage && <p role="status" className="text-sm text-emerald-900">{identifierMessage}</p>}
            </div>
          </details>
          <QuickDiskRegistrationForm
            key={`mobile-${notFoundValue}`}
            identifier={notFoundValue}
            allowIdentifierEdit
            defaultIdentifierType={notFoundIdentifierType}
            brands={manufacturers}
            modelsByBrand={modelsByBrand}
            onComplete={handleQuickRegistrationComplete}
            onOfflineDraftSaved={(draft) => setOfflineDiskDrafts((current) => current.some((item) => item.id === draft.id) ? current : [...current, draft])}
          />
          {mobileRegistrationComplete && <button type="button" className="mt-4 w-full bg-blue-700 px-4 py-3 text-sm font-bold text-white" onClick={retryMobileCapture}>Escanear el siguiente disco</button>}
        </section>}

        {notFoundValue && !canManageIdentifiers && <p className="mt-4 border-l-4 border-amber-500 bg-amber-50 px-3 py-3 text-sm text-amber-900">
          No se encontró el disco. {isAuxiliary ? <Link className="font-bold underline" to="/auxiliar/inspecciones">Registra la observación de campo</Link> : "Solicita a Administración o Supervisión que vincule la etiqueta o registre el activo."}
        </p>}

        {!cameraError && !searching && !activeDisk && !notFoundValue && !ocrCandidateValue && !cameraScanStatus && <div className="mt-8 text-center">
          <p className="text-sm text-slate-600">No se detectó un identificador.</p>
          <button type="button" className="mt-4 bg-blue-700 px-4 py-3 text-sm font-bold text-white" onClick={retryMobileCapture}>Intentar de nuevo</button>
        </div>}
      </div>
    </section>}
  </div>;
}

export default DiskScannerPage;
