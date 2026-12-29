import { describe, expect, it } from "vitest";
import { matchCatalogOption, type CatalogSearchOption } from "./catalogSearch";

const options: CatalogSearchOption[] = [
  { value: "disk-1", label: "HDO-001 · Serie-001" },
  { value: "disk-2", label: "HDO-002 · Serie-002" },
];

describe("matchCatalogOption", () => {
  it("resolves a typed label case-insensitively to an existing catalog record", () => {
    expect(matchCatalogOption(options, "  hdo-001 · serie-001  ")?.value).toBe("disk-1");
  });

  it("normalizes accents when comparing search text", () => {
    expect(matchCatalogOption([{ value: "camera", label: "Cámara Norte" }], "camara norte")?.value).toBe("camera");
  });

  it("does not accept partial or unknown text as a catalog record", () => {
    expect(matchCatalogOption(options, "HDO-001")).toBeUndefined();
    expect(matchCatalogOption(options, "HDO-999 · Serie-999")).toBeUndefined();
  });
});
