/**
 * Building typology assembly comparison for the dedicated page.
 *
 * Runs the same wall assemblies Build-to-Roof attaches to every estimate
 * (calculateTypologyAssembly) for one footprint and puts them side by side:
 *
 * - RC frame with block infill: the typology engine leaves this baseline empty
 *   (the Build-to-Roof stages measure it), so this module measures it the same
 *   way those stages do: blocks at blocksPerM2 with the joint, bed-and-head
 *   mortar per m², concrete through concreteToMaterials, plus the RC columns,
 *   the lintel band and both-face plaster that make the wall comparable with
 *   the framed systems, which include their linings.
 * - Light timber frame, light-gauge steel and insulated cavity wall: taken from
 *   the typology engine unchanged.
 *
 * Only the walls are compared. The timber assembly also counts its roof
 * (trusses, roof deck, shingles); those lines are kept, labelled as outside the
 * comparison, rather than dropped or added to the other systems.
 */

import {
  blocksPerM2,
  concreteToMaterials,
  mortarToMaterials,
  MORTAR_JOINT_THICKNESS,
} from "@/lib/estimation/build-to-roof-engine";
import {
  calculateTypologyAssembly,
  resolveDefaultTypology,
  type StructuralTypologyType,
  type TypologyAssemblyMaterialItem,
} from "@/lib/estimation/typology-assemblies";
import {
  requireInRange,
  requireNonNegative,
  requirePositive,
  round,
  SpecialistInputError,
  type SpecialistResult,
  type TakeoffLine,
} from "./types";

export const TYPOLOGY_ORDER: StructuralTypologyType[] = [
  "rc_frame_block_infill",
  "north_american_timber",
  "light_gauge_steel",
  "european_cavity_wall",
];

export const TYPOLOGY_SHORT: Record<StructuralTypologyType, string> = {
  rc_frame_block_infill: "RC frame + block infill",
  north_american_timber: "Light timber frame",
  light_gauge_steel: "Light-gauge steel frame",
  european_cavity_wall: "Insulated cavity wall",
};

/** Item ids in the timber assembly that belong to the roof, not the walls. */
const ROOF_ITEM_IDS = new Set(["roof_trusses", "roof_sheathing", "asphalt_shingles"]);

export interface TypologyComparisonInput {
  marketCode: string;
  lengthM: number;
  widthM: number;
  floorToFloorM: number;
  floors: number;
  internalWallM?: number;
  openingsAreaM2?: number;
  openingsCount?: number;
  roofPitchDeg?: number;
  timberStud?: "2x4" | "2x6";
  typologies: StructuralTypologyType[];
}

export interface TypologyColumn {
  typology: StructuralTypologyType;
  name: string;
  standards: string;
  buildUp: string;
  coreThicknessMm: number;
  floorAreaLostM2: number;
  insulatedWall: boolean;
  combustibleFrame: boolean;
  wetTrades: boolean;
  wallLines: TypologyAssemblyMaterialItem[];
  roofLines: TypologyAssemblyMaterialItem[];
  notes: string[];
  limitation: string;
  regionalDefault: boolean;
}

export interface TypologyComparisonResult extends SpecialistResult {
  columns: TypologyColumn[];
  grossWallM2: number;
  netWallM2: number;
  floorAreaM2: number;
  regionalDefault: StructuralTypologyType;
}

// Bar masses, kg per metre (BS 4449 / ASTM A615 nominal).
const Y12_KG_M = 0.888;
const R8_KG_M = 0.395;

interface RcInput {
  length: number;
  width: number;
  height: number;
  floors: number;
  internal: number;
  openingsArea: number;
  openingsCount: number;
}

/** The RC frame + block infill wall, measured like the Build-to-Roof stages. */
export function rcFrameBlockInfillWalls(i: RcInput): TypologyAssemblyMaterialItem[] {
  const perimeter = 2 * (i.length + i.width);
  const col = 0.225; // 225 × 225 mm column and lintel band
  const band = 0.225;
  const maxBay = 3.6;
  // Columns at the four corners and at no more than 3.6 m along each side.
  const perSide = (side: number) => Math.max(0, Math.ceil(side / maxBay) - 1);
  const columnsPerFloor = 4 + 2 * perSide(i.length) + 2 * perSide(i.width);
  const columns = columnsPerFloor * i.floors;
  const columnConcrete = columns * col * col * i.height;
  const bandRun = (perimeter + i.internal) * i.floors;
  const bandConcrete = bandRun * band * band;

  // Block infill: the frame and band displace part of the external wall face.
  const extGross = perimeter * i.height * i.floors;
  const extFrameFace = columns * col * i.height + perimeter * i.floors * band;
  const openings = Math.min(i.openingsArea, extGross * 0.5);
  const extNet = Math.max(0, extGross - extFrameFace - openings);
  const intGross = i.internal * i.height * i.floors;
  const intNet = Math.max(0, intGross - i.internal * i.floors * band);
  const bpm2 = blocksPerM2(18, 9);
  const extBlocks = extNet * bpm2;
  const intBlocks = intNet * bpm2;
  const j = MORTAR_JOINT_THICKNESS;
  const mortarPerM2 = (t: number) =>
    t * j * (1 / (9 * 0.0254 + j) + 1 / (18 * 0.0254 + j));
  const mortar = extNet * mortarPerM2(0.225) + intNet * mortarPerM2(0.15);
  const mortarMats = mortarToMaterials(mortar, 1, 6);

  // Plaster and render: 15 mm on both faces of every wall.
  const plasterArea = 2 * (extGross - openings) + 2 * intGross;
  const plasterVol = plasterArea * 0.015;
  const plasterMats = mortarToMaterials(plasterVol, 1, 4);

  const concrete = columnConcrete + bandConcrete;
  const concreteMats = concreteToMaterials(concrete, 1, 2, 4);

  // Reinforcement: 4 Y12 bars with a 40-diameter lap, R8 links at 200 mm.
  const link = 4 * (col - 2 * 0.025) + 0.15;
  const columnBarM = columns * 4 * (i.height + 40 * 0.012);
  const bandBarM = 4 * bandRun * 1.05;
  const columnLinks = columns * Math.ceil(i.height / 0.2 + 1);
  const bandLinks = Math.ceil(bandRun / 0.2);
  const y12Kg = (columnBarM + bandBarM) * Y12_KG_M;
  const r8Kg = (columnLinks + bandLinks) * link * R8_KG_M;

  const formwork =
    columns * 4 * col * i.height + bandRun * 2 * band;

  const item = (
    id: string,
    category: TypologyAssemblyMaterialItem["category"],
    name: string,
    specification: string,
    base: number,
    waste: number,
    unit: string,
    formula: string,
    whole = false,
  ): TypologyAssemblyMaterialItem => {
    const withWaste = base * (1 + waste / 100);
    return {
      id,
      category,
      name,
      specification,
      base_quantity: round(base, 2),
      wastage_percent: waste,
      final_quantity: whole ? Math.ceil(withWaste) : round(withWaste, 2),
      unit,
      formula,
    };
  };

  return [
    item(
      "rc_columns_concrete",
      "framing",
      "RC frame: columns and lintel band concrete (1:2:4)",
      `${columns} columns 225×225 mm (corners + ≤${maxBay} m bays) and a 225×225 mm band over every wall`,
      concrete,
      5,
      "m³",
      `${columns} × 0.225² × ${i.height} m + ${round(bandRun, 1)} m × 0.225²`,
    ),
    item(
      "rc_cement_concrete",
      "framing",
      "Cement for frame concrete",
      "50 kg bags",
      concreteMats.cement_bags,
      5,
      "bags",
      `${round(concrete, 2)} m³ × 1.54 × 1/7 ÷ (50/1440)`,
      true,
    ),
    item(
      "rc_sand_concrete",
      "framing",
      "Sand for frame concrete",
      "Sharp sand",
      concreteMats.sand_m3,
      10,
      "m³",
      `${round(concrete, 2)} m³ × 1.54 × 2/7`,
    ),
    item(
      "rc_granite",
      "framing",
      "Granite for frame concrete",
      "20 mm coarse aggregate",
      concreteMats.granite_m3,
      10,
      "m³",
      `${round(concrete, 2)} m³ × 1.54 × 4/7`,
    ),
    item(
      "rc_rebar_y12",
      "framing",
      "Main bars Y12 (columns and band)",
      "4 bars per member, 40-diameter laps",
      y12Kg,
      3,
      "kg",
      `(${round(columnBarM, 1)} + ${round(bandBarM, 1)}) m × ${Y12_KG_M} kg/m`,
    ),
    item(
      "rc_rebar_r8",
      "framing",
      "Links R8 at 200 mm",
      `${round(link, 2)} m per link`,
      r8Kg,
      3,
      "kg",
      `${columnLinks + bandLinks} links × ${round(link, 2)} m × ${R8_KG_M} kg/m`,
    ),
    item(
      "rc_formwork",
      "framing",
      "Formwork to columns and band",
      "Four faces of columns, two faces of the band",
      formwork,
      0,
      "m²",
      `${columns} × 4 × 0.225 × ${i.height} + ${round(bandRun, 1)} × 2 × 0.225`,
    ),
    item(
      "rc_ext_blocks",
      "masonry",
      "External infill blocks 9-inch (450×225×225 mm)",
      "Hollow sandcrete or concrete block",
      extBlocks,
      5,
      "pcs",
      `${round(extNet, 1)} m² net (less frame face and openings) × ${round(bpm2, 2)}/m²`,
      true,
    ),
    item(
      "rc_int_blocks",
      "masonry",
      "Internal partition blocks 6-inch (450×225×150 mm)",
      "Hollow sandcrete or concrete block",
      intBlocks,
      5,
      "pcs",
      `${round(intNet, 1)} m² net × ${round(bpm2, 2)}/m²`,
      true,
    ),
    item(
      "rc_mortar_cement",
      "masonry",
      "Cement for block mortar (1:6)",
      "50 kg bags",
      mortarMats.cement_bags,
      5,
      "bags",
      `${round(mortar, 2)} m³ bed and head joints × 1.33 × 1/7 ÷ (50/1440)`,
      true,
    ),
    item(
      "rc_mortar_sand",
      "masonry",
      "Sand for block mortar",
      "Sharp sand",
      mortarMats.sand_m3,
      10,
      "m³",
      `${round(mortar, 2)} m³ × 1.33 × 6/7`,
    ),
    item(
      "rc_plaster_area",
      "lining",
      "Plaster and render, 15 mm both faces",
      "Render outside, plaster inside and to partitions",
      plasterArea,
      0,
      "m²",
      `2 × (${round(extGross, 1)} − ${round(openings, 1)}) + 2 × ${round(intGross, 1)} m²`,
    ),
    item(
      "rc_plaster_cement",
      "lining",
      "Cement for plaster (1:4)",
      "50 kg bags",
      plasterMats.cement_bags,
      5,
      "bags",
      `${round(plasterVol, 2)} m³ × 1.33 × 1/5 ÷ (50/1440)`,
      true,
    ),
    item(
      "rc_plaster_sand",
      "lining",
      "Sand for plaster",
      "Plaster sand",
      plasterMats.sand_m3,
      10,
      "m³",
      `${round(plasterVol, 2)} m³ × 1.33 × 4/5`,
    ),
    item(
      "rc_lintels",
      "lintels_accessories",
      "Openings spanned by the lintel band",
      "No separate lintels: the continuous band bears over every opening",
      i.openingsCount,
      0,
      "openings",
      "From the openings count",
      true,
    ),
  ];
}

const PROFILE: Record<
  StructuralTypologyType,
  {
    buildUp: (stud: "2x4" | "2x6") => string;
    thicknessMm: (stud: "2x4" | "2x6") => number;
    insulated: boolean;
    combustible: boolean;
    wet: boolean;
  }
> = {
  rc_frame_block_infill: {
    buildUp: () => "15 mm render · 225 mm block in an RC frame · 15 mm plaster",
    thicknessMm: () => 255,
    insulated: false,
    combustible: false,
    wet: true,
  },
  north_american_timber: {
    buildUp: (s) =>
      `11 mm OSB + housewrap · ${s === "2x6" ? "140" : "89"} mm studs with batts · 12.7 mm drywall`,
    thicknessMm: (s) => (s === "2x6" ? 164 : 113),
    insulated: true,
    combustible: true,
    wet: false,
  },
  light_gauge_steel: {
    buildUp: () =>
      "12 mm fibre-cement · 89 mm C-studs with mineral wool · 13 mm Type X gypsum",
    thicknessMm: () => 114,
    insulated: true,
    combustible: false,
    wet: false,
  },
  european_cavity_wall: {
    buildUp: () =>
      "102.5 mm facing brick · 100 mm cavity with PIR · 100 mm block · 13 mm plaster",
    thicknessMm: () => 316,
    insulated: true,
    combustible: false,
    wet: true,
  },
};

export function compareTypologies(
  input: TypologyComparisonInput,
): TypologyComparisonResult {
  const length = requirePositive(input.lengthM, "Building length");
  const width = requirePositive(input.widthM, "Building width");
  if (length > 200 || width > 200)
    throw new SpecialistInputError("Building sides must be 200 m or less.");
  const height = requireInRange(input.floorToFloorM, "Floor-to-floor height", 2.4, 6);
  const floors = requireInRange(input.floors, "Number of floors", 1, 6);
  if (!Number.isInteger(floors))
    throw new SpecialistInputError("Number of floors must be a whole number.");
  const perimeter = 2 * (length + width);
  const internal = requireNonNegative(
    input.internalWallM ?? perimeter * 0.5,
    "Internal wall length",
  );
  const grossWall = perimeter * height * floors;
  const openingsArea = requireNonNegative(
    input.openingsAreaM2 ?? grossWall * 0.15,
    "Openings area",
  );
  if (openingsArea > grossWall * 0.5)
    throw new SpecialistInputError(
      "Openings cannot exceed half of the external wall area.",
    );
  const openingsCount = Math.round(
    requireNonNegative(input.openingsCount ?? 0, "Number of openings"),
  );
  const pitch = requireInRange(input.roofPitchDeg ?? 30, "Roof pitch", 0, 60);
  const stud = input.timberStud ?? "2x6";
  const selected = TYPOLOGY_ORDER.filter((t) => input.typologies.includes(t));
  if (selected.length < 2)
    throw new SpecialistInputError("Choose at least two systems to compare.");

  const marketCode = input.marketCode || "NG";
  const regionalDefault = resolveDefaultTypology(marketCode);
  const columns: TypologyColumn[] = [];
  const lines: TakeoffLine[] = [];

  for (const typology of selected) {
    const profile = PROFILE[typology];
    const assembly = calculateTypologyAssembly({
      typology,
      market_code: marketCode,
      building_length_m: length,
      building_width_m: width,
      floor_to_floor_height_m: height,
      number_of_floors: floors,
      internal_wall_length_m: internal,
      openings_area_m2: openingsArea,
      openings_count: openingsCount,
      roof_slope_deg: pitch,
      timber_stud_size: stud,
    });
    const all =
      typology === "rc_frame_block_infill"
        ? rcFrameBlockInfillWalls({
            length,
            width,
            height,
            floors,
            internal,
            openingsArea,
            openingsCount,
          })
        : assembly.materials;
    const wallLines = all.filter((m) => !ROOF_ITEM_IDS.has(m.id));
    const roofLines = all.filter((m) => ROOF_ITEM_IDS.has(m.id));
    const thickness = profile.thicknessMm(stud);
    columns.push({
      typology,
      name: TYPOLOGY_SHORT[typology],
      standards: assembly.applicable_standards,
      buildUp: profile.buildUp(stud),
      coreThicknessMm: thickness,
      // Walls thicken inward from a fixed outside face.
      floorAreaLostM2: round(perimeter * (thickness / 1000) * floors, 2),
      insulatedWall: profile.insulated,
      combustibleFrame: profile.combustible,
      wetTrades: profile.wet,
      wallLines,
      roofLines,
      notes: assembly.governing_notes,
      limitation: assembly.limitations_notice,
      regionalDefault: typology === regionalDefault,
    });
    // Only the wall lines reach the bill. The timber assembly's roof items
    // stay on its column, so a BOQ built from this page never mixes one
    // system's roof into a wall comparison.
    for (const m of wallLines) {
      const extra = m.wastage_percent
        ? m.formula.includes(`${m.wastage_percent}%`)
          ? ""
          : ` + ${m.wastage_percent}% waste`
        : "";
      lines.push({
        key: `${typology}-${m.id}`,
        label: m.name,
        quantity: m.final_quantity,
        unit: m.unit,
        category: TYPOLOGY_SHORT[typology],
        basis: `${m.formula}${extra}. ${m.specification}`,
      });
    }
  }

  const thinnest = [...columns].sort(
    (a, b) => a.coreThicknessMm - b.coreThicknessMm,
  )[0];
  const thickest = [...columns].sort(
    (a, b) => b.coreThicknessMm - a.coreThicknessMm,
  )[0];
  const warnings: string[] = [];
  if (columns.some((c) => c.roofLines.length > 0))
    warnings.push(
      "The light timber frame assembly also counts its roof (trusses, deck and shingles). Those items are named on its column and left out of the bill, so the comparison stays walls only.",
    );
  if (floors > 3 && selected.some((t) => t !== "rc_frame_block_infill"))
    warnings.push(
      "Above three storeys, light timber, light-gauge steel and loadbearing cavity walls usually need engineered design (fire separation, racking and loadbearing checks).",
    );

  return {
    columns,
    grossWallM2: round(grossWall, 2),
    netWallM2: round(grossWall - openingsArea, 2),
    floorAreaM2: round(length * width * floors, 2),
    regionalDefault,
    lines,
    checks: [],
    warnings,
    assumptions: [
      `${round(length)} × ${round(width)} m footprint, ${floors} floor(s) at ${round(height)} m, ${round(internal)} m of internal walls, ${round(openingsArea)} m² of openings.`,
      "Wall assemblies only: foundations, floors, roof covering and finishes beyond the wall linings are outside this comparison.",
      "RC frame baseline: 225×225 mm columns at the corners and at ≤3.6 m bays, a 225×225 mm band over every wall, 4 Y12 + R8 links at 200 mm, 1:2:4 concrete, 9-inch external and 6-inch internal blocks in 1:6 mortar, 15 mm plaster both faces. A structural engineer's frame design replaces this.",
      "Wall thickness is the core build-up without external cladding; floor area lost is the external perimeter × that thickness, per floor.",
      "Quantities, not prices: the BOQ Studio export carries every line so each system can be priced in your market.",
    ],
    summary: [
      { label: "Net external wall area", value: round(grossWall - openingsArea, 2), unit: "m²" },
      { label: "Systems compared", value: columns.length, unit: "" },
      { label: `Thinnest wall: ${thinnest.name}`, value: thinnest.coreThicknessMm, unit: "mm" },
      { label: `Thickest wall: ${thickest.name}`, value: thickest.coreThicknessMm, unit: "mm" },
      {
        label: "Floor area saved, thinnest vs thickest",
        value: round(thickest.floorAreaLostM2 - thinnest.floorAreaLostM2, 2),
        unit: "m²",
      },
    ],
  };
}
