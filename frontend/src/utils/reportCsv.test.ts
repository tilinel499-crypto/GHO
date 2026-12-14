import { describe, expect, it } from "vitest";
import { createReportCsv } from "./reportCsv";

describe("createReportCsv", () => {
  it("quotes fields and neutralizes spreadsheet formulas", () => {
    expect(createReportCsv(["Folio", "Detalle"], [["=1+1", 'Falla, "disco"']]))
      .toBe('\uFEFF"Folio","Detalle"\r\n"\'=1+1","Falla, ""disco"""');
  });
});
