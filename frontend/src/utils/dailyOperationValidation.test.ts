import { describe, expect, it } from "vitest";
import { isValidCaptureUnitKey, validateDailyOperationDraft, type DailyOperationDraft } from "./dailyOperationValidation";

const validDraft: DailyOperationDraft = {
  selectedUnit: true,
  unitHasTrays: false,
  activeTrayCount: 0,
  selectedTray: false,
  diskDownId: "disk-down",
  diskDownAssigned: true,
  physicalDiskDownConfirmed: false,
  diskUpId: "disk-up",
  diskUpAvailable: true,
  diskPosition: "D1",
  expectedTrayPosition: "",
  driver: "Chofer de prueba",
  destination: "Centro",
  storageLocation: "Almacén · área A · estante 1",
  observation: "INSTALACION_NORMAL",
  observationDetail: "",
};

describe("validateDailyOperationDraft", () => {
  it("accepts practical alphanumeric bus keys with common separators up to 50 characters", () => {
    expect(isValidCaptureUnitKey("S-02")).toBe(true);
    expect(isValidCaptureUnitKey("BUS/02_1")).toBe(true);
    expect(isValidCaptureUnitKey("A".repeat(50))).toBe(true);
    expect(isValidCaptureUnitKey("BUS 02")).toBe(false);
    expect(isValidCaptureUnitKey(`A${"B".repeat(50)}`)).toBe(false);
  });

  it("reports the exact missing and inconsistent fields before saving", () => {
    const issues = validateDailyOperationDraft({
      ...validDraft,
      selectedUnit: false,
      diskUpAvailable: false,
      driver: "   ",
      storageLocation: "",
    });

    expect(issues.map(({ field }) => field)).toEqual(["unit", "driver", "storageLocation"]);
  });

  it("requires a selected tray and disk when the unit uses trays", () => {
    const issues = validateDailyOperationDraft({
      ...validDraft,
      unitHasTrays: true,
      activeTrayCount: 2,
      selectedTray: true,
      diskDownId: "",
    });

    expect(issues).toContainEqual(expect.objectContaining({ field: "diskDown" }));
  });

  it("allows an unassigned disk only after physical verification", () => {
    const issues = validateDailyOperationDraft({
      ...validDraft,
      diskDownAssigned: false,
    });

    expect(issues).toContainEqual(expect.objectContaining({ field: "physicalVerification" }));
    expect(validateDailyOperationDraft({
      ...validDraft,
      diskDownAssigned: false,
      physicalDiskDownConfirmed: true,
    })).toEqual([]);
  });

  it("rejects a stale replacement disk and a position that conflicts with the tray", () => {
    const issues = validateDailyOperationDraft({
      ...validDraft,
      unitHasTrays: true,
      activeTrayCount: 2,
      selectedTray: true,
      diskUpAvailable: false,
      expectedTrayPosition: "D2",
    });

    expect(issues.map(({ field }) => field)).toEqual(["diskUp", "position"]);
  });

  it("accepts a complete exchange whose disks and tray are consistent", () => {
    expect(validateDailyOperationDraft(validDraft)).toEqual([]);
  });
});
