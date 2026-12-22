// =========================================================
// Construction measurement conversion
//
// Every constant here is an exact legal or defined value, not a rounded
// convenience: an inch is 0.0254 m, a US gallon is 3.785411784 L, an acre is
// 4046.8564224 m². Conversions run in the base unit (metres, square metres,
// litres, kilograms) so a chain of conversions never compounds rounding.
//
// Weight and volume are deliberately NOT interchangeable without a material
// density. "Tonnes to bags" is meaningless until you say which material and
// how heavy one bag is, so those helpers require both and never assume.
// =========================================================

export type LengthUnit =
  | "mm"
  | "cm"
  | "m"
  | "km"
  | "in"
  | "ft"
  | "yd"
  | "mi"
  | "mil"
  | "link"
  | "chain"
  | "rod"
  | "fathom";
export type AreaUnit =
  | "mm2"
  | "cm2"
  | "m2"
  | "km2"
  | "in2"
  | "ft2"
  | "yd2"
  | "acre"
  | "hectare"
  | "mi2"
  | "cent"
  | "guntha"
  | "marla";
export type VolumeUnit =
  | "ml"
  | "l"
  | "m3"
  | "cm3"
  | "in3"
  | "ft3"
  | "yd3"
  | "gal_us"
  | "gal_imp"
  | "barrel_oil";
export type MassUnit =
  | "mg"
  | "g"
  | "kg"
  | "tonne"
  | "quintal"
  | "bag50"
  | "lb"
  | "oz"
  | "stone"
  | "ton_us"
  | "ton_imp";

export const LENGTH_TO_M: Record<LengthUnit, number> = {
  mm: 0.001,
  cm: 0.01,
  m: 1,
  km: 1000,
  in: 0.0254,
  ft: 0.3048,
  yd: 0.9144,
  mi: 1609.344,
  // A mil is a thousandth of an inch, the way coating and sheet thickness is
  // specified. Exact: 0.001 x 0.0254.
  mil: 0.0000254,
  // Surveying chain and link, Gunter's measure: 66 ft and 1/100 of a chain.
  link: 0.201168,
  chain: 20.1168,
  // Rod (perch, pole): 16.5 ft.
  rod: 5.0292,
  fathom: 1.8288,
};

export const AREA_TO_M2: Record<AreaUnit, number> = {
  mm2: 0.000001,
  cm2: 0.0001,
  m2: 1,
  km2: 1000000,
  in2: 0.00064516,
  ft2: 0.09290304,
  yd2: 0.83612736,
  acre: 4046.8564224,
  hectare: 10000,
  mi2: 2589988.110336,
  // Land units still used in South Asia and West Africa, defined against the
  // acre so they never drift: a cent is 1/100 acre, a guntha 1/40, a marla
  // 1/160.
  cent: 40.468564224,
  guntha: 101.17141056,
  marla: 25.29285264,
};

export const VOLUME_TO_L: Record<VolumeUnit, number> = {
  ml: 0.001,
  l: 1,
  m3: 1000,
  cm3: 0.001,
  ft3: 28.316846592,
  // Ready-mix concrete is ordered by the cubic yard in the US, so this unit
  // has to exist rather than be reached by converting to cubic feet by hand.
  yd3: 764.554857984,
  gal_us: 3.785411784,
  gal_imp: 4.54609,
  // Cubic inch, exact: 0.0254^3 in litres.
  in3: 0.016387064,
  // Oil barrel: 42 US gallons, the only barrel with a single definition.
  barrel_oil: 158.987294928,
};

export const MASS_TO_KG: Record<MassUnit, number> = {
  mg: 0.000001,
  g: 0.001,
  kg: 1,
  tonne: 1000,
  // Quintal is 100 kg in both the metric and Indian usage.
  quintal: 100,
  // A cement bag is a 50 kg product, not a unit in general use. It is offered
  // because site quantities are asked for in bags, and it is labelled as such.
  bag50: 50,
  lb: 0.45359237,
  oz: 0.028349523125,
  stone: 6.35029318,
  ton_us: 907.18474,
  ton_imp: 1016.0469088,
};

export const LENGTH_LABELS: Record<LengthUnit, string> = {
  mm: "Millimetres (mm)",
  cm: "Centimetres (cm)",
  m: "Metres (m)",
  km: "Kilometres (km)",
  in: "Inches (in)",
  ft: "Feet (ft)",
  yd: "Yards (yd)",
  mi: "Miles (mi)",
  mil: "Mils (0.001 in)",
  link: "Links (survey)",
  chain: "Chains (66 ft)",
  rod: "Rods (16.5 ft)",
  fathom: "Fathoms",
};

export const AREA_LABELS: Record<AreaUnit, string> = {
  mm2: "Square millimetres (mm²)",
  cm2: "Square centimetres (cm²)",
  m2: "Square metres (m²)",
  ft2: "Square feet (ft²)",
  yd2: "Square yards (yd²)",
  acre: "Acres",
  hectare: "Hectares",
  km2: "Square kilometres (km²)",
  in2: "Square inches (in²)",
  mi2: "Square miles (mi²)",
  cent: "Cents (1/100 acre)",
  guntha: "Gunthas (1/40 acre)",
  marla: "Marlas (1/160 acre)",
};

export const VOLUME_LABELS: Record<VolumeUnit, string> = {
  ml: "Millilitres (ml)",
  l: "Litres (L)",
  m3: "Cubic metres (m³)",
  cm3: "Cubic centimetres (cm³)",
  ft3: "Cubic feet (ft³)",
  yd3: "Cubic yards (yd³)",
  gal_us: "US gallons",
  gal_imp: "Imperial gallons",
  in3: "Cubic inches (in³)",
  barrel_oil: "Oil barrels (42 US gal)",
};

export const MASS_LABELS: Record<MassUnit, string> = {
  g: "Grams (g)",
  kg: "Kilograms (kg)",
  tonne: "Metric tonnes (t)",
  lb: "Pounds (lb)",
  ton_us: "US short tons",
  ton_imp: "Imperial long tons",
  mg: "Milligrams (mg)",
  oz: "Ounces (oz)",
  stone: "Stones (14 lb)",
  quintal: "Quintals (100 kg)",
  bag50: "Cement bags (50 kg)",
};

/**
 * Short symbols for printing a result. The record keys (gal_imp, ton_us,
 * bag50) are identifiers, not something to show a builder next to a number.
 */
export const AREA_SHORT: Record<AreaUnit, string> = {
  mm2: "mm²",
  cm2: "cm²",
  m2: "m²",
  ft2: "ft²",
  yd2: "yd²",
  acre: "acres",
  hectare: "ha",
  km2: "km²",
  in2: "in²",
  mi2: "mi²",
  cent: "cents",
  guntha: "gunthas",
  marla: "marlas",
};

export const VOLUME_SHORT: Record<VolumeUnit, string> = {
  ml: "ml",
  l: "L",
  m3: "m³",
  cm3: "cm³",
  ft3: "ft³",
  yd3: "yd³",
  gal_us: "US gal",
  gal_imp: "imp gal",
  in3: "in³",
  barrel_oil: "bbl",
};

export const MASS_SHORT: Record<MassUnit, string> = {
  g: "g",
  kg: "kg",
  tonne: "t",
  lb: "lb",
  ton_us: "US tons",
  ton_imp: "long tons",
  mg: "mg",
  oz: "oz",
  stone: "st",
  quintal: "quintals",
  bag50: "bags (50 kg)",
};

/**
 * Plain decimal notation, optionally signed, with commas allowed only as
 * thousand separators in groups of three ("1,200.5"), and an optional
 * exponent. Hex ("0x1A") and binary ("0b11") are refused, and so is a decimal
 * comma ("2,5"), which a bare comma strip used to read as 25: ten times out.
 */
const DECIMAL_TEXT =
  /^[+-]?(?:\d{1,3}(?:,\d{3})+|\d*)(?:\.\d*)?(?:e[+-]?\d+)?$/i;

/**
 * Reads typed text as a signed decimal number, or null when it is not one.
 * Spaces around the number are ignored.
 */
export function parseDecimal(input: string): number | null {
  const text = input.trim();
  if (!/\d/.test(text) || !DECIMAL_TEXT.test(text)) return null;
  const value = Number(text.replace(/,/g, ""));
  return Number.isFinite(value) ? value : null;
}

/** True when a comma in the text can only be a decimal comma, as in "2,5". */
export function looksLikeDecimalComma(input: string): boolean {
  return /^[+-]?\d+,\d{1,2}$|^[+-]?\d+,\d{4,}$/.test(input.trim());
}

/**
 * Reads a number the way a site measurement arrives: possibly empty, possibly
 * with a thousand separator or a stray space. Returns null rather than
 * guessing when the value is not a usable non-negative number.
 */
export function parseMeasurement(
  input: string | number | null | undefined,
): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") {
    return Number.isFinite(input) && input >= 0 ? input : null;
  }
  const value = parseDecimal(input);
  if (value === null || value < 0) return null;
  return value;
}

function convertWith<T extends string>(
  value: number,
  from: T,
  to: T,
  table: Record<T, number>,
): number | null {
  if (!Number.isFinite(value) || value < 0) return null;
  const fromFactor = table[from];
  const toFactor = table[to];
  if (!fromFactor || !toFactor) return null;
  // Convert into the base unit, then out again. One division, one
  // multiplication, no repeated rounding through intermediate units.
  return (value * fromFactor) / toFactor;
}

export const convertLength = (
  value: number,
  from: LengthUnit,
  to: LengthUnit,
) => convertWith(value, from, to, LENGTH_TO_M);

export const convertArea = (value: number, from: AreaUnit, to: AreaUnit) =>
  convertWith(value, from, to, AREA_TO_M2);

export const convertVolume = (
  value: number,
  from: VolumeUnit,
  to: VolumeUnit,
) => convertWith(value, from, to, VOLUME_TO_L);

export const convertMass = (value: number, from: MassUnit, to: MassUnit) =>
  convertWith(value, from, to, MASS_TO_KG);

/** Feet and inches as one reading, e.g. 5 ft 6 in, which is how tape measures read on site. */
export function feetInchesToMetres(
  feet: number,
  inches: number,
): number | null {
  if (
    !Number.isFinite(feet) ||
    !Number.isFinite(inches) ||
    feet < 0 ||
    inches < 0
  )
    return null;
  return feet * LENGTH_TO_M.ft + inches * LENGTH_TO_M["in"];
}

export function metresToFeetInches(
  metres: number,
): { feet: number; inches: number } | null {
  if (!Number.isFinite(metres) || metres < 0) return null;
  const totalInches = metres / LENGTH_TO_M["in"];
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches - feet * 12;
  return { feet, inches };
}

// ---------------------------------------------------------------- land

export interface PlotSize {
  id: string;
  label: string;
  width: number;
  depth: number;
  unit: "ft" | "m";
}

/**
 * Nigerian plot sizes are local conventions, not a legal unit, so they are
 * presets with their real dimensions stated. Plot sizes are market conventions,
 * not universal or statutory units; verify the actual surveyed boundaries.
 */
export const PLOT_PRESETS: PlotSize[] = [
  {
    id: "50x100ft",
    label: "50 x 100 ft (464.5 m²)",
    width: 50,
    depth: 100,
    unit: "ft",
  },
  {
    id: "60x120ft",
    label: "60 x 120 ft (669 m²)",
    width: 60,
    depth: 120,
    unit: "ft",
  },
  {
    id: "100x100ft",
    label: "100 x 100 ft (929 m²)",
    width: 100,
    depth: 100,
    unit: "ft",
  },
];

/** Area of a measured plot, in square metres and the other area units. */
export function plotAreaM2(
  width: number,
  depth: number,
  unit: "ft" | "m",
): number | null {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(depth) ||
    width <= 0 ||
    depth <= 0
  )
    return null;
  const factor = unit === "ft" ? LENGTH_TO_M.ft : 1;
  return width * factor * depth * factor;
}

export function plotAreaFromPreset(id: string): number | null {
  const preset = PLOT_PRESETS.find((p) => p.id === id);
  if (!preset) return null;
  return plotAreaM2(preset.width, preset.depth, preset.unit);
}

/** How many plots of a given size fit inside a stated land area. */
export function plotsPerAcre(plotArea: number): number | null {
  if (!Number.isFinite(plotArea) || plotArea <= 0) return null;
  return AREA_TO_M2.acre / plotArea;
}

// ---------------------------------------------------------------- materials

export interface MaterialDensity {
  id: string;
  label: string;
  /** Typical loose or solid bulk density in kg per cubic metre. */
  densityKgM3: number;
  /** Typical bag weight used when the material is sold in bags. */
  bagKg?: number;
  note: string;
}

/**
 * Bulk densities are typical values for loose delivered material, not
 * laboratory constants. A supplier's stock, moisture and compaction move them,
 * which is why the tool states the figure it used and lets it be edited.
 */
export const MATERIAL_DENSITIES: MaterialDensity[] = [
  {
    id: "sharp-sand",
    label: "Sharp sand",
    densityKgM3: 1600,
    bagKg: 50,
    note: "Loose, damp river sand as delivered by tipper.",
  },
  {
    id: "plaster-sand",
    label: "Plaster sand",
    densityKgM3: 1520,
    bagKg: 50,
    note: "Finer, screened sand for rendering.",
  },
  {
    id: "granite",
    label: "Granite (chippings)",
    densityKgM3: 1650,
    bagKg: 50,
    note: "Crushed 3/4 inch aggregate, loose.",
  },
  {
    id: "laterite",
    label: "Laterite / filling",
    densityKgM3: 1800,
    bagKg: 50,
    note: "Compacted red earth fill.",
  },
  {
    id: "cement",
    label: "Cement (loose)",
    densityKgM3: 1440,
    bagKg: 50,
    note: "Bulk cement powder; bags are 50 kg in Nigeria.",
  },
  {
    id: "timber-hardwood",
    label: "Timber, hardwood",
    densityKgM3: 900,
    note: "Solid sawn hardwood, air dried.",
  },
  {
    id: "timber-softwood",
    label: "Timber, softwood",
    densityKgM3: 750,
    note: "Solid sawn softwood, air dried.",
  },
  {
    id: "steel",
    label: "Steel",
    densityKgM3: 7850,
    note: "Solid steel, for reference on sections and plate.",
  },
  {
    id: "ballast",
    label: "Ballast / mixed aggregate",
    densityKgM3: 1750,
    bagKg: 50,
    note: "Sand and gravel mix.",
  },
  {
    id: "water",
    label: "Water",
    densityKgM3: 1000,
    note: "For batching reference.",
  },
];

export function findMaterial(id: string): MaterialDensity | null {
  return MATERIAL_DENSITIES.find((m) => m.id === id) ?? null;
}

/** Mass of a volume of a named material. Density must be supplied. */
export function volumeToMassKg(
  volumeM3: number,
  densityKgM3: number,
): number | null {
  if (
    !Number.isFinite(volumeM3) ||
    !Number.isFinite(densityKgM3) ||
    volumeM3 < 0 ||
    densityKgM3 <= 0
  ) {
    return null;
  }
  return volumeM3 * densityKgM3;
}

/** Volume occupied by a mass of a named material. Density must be supplied. */
export function massToVolumeM3(
  massKg: number,
  densityKgM3: number,
): number | null {
  if (
    !Number.isFinite(massKg) ||
    !Number.isFinite(densityKgM3) ||
    massKg < 0 ||
    densityKgM3 <= 0
  ) {
    return null;
  }
  return massKg / densityKgM3;
}

export interface BagResult {
  /** Bags implied by the mass, before rounding up for purchase. */
  exact: number;
  /** Whole bags you would actually order. */
  toBuy: number;
  bagKg: number;
  leftoverKg: number;
}

/**
 * Bags from a mass. Requires the bag weight: a "bag" is 50 kg of cement, but a
 * bag of sand can be anything, so there is no honest default.
 */
export function bagsFromMass(massKg: number, bagKg: number): BagResult | null {
  if (
    !Number.isFinite(massKg) ||
    !Number.isFinite(bagKg) ||
    massKg < 0 ||
    bagKg <= 0
  )
    return null;
  const exact = massKg / bagKg;
  const toBuy = Math.ceil(exact - 1e-9);
  return {
    exact,
    toBuy,
    bagKg,
    leftoverKg: Math.max(0, toBuy * bagKg - massKg),
  };
}

// ---------------------------------------------------------------- paint

export interface BucketPlan {
  sizeLitres: number;
  count: number;
}

export interface PaintBucketResult {
  /** Cheapest-in-litres combination of standard buckets that covers the need. */
  best: BucketPlan[];
  totalLitres: number;
  leftoverLitres: number;
  /** Each bucket size on its own, for suppliers who only stock one size. */
  perSize: { sizeLitres: number; exact: number; toBuy: number }[];
}

/**
 * FRELUX quotes paint in 20 L buckets only: 24 L → 2 × 20 L, 44 L → 3 × 20 L.
 * Custom sizes may still be passed explicitly for the per-size comparison.
 */
export function paintBuckets(
  litres: number,
  sizes: number[] = [20],
): PaintBucketResult | null {
  if (
    !Number.isFinite(litres) ||
    litres < 0 ||
    sizes.length === 0 ||
    sizes.some((size) => !Number.isFinite(size) || size <= 0)
  ) {
    return null;
  }

  const ordered = [...new Set(sizes)].sort((a, b) => b - a);
  const precision = Math.max(
    decimalPlaces(litres),
    ...ordered.map(decimalPlaces),
  );
  // The integer solver deliberately supports at most microlitre precision.
  // Reject finer inputs rather than silently rounding a user's bucket sizes.
  if (precision > 6) return null;
  const scale = 10 ** precision;
  if (litres * scale > Number.MAX_SAFE_INTEGER) return null;
  const integerSizes = ordered.map((size) => Math.round(size * scale));
  if (integerSizes.some((size) => !Number.isSafeInteger(size) || size <= 0)) {
    return null;
  }
  const divisor = integerSizes.reduce(greatestCommonDivisor);
  const denominations = integerSizes.map((size) => size / divisor);
  const target = Math.ceil((litres * scale) / divisor - 1e-9);
  const largest = denominations[0];

  // Solve the unbounded coin-cover problem by shortest paths over residues
  // modulo the largest bucket. This finds the exact least litres to buy while
  // keeping work independent of the requested quantity (unlike recursive
  // enumeration, which can hang on large orders). Refuse pathological custom
  // bucket systems rather than freezing the page.
  const MAX_RESIDUES = 100_000;
  if (!Number.isSafeInteger(largest) || largest > MAX_RESIDUES) return null;

  const distances = new Float64Array(largest).fill(Number.POSITIVE_INFINITY);
  const bucketCounts = new Float64Array(largest).fill(Number.POSITIVE_INFINITY);
  const previousResidue = new Int32Array(largest).fill(-1);
  const previousSize = new Int32Array(largest).fill(-1);
  distances[0] = 0;
  bucketCounts[0] = 0;

  const heap: { residue: number; distance: number; count: number }[] = [];
  const push = (entry: (typeof heap)[number]) => {
    heap.push(entry);
    let index = heap.length - 1;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (compareHeap(heap[parent], heap[index]) <= 0) break;
      [heap[parent], heap[index]] = [heap[index], heap[parent]];
      index = parent;
    }
  };
  const pop = () => {
    const first = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let index = 0;
      while (true) {
        const left = index * 2 + 1;
        const right = left + 1;
        let smallest = index;
        if (left < heap.length && compareHeap(heap[left], heap[smallest]) < 0)
          smallest = left;
        if (right < heap.length && compareHeap(heap[right], heap[smallest]) < 0)
          smallest = right;
        if (smallest === index) break;
        [heap[index], heap[smallest]] = [heap[smallest], heap[index]];
        index = smallest;
      }
    }
    return first;
  };
  const compareHeap = (
    a: { distance: number; count: number },
    b: { distance: number; count: number },
  ) => a.distance - b.distance || a.count - b.count;

  push({ residue: 0, distance: 0, count: 0 });
  while (heap.length > 0) {
    const current = pop();
    if (
      current.distance !== distances[current.residue] ||
      current.count !== bucketCounts[current.residue]
    ) {
      continue;
    }
    for (let sizeIndex = 1; sizeIndex < denominations.length; sizeIndex += 1) {
      const denomination = denominations[sizeIndex];
      const residue = (current.residue + denomination) % largest;
      const distance = current.distance + denomination;
      const count = current.count + 1;
      if (
        distance < distances[residue] ||
        (distance === distances[residue] && count < bucketCounts[residue])
      ) {
        distances[residue] = distance;
        bucketCounts[residue] = count;
        previousResidue[residue] = current.residue;
        previousSize[residue] = sizeIndex;
        push({ residue, distance, count });
      }
    }
  }

  let bestResidue = -1;
  let bestTotal = Number.POSITIVE_INFINITY;
  let bestCount = Number.POSITIVE_INFINITY;
  for (let residue = 0; residue < largest; residue += 1) {
    const base = distances[residue];
    if (!Number.isFinite(base)) continue;
    const total =
      base + Math.max(0, Math.ceil((target - base) / largest)) * largest;
    const count =
      bucketCounts[residue] + Math.max(0, Math.ceil((target - base) / largest));
    if (total < bestTotal || (total === bestTotal && count < bestCount)) {
      bestResidue = residue;
      bestTotal = total;
      bestCount = count;
    }
  }
  if (bestResidue < 0 || !Number.isFinite(bestTotal)) return null;

  const counts = new Array(ordered.length).fill(0) as number[];
  let residue = bestResidue;
  while (residue !== 0) {
    const sizeIndex = previousSize[residue];
    const parent = previousResidue[residue];
    if (sizeIndex < 0 || parent < 0) return null;
    counts[sizeIndex] += 1;
    residue = parent;
  }
  counts[0] += (bestTotal - distances[bestResidue]) / largest;

  const best = ordered
    .map((sizeLitres, index) => ({ sizeLitres, count: counts[index] }))
    .filter((bucket) => bucket.count > 0);
  const totalLitres = (bestTotal * divisor) / scale;
  const perSize = ordered.map((sizeLitres) => {
    const exact = litres / sizeLitres;
    return { sizeLitres, exact, toBuy: Math.ceil(exact - 1e-9) };
  });

  return {
    best,
    totalLitres,
    leftoverLitres: Math.max(0, totalLitres - litres),
    perSize,
  };
}

function decimalPlaces(value: number): number {
  const [mantissa, exponentText] = value.toString().toLowerCase().split("e");
  const fractionDigits = mantissa.split(".")[1]?.length ?? 0;
  const exponent = Number(exponentText ?? 0);
  return Math.max(0, fractionDigits - exponent);
}

function greatestCommonDivisor(a: number, b: number): number {
  let left = Math.abs(a);
  let right = Math.abs(b);
  while (right !== 0) [left, right] = [right, left % right];
  return left;
}

// ---------------------------------------------------------------- roofing

/**
 * Roof area from the plan (footprint) area and pitch. A pitched roof covers
 * more than its footprint by exactly 1 / cos(pitch).
 */
export function roofAreaFromPlan(
  planAreaM2: number,
  pitchDegrees: number,
): number | null {
  if (!Number.isFinite(planAreaM2) || planAreaM2 < 0) return null;
  if (!Number.isFinite(pitchDegrees) || pitchDegrees < 0 || pitchDegrees >= 90)
    return null;
  const radians = (pitchDegrees * Math.PI) / 180;
  return planAreaM2 / Math.cos(radians);
}

/** Pitch in degrees from rise and run measured on site. */
export function roofPitchDegrees(rise: number, run: number): number | null {
  if (!Number.isFinite(rise) || !Number.isFinite(run) || rise < 0 || run <= 0)
    return null;
  return (Math.atan(rise / run) * 180) / Math.PI;
}

// ---------------------------------------------------------------- display

/**
 * Readable output: enough significant digits to be useful, no floating point
 * noise such as 0.30000000000000004, and plain notation for the ranges a site
 * measurement lives in.
 */
export function formatNumber(value: number | null, maxDecimals = 4): string {
  if (value === null || !Number.isFinite(value)) return "n/a";
  if (value === 0) return "0";
  const abs = Math.abs(value);
  if (abs >= 1e12) return value.toExponential(4);
  const rounded = Number(value.toFixed(maxDecimals));
  // A real but small answer, such as 1 mm in km (0.000001), used to round to
  // a flat "0". Keep four significant figures instead; float noise below
  // 1e-9 still reads as 0.
  if (rounded === 0 && abs >= 1e-9)
    return Number(value.toPrecision(4)).toString();
  const text = rounded.toString();
  return text;
}

/** Unit price of paint per litre, useful once a bucket plan is known. */
export function litresPerSqm(
  coverageSqmPerLitre: number,
  coats = 2,
): number | null {
  if (!Number.isFinite(coverageSqmPerLitre) || coverageSqmPerLitre <= 0)
    return null;
  if (!Number.isFinite(coats) || coats <= 0) return null;
  return 1 / (coverageSqmPerLitre * coats);
}

// =========================================================
// Universal conversion
//
// One registry of every unit the tool knows, tagged with the dimension it
// measures, so any unit can be offered against any other. Same-dimension
// conversions are exact. Crossing dimensions is only allowed where the
// arithmetic is honest: a square has one side, a cube has one side, a slab has
// a depth, and a load has a density. Where a missing dimension is required the
// result says which one instead of inventing an answer.
// =========================================================

export type Dimension = "length" | "area" | "volume" | "mass";

/**
 * Everything the converter can read. The construction four come from a drawing;
 * the rest arrive on a data sheet, a mix design or an equipment plate: concrete
 * strength in MPa or psi, a curing temperature, a pump rate in litres per
 * minute. They convert by exact ratio, so they belong in the same catalogue.
 */
export type UniversalDimension =
  | Dimension
  | "pressure"
  | "force"
  | "energy"
  | "power"
  | "speed"
  | "density"
  | "flow"
  | "angle"
  | "time";

export const DIMENSION_LABELS: Record<Dimension, string> = {
  length: "Length",
  area: "Area",
  volume: "Volume",
  mass: "Weight",
};

export const UNIVERSAL_DIMENSION_LABELS: Record<UniversalDimension, string> = {
  ...DIMENSION_LABELS,
  pressure: "Pressure and strength",
  force: "Force and load",
  energy: "Energy",
  power: "Power",
  speed: "Speed",
  density: "Density",
  flow: "Flow rate",
  angle: "Angle",
  time: "Time",
};

export interface UniversalUnit {
  id: string;
  label: string;
  dimension: UniversalDimension;
  /** Factor into the dimension's base unit: m, m², L, kg. */
  factor: number;
}

export const UNIVERSAL_UNITS: UniversalUnit[] = [
  {
    id: "len-mm",
    label: "Millimetres (mm)",
    dimension: "length",
    factor: LENGTH_TO_M.mm,
  },
  {
    id: "len-cm",
    label: "Centimetres (cm)",
    dimension: "length",
    factor: LENGTH_TO_M.cm,
  },
  {
    id: "len-m",
    label: "Metres (m)",
    dimension: "length",
    factor: LENGTH_TO_M.m,
  },
  {
    id: "len-km",
    label: "Kilometres (km)",
    dimension: "length",
    factor: LENGTH_TO_M.km,
  },
  {
    id: "len-in",
    label: "Inches (in)",
    dimension: "length",
    factor: LENGTH_TO_M.in,
  },
  {
    id: "len-ft",
    label: "Feet (ft)",
    dimension: "length",
    factor: LENGTH_TO_M.ft,
  },
  {
    id: "len-yd",
    label: "Yards (yd)",
    dimension: "length",
    factor: LENGTH_TO_M.yd,
  },
  {
    id: "len-mi",
    label: "Miles (mi)",
    dimension: "length",
    factor: LENGTH_TO_M.mi,
  },

  {
    id: "area-mm2",
    label: "Square millimetres (mm²)",
    dimension: "area",
    factor: AREA_TO_M2.mm2,
  },
  {
    id: "area-cm2",
    label: "Square centimetres (cm²)",
    dimension: "area",
    factor: AREA_TO_M2.cm2,
  },
  {
    id: "area-m2",
    label: "Square metres (m²)",
    dimension: "area",
    factor: AREA_TO_M2.m2,
  },
  {
    id: "area-ft2",
    label: "Square feet (ft²)",
    dimension: "area",
    factor: AREA_TO_M2.ft2,
  },
  {
    id: "area-yd2",
    label: "Square yards (yd²)",
    dimension: "area",
    factor: AREA_TO_M2.yd2,
  },
  {
    id: "area-acre",
    label: "Acres",
    dimension: "area",
    factor: AREA_TO_M2.acre,
  },
  {
    id: "area-hectare",
    label: "Hectares",
    dimension: "area",
    factor: AREA_TO_M2.hectare,
  },
  {
    id: "area-plot-50x100",
    label: "Plot, 50 x 100 ft",
    dimension: "area",
    factor: 464.5152,
  },
  {
    id: "area-plot-60x120",
    label: "Plot, 60 x 120 ft",
    dimension: "area",
    factor: 668.901888,
  },
  {
    id: "area-plot-100x100",
    label: "Plot, 100 x 100 ft",
    dimension: "area",
    factor: 929.0304,
  },

  {
    id: "vol-ml",
    label: "Millilitres (ml)",
    dimension: "volume",
    factor: VOLUME_TO_L.ml,
  },
  {
    id: "vol-l",
    label: "Litres (L)",
    dimension: "volume",
    factor: VOLUME_TO_L.l,
  },
  {
    id: "vol-m3",
    label: "Cubic metres (m³)",
    dimension: "volume",
    factor: VOLUME_TO_L.m3,
  },
  {
    id: "vol-cm3",
    label: "Cubic centimetres (cm³)",
    dimension: "volume",
    factor: VOLUME_TO_L.cm3,
  },
  {
    id: "vol-ft3",
    label: "Cubic feet (ft³)",
    dimension: "volume",
    factor: VOLUME_TO_L.ft3,
  },
  {
    id: "vol-yd3",
    label: "Cubic yards (yd³)",
    dimension: "volume",
    factor: VOLUME_TO_L.yd3,
  },
  {
    id: "vol-gal-us",
    label: "US gallons",
    dimension: "volume",
    factor: VOLUME_TO_L.gal_us,
  },
  {
    id: "vol-gal-imp",
    label: "Imperial gallons",
    dimension: "volume",
    factor: VOLUME_TO_L.gal_imp,
  },

  { id: "mass-g", label: "Grams (g)", dimension: "mass", factor: MASS_TO_KG.g },
  {
    id: "mass-kg",
    label: "Kilograms (kg)",
    dimension: "mass",
    factor: MASS_TO_KG.kg,
  },
  {
    id: "mass-tonne",
    label: "Metric tonnes (t)",
    dimension: "mass",
    factor: MASS_TO_KG.tonne,
  },
  {
    id: "mass-lb",
    label: "Pounds (lb)",
    dimension: "mass",
    factor: MASS_TO_KG.lb,
  },
  {
    id: "mass-ton-us",
    label: "US short tons",
    dimension: "mass",
    factor: MASS_TO_KG.ton_us,
  },
  {
    id: "mass-ton-imp",
    label: "Imperial long tons",
    dimension: "mass",
    factor: MASS_TO_KG.ton_imp,
  },
  // ---- additional length: sheet, coating and survey measures
  {
    id: "len-mil",
    label: LENGTH_LABELS.mil,
    dimension: "length",
    factor: LENGTH_TO_M.mil,
  },
  {
    id: "len-link",
    label: LENGTH_LABELS.link,
    dimension: "length",
    factor: LENGTH_TO_M.link,
  },
  {
    id: "len-chain",
    label: LENGTH_LABELS.chain,
    dimension: "length",
    factor: LENGTH_TO_M.chain,
  },
  {
    id: "len-rod",
    label: LENGTH_LABELS.rod,
    dimension: "length",
    factor: LENGTH_TO_M.rod,
  },
  {
    id: "len-fathom",
    label: LENGTH_LABELS.fathom,
    dimension: "length",
    factor: LENGTH_TO_M.fathom,
  },

  // ---- additional area: large survey and regional land units
  {
    id: "area-in2",
    label: AREA_LABELS.in2,
    dimension: "area",
    factor: AREA_TO_M2.in2,
  },
  {
    id: "area-km2",
    label: AREA_LABELS.km2,
    dimension: "area",
    factor: AREA_TO_M2.km2,
  },
  {
    id: "area-mi2",
    label: AREA_LABELS.mi2,
    dimension: "area",
    factor: AREA_TO_M2.mi2,
  },
  {
    id: "area-cent",
    label: AREA_LABELS.cent,
    dimension: "area",
    factor: AREA_TO_M2.cent,
  },
  {
    id: "area-guntha",
    label: AREA_LABELS.guntha,
    dimension: "area",
    factor: AREA_TO_M2.guntha,
  },
  {
    id: "area-marla",
    label: AREA_LABELS.marla,
    dimension: "area",
    factor: AREA_TO_M2.marla,
  },

  // ---- additional volume
  {
    id: "vol-in3",
    label: VOLUME_LABELS.in3,
    dimension: "volume",
    factor: VOLUME_TO_L.in3,
  },
  {
    id: "vol-barrel-oil",
    label: VOLUME_LABELS.barrel_oil,
    dimension: "volume",
    factor: VOLUME_TO_L.barrel_oil,
  },

  // ---- additional mass
  {
    id: "mass-mg",
    label: MASS_LABELS.mg,
    dimension: "mass",
    factor: MASS_TO_KG.mg,
  },
  {
    id: "mass-oz",
    label: MASS_LABELS.oz,
    dimension: "mass",
    factor: MASS_TO_KG.oz,
  },
  {
    id: "mass-stone",
    label: MASS_LABELS.stone,
    dimension: "mass",
    factor: MASS_TO_KG.stone,
  },
  {
    id: "mass-quintal",
    label: MASS_LABELS.quintal,
    dimension: "mass",
    factor: MASS_TO_KG.quintal,
  },
  {
    id: "mass-bag50",
    label: MASS_LABELS.bag50,
    dimension: "mass",
    factor: MASS_TO_KG.bag50,
  },
];

// Pressure and strength: the concrete and mortar grades that arrive as MPa,
// psi or bar, plus kgf/cm² which older site documents still use.
const PRESSURE_UNITS: UniversalUnit[] = [
  { id: "press-pa", label: "Pascals (Pa)", dimension: "pressure", factor: 1 },
  {
    id: "press-kpa",
    label: "Kilopascals (kPa)",
    dimension: "pressure",
    factor: 1000,
  },
  {
    id: "press-mpa",
    label: "Megapascals (MPa)",
    dimension: "pressure",
    factor: 1_000_000,
  },
  { id: "press-bar", label: "Bar", dimension: "pressure", factor: 100_000 },
  {
    id: "press-psi",
    label: "Pounds per square inch (psi)",
    dimension: "pressure",
    factor: 6894.757293168,
  },
  {
    id: "press-kgfcm2",
    label: "Kilograms-force per cm² (kgf/cm²)",
    dimension: "pressure",
    factor: 98066.5,
  },
];

const FORCE_UNITS: UniversalUnit[] = [
  { id: "force-n", label: "Newtons (N)", dimension: "force", factor: 1 },
  {
    id: "force-kn",
    label: "Kilonewtons (kN)",
    dimension: "force",
    factor: 1000,
  },
  {
    id: "force-kgf",
    label: "Kilograms-force (kgf)",
    dimension: "force",
    factor: 9.80665,
  },
  {
    id: "force-lbf",
    label: "Pounds-force (lbf)",
    dimension: "force",
    factor: 4.4482216152605,
  },
  {
    id: "force-tonnef",
    label: "Tonnes-force (tf)",
    dimension: "force",
    factor: 9806.65,
  },
];

const ENERGY_UNITS: UniversalUnit[] = [
  { id: "energy-j", label: "Joules (J)", dimension: "energy", factor: 1 },
  {
    id: "energy-kj",
    label: "Kilojoules (kJ)",
    dimension: "energy",
    factor: 1000,
  },
  {
    id: "energy-mj",
    label: "Megajoules (MJ)",
    dimension: "energy",
    factor: 1_000_000,
  },
  {
    id: "energy-kwh",
    label: "Kilowatt hours (kWh)",
    dimension: "energy",
    factor: 3_600_000,
  },
  {
    id: "energy-btu",
    label: "British thermal units (BTU)",
    dimension: "energy",
    factor: 1055.05585262,
  },
  {
    id: "energy-kcal",
    label: "Kilocalories (kcal)",
    dimension: "energy",
    factor: 4184,
  },
];

const POWER_UNITS: UniversalUnit[] = [
  { id: "power-w", label: "Watts (W)", dimension: "power", factor: 1 },
  { id: "power-kw", label: "Kilowatts (kW)", dimension: "power", factor: 1000 },
  {
    id: "power-mw",
    label: "Megawatts (MW)",
    dimension: "power",
    factor: 1_000_000,
  },
  {
    id: "power-hp",
    label: "Horsepower (mechanical hp)",
    dimension: "power",
    factor: 745.6998715822702,
  },
  {
    id: "power-ps",
    label: "Metric horsepower (PS)",
    dimension: "power",
    factor: 735.49875,
  },
];

const SPEED_UNITS: UniversalUnit[] = [
  {
    id: "speed-mps",
    label: "Metres per second (m/s)",
    dimension: "speed",
    factor: 1,
  },
  {
    id: "speed-kmh",
    label: "Kilometres per hour (km/h)",
    dimension: "speed",
    factor: 0.2777777777777778,
  },
  {
    id: "speed-mph",
    label: "Miles per hour (mph)",
    dimension: "speed",
    factor: 0.44704,
  },
  {
    id: "speed-kn",
    label: "Knots (kn)",
    dimension: "speed",
    factor: 0.5144444444444445,
  },
  {
    id: "speed-fps",
    label: "Feet per second (ft/s)",
    dimension: "speed",
    factor: 0.3048,
  },
];

const DENSITY_UNITS: UniversalUnit[] = [
  {
    id: "density-kgm3",
    label: "Kilograms per m³ (kg/m³)",
    dimension: "density",
    factor: 1,
  },
  {
    id: "density-gcm3",
    label: "Grams per cm³ (g/cm³)",
    dimension: "density",
    factor: 1000,
  },
  {
    id: "density-lbft3",
    label: "Pounds per cubic foot (lb/ft³)",
    dimension: "density",
    factor: 16.0184633739601,
  },
  {
    id: "density-lbyd3",
    label: "Pounds per cubic yard (lb/yd³)",
    dimension: "density",
    factor: 0.5932764212577829,
  },
];

const FLOW_UNITS: UniversalUnit[] = [
  {
    id: "flow-ls",
    label: "Litres per second (L/s)",
    dimension: "flow",
    factor: 1,
  },
  {
    id: "flow-lmin",
    label: "Litres per minute (L/min)",
    dimension: "flow",
    factor: 0.016666666666666666,
  },
  {
    id: "flow-m3h",
    label: "Cubic metres per hour (m³/h)",
    dimension: "flow",
    factor: 0.2777777777777778,
  },
  {
    id: "flow-gpm",
    label: "US gallons per minute (gpm)",
    dimension: "flow",
    factor: 0.0630901964,
  },
  {
    id: "flow-gph",
    label: "US gallons per hour (gph)",
    dimension: "flow",
    factor: 0.0010515032733333333,
  },
];

const ANGLE_UNITS: UniversalUnit[] = [
  { id: "angle-deg", label: "Degrees (°)", dimension: "angle", factor: 1 },
  {
    id: "angle-rad",
    label: "Radians (rad)",
    dimension: "angle",
    factor: 57.29577951308232,
  },
  {
    id: "angle-grad",
    label: "Gradians (grad)",
    dimension: "angle",
    factor: 0.9,
  },
];

const TIME_UNITS: UniversalUnit[] = [
  { id: "time-s", label: "Seconds (s)", dimension: "time", factor: 1 },
  { id: "time-min", label: "Minutes (min)", dimension: "time", factor: 60 },
  { id: "time-h", label: "Hours (h)", dimension: "time", factor: 3600 },
  { id: "time-day", label: "Days", dimension: "time", factor: 86400 },
  { id: "time-week", label: "Weeks", dimension: "time", factor: 604800 },
];

UNIVERSAL_UNITS.push(
  ...PRESSURE_UNITS,
  ...FORCE_UNITS,
  ...ENERGY_UNITS,
  ...POWER_UNITS,
  ...SPEED_UNITS,
  ...DENSITY_UNITS,
  ...FLOW_UNITS,
  ...ANGLE_UNITS,
  ...TIME_UNITS,
);

export function findUniversalUnit(id: string): UniversalUnit | null {
  return UNIVERSAL_UNITS.find((unit) => unit.id === id) ?? null;
}

export interface UniversalOptions {
  /** Depth in metres, used when crossing between area and volume. */
  depthM?: number;
  /** Density in kg per cubic metre, used when crossing between volume and weight. */
  densityKgM3?: number;
}

export interface UniversalResult {
  /** Null when the pair cannot be converted with what is known. */
  value: number | null;
  /** Plain sentence explaining how the answer was reached. */
  explanation: string;
  /** Another measurement the user must supply before this pair works. */
  needs?: "depth" | "density";
  error?: string;
}

const NO_VALUE = "Enter a number to convert.";

function successfulConversion(
  value: number,
  explanation: string,
): UniversalResult {
  if (!Number.isFinite(value)) {
    return {
      value: null,
      explanation,
      error: "The result is outside the supported numeric range.",
    };
  }
  return { value, explanation };
}

export function convertUniversal(
  amount: number,
  fromId: string,
  toId: string,
  options: UniversalOptions = {},
): UniversalResult {
  const from = findUniversalUnit(fromId);
  const to = findUniversalUnit(toId);
  if (!from || !to) {
    return {
      value: null,
      explanation: "",
      error: "Choose a unit on both sides.",
    };
  }
  if (!Number.isFinite(amount) || amount < 0) {
    return { value: null, explanation: "" };
  }

  // Same dimension: one ratio, exact constants, no intermediates to drift.
  if (from.dimension === to.dimension) {
    const value = (amount * from.factor) / to.factor;
    return successfulConversion(
      value,
      `1 ${unitShort(from)} = ${formatNumber(from.factor / to.factor, 8)} ${unitShort(to)}`,
    );
  }

  const pair = [from.dimension, to.dimension].sort().join(">");

  // A square and a cube each have a single side, which is enough to cross.
  if (pair === "area>length") {
    if (from.dimension === "length") {
      const sideM = amount * from.factor;
      const value = (sideM * sideM) / to.factor;
      return successfulConversion(
        value,
        "Treated as a square: area = length x length.",
      );
    }
    const areaM2 = amount * from.factor;
    const sideM = Math.sqrt(areaM2);
    const value = sideM / to.factor;
    return successfulConversion(
      value,
      "Treated as a square: length = square root of area.",
    );
  }

  if (pair === "length>volume") {
    if (from.dimension === "length") {
      const sideM = amount * from.factor;
      const value = (sideM * sideM * sideM * 1000) / to.factor;
      return successfulConversion(
        value,
        "Treated as a cube: volume = length x length x length.",
      );
    }
    const volumeL = amount * from.factor;
    const sideM = Math.cbrt(volumeL / 1000);
    const value = sideM / to.factor;
    return successfulConversion(
      value,
      "Treated as a cube: length = cube root of volume.",
    );
  }

  if (pair === "area>volume") {
    const depth = options.depthM;
    if (!Number.isFinite(depth ?? NaN) || (depth ?? 0) <= 0) {
      return {
        value: null,
        explanation:
          "Area becomes volume only once you say how deep the layer is.",
        needs: "depth",
        error: "Add a depth to convert between area and volume.",
      };
    }
    if (from.dimension === "area") {
      const volumeL = amount * from.factor * (depth as number) * 1000;
      return successfulConversion(
        volumeL / to.factor,
        `Volume = area x depth. Depth used: ${formatNumber(depth as number, 3)} m.`,
      );
    }
    const areaM2 = (amount * from.factor) / 1000 / (depth as number);
    return successfulConversion(
      areaM2 / to.factor,
      `Area = volume / depth. Depth used: ${formatNumber(depth as number, 3)} m.`,
    );
  }

  if (
    pair === "mass>volume" ||
    pair === "area>mass" ||
    pair === "length>mass"
  ) {
    if (from.dimension !== "volume" && to.dimension !== "volume") {
      return {
        value: null,
        explanation:
          "Weight needs a volume and a density, and this pair has no volume.",
        needs: "density",
        error:
          "Weight conversions need a volume first. Use the Materials tab for tonnes of sand or granite.",
      };
    }
    const density = options.densityKgM3;
    if (!Number.isFinite(density ?? NaN) || (density ?? 0) <= 0) {
      return {
        value: null,
        explanation:
          "Volume becomes weight only through the density of the material.",
        needs: "density",
        error: "Add a density to convert between volume and weight.",
      };
    }
    if (from.dimension === "volume") {
      const massKg = ((amount * from.factor) / 1000) * (density as number);
      return successfulConversion(
        massKg / to.factor,
        `Weight = volume x density. Density used: ${formatNumber(density as number, 0)} kg/m³.`,
      );
    }
    const volumeL = ((amount * from.factor) / (density as number)) * 1000;
    return successfulConversion(
      volumeL / to.factor,
      `Volume = weight / density. Density used: ${formatNumber(density as number, 0)} kg/m³.`,
    );
  }

  return {
    value: null,
    explanation:
      "These two units measure different things, so they cannot be swapped directly.",
    error:
      "Pick units of the same kind, or add the dimension the conversion needs.",
  };
}

/**
 * Units whose label carries no symbol in brackets, or whose brackets hold a
 * definition ("Chains (66 ft)") rather than a symbol.
 */
const UNIT_SHORT_OVERRIDES: Record<string, string> = {
  "area-acre": "acres",
  "area-hectare": "ha",
  "area-plot-50x100": "plots (50 x 100 ft)",
  "area-plot-60x120": "plots (60 x 120 ft)",
  "area-plot-100x100": "plots (100 x 100 ft)",
  "area-cent": "cents",
  "area-guntha": "gunthas",
  "area-marla": "marlas",
  "vol-gal-us": "US gal",
  "vol-gal-imp": "imp gal",
  "vol-barrel-oil": "bbl",
  "mass-ton-us": "US tons",
  "mass-ton-imp": "long tons",
  "mass-stone": "st",
  "mass-quintal": "quintals",
  "mass-bag50": "bags (50 kg)",
  "len-mil": "mil",
  "len-link": "links",
  "len-chain": "chains",
  "len-rod": "rods",
  "len-fathom": "fathoms",
  "press-bar": "bar",
  "power-hp": "hp",
  "time-day": "days",
  "time-week": "weeks",
};

/**
 * Short symbol for a universal unit, printed next to a number. It used to be
 * the unit id with its prefix cut off, so a result read "1 m2 = 10.76 ft2",
 * "gal imp", "bag50", "kgfcm2", and kilonewtons and knots were both "kn". The
 * symbol is the one already written in the unit's label.
 */
export function unitShort(unit: UniversalUnit): string {
  const override = UNIT_SHORT_OVERRIDES[unit.id];
  if (override) return override;
  const symbol = unit.label.match(/\(([^()]+)\)$/);
  return symbol ? symbol[1] : unit.label;
}

export const EMPTY_CONVERSION_HINT = NO_VALUE;

// ---------------------------------------------------------------- temperature

/**
 * Temperature is the one family that is not a ratio. 20 °C is not twice 10 °C,
 * so a factor would be wrong; each scale is read into Celsius and written back
 * out, and the offsets live here rather than in any page.
 */
export type TemperatureUnit = "c" | "f" | "k" | "r";

export const TEMPERATURE_LABELS: Record<TemperatureUnit, string> = {
  c: "Degrees Celsius (°C)",
  f: "Degrees Fahrenheit (°F)",
  k: "Kelvin (K)",
  r: "Degrees Rankine (°R)",
};

export const TEMPERATURE_SHORT: Record<TemperatureUnit, string> = {
  c: "°C",
  f: "°F",
  k: "K",
  r: "°R",
};

export function toCelsius(value: number, unit: TemperatureUnit): number {
  switch (unit) {
    case "f":
      return ((value - 32) * 5) / 9;
    case "k":
      return value - 273.15;
    case "r":
      return ((value - 491.67) * 5) / 9;
    default:
      return value;
  }
}

export function fromCelsius(celsius: number, unit: TemperatureUnit): number {
  switch (unit) {
    case "f":
      return (celsius * 9) / 5 + 32;
    case "k":
      return celsius + 273.15;
    case "r":
      return ((celsius + 273.15) * 9) / 5;
    default:
      return celsius;
  }
}

/**
 * Converts a temperature on the page two default decimals, which is what a
 * thermometer and a mix specification are both read to.
 */
export function convertTemperature(
  value: number,
  from: TemperatureUnit,
  to: TemperatureUnit,
): number | null {
  if (!Number.isFinite(value)) return null;
  const celsius = toCelsius(value, from);
  const out = fromCelsius(celsius, to);
  if (!Number.isFinite(out)) return null;
  // Absolute zero is the floor of any real reading on any scale.
  if (out < -459.67 || celsius < -273.15) return null;
  return out;
}
