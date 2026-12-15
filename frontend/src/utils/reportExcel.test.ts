import { describe, expect, it } from "vitest";
import { createReportExcelXml } from "./reportExcel";

describe("Excel report export", () => {
  it("creates an Excel-compatible workbook with escaped content", () => {
    const xml = createReportExcelXml([{
      name: "Resumen / operación",
      headers: ["Base", "Detalle"],
      rows: [["Atlacomulco", "<sin dato> & prueba"]],
    }]);

    expect(xml).toContain("Resumen - operación");
    expect(xml).toContain("&lt;sin dato&gt; &amp; prueba");
    expect(xml).toContain("<?mso-application progid=\"Excel.Sheet\"");
  });

  it("neutralizes spreadsheet formulas", () => {
    const xml = createReportExcelXml([{
      name: "Datos",
      headers: ["Valor"],
      rows: [["=SUMA(A1:A2)", "+texto", "@comando"]],
    }]);

    expect(xml).toContain("'=SUMA(A1:A2)");
    expect(xml).toContain("'+texto");
    expect(xml).toContain("'@comando");
  });
});
