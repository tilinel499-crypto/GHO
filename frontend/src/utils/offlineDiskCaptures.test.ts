import { beforeEach, describe, expect, it } from "vitest";
import {
  deleteOfflineDiskCapture,
  getOfflineDiskCaptures,
  saveOfflineDiskCapture,
} from "./offlineDiskCaptures";

function createStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
}

describe("offline disk captures", () => {
  let storage: ReturnType<typeof createStorage>;

  beforeEach(() => {
    storage = createStorage();
  });

  it("persists captured identifiers and avoids duplicates after normalization", () => {
    const saved = saveOfflineDiskCapture(" U. 60109 D1 ", "ETIQUETA", storage);
    const duplicate = saveOfflineDiskCapture("u60109-d1", "ETIQUETA", storage);

    expect(duplicate).toHaveLength(1);
    expect(duplicate[0]).toEqual(saved[0]);
    expect(getOfflineDiskCaptures(storage)).toEqual(saved);
    expect(saved[0].identificador).toBe("U. 60109 D1");
  });

  it("removes a capture from the local queue", () => {
    const [saved] = saveOfflineDiskCapture("2CX188-568", "SERIE_FISICA", storage);

    expect(deleteOfflineDiskCapture(saved.id, storage)).toEqual([]);
    expect(getOfflineDiskCaptures(storage)).toEqual([]);
  });

  it("keeps local captures isolated by authenticated user", () => {
    saveOfflineDiskCapture("2CX188-568", "SERIE_FISICA", storage, "tecnico-a");

    expect(getOfflineDiskCaptures(storage, "tecnico-a")).toHaveLength(1);
    expect(getOfflineDiskCaptures(storage, "tecnico-b")).toEqual([]);
  });

  it("reports invalid stored queue data instead of silently discarding it", () => {
    storage.setItem("gho-offline-disk-captures:anonymous", JSON.stringify([{ identificador: "x" }]));

    expect(() => getOfflineDiskCaptures(storage)).toThrow("La cola de capturas locales está dañada");
  });
});
