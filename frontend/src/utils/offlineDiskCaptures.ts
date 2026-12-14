import type { DiskIdentifierType } from "../services/api";

export interface OfflineDiskCapture {
  id: string;
  identificador: string;
  tipoIdentificador: DiskIdentifierType;
  fechaCaptura: string;
}

type CaptureStorage = Pick<Storage, "getItem" | "setItem">;

const storageKey = "gho-offline-disk-captures";
const identifierTypes: DiskIdentifierType[] = ["QR", "SERIE_FISICA", "ETIQUETA", "OTRO"];

function getStorageKey(owner?: string): string {
  const key = owner?.trim() || "anonymous";
  return `${storageKey}:${encodeURIComponent(key)}`;
}

function getStorage(storage?: CaptureStorage): CaptureStorage {
  if (storage) return storage;
  if (typeof window === "undefined") throw new Error("El almacenamiento local no está disponible.");
  return window.localStorage;
}

function isOfflineDiskCapture(value: unknown): value is OfflineDiskCapture {
  if (typeof value !== "object" || value === null) return false;
  const capture = value as Partial<OfflineDiskCapture>;
  return typeof capture.id === "string"
    && typeof capture.identificador === "string"
    && identifierTypes.includes(capture.tipoIdentificador as DiskIdentifierType)
    && typeof capture.fechaCaptura === "string";
}

function readCaptures(storage: CaptureStorage, owner?: string): OfflineDiskCapture[] {
  const key = getStorageKey(owner);
  const saved = storage.getItem(key);
  if (!saved) return [];
  const parsed: unknown = JSON.parse(saved);
  if (!Array.isArray(parsed) || !parsed.every(isOfflineDiskCapture)) {
    throw new Error("La cola de capturas locales está dañada y no se puede leer.");
  }
  return parsed;
}

function createCaptureId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function normalizeIdentifier(value: string): string {
  return value.trim().toLocaleUpperCase("en-US").replace(/[\s._-]+/g, "");
}

export function getOfflineDiskCaptures(storage?: CaptureStorage, owner?: string): OfflineDiskCapture[] {
  return readCaptures(getStorage(storage), owner);
}

export function saveOfflineDiskCapture(
  identificador: string,
  tipoIdentificador: DiskIdentifierType,
  storage?: CaptureStorage,
  owner?: string,
): OfflineDiskCapture[] {
  const targetStorage = getStorage(storage);
  const key = getStorageKey(owner);
  const captures = readCaptures(targetStorage, owner);
  const normalized = normalizeIdentifier(identificador);
  if (!normalized) throw new Error("El identificador capturado está vacío.");
  if (captures.some((capture) => normalizeIdentifier(capture.identificador) === normalized)) return captures;

  const capture: OfflineDiskCapture = {
    id: createCaptureId(),
    identificador: identificador.trim(),
    tipoIdentificador,
    fechaCaptura: new Date().toISOString(),
  };
  const updated = [...captures, capture];
  targetStorage.setItem(key, JSON.stringify(updated));
  return updated;
}

export function deleteOfflineDiskCapture(id: string, storage?: CaptureStorage, owner?: string): OfflineDiskCapture[] {
  const targetStorage = getStorage(storage);
  const key = getStorageKey(owner);
  const updated = readCaptures(targetStorage, owner).filter((capture) => capture.id !== id);
  targetStorage.setItem(key, JSON.stringify(updated));
  return updated;
}
