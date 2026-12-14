import { describe, expect, it } from "vitest";
import type { DiskRecord } from "../context/OperationsContext";
import { resolveScannedDisk } from "./diskCsvImport";

const disk = { id: "42", clave: "GHO-042", numeroSerie: "SERIAL-42" } as DiskRecord;

describe("resolveScannedDisk", () => {
  it("resolves scanner values by id, internal key, or serial number without case sensitivity", () => {
    expect(resolveScannedDisk("42", [disk])).toBe(disk);
    expect(resolveScannedDisk("gho-042", [disk])).toBe(disk);
    expect(resolveScannedDisk("serial-42", [disk])).toBe(disk);
  });

  it("extracts the disk id embedded in the inventory QR URL", () => {
    expect(resolveScannedDisk("https://example.test/discos?disk=42", [disk])).toBe(disk);
    expect(resolveScannedDisk("https://example.test/captura-operacion?disco=42", [disk])).toBe(disk);
    expect(resolveScannedDisk("unknown", [disk])).toBeUndefined();
  });

  it("matches QR identifiers whose separators differ from the inventory key", () => {
    const externalDisk = { id: "43", clave: "MORE 20046 D1", numeroSerie: "SERIAL-43" } as DiskRecord;
    expect(resolveScannedDisk("MORE-20046-D1", [externalDisk])).toBe(externalDisk);
  });

  it("does not guess when a separator-insensitive QR matches multiple disks", () => {
    const first = { id: "43", clave: "MORE-20046-D1", numeroSerie: "SERIAL-43" } as DiskRecord;
    const second = { id: "44", clave: "MORE 20046 D1", numeroSerie: "SERIAL-44" } as DiskRecord;
    expect(resolveScannedDisk("MORE_20046_D1", [first, second])).toBeUndefined();
  });
});
