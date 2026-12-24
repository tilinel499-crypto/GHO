import { beforeEach, describe, expect, it } from "vitest";
import {
  deleteOfflineDiskDraft,
  getOfflineDiskDrafts,
  saveOfflineDiskDraft,
  updateOfflineDiskDraft,
} from "./offlineDiskDrafts";

function createStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
}

const request = {
  identificador: "SN-1001",
  tipoIdentificador: "SERIE_FISICA" as const,
  marca: "Seagate",
  modelo: "SkyHawk",
  terminal: "Atlacomulco",
};

describe("offline disk drafts", () => {
  let storage: ReturnType<typeof createStorage>;

  beforeEach(() => {
    storage = createStorage();
  });

  it("persists registration details and prevents duplicate identifier drafts", () => {
    const saved = saveOfflineDiskDraft(request, storage, "tecnico-a");
    const duplicate = saveOfflineDiskDraft({ ...request, identificador: "sn 1001" }, storage, "tecnico-a");

    expect(duplicate.id).toBe(saved.id);
    expect(getOfflineDiskDrafts(storage, "tecnico-a")).toEqual([saved]);
  });

  it("isolates drafts by user and keeps conflicts until explicitly removed", () => {
    const saved = saveOfflineDiskDraft(request, storage, "tecnico-a");
    const conflicts = updateOfflineDiskDraft(saved.id, { status: "conflict", message: "Identificador existente." }, storage, "tecnico-a");

    expect(conflicts[0].status).toBe("conflict");
    expect(getOfflineDiskDrafts(storage, "tecnico-b")).toEqual([]);
    expect(deleteOfflineDiskDraft(saved.id, storage, "tecnico-a")).toEqual([]);
  });

  it("reports corrupted local data instead of silently clearing it", () => {
    storage.setItem("gho.offline-disk-drafts:anonymous", JSON.stringify([{ id: "invalid" }]));

    expect(() => getOfflineDiskDrafts(storage)).toThrow("La cola de borradores de discos está dañada");
  });
});
