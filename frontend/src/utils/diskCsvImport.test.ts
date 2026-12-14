// Runtime validation coverage for: disk inventory import preview and comparison.
import { describe, expect, it } from "vitest";
import type { DiskRecord } from "../context/OperationsContext";
import { parseDiskCsv, parseDiskRows, readDiskCsvRows, readDiskPasteRows, suggestDiskImportMapping } from "./diskCsvImport";

const existingDisk: DiskRecord = {
  id: "17",
  clave: "GHO-001",
  marca: "Seagate",
  modelo: "SkyHawk",
  capacidadGb: 1000,
  numeroSerie: "SERIAL-001",
  unidad: "U-01",
  terminal: "Norte",
  edificio: "Edificio A",
  cuarto: "Cuarto 1",
  rack: "R-01",
  dvr: "DVR-01",
  bahia: "1",
  fechaCompra: "2024-01-01",
  fechaInstalacion: "2024-01-02",
  fechaGarantia: "2027-01-01",
  vidaUtilAnios: 4,
  fechaRetiro: "",
  motivoRetiro: "",
  estado: "Operativo",
  temperaturaC: 35,
  horasUso: 100,
  smart: "Bueno",
  sectoresDanados: 0,
  ultimaRevision: "",
  proximaRevision: "",
  responsableRevision: "",
  resultadoRevision: "",
};

describe("disk CSV import", () => {
  it("proposes an update by internal key and preserves omitted fields", () => {
    const [row] = parseDiskCsv("clave,estado,marca\nGHO-001,En observacion,Western Digital\n", [existingDisk], "compare");

    expect(row.action).toBe("update");
    expect(row.existingDiskId).toBe(existingDisk.id);
    expect(row.disk.marca).toBe("Western Digital");
    expect(row.disk.modelo).toBe(existingDisk.modelo);
    expect(row.disk.numeroSerie).toBe(existingDisk.numeroSerie);
    expect(row.errors).toEqual([]);
  });

  it("uses manually assigned columns for headers from another source", () => {
    const rows = readDiskCsvRows("Control,Condicion\nGHO-002,Nuevo\n");
    const mapping = suggestDiskImportMapping(rows[0]);
    const [row] = parseDiskRows(rows, [], "create", mapping.map((field, index) => field || (index === 0 ? "clave" : "estado")));

    expect(row.action).toBe("create");
    expect(row.disk.clave).toBe("GHO-002");
    expect(row.disk.estado).toBe("Nuevo");
    expect(row.errors).toEqual([]);
  });

  it("rejects a serial number that belongs to a different disk", () => {
    const [row] = parseDiskCsv("clave,estado,numeroSerie\nGHO-002,Operativo,SERIAL-001\n", [existingDisk], "compare");

    expect(row.errors.join(" ")).toContain("pertenece a otro disco");
  });

  it("imports disk type and defaults older files to HDD", () => {
    const [ssd] = parseDiskCsv("clave,estado,tipoDisco\nGHO-SSD,Operativo,SSD\n", [], "create");
    const [legacy] = parseDiskCsv("clave,estado\nGHO-HDD,Operativo\n", [], "create");

    expect(ssd.disk.tipoDisco).toBe("SSD");
    expect(ssd.errors).toEqual([]);
    expect(legacy.disk.tipoDisco).toBe("HDD");
  });

  it("rejects duplicate target fields in the column mapping", () => {
    const rows = readDiskCsvRows("Control,Clave,Estado\nGHO-002,GHO-002,Nuevo\n");
    const [row] = parseDiskRows(rows, [], "create", ["clave", "clave", "estado"]);

    expect(row.errors.join(" ")).toContain("asignados más de una vez");
  });

  it("parses tab-separated rows copied from Excel using the same import validation", () => {
    const rows = readDiskPasteRows("clave\testado\tmarca\nGHO-002\tOperativo\tSeagate");
    const [row] = parseDiskRows(rows, [], "create", suggestDiskImportMapping(rows[0]));

    expect(row.disk.clave).toBe("GHO-002");
    expect(row.disk.marca).toBe("Seagate");
    expect(row.errors).toEqual([]);
  });
});
