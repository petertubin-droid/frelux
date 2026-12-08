/**
 * Steel units, on their exact definitions.
 *
 * A schedule mixes metres and feet, kilograms and pounds, and a fabricator
 * needs mass per metre and mass per square metre from the same piece. Every
 * conversion here is defined, not approximate: 1 in = 25.4 mm, 1 ft = 0.3048 m,
 * 1 lb = 0.45359237 kg, and a plate is thickness in millimetres times 7.85 kg
 * per square metre per millimetre.
 */

export const CARBON_STEEL_DENSITY = 7850;
export const KG_PER_M_TO_LB_PER_FT = (1 / 0.45359237) * 0.3048;
export const LB_PER_FT_TO_KG_PER_M = 1 / KG_PER_M_TO_LB_PER_FT;

/** Mass of a plate, kg per square metre, at the standard density. */
export function plateKgPerM2(
  thicknessMm: number,
  densityKgM3: number = CARBON_STEEL_DENSITY,
): number {
  if (!(thicknessMm > 0)) throw new Error("Thickness must be greater than zero.");
  if (!(densityKgM3 > 0)) throw new Error("Density must be greater than zero.");
  return (thicknessMm / 1000) * densityKgM3;
}

export function kgPerMToLbPerFt(kgPerM: number): number {
  return kgPerM * KG_PER_M_TO_LB_PER_FT;
}

export function lbPerFtToKgPerM(lbPerFt: number): number {
  return lbPerFt * LB_PER_FT_TO_KG_PER_M;
}

export function metresToFeet(metres: number): number {
  return metres / 0.3048;
}

export function feetToMetres(feet: number): number {
  return feet * 0.3048;
}

export function kgToLb(kg: number): number {
  return kg / 0.45359237;
}

export function lbToKg(lb: number): number {
  return lb * 0.45359237;
}

export interface SteelUnitRow {
  label: string;
  value: number;
  unit: string;
  basis: string;
}

/** A plate's figures in the units a schedule mixes. */
export function plateUnits(
  thicknessMm: number,
  densityKgM3: number = CARBON_STEEL_DENSITY,
): SteelUnitRow[] {
  const perM2 = plateKgPerM2(thicknessMm, densityKgM3);
  return [
    {
      label: "Mass per square metre",
      value: round(perM2, 3),
      unit: "kg/m2",
      basis: `${thicknessMm} mm x ${densityKgM3} kg/m3`,
    },
    {
      label: "Mass per square foot",
      value: round(perM2 * 0.09290304, 3),
      unit: "kg/ft2",
      basis: "kg/m2 x 0.09290304",
    },
    {
      label: "Mass per square metre",
      value: round(kgToLb(perM2), 3),
      unit: "lb/m2",
      basis: "kg / 0.45359237",
    },
    {
      label: "Mass per square foot",
      value: round(kgToLb(perM2 * 0.09290304), 3),
      unit: "lb/ft2",
      basis: "kg/ft2 / 0.45359237",
    },
  ];
}

function round(value: number, dp: number): number {
  const factor = 10 ** dp;
  return Math.round(value * factor) / factor;
}
