/**
 * Swimming pool shell, finishes and circulation.
 *
 * A rectangular in-ground pool with a floor that slopes evenly from the
 * shallow end to the deep end. The engine measures the water, the dig, the
 * reinforced concrete shell, waterproofing, tiling and coping, then sizes the
 * circulation: pump flow from the turnover time, sand filter area from the
 * filtration rate, and suction and return bores from velocity limits.
 *
 * The turnover time, filtration rate and velocity limits are design choices
 * the local pool standard or the equipment maker fixes, so each one is an
 * input. The shell thickness and steel ratio are preliminary: the structural
 * design of a water-retaining shell belongs to an engineer.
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

export interface PoolInput {
  lengthM: number;
  widthM: number;
  shallowDepthM: number;
  deepDepthM: number;
  /** Height of wall above the water line to the coping. */
  freeboardM?: number;
  wallThicknessMm?: number;
  floorThicknessMm?: number;
  blindingMm?: number;
  /** Working space each side of the shell for the dig. */
  workingSpaceM?: number;
  steelKgPerM3?: number;
  tileWastePercent?: number;
  copingWidthM?: number;
  turnoverHours: number;
  filtrationRateM3PerHrM2: number;
  maxSuctionVelocityMs?: number;
  maxReturnVelocityMs?: number;
  /** Internal bores on sale, mm. */
  pipeBoresMm?: number[];
}

export interface PoolResult extends SpecialistResult {
  volumeM3: number;
  pumpFlowM3h: number;
  filterAreaM2: number;
  suctionBoreMm: number | null;
  returnBoreMm: number | null;
}

export const DEFAULT_POOL_BORES_MM = [40, 50, 65, 80, 100, 125, 150];

function pickBore(flowM3h: number, maxV: number, bores: number[]) {
  const q = flowM3h / 3600;
  for (const d of bores) {
    const v = q / ((Math.PI * (d / 1000) ** 2) / 4);
    if (v <= maxV) return { bore: d, velocity: v };
  }
  return null;
}

// Error messages name each figure as the page labels it, so a visitor can
// find the box: "Freeboard" and "Shallow end depth" matched no field.
export function calculateSwimmingPool(input: PoolInput): PoolResult {
  const L = requireInRange(input.lengthM, "Length", 2, 60);
  const W = requireInRange(input.widthM, "Width", 1.5, 30);
  const ds = requireInRange(
    input.shallowDepthM,
    "Shallow end water depth",
    0.3,
    5,
  );
  const dd = requireInRange(input.deepDepthM, "Deep end water depth", 0.3, 6);
  if (dd < ds)
    throw new SpecialistInputError(
      "The deep end must be at least as deep as the shallow end.",
    );
  const fb = requireNonNegative(
    input.freeboardM ?? 0.15,
    "Wall above the water line",
  );
  const tw =
    requirePositive(input.wallThicknessMm ?? 200, "Wall thickness") / 1000;
  const tf =
    requirePositive(input.floorThicknessMm ?? 200, "Floor thickness") / 1000;
  const tb = requireNonNegative(input.blindingMm ?? 50, "Blinding") / 1000;
  const ws = requireNonNegative(
    input.workingSpaceM ?? 0.6,
    "Working space round the shell",
  );
  const steel = requireNonNegative(input.steelKgPerM3 ?? 110, "Steel ratio");
  const waste =
    requireInRange(input.tileWastePercent ?? 10, "Tile waste", 0, 30) / 100;
  const coping = requireNonNegative(input.copingWidthM ?? 0.3, "Coping width");
  const turnover = requirePositive(input.turnoverHours, "Turnover time");
  const fRate = requirePositive(
    input.filtrationRateM3PerHrM2,
    "Filtration rate",
  );
  const vS = requirePositive(
    input.maxSuctionVelocityMs ?? 1.5,
    "Suction velocity limit",
  );
  const vR = requirePositive(
    input.maxReturnVelocityMs ?? 2.0,
    "Return velocity limit",
  );
  const bores = [
    ...(input.pipeBoresMm?.length ? input.pipeBoresMm : DEFAULT_POOL_BORES_MM),
  ].sort((a, b) => a - b);

  const avgDepth = (ds + dd) / 2;
  const volume = L * W * avgDepth;
  const slopeLen = Math.sqrt(L * L + (dd - ds) ** 2);
  const floorArea = W * slopeLen;
  const sideWall = 2 * L * (avgDepth + fb);
  const endWalls = W * (ds + fb) + W * (dd + fb);
  const wallArea = sideWall + endWalls;
  const waterline = 2 * (L + W);

  const outL = L + 2 * tw;
  const outW = W + 2 * tw;
  const centrePerim = 2 * (L + tw + W + tw);
  const wallConcrete = centrePerim * (avgDepth + fb) * tw;
  const floorConcrete = outW * Math.sqrt(outL * outL + (dd - ds) ** 2) * tf;
  const concrete = wallConcrete + floorConcrete;
  const digL = outL + 2 * ws;
  const digW = outW + 2 * ws;
  // The coping sits at ground level, so the dig takes the full wall height.
  const digDepth = avgDepth + fb + tf + tb;
  const excavation = digL * digW * digDepth;
  const shellVolumeBelow =
    outL * outW * (avgDepth + fb + tf) + digL * digW * tb;
  const backfill = Math.max(0, excavation - shellVolumeBelow);

  const flow = volume / turnover;
  const filterArea = flow / fRate;
  const suction = pickBore(flow, vS, bores);
  const ret = pickBore(flow, vR, bores);

  const checks: DesignCheck[] = [
    {
      label: "Suction pipe velocity",
      pass: suction !== null,
      detail: suction
        ? `${suction.bore} mm bore carries ${round(flow, 1)} m³/h at ${round(suction.velocity, 2)} m/s, within ${vS} m/s.`
        : `No bore in the list keeps ${round(flow, 1)} m³/h under ${vS} m/s. Add a larger bore or split the suction.`,
    },
    {
      label: "Return pipe velocity",
      pass: ret !== null,
      detail: ret
        ? `${ret.bore} mm bore carries ${round(flow, 1)} m³/h at ${round(ret.velocity, 2)} m/s, within ${vR} m/s.`
        : `No bore in the list keeps the return under ${vR} m/s.`,
    },
  ];
  const warnings: string[] = [
    "The shell thickness and steel ratio are planning figures. A water-retaining concrete shell needs an engineer's design for crack control, uplift and soil pressure.",
  ];
  if (dd < 1.8)
    warnings.push(
      `The deep end is ${dd} m. Many pool standards forbid diving below about 1.8 to 2.5 m of water; mark the pool no diving unless your standard allows it.`,
    );
  if ((dd - ds) / L > 1 / 15 && ds < 1.5)
    warnings.push(
      "The floor falls steeper than 1 in 15 in water shallower than 1.5 m. Many standards limit the slope where people stand.",
    );

  const line = (
    key: string,
    label: string,
    quantity: number,
    unit: string,
    category: string,
    basis: string,
  ): TakeoffLine => ({
    key,
    label,
    quantity: round(quantity, 2),
    unit,
    category,
    basis,
  });

  const lines: TakeoffLine[] = [
    line(
      "excavation",
      "Excavation",
      excavation,
      "m³",
      "Earthworks",
      `${round(digL, 2)} × ${round(digW, 2)} m dig with ${ws} m working space, ${round(digDepth, 2)} m average depth`,
    ),
    line(
      "blinding",
      "Blinding concrete",
      digL * digW * tb,
      "m³",
      "Concrete",
      `${round(digL, 2)} × ${round(digW, 2)} m × ${tb * 1000} mm`,
    ),
    line(
      "shell-floor",
      "Shell floor concrete",
      floorConcrete,
      "m³",
      "Concrete",
      `${round(outW, 2)} m × sloped ${round(Math.sqrt(outL * outL + (dd - ds) ** 2), 2)} m × ${tf * 1000} mm`,
    ),
    line(
      "shell-walls",
      "Shell wall concrete",
      wallConcrete,
      "m³",
      "Concrete",
      `${round(centrePerim, 2)} m centreline × ${round(avgDepth + fb, 2)} m average height × ${tw * 1000} mm`,
    ),
    line(
      "rebar",
      "Reinforcement",
      concrete * steel,
      "kg",
      "Reinforcement",
      `${round(concrete, 2)} m³ × ${steel} kg/m³ planning ratio`,
    ),
    line(
      "formwork",
      "Wall formwork",
      wallArea + 2 * (outL + outW) * (avgDepth + fb),
      "m²",
      "Formwork",
      `Inner face ${round(wallArea, 2)} m² plus outer face ${round(2 * (outL + outW) * (avgDepth + fb), 2)} m²; drop the outer face if cast against the ground`,
    ),
    line(
      "waterproofing",
      "Waterproofing (internal)",
      floorArea + wallArea,
      "m²",
      "Finishes",
      `Floor ${round(floorArea, 2)} m² plus walls ${round(wallArea, 2)} m²`,
    ),
    line(
      "tiles",
      "Pool tiles or mosaic",
      (floorArea + wallArea) * (1 + waste),
      "m²",
      "Finishes",
      `${round(floorArea + wallArea, 2)} m² + ${round(waste * 100, 0)}% waste`,
    ),
    line(
      "waterline-tiles",
      "Waterline tile band",
      waterline,
      "m",
      "Finishes",
      `Perimeter 2 × (${L} + ${W}) m`,
    ),
    line(
      "coping",
      "Coping",
      waterline + 4 * coping,
      "m",
      "Finishes",
      `Coping centreline: waterline perimeter plus four ${coping} m coping widths at the corners`,
    ),
    line(
      "backfill",
      "Backfill around shell",
      backfill,
      "m³",
      "Earthworks",
      "Excavation less the shell and blinding",
    ),
    line(
      "water",
      "Water to fill",
      volume,
      "m³",
      "Commissioning",
      `${L} × ${W} m × ${round(avgDepth, 2)} m average depth`,
    ),
    line(
      "pump",
      "Circulation pump",
      1,
      "nr",
      "Pool equipment",
      `${round(flow, 1)} m³/h to turn the pool over in ${turnover} h`,
    ),
    line(
      "filter",
      "Sand filter",
      1,
      "nr",
      "Pool equipment",
      `At least ${round(filterArea, 2)} m² of bed at ${fRate} m³/h per m²`,
    ),
  ];

  return {
    volumeM3: round(volume, 2),
    pumpFlowM3h: round(flow, 2),
    filterAreaM2: round(filterArea, 2),
    suctionBoreMm: suction?.bore ?? null,
    returnBoreMm: ret?.bore ?? null,
    lines,
    checks,
    warnings,
    assumptions: [
      `Floor falls evenly from ${ds} m to ${dd} m of water; walls rise ${fb} m above the water to the coping.`,
      `Shell ${tw * 1000} mm walls and ${tf * 1000} mm floor with ${steel} kg of steel per m³, planning figures only.`,
      `Turnover ${turnover} h and filtration ${fRate} m³/h per m², as entered from your pool standard or filter maker.`,
      `Pipe bores are internal diameters: ${bores.join(", ")} mm.`,
    ],
    summary: [
      { label: "Water volume", value: round(volume, 1), unit: "m³" },
      { label: "Pump flow", value: round(flow, 1), unit: "m³/h" },
      { label: "Filter area", value: round(filterArea, 2), unit: "m²" },
      { label: "Shell concrete", value: round(concrete, 2), unit: "m³" },
      {
        label: "Tiles",
        value: round((floorArea + wallArea) * (1 + waste), 1),
        unit: "m²",
      },
    ],
  };
}
