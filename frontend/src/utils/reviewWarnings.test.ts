import { describe, expect, it } from "vitest";
import type { PreventivePolicy } from "../services/api";
import { buildReadingWarnings, type ReviewMeasurements } from "./reviewWarnings";

const previous: ReviewMeasurements = {
  temperaturaC: 38,
  sectoresDanados: 0,
  horasUso: 8200,
  smart: "Bueno",
};

describe("buildReadingWarnings", () => {
  it("warns about sector growth, decreasing hours, threshold equality, and SMART status", () => {
    const policy: PreventivePolicy = {
      temperaturaMaximaC: 46,
      sectoresDanadosDesde: 10,
      horasUsoDesde: 8450,
      activo: true,
    };
    const warnings = buildReadingWarnings(previous, {
      temperaturaC: 46,
      sectoresDanados: 12,
      horasUso: 8100,
      smart: "Advertencia",
    }, policy);

    expect(warnings).toEqual(expect.arrayContaining([
      "Los sectores dañados aumentaron de 0 a 12.",
      "Las horas de uso disminuyeron de 8200 a 8100; verifica la lectura.",
      "La temperatura alcanzó el umbral configurado de 46 °C.",
      "Los sectores dañados alcanzaron el umbral configurado de 10.",
      "SMART está en estado Advertencia; clasifica la revisión con hallazgos y justifica la evaluación.",
    ]));
  });

  it("does not apply configured thresholds while the policy is inactive", () => {
    const policy: PreventivePolicy = {
      temperaturaMaximaC: 40,
      sectoresDanadosDesde: 1,
      horasUsoDesde: 9000,
      activo: false,
    };

    expect(buildReadingWarnings(previous, {
      temperaturaC: 60,
      sectoresDanados: 5,
      horasUso: 10000,
      smart: "Bueno",
    }, policy)).toEqual(["Los sectores dañados aumentaron de 0 a 5."]);
  });
});
