import { describe, expect, it } from "vitest";
import { findResponsibleWorkloadConflicts } from "./workloadConflicts";

describe("findResponsibleWorkloadConflicts", () => {
  it("reports multiple same-day assignments without inventing a capacity limit", () => {
    expect(findResponsibleWorkloadConflicts([
      { responsible: "Ana", item: "Revisión disco A" },
      { responsible: "Ana", item: "Orden 18" },
      { responsible: "Luis", item: "Orden 21" },
      { responsible: "", item: "Revisión sin asignar" },
    ])).toEqual([["Ana", ["Revisión disco A", "Orden 18"]]]);
  });

  it("does not flag a single assignment or combine different responsible people", () => {
    expect(findResponsibleWorkloadConflicts([
      { responsible: "Ana", item: "Orden 18" },
      { responsible: "Luis", item: "Orden 21" },
    ])).toEqual([]);
  });
});
