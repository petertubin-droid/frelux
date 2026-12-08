/**
 * Water storage: what a tank holds, and what a household needs.
 *
 * Capacity is geometry: a rectangular tank is length x width x height, a
 * cylindrical one is pi/4 d^2 h. The requirement is demand times days of
 * storage, which is the figure a tank is actually chosen against.
 */

export type TankShape = "rectangular" | "cylindrical";

export interface WaterTankInput {
  shape?: TankShape;
  /** Internal length, m. Rectangular tanks only. */
  length_m?: number;
  /** Internal width, m. Rectangular tanks only. */
  width_m?: number;
  /** Internal height or depth, m. */
  height_m: number;
  /** Internal diameter, m. Cylindrical tanks only. */
  diameter_m?: number;
  /** Occupants. Defaults to 5. */
  persons?: number;
  /** Litres per person per day. Defaults to 120. */
  litres_per_person_day?: number;
  /** Days of storage the tank has to cover. Defaults to 2. */
  days_storage?: number;
}

export interface WaterTankResult {
  capacity_l: number;
  required_l: number;
  surplus_l: number;
  covers_days: number;
  sufficient: boolean;
  derivation: string[];
}

export function waterTank(input: WaterTankInput): WaterTankResult {
  const shape = input.shape ?? "rectangular";
  const height = input.height_m;
  if (!(height > 0)) throw new Error("Tank height must be greater than zero.");

  let volumeM3: number;
  let geometry: string;
  if (shape === "cylindrical") {
    const d = input.diameter_m ?? 0;
    if (!(d > 0))
      throw new Error("A cylindrical tank needs its internal diameter.");
    volumeM3 = (Math.PI / 4) * d * d * height;
    geometry = `pi/4 x ${d}^2 x ${height} m = ${round(volumeM3, 3)} m3`;
  } else {
    const l = input.length_m ?? 0;
    const w = input.width_m ?? 0;
    if (!(l > 0) || !(w > 0))
      throw new Error("A rectangular tank needs its internal length and width.");
    volumeM3 = l * w * height;
    geometry = `${l} x ${w} x ${height} m = ${round(volumeM3, 3)} m3`;
  }

  const persons = input.persons ?? 5;
  if (!(persons > 0)) throw new Error("Occupants must be greater than zero.");
  const lpd = input.litres_per_person_day ?? 120;
  if (!(lpd > 0))
    throw new Error("Litres per person per day must be greater than zero.");
  const days = input.days_storage ?? 2;
  if (!(days > 0)) throw new Error("Days of storage must be greater than zero.");

  const capacityL = volumeM3 * 1000;
  const requiredL = persons * lpd * days;
  const daily = persons * lpd;

  return {
    capacity_l: round(capacityL, 0),
    required_l: round(requiredL, 0),
    surplus_l: round(capacityL - requiredL, 0),
    covers_days: round(capacityL / daily, 2),
    sufficient: capacityL >= requiredL,
    derivation: [
      `Capacity = ${geometry} = ${round(capacityL, 0)} litres`,
      `Requirement = ${persons} people x ${lpd} L/day x ${days} days = ${round(requiredL, 0)} litres`,
      `The tank covers ${round(capacityL / daily, 2)} days at ${round(daily, 0)} litres a day`,
    ],
  };
}

function round(value: number, dp: number): number {
  const factor = 10 ** dp;
  return Math.round(value * factor) / factor;
}
