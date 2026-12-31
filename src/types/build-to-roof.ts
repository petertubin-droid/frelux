// =========================================================
// FRELUX Build-to-Roof Construction Cost Estimator
// Types, Phase 30
//
// Covers: site/foundation → ground floor → walls → structural frame → roof
// Stops at "ready for finishing", no plastering, painting, tiling, doors, etc.
// =========================================================

import type { OpeningGroup } from "@/lib/estimation/openings";

// ── Enums / Union types ──

export type StructuralTypologyType =
  | "rc_frame_block_infill"
  | "north_american_timber"
  | "light_gauge_steel"
  | "european_cavity_wall";

export interface SuspendedFloorsInput {
  /** "rc_slab" forces the RC slab and stair; "exclude" leaves them out. */
  system?: "rc_slab" | "exclude";
  /** Stair clear width, metres; defaults to the market code's minimum. */
  stair_width_m?: number;
  /** Largest slab panel span of the assumed beam grid, metres (default 4.5). */
  max_panel_span_m?: number;
  /** Concrete grade id; defaults to the market standard's default. */
  concrete_grade?: string;
}

export type BuildingType =
  | "bungalow"
  | "duplex"
  | "two_storey"
  | "apartment"
  | "office"
  | "shop"
  | "custom";

export type FoundationType =
  "strip_footing" | "pad_footing" | "raft" | "pile" | "custom";

export type RoofType = "gable" | "hip" | "mono_pitch" | "flat" | "custom";

/**
 * Nigerian block sizes (inch-based, industry standard):
 * - 9-inch: hollow block, best for foundations and storey buildings
 * - 6-inch: hollow or solid, used for internal walls and partitions
 * - 5-inch: solid block only, used for non-load-bearing partitions
 */
export type BlockSize = "9inch" | "6inch" | "5inch" | "custom";

export type RoofingMaterial =
  "long_span_aluminium" | "stone_coated" | "gi_sheet" | "shingle" | "custom";

export type ConfidenceLevel = "high" | "moderate" | "preliminary";

export type ConstructionStage =
  | "site_preparation"
  | "foundation"
  | "ground_floor"
  | "walls"
  | "structural_frame"
  | "suspended_floors"
  | "roofing";

// ── Input types ──

export interface OpeningInput {
  type: "door" | "window";
  width: number; // meters
  height: number; // meters
  count: number;
  label?: string;
}

export interface StructuralMemberInput {
  id: string;
  type:
    | "column"
    | "ground_beam"
    | "suspended_beam"
    | "ring_beam"
    | "lintel"
    | "slab"
    | "other";
  label: string;
  length: number; // meters
  width: number; // meters (or diameter for columns)
  depth: number; // meters (or thickness for slabs)
  quantity: number; // number of identical members
  // Reinforcement (optional, from engineer's schedule)
  bar_diameter_mm?: number;
  bar_count_main?: number; // number of main bars
  bar_count_links?: number; // links/stirrups per meter
  link_diameter_mm?: number;
  bar_length_main?: number; // length per main bar (m), defaults to member length
  cover_mm?: number; // concrete cover
}

export interface IncludedStagesConfig {
  foundation?: boolean;
  walls?: boolean;
  roof?: boolean;
}

export interface BuildToRoofInput {
  // Modular assembly toggles (defaults to all included)
  included_stages?: IncludedStagesConfig;

  // Project info
  project_name: string;
  location: string;
  /**
   * ISO market code (NG, US, GB, ...). Quantity engines and every purchase
   * assumption are resolved from it: bag mass, bar stock length, masonry unit
   * and price provenance. Omitted means NG, and the result says so.
   */
  market_code?: string;
  /** Dedicated structural assembly typology (e.g. north_american_timber, light_gauge_steel, european_cavity_wall). */
  structural_typology?: StructuralTypologyType;
  building_type: BuildingType;
  number_of_floors: number;
  measurement_unit: "m" | "ft";

  // Building dimensions (stored in meters internally; converted from ft if unit is ft)
  building_length: number;
  building_width: number;
  floor_to_floor_height: number; // wall height per floor
  wall_thickness: number; // meters (e.g. 0.225 for 9-inch)

  // Internal walls
  internal_wall_length: number; // total length of internal partition walls (m)
  internal_wall_thickness: number; // meters
  /**
   * Internal wall face that is counted in `internal_wall_length × height` but
   * never built: a partition lower than the wall height above its own top, and
   * the plain openings cut through internal walls. Area in the measurement
   * unit squared. It reduces the internal wall area only; the run, and the DPC
   * and footings under it, are unchanged.
   */
  internal_wall_void_area?: number;
  /**
   * Ground-floor area outside the L × W rectangle, such as the floor of a bay
   * or bow window that stands out past the wall line. Area in the measurement
   * unit squared. Added to the floor inside the walls, so the hardcore, sand
   * bed, DPM and ground slab cover it.
   */
  ground_floor_extra_area?: number;
  /**
   * Floor area on the upper floors outside the L × W rectangle (an oriel or a
   * first-floor bay), in the measurement unit squared. Reported in the total
   * floor area only: the engine designs no cantilevered slab for it.
   */
  upper_floor_extra_area?: number;

  // Openings (doors/windows), used for wall deductions only
  openings: OpeningInput[];
  /**
   * Opening schedule in the shared canonical shape: millimetres, one group per
   * size, with internal doors separate from entrance/security doors. When
   * present this is authoritative and `openings` is ignored.
   */
  openingGroups?: OpeningGroup[];

  // Foundation
  foundation_type: FoundationType;
  foundation_depth: number; // trench depth (m), used for excavation
  foundation_width: number; // trench/pad width (m)
  footing_thickness: number; // concrete footing thickness (m), configurable, NOT hardcoded
  blinding_thickness: number; // blinding concrete thickness (m)
  hardcore_thickness: number; // hardcore fill thickness (m)
  dpc_length: number; // DPC roll length needed (m), 0 if none
  /**
   * Height of the DPC above finished ground (m). Foundation blockwork runs from
   * the top of the footing to the DPC, so its courses follow the trench depth
   * and this height. Defaults to 0.15 m.
   */
  dpc_height_above_ground_m?: number;
  /**
   * Fill the cores of hollow foundation blocks below DPC with concrete, the
   * usual practice for hollow block below ground. Defaults to true.
   */
  fill_foundation_block_cores?: boolean;

  // Block specification
  block_size: BlockSize;
  block_length: number; // inches (18" standard)
  block_height: number; // inches (9" standard)
  block_width: number; // inches (thickness: 9", 6", or 5")

  // Concrete mix (cement:sand:aggregate by volume)
  concrete_mix_cement: number; // parts
  concrete_mix_sand: number;
  concrete_mix_granite: number;

  /**
   * Blinding is a lean mix (1:3:6 by default); footings and the frame use the
   * concrete mix above.
   */
  blinding_mix_cement?: number;
  blinding_mix_sand?: number;
  blinding_mix_granite?: number;

  /**
   * Mix for the frame (columns, beams, lintels, ring beam), often richer than
   * the footings, e.g. 1:1.5:3. Left out, the frame uses the concrete mix.
   */
  frame_mix_cement?: number;
  frame_mix_sand?: number;
  frame_mix_granite?: number;

  /**
   * Cement bag size in kg for this market. Overrides the market default, and
   * is required in a market whose bag size the tool does not know.
   */
  cement_bag_kg?: number;

  // Mortar mix (cement:sand by volume)
  mortar_mix_cement: number;
  mortar_mix_sand: number;

  // Roof
  roof_type: RoofType;
  roof_pitch_degrees: number;
  roof_overhang: number; // meters
  roofing_material: RoofingMaterial;
  /**
   * Parapet height above the roof deck for a flat roof (m). Defaults to 0.6 m;
   * set 0 for a flat roof with no parapet.
   */
  parapet_height_m?: number;
  /**
   * The roof as measured from a drawn, generated roof (Plan Studio). When it
   * is given the roofing stage and the walls above the eaves are priced from
   * these quantities instead of the length x width rectangle, so an L, T or
   * U plan pays for the roof it really has.
   */
  roof_measured?: MeasuredRoof;

  // Structural members (optional, from engineer's schedule)
  structural_members: StructuralMemberInput[];
  /**
   * Suspended floors and stairs for a building of more than one storey.
   * Omitted, an RC-frame building gets a designed RC slab and dog-leg stair
   * per upper floor; a timber, steel or cavity-wall typology gets a note that
   * its upper floors follow that typology instead.
   */
  suspended_floors?: SuspendedFloorsInput;
  has_engineer_schedule: boolean;

  // Wastage percentages
  wastage: WastageConfig;

  // Prices (Naira)
  prices: PriceConfig;

  // Labour rates
  labour: LabourConfig;

  // Drawing analysis
  drawing_analysis?: DrawingAnalysis;

  // Sand filling (under ground floor slab)
  sand_filling_thickness?: number; // meters, default 0.05 (50mm)
  /**
   * Ground floor slab thickness in metres. Optional; 0.10 is used when it is
   * not supplied. Kept as an input because slab thickness is a design decision
   * (100 mm ground-bearing, 150 mm suspended), not a constant the tool may
   * assert.
   */
  slab_thickness_m?: number;
  /**
   * Internal blockwork walls get their own excavation, blinding, footing
   * concrete and blockwork to DPC, as they do on site. Set false only when the
   * internal walls are known to sit on the ground slab.
   */
  include_internal_footings?: boolean; // default true

  /**
   * Weeks the props stand under the slab and stair. A suspended floor is struck
   * after about 7 days but props usually stay longer for the floor above, so 4
   * weeks is the default; it is an input because it is a programme decision.
   */
  props_hire_weeks?: number;
  /**
   * Times the formwork is used before it is scrapped. Plywood and timber
   * formwork is struck and re-used, so material is bought for area / uses.
   * Defaults to 3.
   */
  formwork_reuses?: number;

  // Contingency
  contingency_percent: number; // e.g. 5 means 5%
}

export interface WastageConfig {
  blocks: number; // %
  cement: number; // %
  sand: number; // %
  granite: number; // %
  reinforcement: number; // %
  timber: number; // %
  roofing_sheets: number; // %
  hardcore: number; // %
  /**
   * Placing and spillage allowance on measured concrete VOLUME. Separate from
   * the cement allowance because a cubic metre of concrete and a bag of cement
   * are wasted for different reasons.
   */
  concrete: number; // %
  /** Fascia and barge board offcuts. Defaults to 5% when omitted. */
  fascia?: number; // %
  /** Formwork offcuts and damage. Defaults to 10% when omitted. */
  formwork?: number; // %
}

/** Unit prices in the selected market's currency (₦ only for Nigeria). */
export interface PriceConfig {
  cement_per_bag: number; // per 50kg bag
  block_per_piece: number; // per block
  /**
   * Price of the thinner partition block used for internal walls. When it is
   * missing the external block price is used and the estimate says so.
   */
  internal_block_per_piece?: number;
  sand_per_m3: number; // per cubic meter
  sand_per_trip: number; // per 5-tonne trip (3.13 m³ at 1,600 kg/m³)
  granite_per_m3: number; // per cubic meter
  granite_per_trip: number; // per 5-tonne trip (3.13 m³ basis)
  hardcore_per_m3: number; // per cubic meter (hardcore stone/laterite)
  reinforcement_per_tonne: number; // per tonne (bulk fallback)
  // Per-diameter rebar prices (Nigerian market sells by diameter × length)
  rebar_12mm_per_length: number; // per 12m length of 12mm bar
  rebar_16mm_per_length: number; // per 12m length of 16mm bar
  rebar_20mm_per_length: number; // per 12m length of 20mm bar
  rebar_25mm_per_length: number; // per 12m length of 25mm bar
  binding_wire_per_kg: number; // per kg
  timber_per_m: number; // per linear meter (2x4 equivalent)
  /** 2x6 timber for tie beams and ceiling joists, per linear metre. */
  timber_2x6_per_m?: number;
  /** Eaves gutter per linear metre. Measured always; priced when given. */
  gutter_per_meter?: number;
  /** Verge, barge and edge flashing per metre. Falls back to the ridge price. */
  flashing_per_meter?: number;
  /** Valley gutter per metre. Falls back to the flashing, then the ridge price. */
  valley_gutter_per_meter?: number;
  /** Ceiling insulation per m². Measured always; priced when given. */
  insulation_per_m2?: number;
  roofing_sheet_per_piece: number; // per sheet
  /**
   * Long-span roofing per m² of sheet cover. Long span is cut to the slope, so
   * a "piece" is a different size on every roof; when this is given it prices
   * long span by area instead of by piece.
   */
  roofing_sheet_per_m2?: number;
  /** Long-span roofing per running metre of 0.9 m cover sheet. Used when no per-m² price is given. */
  roofing_long_span_per_m?: number;
  ridge_cap_per_meter: number; // per linear meter
  roofing_screws_per_piece: number; // per screw
  fascia_per_meter: number; // per linear meter
  dpc_per_meter: number; // per linear meter (DPC roll)
  dpm_per_m2: number; // per m² (DPM membrane, different from DPC roll)
  formwork_per_m2: number; // per m² of formwork (plywood + nails)
  /**
   * Adjustable steel props (acrow props) bought outright, per piece. Nigerian
   * sites buy them and resell after the job, so a purchase price is the honest
   * figure there: new 3 m props list at about ₦24,000 (Jiji Orile, ABSAAD Steel,
   * November 2026; used ones run ₦20,000-20,500).
   */
  props_per_piece?: number;
  /**
   * Where the market hires instead of buying: the weekly hire rate per prop.
   * UK merchant listings run £5.00-7.32 per prop per week ex VAT (SAB Supply
   * £5.00, Speedy from £7.32, 2026). When both this and props_per_piece are
   * given, hire wins, because the quantity line says hire.
   */
  props_hire_per_piece_week?: number;
  price_date: string; // ISO date
  price_source: string; // e.g. "User-supplied" or "Verified"
}

export interface LabourConfig {
  excavation_per_m3: number; // per m³ excavated
  blockwork_per_block: number; // per block laid
  concrete_per_m3: number; // per m³ cast
  reinforcement_per_tonne: number; // per tonne fixed
  formwork_per_m2: number; // per m² erected/removed
  roofing_per_m2: number; // per m² roof area
  blinding_per_m3: number; // per m³
  hardcore_per_m3: number; // per m³ (laying + compacting)
  sand_filling_per_m3: number; // per m³
  compaction_per_m3: number; // per m³ (compaction of hardcore/filling)
  backfilling_per_m3: number; // per m³
  general_labour_per_day: number; // per day
  general_labour_days: number; // estimated days for site prep + clearing + setting out
  // Role-based daily rates (Nigerian construction)
  bricklayer_per_day: number; // per day per bricklayer/mason
  bricklayer_days: number; // estimated bricklayer-days for blockwork
  contractor_fee: number; // lump sum or daily rate × days
  /**
   * daily: fee × days; contract: lump sum; percent: contractor_fee_percent of
   * materials plus measured labour, so the fee scales with the job.
   */
  contractor_fee_type: "daily" | "contract" | "percent"; // payment mode
  contractor_fee_percent?: number; // % when contractor_fee_type is "percent"
  contractor_days: number; // if daily, estimated contractor days
  supervisor_per_day: number; // per day
  supervisor_days: number; // estimated supervisor days
  foreman_per_day: number; // per day
  foreman_days: number; // estimated foreman days
  carpenter_per_day: number; // per day (formwork + roof timber)
  carpenter_days: number; // estimated carpenter days
  concrete_labourer_per_day: number; // per day
  concrete_labourer_days: number; // estimated concrete labourer days
}

export interface DrawingAnalysis {
  file_name: string;
  file_url?: string;
  detected: DrawingDetectedDimensions;
  confirmed: DrawingConfirmedDimensions;
  processed_at: string; // ISO timestamp
  notes: string[];
}

export interface DrawingDetectedDimensions {
  building_length?: number;
  building_width?: number;
  wall_thickness?: number;
  floor_height?: number;
  number_of_floors?: number;
  perimeter?: number;
  floor_area?: number;
  room_count?: number;
  wall_lengths?: { label: string; length: number; thickness: number }[];
  openings?: {
    type: "door" | "window";
    width: number;
    height: number;
    count: number;
  }[];
  roof_type?: string;
  roof_pitch?: number;
  roof_dimensions?: { length: number; width: number };
  foundation_dimensions?: { length: number; width: number; depth: number };
  structural_members?: { type: string; dimensions: string }[];
}

export interface DrawingConfirmedDimensions {
  building_length: number | null;
  building_width: number | null;
  wall_thickness: number | null;
  floor_height: number | null;
  number_of_floors: number | null;
  internal_wall_length: number | null;
  openings_confirmed: boolean;
  roof_confirmed: boolean;
  structural_confirmed: boolean;
  user_corrections: string[];
}

// ── Calculation result types ──

export interface QuantityLine {
  label: string;
  formula: string;
  inputs: Record<string, number>;
  base_quantity: number;
  unit: string;
  wastage_percent: number;
  final_quantity: number;
}

export interface MaterialLine {
  label: string;
  unit: string;
  base_quantity: number;
  wastage_percent: number;
  final_quantity: number;
  unit_price: number;
  total_cost: number;
  price_source: string;
  /** Measured volume the quantity stands for, where the line is a bulk load. */
  volume_m3?: number;
  /** Weight of that volume at the sand/granite bulk densities the takeoff uses. */
  weight_tonnes?: number;
  /** Which trips to order: the same sentence every Frelux calculator gives. */
  order_label?: string;
}

export interface LabourLine {
  label: string;
  unit: string;
  quantity: number;
  rate: number;
  total_cost: number;
}

export interface StageResult {
  stage: ConstructionStage;
  stage_label: string;
  quantities: QuantityLine[];
  materials: MaterialLine[];
  labour: LabourLine[];
  materials_total: number;
  labour_total: number;
  stage_total: number;
  reinforcement_breakdown?: ReinforcementBreakdown;
  structural_typology?: StructuralTypologyType;
  typology_assembly?: import("@/lib/estimation/typology-assemblies").TypologyAssemblyResult;
}

export interface ConsolidatedMaterial {
  label: string;
  unit: string;
  total_quantity: number;
  unit_price: number;
  total_cost: number;
  stages: string[];
  /** How the quantity is bought where the market sells by the load, e.g. "1 × 10 t trip". */
  order_label?: string;
}

export interface ReinforcementBreakdownItem {
  diameter_mm: number;
  label: string; // e.g. "12mm Main Bars"
  base_length_m: number; // net length in meters (before wastage)
  total_length_m: number; // total length in meters (incl. wastage)
  standard_lengths: number; // number of the market's stock lengths
  /** The market's rebar stock length the count above is in (m). */
  stock_length_m?: number;
  weight_kg: number; // total weight
  weight_tonnes: number; // total weight in tonnes
  unit_price: number; // price per stock length, in the market currency
  total_cost: number; // standard_lengths × unit_price
  source: "main" | "links"; // main bars or stirrups/links
}

export interface ReinforcementBreakdown {
  items: ReinforcementBreakdownItem[];
  total_weight_tonnes: number;
  total_length_m: number;
  binding_wire_kg: number;
  binding_wire_cost: number;
  total_cost: number;
}

export interface BuildToRoofResult {
  // Summary
  project_name: string;
  location: string;
  building_type: BuildingType;
  number_of_floors: number;
  total_floor_area: number; // m²
  construction_stage: string;
  confidence: ConfidenceLevel;
  confidence_reason: string;

  // Stages
  stages: StageResult[];

  // Consolidated shopping list
  shopping_list: ConsolidatedMaterial[];

  // Reinforcement breakdown (user-friendly, split by bar diameter)
  reinforcement_breakdown?: ReinforcementBreakdown;
  structural_typology?: StructuralTypologyType;
  typology_assembly?: import("@/lib/estimation/typology-assemblies").TypologyAssemblyResult;
  /** Designed suspended slab and stair takeoff, when the run includes them. */
  suspended_floor_takeoff?:
    | import("@/lib/engineering/suspended-floor-stair").SuspendedFloorStairResult
    | null;

  // Totals
  materials_total: number;
  labour_total: number;
  /**
   * Day-rate trades, supervision and the contractor's fee: labour paid on
   * top of the measured stage labour. Included in `labour_total`, listed so
   * the stage table can show the row that makes its labour column add up.
   */
  role_labour?: { role: string; total: number; note: string }[];
  wastage_allowance: number; // extra cost due to wastage
  contingency: number;
  grand_total: number;

  /**
   * The opening schedule the takeoff actually used, by category, after the
   * shared model normalised and clamped it. Rendered as a schedule so a user
   * can see that the toilet window and the living room window are different
   * sizes, and that entrance doors are counted apart from internal doors.
   */
  openings_schedule?: {
    groups: import("@/lib/estimation/openings").NormalisedOpening[];
    totalCount: number;
    totalAreaM2: number;
    revealPerimeterM: number;
    byCategory: import("@/lib/estimation/openings").OpeningTotals["byCategory"];
  };

  // Assumptions
  assumptions: string[];
  limitations: string[];
  missing_info: string[];

  // Price info
  price_date: string;
  price_source: string;
  price_age_days: number; // days since price_date
  price_stale: boolean; // true if older than 30 days
}

/** Roof quantities measured from generated roof geometry. Metres and m². */
export interface MeasuredRoof {
  /** Where the figures come from, for the quantity lines. */
  source: string;
  /** True sloped area of every face. */
  sloped_area_m2: number;
  /** Plan area under the roof, overhang included. */
  plan_area_m2: number;
  /** Floor area inside the wall line, the ceiling under the roof. */
  ceiling_area_m2: number;
  ridge_m: number;
  hip_m: number;
  valley_m: number;
  /**
   * The part of the roof that is a concrete deck, when that is only part of
   * it: a flat main roof with a sheeted lean-to over a lower veranda. Absent,
   * the whole roof is a deck when it has no covering coverage.
   */
  deck_area_m2?: number;
  /** Eaves that shed water: fascia and gutter. */
  gutter_m: number;
  /** Raked verges: barge boards and verge flashing. */
  verge_m: number;
  /** High side of a mono-pitch, closed with flashing. */
  top_edge_m: number;
  /** Masonry above the eaves at the wall line: gables, mono high wall, parapet. */
  wall_above_eaves_m2: number;
  /** Covering pieces ordered (waste included) and what one piece is. */
  covering_pieces: number;
  covering_label: string;
  /** Cover of one piece, m², overlap off; null for a concrete deck. */
  covering_coverage_m2: number | null;
  /** False for a covering the engine's book has no piece price for. */
  covering_priced: boolean;
  /** The market book's price for one piece, when it has one. */
  covering_unit_price?: number;
  rafter_m: number;
  purlin_m: number;
  tie_beam_m: number;
  strut_m: number;
  /** King posts, hip rafters and valley rafters, m (absent on older inputs). */
  king_post_m?: number;
  hip_rafter_m?: number;
  valley_rafter_m?: number;
  ridge_beam_m: number;
  wall_plate_m: number;
  /** Plain-language basis of the timber figures. */
  timber_basis: string;
  /**
   * The section each member is priced in ("50x150"), keyed by the take-off's
   * member key (rafters, purlins, tie-beams, struts, king-posts, hip-rafters,
   * valley-rafters, ridge-beam, wall-plate). Absent on older inputs, which
   * keep the 2 x 4 / 2 x 6 split.
   */
  timber_sections?: Partial<Record<string, string>>;
  /** True when those sections are indicative sizes, not a typical split. */
  timber_sizes_indicative?: boolean;
  /** Lower verandas or porches whose lean-tos are included. */
  porch_names?: string[];
}
