/**
 * Steel weight from measured dimensions.
 *
 * The reference site offers a plate weight page and a unit converter. Both ask
 * the same question a fabricator asks: what does this piece weigh, so it can be
 * priced, lifted and shipped. One module covers plate, flat bar, round bar,
 * square bar, angle and pipe, and converts between the units a schedule mixes.
 *
 * Density is the standard 7,850 kg/m3 for carbon steel (EN 10025). Stainless is
 * 7,900 to 8,000 and is not assumed here: a caller who needs it passes its own
 * density rather than receiving a figure that is quietly wrong.
 */

export type SteelShape =
  "plate" | "flat_bar" | "round_bar" | "square_bar" | "angle" | "pipe";

export interface SteelInput {
  shape: SteelShape;
  /** Length, mm. */
  length_mm: number;
  /** Width or side, mm. Plate and flat bar width, square side, angle leg. */
  width_mm?: number;
  /** Thickness, mm. Plate, flat bar, angle, pipe wall. */
  thickness_mm?: number;
  /** Diameter, mm. Round bar outside diameter, pipe outside diameter. */
  diameter_mm?: number;
  /** Density, kg/m3. Defaults to carbon steel. */
  density_kg_m3?: number;
}

export interface SteelWeight {
  /** Cross sectional area, mm^2. */
  area_mm2: number;
  /** Volume, m^3. */
  volume_m3: number;
  /** Mass, kg. */
  mass_kg: number;
  /** Mass per metre, kg/m. */
  mass_per_m: number;
  /** The expression the figure came from. */
  expression: string;
}

export const CARBON_STEEL_DENSITY = 7850;

function positive(value: number | undefined, label: string): number {
  if (value === undefined || !Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be a positive number.`);
  }
  return value;
}

/** Cross sectional area in mm^2, with the expression that produced it. */
export function steelArea(input: SteelInput): {
  area: number;
  expression: string;
} {
  const t = input.thickness_mm;
  const w = input.width_mm;
  const d = input.diameter_mm;

  switch (input.shape) {
    case "plate": {
      const width = positive(w, "Width");
      const thick = positive(t, "Thickness");
      return { area: width * thick, expression: `B x t = ${width} x ${thick}` };
    }
    case "flat_bar": {
      const width = positive(w, "Width");
      const thick = positive(t, "Thickness");
      return { area: width * thick, expression: `B x t = ${width} x ${thick}` };
    }
    case "round_bar": {
      const dia = positive(d, "Diameter");
      return {
        area: (Math.PI * dia ** 2) / 4,
        expression: `pi d^2 / 4 = pi x ${dia}^2 / 4`,
      };
    }
    case "square_bar": {
      const side = positive(w, "Side");
      return { area: side * side, expression: `a^2 = ${side}^2` };
    }
    case "angle": {
      const leg = positive(w, "Leg");
      const thick = positive(t, "Thickness");
      // A leg no thicker than itself is not an angle; the formula would still
      // return a positive but meaningless area (50 leg, 60 thick = 2400 mm^2).
      if (thick >= leg) {
        throw new Error("Thickness must be less than the leg length.");
      }
      // Equal angle: two legs less the corner counted twice.
      const area = leg * thick * 2 - thick * thick;
      return {
        area,
        expression: `2 L t - t^2 = 2 x ${leg} x ${thick} - ${thick}^2`,
      };
    }
    case "pipe": {
      const outside = positive(d, "Outside diameter");
      const wall = positive(t, "Wall thickness");
      if (wall * 2 >= outside) {
        throw new Error(
          "Wall thickness must be less than half the outside diameter.",
        );
      }
      const area = (Math.PI * (outside ** 2 - (outside - 2 * wall) ** 2)) / 4;
      return {
        area,
        expression: `pi (D^2 - (D - 2t)^2) / 4 = pi x (${outside}^2 - ${outside - 2 * wall}^2) / 4`,
      };
    }
    default: {
      const never: never = input.shape;
      throw new Error(`Unknown steel shape: ${String(never)}`);
    }
  }
}

export function steelWeight(input: SteelInput): SteelWeight {
  const length = positive(input.length_mm, "Length");
  const density = input.density_kg_m3 ?? CARBON_STEEL_DENSITY;
  if (!Number.isFinite(density) || density <= 0) {
    throw new Error("Density must be a positive number.");
  }
  const { area, expression } = steelArea(input);
  const volume = (area * length) / 1e9; // mm^3 to m^3
  const mass = volume * density;
  const perMetre = (area / 1e6) * density;
  return {
    area_mm2: area,
    volume_m3: volume,
    mass_kg: mass,
    mass_per_m: perMetre,
    expression: `${expression} mm^2 x ${length} mm = ${volume.toFixed(6)} m^3 x ${density} kg/m^3`,
  };
}

/** Unit conversions a steel schedule mixes, exact where a definition exists. */
export const STEEL_CONVERSIONS = {
  /** 1 inch = 25.4 mm exactly. */
  inch_to_mm: 25.4,
  /** 1 pound = 0.45359237 kg exactly. */
  pound_to_kg: 0.45359237,
  /** 1 foot = 0.3048 m exactly. */
  foot_to_m: 0.3048,
} as const;

export function convertLength(
  value: number,
  from: "mm" | "inch" | "foot",
  to: "mm" | "inch" | "foot",
): number {
  if (!Number.isFinite(value)) throw new Error("Value must be a number.");
  const toMm = (v: number) =>
    from === "mm" ? v : from === "inch" ? v * 25.4 : v * 304.8;
  const mm = toMm(value);
  return to === "mm" ? mm : to === "inch" ? mm / 25.4 : mm / 304.8;
}

export function convertMass(
  value: number,
  from: "kg" | "lb",
  to: "kg" | "lb",
): number {
  if (!Number.isFinite(value)) throw new Error("Value must be a number.");
  const kg = from === "kg" ? value : value * STEEL_CONVERSIONS.pound_to_kg;
  return to === "kg" ? kg : kg / STEEL_CONVERSIONS.pound_to_kg;
}
