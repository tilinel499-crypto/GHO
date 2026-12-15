import { describe, expect, it } from "vitest";
import type { DiskRecord } from "../context/OperationsContext";
import { createDiskCaptureQrUrl, resolveDiskCaptureQr } from "./diskQr";

describe("createDiskCaptureQrUrl", () => {
  it("creates a mobile operation URL with the disk id encoded as a query parameter", () => {
    expect(createDiskCaptureQrUrl("disk 42", "https://gho.example/"))
      .toBe("https://gho.example/operacion-diaria?discoId=disk+42");
  });

  describe("resolveDiskCaptureQr", () => {
    const disk = { id: "disk 42", clave: "GHO-042", numeroSerie: "SERIAL-42" } as DiskRecord;

    it("accepts operation QR codes, technical review QR codes, and previously printed operation QR codes", () => {
      expect(resolveDiskCaptureQr("https://gho.example/operacion-diaria?discoId=disk+42", [disk])).toBe(disk);
      expect(resolveDiskCaptureQr("https://gho.example/revisiones/nueva?disk=disk+42", [disk])).toBe(disk);
      expect(resolveDiskCaptureQr("https://gho.example/captura-operacion?disco=disk+42", [disk])).toBe(disk);
    });

    it("accepts the two physical QR identifiers when they uniquely match inventory", () => {
      const physicalDisks = [
        { id: "more-disk", clave: "MORE 20046 D1", numeroSerie: "" },
        { id: "tocc-disk", clave: "TOCC COMOD D48", numeroSerie: "" },
      ] as DiskRecord[];

      expect(resolveDiskCaptureQr("MORE-20046-D1", physicalDisks)).toBe(physicalDisks[0]);
      expect(resolveDiskCaptureQr("TOCC-COMOD-D48", physicalDisks)).toBe(physicalDisks[1]);
    });

    it("rejects unknown simple identifiers", () => {
      expect(resolveDiskCaptureQr("GHO-999", [disk])).toBeUndefined();
    });

    it("does not guess when a physical QR identifier matches multiple disks", () => {
      const duplicates = [
        { id: "more-a", clave: "MORE-20046-D1", numeroSerie: "" },
        { id: "more-b", clave: "MORE 20046 D1", numeroSerie: "" },
      ] as DiskRecord[];

      expect(resolveDiskCaptureQr("MORE_20046_D1", duplicates)).toBeUndefined();
    });

    it("rejects unrelated QR URLs and ambiguous parameters", () => {
      expect(resolveDiskCaptureQr("https://gho.example/discos?disk=disk+42", [disk])).toBeUndefined();
      expect(resolveDiskCaptureQr("https://gho.example/operacion-diaria?discoId=disk+42&redirect=other", [disk])).toBeUndefined();
      expect(resolveDiskCaptureQr("https://gho.example/revisiones/nueva?disk=disk+42&redirect=other", [disk])).toBeUndefined();
      expect(resolveDiskCaptureQr("https://gho.example/captura-operacion?disco=disk+42&redirect=other", [disk])).toBeUndefined();
      expect(resolveDiskCaptureQr("https://gho.example/captura-operacion?disco=unknown", [disk])).toBeUndefined();
    });
  });
});
