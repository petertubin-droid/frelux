/**
 * Bolt torque from preload.
 *
 * A torque figure is only meaningful when it states the preload it produces,
 * so this module derives the preload rather than guessing it:
 *
 *   stress area  As = pi/4 (d - 0.9382 p)^2   (ISO 898-1, coarse thread)
 *   preload      F  = As x proof stress        (proof stress by property class)
 *   torque       T  = K F d                    (K the nut factor, 0.20 as-received)
 *
 * The nut factor is an input because it is a friction measurement, not a
 * constant: 0.20 for as-received steel, 0.16 for waxed, 0.12 for a lubricated
 * fastener. Assuming one figure for all three is how joints come loose or strip.
 */

/** Metric coarse pitch, mm, by nominal diameter. ISO 261. */
export const METRIC_COARSE_PITCH: Record<number, number> = {
  6: 1.0,
  8: 1.25,
  10: 1.5,
  12: 1.75,
  16: 2.0,
  20: 2.5,
  24: 3.0,
  30: 3.5,
  36: 4.0,
};

/** Proof stress, MPa, by property class. ISO 898-1 Table 3. */
export const PROPERTY_CLASS_PROOF_MPA: Record<string, number> = {
  "4.6": 225,
  "4.8": 310,
  "5.8": 380,
  "8.8": 580,
  "10.9": 830,
  "12.9": 970,
};

export interface BoltTorqueInput {
  /** Nominal diameter, mm. */
  diameter_mm: number;
  /** Thread pitch, mm. Defaults to the metric coarse pitch for the diameter. */
  pitch_mm?: number;
  /** Property class key, for example "8.8". */
  property_class?: string;
  /** Nut factor K. Defaults to 0.20, as-received steel. */
  nut_factor?: number;
}

export interface BoltTorqueResult {
  diameter_mm: number;
  pitch_mm: number;
  stress_area_mm2: number;
  proof_stress_mpa: number;
  preload_kn: number;
  torque_nm: number;
  derivation: string[];
}

export function stressAreaMm2(diameterMm: number, pitchMm: number): number {
  if (!(diameterMm > 0)) throw new Error("Diameter must be greater than zero.");
  if (!(pitchMm > 0)) throw new Error("Pitch must be greater than zero.");
  const effective = diameterMm - 0.9382 * pitchMm;
  if (effective <= 0)
    throw new Error("Pitch is too coarse for that diameter.");
  return (Math.PI / 4) * effective * effective;
}

export function boltTorque(input: BoltTorqueInput): BoltTorqueResult {
  const { diameter_mm } = input;
  if (!(diameter_mm > 0))
    throw new Error("Diameter must be greater than zero.");
  const pitch_mm = input.pitch_mm ?? METRIC_COARSE_PITCH[diameter_mm];
  if (!pitch_mm)
    throw new Error(
      "No coarse pitch is tabulated for that diameter, so enter the pitch.",
    );
  const propertyClass = input.property_class ?? "8.8";
  const proof = PROPERTY_CLASS_PROOF_MPA[propertyClass];
  if (!proof)
    throw new Error(
      `Property class ${propertyClass} is not in the table. Use 4.6, 4.8, 5.8, 8.8, 10.9 or 12.9.`,
    );
  const nutFactor = input.nut_factor ?? 0.2;
  if (!(nutFactor > 0.05 && nutFactor < 0.5))
    throw new Error("Nut factor must sit between 0.05 and 0.5.");

  const stress = stressAreaMm2(diameter_mm, pitch_mm);
  const preloadN = stress * proof;
  const torqueNm = (nutFactor * preloadN * diameter_mm) / 1000;

  return {
    diameter_mm,
    pitch_mm,
    stress_area_mm2: round(stress, 2),
    proof_stress_mpa: proof,
    preload_kn: round(preloadN / 1000, 2),
    torque_nm: round(torqueNm, 1),
    derivation: [
      `Stress area = pi/4 x (${diameter_mm} - 0.9382 x ${pitch_mm})^2 = ${round(stress, 2)} mm2`,
      `Preload = ${round(stress, 2)} mm2 x ${proof} MPa = ${round(preloadN / 1000, 2)} kN`,
      `Torque = ${nutFactor} x ${round(preloadN / 1000, 2)} kN x ${diameter_mm} mm = ${round(torqueNm, 1)} N.m`,
      "The nut factor is friction: 0.20 as-received, 0.16 waxed, 0.12 lubricated. Confirm with a torque test on the actual joint.",
    ],
  };
}

function round(value: number, dp: number): number {
  const factor = 10 ** dp;
  return Math.round(value * factor) / factor;
}
