/**
 * Room by room air conditioning cooling load.
 *
 * A simplified heat balance in the spirit of the ASHRAE residential load
 * method, worked at the peak hour:
 *
 * - Conduction through walls, roof and glass: U × A × ΔT, where walls and an
 *   exposed roof add a sol-air allowance for sun on the outside surface.
 * - Solar gain through glass: area × peak irradiance for the orientation ×
 *   solar heat gain coefficient × shading factor.
 * - Outdoor air (infiltration plus ventilation): sensible 1.23 × q × ΔT and
 *   latent 3.01 × q × Δw, q in L/s and Δw in g/kg.
 * - People, lighting and equipment.
 *
 * The design outdoor temperature and moisture come from the user's local
 * climate data; the page never supplies a world default for them. The result is
 * a preliminary size for choosing a split unit, not a duct design.
 */
import {
  type DesignCheck,
  requireInRange,
  requireNonNegative,
  requirePositive,
  round,
  type SpecialistResult,
  SpecialistInputError,
  type TakeoffLine,
} from "./types";

export type GlassOrientation = "west" | "east" | "equator" | "pole" | "none";

/**
 * Peak irradiance on vertical glass, W/m², for a clear sky. "Equator" is the
 * side facing the equator (south in the northern hemisphere, north in the
 * southern). Users can override these from local data.
 */
export const DEFAULT_PEAK_SOLAR: Record<GlassOrientation, number> = {
  west: 500,
  east: 450,
  equator: 350,
  pole: 120,
  none: 0,
};

export interface CoolingRoom {
  label: string;
  floorAreaM2: number;
  ceilingHeightM: number;
  exposedWallLengthM: number;
  windowAreaM2: number;
  windowOrientation: GlassOrientation;
  /** 1 = no shading; 0.5 = overhang or blinds halve the sun. */
  shadingFactor: number;
  roofExposed: boolean;
  occupants: number;
  equipmentW: number;
}

export interface CoolingInput {
  rooms: CoolingRoom[];
  /** Local design outdoor dry bulb, °C. */
  outdoorDesignC: number;
  indoorDesignC?: number;
  /** Local design outdoor moisture content, g/kg dry air. */
  outdoorMoistureGPerKg: number;
  indoorMoistureGPerKg?: number;
  wallU?: number;
  roofU?: number;
  glassU?: number;
  glassShgc?: number;
  wallSolAirK?: number;
  roofSolAirK?: number;
  airChangesPerHour?: number;
  ventilationLsPerPerson?: number;
  lightingWPerM2?: number;
  peopleSensibleW?: number;
  peopleLatentW?: number;
  safetyFactor?: number;
  /** Nominal unit sizes on sale, BTU/h. */
  unitSizesBtu?: number[];
  /** Energy efficiency as a coefficient of performance. */
  cop?: number;
  peakSolar?: Partial<Record<GlassOrientation, number>>;
}

export interface CoolingRoomResult {
  label: string;
  sensibleW: number;
  latentW: number;
  totalW: number;
  btuPerHour: number;
  wPerM2: number;
  unitBtu: number | null;
  /** The same capacity in horsepower, as shops label it. */
  hp: number;
  units: number;
  breakdown: Record<string, number>;
}

export interface CoolingResult extends SpecialistResult {
  rooms: CoolingRoomResult[];
  totalW: number;
  totalBtu: number;
  tons: number;
  electricalKw: number;
}

export const W_TO_BTU = 3.412142;

/**
 * BTU/h in one horsepower of cooling, the way split units are sold in Nigeria
 * and across West Africa: a 9,000 BTU/h split is a "1 HP", a 12,000 BTU/h one
 * is a "1.5 HP". It is a retail convention, not a definition of mechanical
 * horsepower, so every page that prints it also prints the division that made
 * it. A US ton (12,000 BTU/h) is the other convention and is reported too.
 */
export const BTU_PER_HP = 9000;

/**
 * The horsepower a cooling capacity is sold as: the ratio to 9,000 BTU/h in
 * half-horsepower steps, because that is the only step shops stock.
 */
export function horsepowerForBtu(btuPerHour: number): number {
  const hp = btuPerHour / BTU_PER_HP;
  return Math.round(hp * 2) / 2;
}
export const DEFAULT_UNIT_SIZES_BTU = [
  9000, 12000, 18000, 24000, 30000, 36000, 48000, 60000,
];

export function calculateCoolingLoad(input: CoolingInput): CoolingResult {
  if (!input.rooms?.length)
    throw new SpecialistInputError("Add at least one room.");
  const tOut = requireInRange(
    input.outdoorDesignC,
    "Outdoor design temperature",
    15,
    55,
  );
  const tIn = requireInRange(
    input.indoorDesignC ?? 24,
    "Indoor temperature",
    16,
    30,
  );
  const dT = tOut - tIn;
  if (dT <= 0)
    throw new SpecialistInputError(
      "The outdoor design temperature must be above the indoor setpoint for a cooling load.",
    );
  const wOut = requireInRange(
    input.outdoorMoistureGPerKg,
    "Outdoor moisture",
    1,
    35,
  );
  const wIn = requireInRange(
    input.indoorMoistureGPerKg ?? 9.3,
    "Indoor moisture",
    1,
    20,
  );
  const dW = Math.max(0, wOut - wIn);
  const wallU = requirePositive(input.wallU ?? 2.0, "Wall U-value");
  const roofU = requirePositive(input.roofU ?? 1.0, "Roof U-value");
  const glassU = requirePositive(input.glassU ?? 5.8, "Glass U-value");
  const shgc = requireInRange(input.glassShgc ?? 0.7, "Glass SHGC", 0.05, 1);
  const wallSol = requireNonNegative(
    input.wallSolAirK ?? 5,
    "Wall sol-air allowance",
  );
  const roofSol = requireNonNegative(
    input.roofSolAirK ?? 15,
    "Roof sol-air allowance",
  );
  const ach = requireNonNegative(
    input.airChangesPerHour ?? 0.5,
    "Air changes per hour",
  );
  const ventPP = requireNonNegative(
    input.ventilationLsPerPerson ?? 7.5,
    "Ventilation per person",
  );
  const lightW = requireNonNegative(input.lightingWPerM2 ?? 8, "Lighting");
  const pS = requireNonNegative(
    input.peopleSensibleW ?? 75,
    "Sensible heat per person",
  );
  const pL = requireNonNegative(
    input.peopleLatentW ?? 55,
    "Latent heat per person",
  );
  const safety = requireInRange(
    input.safetyFactor ?? 0.1,
    "Safety margin",
    0,
    0.5,
  );
  const cop = requirePositive(input.cop ?? 3.2, "COP");
  const sizes = [
    ...(input.unitSizesBtu?.length
      ? input.unitSizesBtu
      : DEFAULT_UNIT_SIZES_BTU),
  ].sort((a, b) => a - b);
  const solar = { ...DEFAULT_PEAK_SOLAR, ...(input.peakSolar ?? {}) };

  const rooms: CoolingRoomResult[] = [];
  const checks: DesignCheck[] = [];
  const warnings: string[] = [];
  const lines: TakeoffLine[] = [];

  input.rooms.forEach((r, i) => {
    const name = r.label?.trim() || `Room ${i + 1}`;
    const area = requirePositive(r.floorAreaM2, `${name}: floor area`);
    const height = requireInRange(
      r.ceilingHeightM,
      `${name}: ceiling height`,
      2,
      8,
    );
    const wallLen = requireNonNegative(
      r.exposedWallLengthM,
      `${name}: exposed wall length`,
    );
    const glass = requireNonNegative(r.windowAreaM2, `${name}: window area`);
    const shade = requireInRange(
      r.shadingFactor,
      `${name}: shading factor`,
      0,
      1,
    );
    const people = Math.ceil(
      requireNonNegative(r.occupants, `${name}: occupants`),
    );
    const equip = requireNonNegative(r.equipmentW, `${name}: equipment`);
    const grossWall = wallLen * height;
    if (glass > grossWall)
      throw new SpecialistInputError(
        `${name}: the window area is larger than the exposed wall.`,
      );
    const volume = area * height;
    const airLs = (ach * volume * 1000) / 3600 + people * ventPP;
    const b: Record<string, number> = {
      walls: wallU * (grossWall - glass) * (dT + wallSol),
      roof: r.roofExposed ? roofU * area * (dT + roofSol) : 0,
      glassConduction: glassU * glass * dT,
      solar: glass * (solar[r.windowOrientation] ?? 0) * shgc * shade,
      airSensible: 1.23 * airLs * dT,
      people: people * pS,
      lighting: lightW * area,
      equipment: equip,
    };
    const sensible = Object.values(b).reduce((a, x) => a + x, 0);
    const latent = 3.01 * airLs * dW + people * pL;
    b.airLatent = 3.01 * airLs * dW;
    b.peopleLatent = people * pL;
    const total = (sensible + latent) * (1 + safety);
    const btu = total * W_TO_BTU;
    const unit = sizes.find((s) => s >= btu) ?? null;
    const largest = sizes[sizes.length - 1];
    const units = unit ? 1 : Math.ceil(btu / largest);
    const wPerM2 = total / area;
    rooms.push({
      label: name,
      sensibleW: round(sensible),
      latentW: round(latent),
      totalW: round(total, 0),
      btuPerHour: round(btu, 0),
      wPerM2: round(wPerM2, 0),
      unitBtu: unit ?? largest,
      hp: horsepowerForBtu(unit ?? largest),
      units,
      breakdown: Object.fromEntries(
        Object.entries(b).map(([k, v]) => [k, round(v, 0)]),
      ),
    });
    lines.push({
      key: `unit-${i}`,
      label: `${name}: split unit ${(unit ?? largest).toLocaleString("en-US")} BTU/h`,
      quantity: units,
      unit: "nr",
      category: "Air conditioning",
      basis: `${round(total, 0)} W (${round(btu, 0)} BTU/h) with ${round(safety * 100, 0)}% margin, rounded up to the next unit size on sale; ${(unit ?? largest).toLocaleString("en-US")} BTU/h ÷ ${BTU_PER_HP.toLocaleString("en-US")} BTU/h per HP = ${horsepowerForBtu(unit ?? largest)} HP`,
    });
    const shr = sensible / (sensible + latent);
    checks.push({
      label: `${name}: load density`,
      pass: wPerM2 >= 50 && wPerM2 <= 350,
      detail: `${round(wPerM2, 0)} W/m². Most rooms fall between 50 and 350 W/m²; outside that, recheck the inputs.`,
    });
    if (shr < 0.65)
      warnings.push(
        `${name}: the sensible heat ratio is ${round(shr, 2)}. A unit with strong dehumidification or a dedicated outdoor air unit may be needed.`,
      );
    if (!unit)
      warnings.push(
        `${name}: the load exceeds the largest unit size listed, so ${units} units are counted. A ducted or VRF system may suit better.`,
      );
  });

  const totalW = rooms.reduce((a, r) => a + r.totalW, 0);
  const totalBtu = totalW * W_TO_BTU;
  const electricalKw = totalW / 1000 / cop;
  const pipeRuns = rooms.reduce((a, r) => a + r.units, 0);
  lines.push(
    {
      key: "refrigerant-pipe-sets",
      label: "Refrigerant pipe and drain sets",
      quantity: pipeRuns,
      unit: "sets",
      category: "Air conditioning",
      basis:
        "One insulated pipe pair, drain and cable set per indoor unit; lengths depend on the layout",
    },
    {
      key: "electrical-load",
      label: "Electrical input at peak",
      quantity: round(electricalKw, 2),
      unit: "kW",
      category: "Electrical",
      basis: `${round(totalW / 1000, 2)} kW of cooling ÷ COP ${cop}`,
    },
  );
  warnings.push(
    "Design temperature and moisture must come from local climate data for the design condition your code uses. Diversity between rooms is not applied, so the building total is the sum of room peaks.",
  );

  return {
    rooms,
    totalW: round(totalW, 0),
    totalBtu: round(totalBtu, 0),
    tons: round(totalW / 3516.85, 2),
    electricalKw: round(electricalKw, 2),
    lines,
    checks,
    warnings,
    assumptions: [
      `Outdoor ${tOut} °C and ${wOut} g/kg against indoor ${tIn} °C and ${wIn} g/kg.`,
      `U-values: walls ${wallU}, roof ${roofU}, glass ${glassU} W/m²K; glass SHGC ${shgc}.`,
      `Sun on the outside adds ${wallSol} K to walls and ${roofSol} K to an exposed roof.`,
      `Outdoor air: ${ach} air changes an hour plus ${ventPP} L/s per person.`,
      `People ${pS} W sensible and ${pL} W latent each; lighting ${lightW} W/m².`,
      `Peak sun on glass, W/m²: west ${solar.west}, east ${solar.east}, equator facing ${solar.equator}, pole facing ${solar.pole}.`,
    ],
    summary: [
      {
        label: "Total cooling load",
        value: round(totalW / 1000, 2),
        unit: "kW",
      },
      { label: "Total", value: round(totalBtu, 0), unit: "BTU/h" },
      {
        label: "Refrigeration",
        value: round(totalW / 3516.85, 2),
        unit: "tons",
      },
      {
        label: "Electrical input at peak",
        value: round(electricalKw, 2),
        unit: "kW",
      },
    ],
  };
}
