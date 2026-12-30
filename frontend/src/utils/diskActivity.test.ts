import { describe, expect, it } from "vitest";
import type { DiskRecord, MovementRecord, ReviewRecord } from "../context/OperationsContext";
import type { DailyTechnicalOperationRecord, OperationalComment, OperationalEvent } from "../services/api";
import { buildDiskActivityItems, createDiskActivityCsv, estimateUsageByUnit, getActivityPeriod } from "./diskActivity";

const disk: DiskRecord = {
  id: "disk-1",
  clave: "HDO-001",
  marca: "Seagate",
  modelo: "Barracuda",
  capacidadGb: 8000,
  numeroSerie: "SERIE-001",
  unidad: "",
  terminal: "Atlacomulco",
  edificio: "",
  cuarto: "",
  rack: "",
  dvr: "",
  bahia: "",
  fechaCompra: "",
  fechaInstalacion: "",
  fechaGarantia: "",
  vidaUtilAnios: 4,
  fechaRetiro: "",
  motivoRetiro: "",
  estado: "Operativo",
  temperaturaC: 30,
  horasUso: 148,
  smart: "Bueno",
  sectoresDanados: 0,
  ultimaRevision: "",
  proximaRevision: "",
  responsableRevision: "",
  resultadoRevision: "",
};

function review(id: string, date: string, hours: number): ReviewRecord {
  return {
    id,
    discoId: disk.id,
    fecha: date,
    responsable: "tecnico",
    resultado: "Realizada",
    observaciones: "",
    evidencias: [],
    medicionesDespues: {
      temperaturaC: 30,
      sectoresDanados: 0,
      horasUso: hours,
      smart: "Bueno",
    },
  };
}

describe("disk activity periods", () => {
  it("uses ISO week boundaries across calendar years", () => {
    const period = getActivityPeriod("week", "2026-W01");

    expect(period.startDate).toBe("2025-12-29");
    expect(period.endDate).toBe("2026-01-04");
  });

  it("includes the leap day in a calendar month", () => {
    const period = getActivityPeriod("month", "2024-02");

    expect(period.startDate).toBe("2024-02-01");
    expect(period.endDate).toBe("2024-02-29");
  });

  it("rejects a nonexistent ISO week", () => {
    expect(() => getActivityPeriod("week", "2025-W53")).toThrow(RangeError);
  });
});

describe("estimateUsageByUnit", () => {
  it("splits SMART hour differences by the assignment history", () => {
    const movement: MovementRecord = {
      id: "move-1",
      discoId: disk.id,
      tipo: "TRASLADO",
      antes: "U-1 / Terminal",
      ahora: "U-2 / Terminal",
      responsable: "supervisor",
      fecha: "2026-01-03",
    };
    const result = estimateUsageByUnit(
      disk,
      [review("review-1", "2026-01-01", 100), review("review-2", "2026-01-05", 148)],
      [movement],
      [],
      [],
      getActivityPeriod("month", "2026-01"),
    );

    expect(result.estimates).toEqual([
      { unit: "U-1", hours: 24 },
      { unit: "U-2", hours: 24 },
    ]);
    expect(result.intervals).toBe(1);
  });

  it("uses audited unit changes made directly from the disk sheet", () => {
    const unitChange: OperationalEvent = {
      id: 1,
      entidadTipo: "DISCO",
      entidadId: disk.id,
      accion: "CAMPO_ACTUALIZADO",
      usuario: "supervisor",
      valorAnterior: "U-1",
      valorNuevo: "U-2",
      nota: "unidad",
      fecha: "2026-01-03T00:00:00Z",
    };
    const result = estimateUsageByUnit(
      disk,
      [review("review-1", "2026-01-01", 100), review("review-2", "2026-01-05", 148)],
      [],
      [unitChange],
      [],
      getActivityPeriod("month", "2026-01"),
    );

    expect(result.estimates).toEqual([
      { unit: "U-1", hours: 24 },
      { unit: "U-2", hours: 24 },
    ]);
  });

  it("does not attribute hours to the current unit when assignment history is missing", () => {
    const result = estimateUsageByUnit(
      { ...disk, unidad: "U-9" },
      [review("review-1", "2026-01-01", 100), review("review-2", "2026-01-05", 148)],
      [],
      [],
      [],
      getActivityPeriod("month", "2026-01"),
    );

    expect(result.estimates).toEqual([{ unit: "Unidad no determinada", hours: 48 }]);
  });

  it("omits a decreasing SMART counter instead of reporting negative usage", () => {
    const result = estimateUsageByUnit(
      disk,
      [review("review-1", "2026-01-01", 148), review("review-2", "2026-01-05", 12)],
      [],
      [],
      [],
      getActivityPeriod("month", "2026-01"),
    );

    expect(result.estimates).toEqual([]);
    expect(result.counterResets).toBe(1);
  });
});

describe("buildDiskActivityItems", () => {
  it("shows disk state, bus destination, and physical storage in the disk history", () => {
    const operation: DailyTechnicalOperationRecord = {
      id: "operation-1",
      unidadId: "unit-1",
      unidadClave: "BUS-01",
      unidadNombre: "Autobus 01",
      bandejaId: null,
      bandejaCodigoQr: null,
      bandejaPosicion: null,
      discoBajaId: disk.id,
      discoBajaClave: disk.clave,
      estadoDiscoBaja: "Operativo",
      discoSubeId: "disk-2",
      discoSubeClave: "HDO-002",
      estadoDiscoSube: "Nuevo",
      posicionDisco: "D1",
      placa: null,
      discoBajaVerificadoFisicamente: false,
      chofer: "Chofer 1",
      destino: "Toluca",
      ubicacionResguardo: "Almacen / Area A / Estante 1",
      observacion: "REEMPLAZO_POR_FALLA",
      detalleObservacion: null,
      responsable: "tecnico",
      fecha: "2026-01-03T10:00:00",
    };
    const activities = buildDiskActivityItems({
      reviews: [],
      incidents: [],
      orders: [],
      movements: [],
      events: [],
      dailyOperations: [operation],
      comments: [],
      versions: [],
    }, disk.id);

    expect(activities).toHaveLength(1);
    expect(activities[0].detail).toContain("Estado al bajar: Operativo");
    expect(activities[0].detail).toContain("Destino del autobús: Toluca");
    expect(activities[0].detail).toContain("Resguardo físico: Almacen / Area A / Estante 1");
  });

  it("omits private comments from the disk activity export", () => {
    const comments: OperationalComment[] = [
      {
        id: 1,
        tipo: "DISCO",
        idRegistro: disk.id,
        usuario: "tecnico",
        contenido: "Nota visible",
        fecha: "2026-01-02",
        comentarioPadreId: null,
        importante: false,
        privado: false,
      },
      {
        id: 2,
        tipo: "DISCO",
        idRegistro: disk.id,
        usuario: "admin",
        contenido: "Nota privada",
        fecha: "2026-01-03",
        comentarioPadreId: null,
        importante: false,
        privado: true,
      },
    ];
    const activities = buildDiskActivityItems({
      reviews: [],
      incidents: [],
      orders: [],
      movements: [],
      events: [],
      dailyOperations: [],
      comments,
      versions: [],
    }, disk.id);

    expect(activities).toHaveLength(1);
    expect(activities[0].detail).toBe("Nota visible");
  });
});

describe("createDiskActivityCsv", () => {
  it("escapes quotes and prefixes formula-like content to prevent spreadsheet execution", () => {
    const csv = createDiskActivityCsv([{
      key: "comment-1",
      date: "2026-01-02",
      category: "Comentario",
      title: '=HYPERLINK("https://example.invalid")',
      detail: "Texto\ncontinuación",
      actor: "tecnico",
      unit: "",
      previousValue: "",
      newValue: "",
    }], []);

    expect(csv).toContain('"\u0027=HYPERLINK(""https://example.invalid"")"');
    expect(csv).toContain('"Texto continuación"');
  });
});
