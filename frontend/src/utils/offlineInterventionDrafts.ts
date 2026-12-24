import type { createIntervention } from "../services/api";

export type InterventionDraftRequest = Omit<Parameters<typeof createIntervention>[0], "claveSincronizacion"> & {
  claveSincronizacion: string;
};

export interface OfflineInterventionDraft {
  id: string;
  request: InterventionDraftRequest;
  queuedAt: string;
  status: "queued" | "conflict";
  message?: string;
}

type DraftStorage = Pick<Storage, "getItem" | "setItem">;

const storageKey = "hdo.pending-interventions";

function getStorage(storage?: DraftStorage): DraftStorage {
  if (storage) return storage;
  if (typeof window === "undefined") throw new Error("El almacenamiento local no está disponible.");
  return window.localStorage;
}

function getKey(owner?: string): string {
  return `${storageKey}:${encodeURIComponent(owner?.trim() || "anonymous")}`;
}

function isDraft(value: unknown): value is OfflineInterventionDraft {
  if (typeof value !== "object" || value === null) return false;
  const draft = value as Partial<OfflineInterventionDraft>;
  const request = draft.request;
  return typeof draft.id === "string"
    && typeof draft.queuedAt === "string"
    && (draft.status === "queued" || draft.status === "conflict")
    && typeof request === "object"
    && request !== null
    && typeof request.unidadId === "string"
    && typeof request.actividad === "string"
    && typeof request.motivo === "string"
    && typeof request.claveSincronizacion === "string";
}

function read(storage: DraftStorage, owner?: string): OfflineInterventionDraft[] {
  const saved = storage.getItem(getKey(owner));
  if (saved) {
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed) || !parsed.every(isDraft)) {
      throw new Error("La cola de intervenciones locales está dañada y no se puede leer.");
    }
    return parsed;
  }

  const legacy = storage.getItem(storageKey);
  if (!legacy) return [];
  const legacyParsed: unknown = JSON.parse(legacy);
  if (!Array.isArray(legacyParsed)) {
    throw new Error("La cola de intervenciones locales está dañada y no se puede leer.");
  }
  const migrated = legacyParsed.map((value, index): OfflineInterventionDraft | null => {
    if (typeof value !== "object" || value === null) return null;
    const entry = value as { request?: InterventionDraftRequest; queuedAt?: string };
    if (!entry.request || !isDraft({
      id: entry.request.claveSincronizacion ?? `legacy-${index}`,
      request: { ...entry.request, claveSincronizacion: entry.request.claveSincronizacion ?? `legacy-${index}` },
      queuedAt: entry.queuedAt ?? new Date(0).toISOString(),
      status: "conflict",
    })) return null;
    return {
      id: entry.request.claveSincronizacion ?? `legacy-${index}`,
      request: { ...entry.request, claveSincronizacion: entry.request.claveSincronizacion ?? `legacy-${index}` },
      queuedAt: entry.queuedAt ?? new Date(0).toISOString(),
      status: "conflict",
      message: "Borrador anterior sin usuario asociado. Revisa sus datos antes de reintentar.",
    };
  });
  if (migrated.some((draft) => draft === null)) {
    throw new Error("La cola anterior de intervenciones contiene datos inválidos y requiere revisión manual.");
  }
  const drafts = migrated as OfflineInterventionDraft[];
  if (drafts.length) storage.setItem(getKey(owner), JSON.stringify(drafts));
  storage.setItem(storageKey, "[]");
  return drafts;
}

export function getOfflineInterventionDrafts(storage?: DraftStorage, owner?: string): OfflineInterventionDraft[] {
  return read(getStorage(storage), owner);
}

export function saveOfflineInterventionDraft(
  request: InterventionDraftRequest,
  storage?: DraftStorage,
  owner?: string,
): OfflineInterventionDraft {
  const targetStorage = getStorage(storage);
  const drafts = read(targetStorage, owner);
  const existing = drafts.find((draft) => draft.request.claveSincronizacion === request.claveSincronizacion);
  if (existing) return existing;
  const draft: OfflineInterventionDraft = {
    id: request.claveSincronizacion,
    request: { ...request },
    queuedAt: new Date().toISOString(),
    status: "queued",
  };
  targetStorage.setItem(getKey(owner), JSON.stringify([...drafts, draft]));
  return draft;
}

export function updateOfflineInterventionDraft(
  id: string,
  update: Partial<Pick<OfflineInterventionDraft, "status" | "message">>,
  storage?: DraftStorage,
  owner?: string,
): OfflineInterventionDraft[] {
  const targetStorage = getStorage(storage);
  const drafts = read(targetStorage, owner).map((draft) => draft.id === id ? { ...draft, ...update } : draft);
  targetStorage.setItem(getKey(owner), JSON.stringify(drafts));
  return drafts;
}

export function deleteOfflineInterventionDraft(id: string, storage?: DraftStorage, owner?: string): OfflineInterventionDraft[] {
  const targetStorage = getStorage(storage);
  const drafts = read(targetStorage, owner).filter((draft) => draft.id !== id);
  targetStorage.setItem(getKey(owner), JSON.stringify(drafts));
  return drafts;
}
