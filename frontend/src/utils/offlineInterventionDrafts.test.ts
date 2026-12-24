import { beforeEach, describe, expect, it } from "vitest";
import {
  deleteOfflineInterventionDraft,
  getOfflineInterventionDrafts,
  saveOfflineInterventionDraft,
  updateOfflineInterventionDraft,
} from "./offlineInterventionDrafts";

function createStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
}

const request = {
  unidadId: "unit-1",
  actividad: "Diagnóstico",
  motivo: "Revisión de registro",
  estado: "En proceso" as const,
  resultado: "Intervención iniciada",
  fechaInicio: "2025-01-01T10:00:00.000Z",
  claveSincronizacion: "intervencion-draft-1",
};

describe("offline intervention drafts", () => {
  let storage: ReturnType<typeof createStorage>;

  beforeEach(() => {
    storage = createStorage();
  });

  it("persists a draft idempotently and isolates it by user", () => {
    const saved = saveOfflineInterventionDraft(request, storage, "tecnico-a");
    const duplicate = saveOfflineInterventionDraft(request, storage, "tecnico-a");

    expect(duplicate.id).toBe(saved.id);
    expect(getOfflineInterventionDrafts(storage, "tecnico-a")).toEqual([saved]);
    expect(getOfflineInterventionDrafts(storage, "tecnico-b")).toEqual([]);
  });

  it("retains conflicts until a user explicitly removes them", () => {
    const saved = saveOfflineInterventionDraft(request, storage, "tecnico-a");
    const conflicts = updateOfflineInterventionDraft(saved.id, { status: "conflict", message: "Unidad no disponible." }, storage, "tecnico-a");

    expect(conflicts[0].status).toBe("conflict");
    expect(deleteOfflineInterventionDraft(saved.id, storage, "tecnico-a")).toEqual([]);
  });

  it("reports corrupted local queue data", () => {
    storage.setItem("hdo.pending-interventions:anonymous", JSON.stringify([{ id: "invalid" }]));

    expect(() => getOfflineInterventionDrafts(storage)).toThrow("La cola de intervenciones locales está dañada");
  });

  it("migrates older shared drafts as conflicts instead of syncing them under another user", () => {
    storage.setItem("hdo.pending-interventions", JSON.stringify([{ request, queuedAt: "2025-01-01T10:00:00.000Z" }]));

    const migrated = getOfflineInterventionDrafts(storage, "tecnico-b");

    expect(migrated[0].status).toBe("conflict");
    expect(migrated[0].message).toContain("sin usuario asociado");
    expect(storage.getItem("hdo.pending-interventions")).toBe("[]");
  });
});
