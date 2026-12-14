export interface AuditCsvRow {
  id: number;
  fecha: string;
  usuario: string;
  accion: string;
  entidadTipo: string;
  entidadId: string;
  valorAnterior?: string | null;
  valorNuevo?: string | null;
  nota?: string | null;
  ipOrigen?: string | null;
  agenteUsuario?: string | null;
}

function csvCell(value: unknown): string {
  let text = value == null ? "" : String(value);
  if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function createAuditCsv(rows: AuditCsvRow[]): string {
  const header = ["ID", "Fecha", "Usuario", "Acción", "Tipo de entidad", "ID de entidad", "Valor anterior", "Valor nuevo", "Nota", "IP de origen", "Agente de usuario"];
  const lines = [
    header.map(csvCell).join(","),
    ...rows.map((row) => [
      row.id,
      row.fecha,
      row.usuario,
      row.accion,
      row.entidadTipo,
      row.entidadId,
      row.valorAnterior,
      row.valorNuevo,
      row.nota,
      row.ipOrigen,
      row.agenteUsuario,
    ].map(csvCell).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}`;
}

export function downloadAuditCsv(rows: AuditCsvRow[], filename: string): void {
  const blob = new Blob([createAuditCsv(rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
