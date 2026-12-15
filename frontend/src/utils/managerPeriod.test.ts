import { describe, expect, it } from "vitest";
import { getManagerQuickRange } from "./managerPeriod";

describe("gerente manager period ranges", () => {
  it("builds current month and today ranges", () => {
    const today = new Date(2026, 11, 15);

    expect(getManagerQuickRange("today", today)).toEqual({
      label: "Hoy",
      from: "2026-12-15",
      to: "2026-12-15",
    });
    expect(getManagerQuickRange("month", today)).toEqual({
      label: "Mes actual",
      from: "2026-12-01",
      to: "2026-12-15",
    });
  });

  it("builds Monday-through-today and 90-day ranges", () => {
    const today = new Date(2026, 11, 15);

    expect(getManagerQuickRange("week", today)).toMatchObject({
      label: "Esta semana",
      from: "2026-12-14",
      to: "2026-12-15",
    });
    expect(getManagerQuickRange("quarter", today)).toMatchObject({
      label: "Últimos 90 días",
      from: "2026-09-17",
      to: "2026-12-15",
    });
  });
});
