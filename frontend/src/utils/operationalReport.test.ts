import { describe, expect, it } from "vitest";
import {
  countOperationalReportEntries,
  filterOperationalReportEntries,
  type OperationalReportEntry,
} from "./operationalReport";

const entries: OperationalReportEntry[] = [
  { id: "INC:1", fecha: "2026-12-08", tipo: "Incidencia", terminal: "Atlacomulco", folio: "1", titulo: "Falla", estado: "Abierto", responsable: "Ana", detalle: "", href: "/incidencias" },
  { id: "OT:2", fecha: "2026-12-09", tipo: "Orden", terminal: "Toluca", folio: "2", titulo: "Revisar", estado: "Pendiente", responsable: "Luis", detalle: "", href: "/ordenes" },
  { id: "ENT:3", fecha: "2026-12-09", tipo: "Entrega de turno", terminal: "Atlacomulco", folio: "3", titulo: "Entrega", estado: "PENDIENTE", responsable: "Ana", detalle: "", href: "/campo" },
];

describe("operational report filters", () => {
  it("applies inclusive date, terminal, and type filters", () => {
    const filtered = filterOperationalReportEntries(entries, {
      desde: "2026-12-09",
      hasta: "2026-12-09",
      terminal: "Atlacomulco",
      tipo: "Entrega de turno",
      responsable: "",
    });

    expect(filtered.map((entry) => entry.id)).toEqual(["ENT:3"]);
  });

  it("returns no rows for an inverted date range and counts only supplied rows", () => {
    expect(filterOperationalReportEntries(entries, {
      desde: "2026-12-10",
      hasta: "2026-12-09",
      terminal: "",
      tipo: "",
      responsable: "",
    })).toEqual([]);
    expect(countOperationalReportEntries(entries)).toMatchObject({
      Incidencia: 1,
      Orden: 1,
      "Entrega de turno": 1,
      "Operación diaria": 0,
      "Revisión": 0,
    });
  });
});
