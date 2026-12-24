import type { QuickDiskRegistrationRequest } from "../services/api";

export interface OfflineDiskDraft {
  id: string;
  request: QuickDiskRegistrationRequest;
  createdAt: string;
  status: "queued" | "conflict";
  message?: string;
  existingDiskId?: string;
  existingDiskKey?: string;
}

type DraftStorage = Pick<Storage, "getItem" | "setItem">;

const storageKey = "gho.offline-disk-drafts";
const identifierTypes = ["QR", "SERIE_FISICA", "ETIQUETA", "OTRO"];

function getStorage(storage?: DraftStorage): DraftStorage {
  if (storage) return storage;
  if (typeof window === "undefined") throw new Error("El almacenamiento local no está disponible.");
  return window.localStorage;
}

function getKey(owner?: string): string {
  return `${storageKey}:${encodeURIComponent(owner?.trim() || "anonymous")}`;
}

function isDraft(value: unknown): value is OfflineDiskDraft {
  if (typeof value !== "object" || value === null) return false;
  const draft = value as Partial<OfflineDiskDraft>;
  const request = draft.request;
  return typeof draft.id === "string"
    && typeof draft.createdAt === "string"
    && (draft.status === "queued" || draft.status === "conflict")
    && typeof request === "object"
    && request !== null
    && typeof request.identificador === "string"
    && (request.tipoIdentificador === undefined || identifierTypes.includes(request.tipoIdentificador))
    && typeof request.marca === "string"
    && typeof request.modelo === "string"
    && typeof request.terminal === "string";
}

function read(storage: DraftStorage, owner?: string): OfflineDiskDraft[] {
  const saved = storage.getItem(getKey(owner));
  if (!saved) return [];
  const parsed: unknown = JSON.parse(saved);
  if (!Array.isArray(parsed) || !parsed.every(isDraft)) {
    throw new Error("La cola de borradores de discos está dañada y no se puede leer.");
  }
  return parsed;
}

function createId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function getOfflineDiskDrafts(storage?: DraftStorage, owner?: string): OfflineDiskDraft[] {
  return read(getStorage(storage), owner);
}

export function saveOfflineDiskDraft(
  request: QuickDiskRegistrationRequest,
  storage?: DraftStorage,
  owner?: string,
): OfflineDiskDraft {
  const targetStorage = getStorage(storage);
  const drafts = read(targetStorage, owner);
  const normalized = request.identificador.trim().toLocaleUpperCase("en-US").replace(/[\s._-]+/g, "");
  if (!normalized) throw new Error("El identificador del disco está vacío.");
  const existing = drafts.find((draft) =>
    draft.request.identificador.trim().toLocaleUpperCase("en-US").replace(/[\s._-]+/g, "") === normalized);
  if (existing) return existing;

  const draft: OfflineDiskDraft = {
    id: createId(),
    request: { ...request },
    createdAt: new Date().toISOString(),
    status: "queued",
  };
  targetStorage.setItem(getKey(owner), JSON.stringify([...drafts, draft]));
  return draft;
}

export function updateOfflineDiskDraft(
  id: string,
  update: Partial<Pick<OfflineDiskDraft, "status" | "message" | "existingDiskId" | "existingDiskKey">>,
  storage?: DraftStorage,
  owner?: string,
): OfflineDiskDraft[] {
  const targetStorage = getStorage(storage);
  const drafts = read(targetStorage, owner).map((draft) => draft.id === id ? { ...draft, ...update } : draft);
  targetStorage.setItem(getKey(owner), JSON.stringify(drafts));
  return drafts;
}

export function deleteOfflineDiskDraft(id: string, storage?: DraftStorage, owner?: string): OfflineDiskDraft[] {
  const targetStorage = getStorage(storage);
  const drafts = read(targetStorage, owner).filter((draft) => draft.id !== id);
  targetStorage.setItem(getKey(owner), JSON.stringify(drafts));
  return drafts;
}
