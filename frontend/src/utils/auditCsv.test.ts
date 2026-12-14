import { describe, expect, it } from "vitest";
import { createAuditCsv } from "./auditCsv";

describe("createAuditCsv", () => {
  it("exports the audit provenance and escapes quotes and formula-like values", () => {
    const csv = createAuditCsv([{
      id: 8,
      fecha: "2026-12-01T10:00:00",
      usuario: "tecnico",
      accion: "CAMPO_ACTUALIZADO",
      entidadTipo: "DISCO",
      entidadId: "4",
      valorAnterior: "Operativo",
      valorNuevo: '=HYPERLINK("https://example.invalid")',
      nota: "Cambio autorizado",
      ipOrigen: "192.0.2.10",
      agenteUsuario: "HDO mobile",
    }]);

    expect(csv).toContain('"IP de origen"');
    expect(csv).toContain('"192.0.2.10"');
    expect(csv).toContain('"\u0027=HYPERLINK(""https://example.invalid"")"');
  });
});
