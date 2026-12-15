export interface ExcelSheet {
  name: string;
  headers: string[];
  rows: readonly (readonly unknown[])[];
}

function xmlText(value: unknown): string {
  let text = value == null ? "" : String(value);
  if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function safeSheetName(name: string): string {
  const cleaned = name.replace(/[*?:/\\[\]]/g, "-").replace(/\s+/g, " ").trim();
  return (cleaned || "Hoja").slice(0, 31);
}

export function createReportExcelXml(sheets: ExcelSheet[]): string {
  const workbook = sheets.map((sheet) => {
    const headerRow = sheet.headers.map((header) => `<Cell><Data ss:Type="String">${xmlText(header)}</Data></Cell>`).join("");
    const bodyRows = sheet.rows.map((row) =>
      `<Row>${row.map((value) => `<Cell><Data ss:Type="String">${xmlText(value)}</Data></Cell>`).join("")}</Row>`).join("");
    return `<Worksheet ss:Name="${xmlText(safeSheetName(sheet.name))}">
      <Table>
        <Row ss:StyleID="Header">${headerRow}</Row>
        ${bodyRows}
      </Table>
    </Worksheet>`;
  }).join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal"><Alignment ss:Vertical="Bottom"/></Style>
    <Style ss:ID="Header"><Font ss:Bold="1"/><Interior ss:Color="#DBEAFE" ss:Pattern="Solid"/></Style>
  </Styles>
  ${workbook}
</Workbook>`;
}

export function downloadReportExcel(filename: string, sheets: ExcelSheet[]): void {
  const blob = new Blob([createReportExcelXml(sheets)], {
    type: "application/vnd.ms-excel;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename.toLowerCase().endsWith(".xls") ? filename : `${filename}.xls`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
