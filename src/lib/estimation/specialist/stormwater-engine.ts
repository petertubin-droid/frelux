import {
  SpecialistInputError,
  optionalNumber,
  parseList,
  requireInRange,
  requireNonNegative,
  requirePositive,
  round,
  type DesignCheck,
  type SpecialistResult,
  type TakeoffLine,
} from "./types";

/**
 * Surface water drainage and soakaway sizing.
 *
 * Peak runoff uses the rational method, Q = C · i · A, with the design rainfall
 * intensity entered by the user from local intensity, duration and frequency
 * data: rainfall differs too much between places for any global default. The
 * carrier pipe is sized full bore with Manning's equation and checked for a
 * self-cleansing velocity. The optional soakaway follows the BRE Digest 365
 * storage balance (inflow less outflow through the sides at half depth) with
 * an infiltration rate the user measured on site, and checks half emptying
 * within 24 hours. Everything here is preliminary: the drainage authority's
 * method and return period govern the final design.
 */

export interface StormwaterSurface {
  label: string;
  areaM2: number;
  runoffCoefficient: number;
}

export interface StormwaterInput {
  surfaces: StormwaterSurface[];
  /** mm/h for the local design storm. Required, no default. */
  rainfallIntensityMmHr: number;
  gradientOneIn: number;
  manningN: number;
  pipeRunM: number;
  availableDiametersMm?: number[];
  catchmentPerGullyM2?: number;
  maxChamberSpacingM?: number;
  trenchWidthM?: number;
  trenchDepthM?: number;
  beddingDepthMm?: number;
  pipeStockLengthM?: number;
  soakaway?: {
    infiltrationRateMs: number;
    stormDurationMin: number;
    /** Rainfall depth for that storm duration from local data, mm. */
    stormRainfallMm: number;
    effectiveDepthM: number;
    /** Void ratio of the fill: about 0.95 for plastic crates, 0.3 for rubble. */
    porosity: number;
  };
}

export const STANDARD_BORES_MM = [
  100, 150, 225, 300, 375, 450, 525, 600, 675, 750, 900, 1050, 1200,
];
const SELF_CLEANSING_MS = 0.75;
const MAX_VELOCITY_MS = 3;

/** Full-bore Manning capacity in m³/s for a diameter in metres. */
export function fullBoreCapacity(
  diameterM: number,
  gradient: number,
  n: number,
): number {
  const area = (Math.PI * diameterM ** 2) / 4;
  const r = diameterM / 4;
  return (area * r ** (2 / 3) * Math.sqrt(gradient)) / n;
}

export interface StormwaterResult extends SpecialistResult {
  designFlowLs: number;
  boreMm: number;
  capacityLs: number;
  soakawaySideM?: number;
}

export function calculateStormwater(input: StormwaterInput): StormwaterResult {
  if (!input.surfaces?.length)
    throw new SpecialistInputError(
      "Add at least one surface that drains to the system.",
    );
  let area = 0;
  let effective = 0;
  input.surfaces.forEach((s, i) => {
    const name = s.label?.trim() || `Surface ${i + 1}`;
    const a = requirePositive(s.areaM2, `${name} area`);
    const c = requireInRange(
      s.runoffCoefficient,
      `${name} runoff coefficient`,
      0,
      1,
    );
    area += a;
    effective += a * c;
  });
  if (
    !Number.isFinite(input.rainfallIntensityMmHr) ||
    input.rainfallIntensityMmHr <= 0
  )
    throw new SpecialistInputError(
      "Enter the design rainfall intensity from your local rainfall data. There is no safe global default.",
    );
  const intensity = input.rainfallIntensityMmHr;
  const gradientOneIn = requirePositive(input.gradientOneIn, "Pipe gradient, 1 in");
  const n = requireInRange(input.manningN, "Manning n", 0.008, 0.03);
  const run = requirePositive(input.pipeRunM, "Pipe run length");
  const bores = parseList(
    input.availableDiametersMm?.join(","),
    STANDARD_BORES_MM,
  );
  const perGully = requirePositive(
    optionalNumber(input.catchmentPerGullyM2, 50),
    "Area per gully",
  );
  const spacing = requirePositive(
    optionalNumber(input.maxChamberSpacingM, 45),
    "Max chamber spacing",
  );
  const trenchW = requirePositive(
    optionalNumber(input.trenchWidthM, 0.6),
    "Trench width",
  );
  const trenchD = requirePositive(
    optionalNumber(input.trenchDepthM, 0.9),
    "Average trench depth",
  );
  const bedMm = requireNonNegative(
    optionalNumber(input.beddingDepthMm, 100),
    "Bed and surround",
  );
  const stock = requirePositive(
    optionalNumber(input.pipeStockLengthM, 6),
    "Pipe stock length",
  );

  const gradient = 1 / gradientOneIn;
  const qM3s = (effective * intensity) / 3_600_000;
  const qLs = qM3s * 1000;

  let bore = bores.find((d) => fullBoreCapacity(d / 1000, gradient, n) >= qM3s);
  const fits = bore !== undefined;
  if (!fits) bore = bores[bores.length - 1];
  const d = bore! / 1000;
  const capacity = fullBoreCapacity(d, gradient, n);
  const velocity = capacity / ((Math.PI * d * d) / 4);

  const checks: DesignCheck[] = [
    {
      label: "Pipe carries the design flow",
      pass: fits,
      detail: `${bore} mm at 1 in ${gradientOneIn} carries ${round(capacity * 1000)} L/s full bore against ${round(qLs)} L/s.`,
    },
    {
      label: "Self-cleansing velocity",
      pass: velocity >= SELF_CLEANSING_MS,
      detail: `Full-bore velocity ${round(velocity)} m/s; ${SELF_CLEANSING_MS} m/s or more keeps silt moving.`,
    },
    {
      label: "Velocity below scour limit",
      pass: velocity <= MAX_VELOCITY_MS,
      detail: `${round(velocity)} m/s against a ${MAX_VELOCITY_MS} m/s ceiling.`,
    },
  ];
  const warnings: string[] = [];
  if (!fits)
    warnings.push(
      `No bore in your list carries ${round(qLs)} L/s at 1 in ${gradientOneIn}. Lay the pipe steeper, split the catchment over two runs, or add a larger bore to the list.`,
    );

  const gullies = Math.ceil(area / perGully);
  const chambers = Math.ceil(run / spacing) + 1;
  const pipeLengths = Math.ceil((run * 1.05) / stock);
  const excavation = run * trenchW * trenchD;
  const bedH = bedMm / 1000;
  const pipeArea = (Math.PI * d * d) / 4;
  const beddingVol = Math.max(
    0,
    run * (trenchW * Math.min(trenchD, bedH * 2 + d) - pipeArea),
  );
  const backfill = Math.max(0, excavation - beddingVol - run * pipeArea);

  const lines: TakeoffLine[] = [
    {
      key: "pipe",
      label: `${bore} mm drainage pipe`,
      quantity: round(run, 2),
      unit: "m",
      category: "Drainage",
      basis: `Run length ${run} m at 1 in ${gradientOneIn}.`,
    },
    {
      key: "pipe-lengths",
      label: `${bore} mm pipe, ${stock} m lengths`,
      quantity: pipeLengths,
      unit: "lengths",
      category: "Drainage",
      basis: `${run} m + 5% for cuts and couplers ÷ ${stock} m, rounded up.`,
    },
    {
      key: "gullies",
      label: "Yard gullies / rainwater shoes",
      quantity: gullies,
      unit: "nr",
      category: "Drainage",
      basis: `${round(area)} m² ÷ ${perGully} m² per gully, rounded up.`,
    },
    {
      key: "chambers",
      label: "Inspection chambers",
      quantity: chambers,
      unit: "nr",
      category: "Drainage",
      basis: `One at each end plus one every ${spacing} m along ${run} m.`,
    },
    {
      key: "excavation",
      label: "Trench excavation",
      quantity: round(excavation, 2),
      unit: "m³",
      category: "Earthworks",
      basis: `${run} m × ${trenchW} m × ${trenchD} m.`,
    },
    {
      key: "bedding",
      label: "Granular bed and surround",
      quantity: round(beddingVol, 2),
      unit: "m³",
      category: "Earthworks",
      basis: `${bedMm} mm under and over a ${bore} mm pipe across the ${trenchW} m trench, less the pipe.`,
    },
    {
      key: "backfill",
      label: "Selected backfill",
      quantity: round(backfill, 2),
      unit: "m³",
      category: "Earthworks",
      basis: "Excavation less bedding and pipe volume.",
    },
  ];

  const summary = [
    { label: "Catchment area", value: round(area), unit: "m²" },
    {
      label: "Effective impermeable area",
      value: round(effective),
      unit: "m²",
    },
    { label: "Design flow", value: round(qLs), unit: "L/s" },
    { label: "Pipe bore", value: bore!, unit: "mm" },
    { label: "Full-bore capacity", value: round(capacity * 1000), unit: "L/s" },
  ];

  let soakawaySideM: number | undefined;
  if (input.soakaway) {
    const s = input.soakaway;
    const f = requirePositive(s.infiltrationRateMs, "Infiltration rate");
    const durMin = requirePositive(s.stormDurationMin, "Storm duration");
    const rainMm = requirePositive(
      s.stormRainfallMm,
      "Rainfall depth for that storm",
    );
    const depth = requirePositive(
      s.effectiveDepthM,
      "Effective depth below inlet",
    );
    const porosity = requireInRange(s.porosity, "Fill porosity", 0.05, 1);
    if (f < 1e-6)
      warnings.push(
        "An infiltration rate below 1 × 10⁻⁶ m/s is usually too slow for a soakaway. Plan an attenuation tank with a controlled outfall instead.",
      );
    const inflow = effective * (rainMm / 1000);
    const durS = durMin * 60;
    let side = 0.5;
    const storageNeeded = (L: number) => inflow - 2 * L * depth * f * durS;
    while (side < 50 && side * side * depth * porosity < storageNeeded(side))
      side = round(side + 0.1, 1);
    soakawaySideM = side;
    const stored = Math.max(0, storageNeeded(side));
    const halfTimeH =
      stored > 0 ? (0.5 * stored) / (2 * side * depth * f) / 3600 : 0;
    const pitVolume = side * side * depth;
    checks.push(
      {
        label: "Soakaway stores the design storm",
        pass: side < 50,
        detail: `${side} m × ${side} m × ${depth} m pit holds ${round(pitVolume * porosity)} m³ against ${round(stored)} m³ to store.`,
      },
      {
        label: "Soakaway half empties within 24 h",
        pass: halfTimeH <= 24,
        detail: `Half the stored water drains in about ${round(halfTimeH, 1)} h at ${f} m/s.`,
      },
    );
    lines.push(
      {
        key: "soakaway-excavation",
        label: "Soakaway excavation",
        quantity: round(pitVolume, 2),
        unit: "m³",
        category: "Earthworks",
        basis: `Square pit ${side} m × ${side} m × ${depth} m effective depth (add cover depth on site).`,
      },
      {
        key: "soakaway-fill",
        label:
          porosity > 0.6
            ? "Soakaway crate volume"
            : "Soakaway clean stone fill",
        quantity: round(pitVolume, 2),
        unit: "m³",
        category: "Drainage",
        basis: `Pit volume at ${porosity} porosity.`,
      },
      {
        key: "soakaway-geotextile",
        label: "Geotextile wrap",
        quantity: round(2 * side * side + 4 * side * depth, 2),
        unit: "m²",
        category: "Drainage",
        basis: "Base, top and four sides of the pit.",
      },
    );
    summary.push({ label: "Soakaway size (square)", value: side, unit: "m" });
  }

  return {
    lines,
    checks,
    warnings,
    assumptions: [
      `Rational method, Q = C·i·A, with the ${intensity} mm/h intensity you entered.`,
      "Full-bore Manning sizing; part-full flow and surcharge are not modelled.",
      "Gully, chamber spacing and trench sizes are planning defaults; local rules override them.",
      ...(input.soakaway
        ? [
            "Soakaway per the BRE 365 storage balance with outflow through the sides at half depth; the base is ignored as it silts up.",
          ]
        : []),
    ],
    summary,
    designFlowLs: round(qLs),
    boreMm: bore!,
    capacityLs: round(capacity * 1000),
    soakawaySideM,
  };
}
