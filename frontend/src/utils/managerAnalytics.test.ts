import { describe, expect, it } from "vitest";
import type { IncidentRecord, ReviewRecord, WorkOrderRecord } from "../context/OperationsContext";
import type { DailyTechnicalOperationRecord } from "../services/api";
import { buildPersonnelPerformance, buildRecurrentIncidents } from "./managerAnalytics";

describe("manager analytics", () => {
  it("calculates responsible workload without using operations alone", () => {
    const operations = [
      { responsable: "Ana" },
    ] as DailyTechnicalOperationRecord[];
    const reviews = [
      { responsable: "Ana" },
    ] as ReviewRecord[];
    const incidents = [
      { responsable: "Ana", estado: "Abierto" },
      { responsable: "Luis", estado: "Solucionado" },
    ] as IncidentRecord[];
    const orders = [
      { responsable: "Ana", estado: "Finalizada", vencimiento: undefined },
      { responsable: "Luis", estado: "Pendiente", vencimiento: "2026-12-01" },
    ] as WorkOrderRecord[];

    const result = buildPersonnelPerformance(operations, reviews, incidents, orders, "2026-12-15");

    expect(result[0].responsible).toBe("Ana");
    expect(result[0].operations).toBe(1);
    expect(result[0].reviews).toBe(1);
    expect(result[0].incidents).toBe(1);
    expect(result[0].closedOrders).toBe(1);
    expect(result.find((item) => item.responsible === "Luis")?.overdueOrders).toBe(1);
  });

  it("groups recurrent incidents by disk and separates open cases", () => {
    const incidents = [
      { id: "1", discoId: "10", tipo: "Sin video", estado: "Abierto" },
      { id: "2", discoId: "10", tipo: "Sin video", estado: "Abierto" },
      { id: "3", discoId: "11", tipo: "Red", estado: "Solucionado" },
    ] as IncidentRecord[];

    const result = buildRecurrentIncidents(
      incidents,
      new Map([["10", "D-10"]]),
      new Map([["10", "Atlacomulco"]]),
    );

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      diskId: "10",
      diskKey: "D-10",
      count: 2,
      openCount: 2,
      terminal: "Atlacomulco",
      types: ["Sin video"],
    });
  });
});
