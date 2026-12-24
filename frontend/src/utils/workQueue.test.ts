import { describe, expect, it } from "vitest";
import { isAssignedToUser, normalizeWorkResponsible } from "./workQueue";

describe("work queue assignment matching", () => {
  const user = { nombre: "José Pérez", username: "jperez" };

  it("matches either the account name or username without case/accent differences", () => {
    expect(isAssignedToUser("  JOSE   PEREZ ", user)).toBe(true);
    expect(isAssignedToUser("JPEREZ", user)).toBe(true);
  });

  it("does not match partial names or unassigned work", () => {
    expect(isAssignedToUser("José Pérez Jr.", user)).toBe(false);
    expect(isAssignedToUser("Sin asignar", user)).toBe(false);
  });

  it("labels empty responsibility consistently", () => {
    expect(normalizeWorkResponsible("  ")).toBe("Sin asignar");
    expect(normalizeWorkResponsible("María López")).toBe("María López");
  });
});
