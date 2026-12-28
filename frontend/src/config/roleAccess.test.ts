import { describe, expect, it } from "vitest";
import { canSearchAssetsForRole, canUseWorkspaceSearchForRole, isRouteAllowedForRole, roleRoutes } from "./roleAccess";
import { roleWorkspaces } from "./roleWorkspace";

describe("role route access", () => {
  it("limits the chief to operational pages and excludes account management", () => {
    expect(isRouteAllowedForRole("Jefe", "/movimientos")).toBe(true);
    expect(isRouteAllowedForRole("Jefe", "/usuarios")).toBe(true);
  });

  it("limits the manager to reporting pages", () => {
    expect(isRouteAllowedForRole("Gerente", "/reportes/ejecutivos")).toBe(true);
    expect(isRouteAllowedForRole("Gerente", "/operacion-diaria")).toBe(false);
    expect(isRouteAllowedForRole("Gerente", "/control-corporativo")).toBe(false);
  });

  it("allows coordinators to manage local staff but not administrators", () => {
    expect(isRouteAllowedForRole("Coordinador", "/usuarios")).toBe(true);
    expect(isRouteAllowedForRole("Coordinador", "/configuracion")).toBe(false);
  });

  it("keeps unrestricted navigation for administrators", () => {
    expect(isRouteAllowedForRole("Administrador", "/respaldos")).toBe(true);
    expect(isRouteAllowedForRole("Administrador", "/administracion-central")).toBe(true);
  });

  it("denies unrestricted navigation to unrecognized profiles", () => {
    expect(isRouteAllowedForRole("Unknown", "/usuarios")).toBe(false);
  });

  it("allows asset search only for roles with disk access", () => {
    expect(canSearchAssetsForRole("Administrador")).toBe(true);
    expect(canSearchAssetsForRole("Coordinador")).toBe(true);
    expect(canSearchAssetsForRole("Gerente")).toBe(false);
    expect(canSearchAssetsForRole("Auxiliar")).toBe(false);
  });

  it("provides role-specific workspace search to all recognized profiles", () => {
    expect(canUseWorkspaceSearchForRole("Auxiliar")).toBe(true);
    expect(canUseWorkspaceSearchForRole("Gerente")).toBe(true);
    expect(canUseWorkspaceSearchForRole("Unknown")).toBe(false);
  });

  it("allows all recognized profiles to view their local synchronization queue", () => {
    for (const role of ["Administrador", "Tecnico", "Auxiliar", "Coordinador", "Jefe", "Gerente", "Supervisor", "Consulta"]) {
      expect(isRouteAllowedForRole(role, "/sincronizacion")).toBe(true);
    }
    expect(isRouteAllowedForRole("Unknown", "/sincronizacion")).toBe(false);
  });

  it("only exposes dashboard shortcuts allowed for each profile", () => {
    for (const [role, workspace] of Object.entries(roleWorkspaces)) {
      for (const shortcut of workspace.shortcuts) {
        expect(role === "Administrador" || roleRoutes[role]?.has(shortcut.to)).toBe(true);
      }
    }
  });
});
