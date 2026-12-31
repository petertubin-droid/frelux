/**
 * The stages of a house build, as a homeowner pays for them, and the reading
 * of a quote line or a site expense into one of them.
 *
 * The first seven are the Build-to-Roof engine's own stages, so a quote or an
 * expense can be set against an estimate stage by stage. The rest are the
 * stages after the roof (finishes, services, external works) and the costs
 * that are not a stage of work at all (fees, transport, contingency).
 *
 * PURE module: no I/O, no money formatting.
 */
import type { ConstructionStage } from "@/types/build-to-roof";

export const ESTIMATE_STAGES = [
  "site_preparation",
  "foundation",
  "ground_floor",
  "walls",
  "structural_frame",
  "suspended_floors",
  "roofing",
] as const satisfies readonly ConstructionStage[];

export const BUILD_STAGES = [
  ...ESTIMATE_STAGES,
  "finishes",
  "services",
  "external_works",
  "fees_and_overheads",
] as const;

export type BuildStage = (typeof BUILD_STAGES)[number];

export const BUILD_STAGE_LABELS: Record<BuildStage, string> = {
  site_preparation: "Site preparation",
  foundation: "Foundation",
  ground_floor: "Ground floor slab",
  walls: "Walls (blockwork)",
  structural_frame: "Columns, beams and lintels",
  suspended_floors: "Upper floors and stairs",
  roofing: "Roofing",
  finishes: "Finishes (plaster, tiles, paint, doors, windows)",
  services: "Plumbing and electrical",
  external_works: "Fence, gate, drainage and paving",
  fees_and_overheads: "Fees, transport and contingency",
};

export const isBuildStage = (value: unknown): value is BuildStage =>
  typeof value === "string" &&
  (BUILD_STAGES as readonly string[]).includes(value);

export const isEstimateStage = (
  value: unknown,
): value is (typeof ESTIMATE_STAGES)[number] =>
  typeof value === "string" &&
  (ESTIMATE_STAGES as readonly string[]).includes(value);

/**
 * Words that place a line in a stage. Order matters: the first stage whose
 * words appear wins, so the more specific stages come first ("roof beam" is
 * roofing, "ring beam" is the frame, "beam" alone is the frame).
 */
const STAGE_WORDS: { stage: BuildStage; words: RegExp }[] = [
  {
    stage: "fees_and_overheads",
    words:
      /\b(supervision|supervisor|project management|management fee|overheads?|profit|contingenc\w*|mobili[sz]ation|demobili[sz]ation|approval|permit|building plan|drawings?|architect\w*|engineer'?s? fee|design fee|consultan\w*|insurance|transport(ation)?|logistics|haulage|security|watchman|vat|tax)\b/i,
  },
  {
    stage: "roofing",
    words:
      /\b(roof\w*|truss\w*|rafters?|purlins?|wall ?plates?|noggin\w*|long ?span|aluminium sheets?|aluminum sheets?|stone[- ]coated|step ?tiles?|fascia|barge ?boards?|gutters?|ridge cap\w*|flashing|zinc|roofing sheets?|valley)\b/i,
  },
  {
    stage: "suspended_floors",
    words:
      /\b(decking|suspended slab|first floor slab|upper floor|floor slab \(?(first|upper)|staircase|stairs?|landing|slab formwork)\b/i,
  },
  {
    stage: "structural_frame",
    words:
      /\b(columns?|beams?|lintels?|ring ?beam|stiffeners?|frame|formwork|shuttering|props?)\b/i,
  },
  {
    stage: "site_preparation",
    words:
      /\b(site clear\w*|clearing|bush|setting out|set ?out|survey\w*|levell?ing|demolition|hoarding|site prep\w*|soil test|topsoil)\b/i,
  },
  {
    stage: "foundation",
    words:
      /\b(foundations?|footings?|excavat\w*|trench\w*|blinding|strip|raft|piles?|piling|substructure|dpc|damp proof course|german floor|sub-?structure)\b/i,
  },
  {
    stage: "ground_floor",
    words:
      /\b(oversite|over-?site|ground floor slab|ground slab|hardcore|laterite|filling|backfill\w*|dpm|damp proof membrane|termite|anti-?termite|compaction|polythene)\b/i,
  },
  {
    stage: "services",
    words:
      /\b(electric\w*|wiring|wires?|cables?|conduits?|sockets?|switch\w*|distribution board|db board|breakers?|light fittings?|plumb\w*|pipes?|pvc pipe|water closet|wc|wash ?hand ?basin|sinks?|showers?|bath\w*|sanitary|heaters?|water tanks?|pumping machine|solar|inverter|earthing)\b/i,
  },
  {
    stage: "external_works",
    words:
      /\b(fenc\w*|gates?|interlock\w*|paving|pavers?|kerbs?|drain\w*|culverts?|landscap\w*|septic|soak ?away|borehole|gatehouse|boys'? quarters?|bq|car ?port|external works?)\b/i,
  },
  {
    stage: "finishes",
    words:
      /\b(plaster\w*|render\w*|screed\w*|paint\w*|emulsion|tiles?|tiling|ceilings?|p\.?o\.?p|pop|doors?|windows?|glazing|glass|burglar ?proof|wardrobes?|kitchen|cabinets?|flooring|marble|granite tiles?|skirting|putty|terrazzo|handrails?|balustrades?)\b/i,
  },
  {
    stage: "walls",
    words:
      /\b(blocks?|blockwork|block ?work|sandcrete|bricks?|brickwork|walls?|mortar|6 ?(inch|in|")|9 ?(inch|in|")|cement blocks?|moulding)\b/i,
  },
];

const WHOLE_BUILD =
  /\b((complete|entire|whole|full)\s+(building|house|bungalow|duplex|project|structure|works?)|(up\s+)?to\s+roof(ing)?(\s+level)?|carcass|shell)\b/i;

/**
 * The stage a line of text belongs to, or null when it is a material used in
 * several stages (cement, sand, granite, iron rods) and the text does not say
 * which.
 */
export function stageOfText(text: string): BuildStage | null {
  // "Complete building to roof level" covers every stage, not the roof.
  if (WHOLE_BUILD.test(text)) return null;
  for (const { stage, words } of STAGE_WORDS) {
    if (words.test(text)) return stage;
  }
  return null;
}

export type CostKind = "material" | "labour" | "plant" | "fees";

const LABOUR_WORDS =
  /\b(labou?r\w*|workmanship|wages?|artisans?|masons?|bricklayers?|carpenters?|iron ?benders?|welders?|plumbers?|electricians?|painters?|tilers?|workers?|hands|daily pay|day work|installation|install\w*|fixing|laying|casting|construction of|erection)\b/i;
const PLANT_WORDS =
  /\b(hire|rental|rent of|mixer|vibrator|excavator|bulldozer|crane|scaffold\w*|generator|pump hire|equipment)\b/i;
const FEE_WORDS =
  /\b(supervision|management|overheads?|profit|contingenc\w*|mobili[sz]ation|approval|permit|fees?|insurance|transport(ation)?|logistics|haulage|vat|tax|miscellaneous|misc|sundr\w*)\b/i;

/** What kind of cost a line is: the material itself, the hands, the plant, or a fee. */
export function costKindOfText(text: string): CostKind {
  if (FEE_WORDS.test(text)) return "fees";
  if (PLANT_WORDS.test(text)) return "plant";
  if (LABOUR_WORDS.test(text)) return "labour";
  return "material";
}
