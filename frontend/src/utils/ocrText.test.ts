import { describe, expect, it } from "vitest";
import { getOcrCandidate, getOcrIdentifierCandidate } from "./ocrText";

describe("getOcrCandidate", () => {
  it("uses the first non-empty line and normalizes whitespace for manual confirmation", () => {
    expect(getOcrCandidate("\n  U.   60109 D1 \nSEAGATE\n")).toBe("U. 60109 D1");
  });

  it("limits the suggested text to the identifier field length", () => {
    expect(getOcrCandidate("A".repeat(220))).toHaveLength(200);
  });
});

describe("getOcrIdentifierCandidate", () => {
  it("skips label text and selects a disk label identifier", () => {
    expect(getOcrIdentifierCandidate("SEAGATE\nU. 60525 D2\nBARRACUDA")).toBe("U. 60525 D2");
  });

  it("reassembles a label when OCR separates its prefix, number, and bay code", () => {
    expect(getOcrIdentifierCandidate("U.\n60525\nD2")).toBe("U. 60525 D2");
    expect(getOcrIdentifierCandidate("OFOC\n55006\nD1")).toBe("OFOC 55006 D1");
    expect(getOcrIdentifierCandidate("90037")).toBe("90037");
  });

  it("accepts a serial-like code and ignores text without an identifier pattern", () => {
    expect(getOcrIdentifierCandidate("2CX188-568")).toBe("2CX188-568");
    expect(getOcrIdentifierCandidate("SEAGATE\n8 TB 7200 RPM")).toBe("");
  });
});
