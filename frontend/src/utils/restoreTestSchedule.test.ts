import { describe, expect, it } from "vitest";
import { getRestoreTestSchedule } from "./restoreTestSchedule";

describe("getRestoreTestSchedule", () => {
  it("requests a first test when no restore drill is documented", () => {
    expect(getRestoreTestSchedule(undefined, "2026-01-01")).toEqual({ nextDate: null, due: true });
  });

  it("keeps a successful restore test current for 90 days and flags it when due", () => {
    const test = { resultado: "EXITOSA" as const, fechaPrueba: "2026-01-01T10:00:00" };
    expect(getRestoreTestSchedule(test, "2026-03-31")).toEqual({ nextDate: "2026-04-01", due: false });
    expect(getRestoreTestSchedule(test, "2026-04-01")).toEqual({ nextDate: "2026-04-01", due: true });
  });

  it("requires a follow-up after the latest failed test", () => {
    expect(getRestoreTestSchedule({ resultado: "FALLIDA", fechaPrueba: "2026-01-01T10:00:00" }, "2026-01-02"))
      .toEqual({ nextDate: null, due: true });
  });
});
