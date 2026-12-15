export type ProjectType = "room" | "house" | "exterior" | "fence";
/**
 * Measurement units accepted by FRELUX calculators.
 * All five length units are selectable on every calculator page;
 * engines normalise to metres internally via unitToMeters().
 */
export type Unit = "meters" | "feet" | "inches" | "centimeters" | "millimeters";
export type SurfaceCondition =
  "screeded" | "smooth" | "textured" | "rough" | "new_plaster";
export type ColorCondition =
  "same_or_light" | "dark_over_light" | "light_over_dark" | "new_unpainted";

// Re-export default opening dimensions from utils so all modules
// share a single source of truth.
export {
  DEFAULT_DOOR_WIDTH_M,
  DEFAULT_DOOR_HEIGHT_M,
  DEFAULT_WINDOW_WIDTH_M,
  DEFAULT_WINDOW_HEIGHT_M,
} from "@/lib/utils";

export interface OpeningDimensions {
  width: number; // meters
  height: number; // meters
}

/**
 * One editable room row in "House / Building" whole-house mode.
 * Dimensions are in the calculator's selected unit; identical rooms
 * stay grouped via quantity so they are edited once.
 */
export interface HouseRoomRow {
  id: string;
  label: string;
  length: number;
  width: number;
  /** Wall height for this room. Falls back to the project wall height. */
  height?: number;
  quantity: number; // identical rooms of this size
  doors: number;
  windows: number;
}

/**
 * One editable surface run in "Exterior" (an outside wall face) or
 * "Fence" (a fence section of partition runs) mode.
 * length x height is ONE painted face; quantity is the number of
 * identical faces/sections.
 */
export interface SurfaceRunRow {
  id: string;
  label: string;
  length: number;
  height: number;
  quantity: number; // identical runs / partitions
  doors: number;
  windows: number;
  /**
   * Faces painted on every run or partition: 1 for one side only, 2 for
   * both sides. When absent it defaults by project type (fence = 2,
   * exterior wall = 1) via `runFaces`, so a fence is never silently quoted
   * on one side only.
   */
  faces?: 1 | 2;
  // ── Fence only. Every length is in the project's entry unit. ──
  /** Width of ONE gate leaf set (the whole gate, post to post). */
  gateWidth?: number;
  /** Height of the gate. */
  gateHeight?: number;
  /** Solid sheet gate, or open bars / grille. */
  gateStyle?: "solid" | "open";
  /** Open gates only: share of the gate outline that is metal, 1 to 100. */
  gateMetalPercent?: number;
  /**
   * "same": the gate is painted with this paint and bought in the quote.
   * "separate": the gate takes a different (metal) paint, so its area is
   * shown but no buckets are bought for it here.
   */
  gatePaint?: "same" | "separate";
  /** The gate opening sits inside the length entered above (deduct the gap). */
  gateInLength?: boolean;
  /** Size of each "other opening" (vent, pedestrian gap) through the fence. */
  openingWidth?: number;
  openingHeight?: number;
  /** Pillars (piers) in the whole section; partitions are measured between them. */
  pillars?: number;
  /** Face width of one square pillar. */
  pillarSize?: number;
  /** Pillar height; blank uses the fence height. */
  pillarHeight?: number;
  /** Fence wall thickness, for pillar returns and the top of the wall. */
  wallThickness?: number;
  /** Paint the top (coping) of the wall and of the pillars too. */
  paintTop?: boolean;
}

/** Painted areas of a fence project, in m², for the result breakdown. */
export interface FenceBreakdown {
  panelArea: number;
  pillarArea: number;
  topArea: number;
  /** Gates painted with this paint and included in the buckets. */
  gateArea: number;
  /** Gates set to a separate metal paint: area only, not in the buckets. */
  separateGateArea: number;
  /** Gate gaps deducted because they sat inside the measured length. */
  gateGapArea: number;
  /** Other openings deducted. */
  openingArea: number;
}

export interface CalculatorInput {
  projectType: ProjectType;
  length: number;
  width: number;
  wallHeight: number;
  doors: number;
  doorDims: OpeningDimensions;
  windows: number;
  windowDims: OpeningDimensions;
  coats: number;
  paintType: string; // paint type id (UUID) or name
  unit: Unit;
  includeCeiling: boolean;
  wasteMargin: number; // percentage 0–100
  surfaceCondition?: SurfaceCondition;
  colorCondition?: ColorCondition;
  includePrimer?: boolean;
  qualityId?: string; // selected estimation_product_quality id
  // ── Multi-unit project extensions (all optional; single-room
  // behaviour is unchanged when absent) ──
  /** Room mode: number of identical rooms of the entered size. */
  roomCount?: number;
  /** House mode: the selected market building preset id. */
  buildingPresetId?: string;
  /** House mode: editable room breakdown rows. */
  houseRooms?: HouseRoomRow[];
  /** Exterior / Fence mode: editable surface run rows. */
  surfaceRuns?: SurfaceRunRow[];
  /**
   * Fence geometry only: faces painted (1 or 2). Defaults to 2, both
   * sides, so a single-fence call can never quietly quote half a fence.
   */
  faces?: 1 | 2;
}

export interface ContainerRecommendation {
  size: number; // liters
  count: number;
}

export interface CalculatorResult {
  projectType: ProjectType;
  unit: Unit;
  wallArea: number; // m² gross
  ceilingArea: number; // m² (0 if not included)
  doorArea: number; // m²
  windowArea: number; // m²
  paintableArea: number; // m² net (walls ± ceiling − openings)
  coats: number;
  paintType: string;
  coverageRate: number; // m² per liter per coat
  paintRequiredLiters: number; // before waste
  wasteMargin: number; // percentage
  adjustedLiters: number; // after waste
  recommendedContainers: ContainerRecommendation[];
  totalRecommendedLiters: number;
  leftoverLiters: number;
  // Primer
  primerLiters: number;
  primerContainers: ContainerRecommendation[];
  primerTotalLiters: number;
  // Surface condition
  baseCoverageRate: number;
  surfaceCondition: SurfaceCondition;
  surfaceConditionFactor: number;
  // Warnings
  heightWarning: string | null;
  colorWarning: string | null;
  primerRecommended: boolean;
  /** Fence projects: what the painted area is made of. */
  fenceBreakdown?: FenceBreakdown;
}

export interface PaintContainerPurchase {
  productId: string | null;
  productName: string;
  containerSize: number; // liters
  count: number;
  unitPrice: number;
  lineTotal: number;
}

export interface CostEstimateInput {
  projectType: ProjectType;
  paintableArea: number;
  paintLiters: number;
  coats: number;
  paintType: string;
  // Paint, actual container purchase
  paintProductId: string | null;
  paintProductName: string;
  paintContainerSize: number; // liters of one container (0 = manual per-liter)
  paintContainerPrice: number; // price of one container (0 when manual)
  paintPricePerLiter: number; // manual override when no product/container
  paintUseContainerPricing: boolean;
  // Primer
  includePrimer: boolean;
  primerLiters: number;
  primerPricePerLiter: number;
  // Materials (each optional, toggled)
  includeFiller: boolean;
  fillerCost: number;
  includePutty: boolean;
  puttyCost: number;
  includeSandpaper: boolean;
  sandpaperCost: number;
  includeBrushes: boolean;
  brushesCost: number;
  includeRollers: boolean;
  rollersCost: number;
  includeOther: boolean;
  otherMaterialsCost: number;
  // Labor
  laborMode: "perSqm" | "manual";
  laborRatePerSqm: number;
  laborTotal: number;
  // Currency
  currency: string;
  currencySymbol: string;
}

export interface CostEstimateResult {
  paintCost: number;
  paintContainerCount: number;
  primerCost: number;
  fillerCost: number;
  puttyCost: number;
  sandpaperCost: number;
  brushesCost: number;
  rollersCost: number;
  otherMaterialsCost: number;
  materialsCost: number; // sum of all non-paint, non-primer materials
  laborCost: number;
  total: number;
  currency: string;
  currencySymbol: string;
}

export interface ColorCombination {
  id: string;
  slug: string;
  name: string;
  description: string;
  categories: string[];
  image: string;
  mainColor: { name: string; hex: string };
  secondaryColor: { name: string; hex: string };
  accentColor: { name: string; hex: string };
  recommendedRooms: string[];
  style: string;
  relatedSlugs: string[];
}

export interface ScreedingCalcInput {
  method: "full_room" | "individual_wall";
  // Full room
  roomLength: number;
  roomWidth: number;
  // Individual wall
  wallWidth: number;
  wallCount: number;
  // Shared
  wallHeight: number;
  // Openings
  doors: number;
  doorDims: OpeningDimensions;
  windows: number;
  windowDims: OpeningDimensions;
  unit: Unit;
}

export interface ScreedingCalcResult {
  method: "full_room" | "individual_wall";
  unit: Unit;
  grossWallArea: number;
  doorArea: number;
  windowArea: number;
  totalDeduction: number;
  netScreedingArea: number;
}

export interface ScreedingEstimateInput {
  netScreedingArea: number;
  materialId: string;
  materialName: string;
  coverageRate: number;
  coverageUnit: string;
  packageSize: number;
  packageUnit: string;
  unitPrice: number;
  labourRatePerSqm: number;
  wasteMargin: number;
  currency: string;
  currencySymbol: string;
}

export interface ScreedingEstimateResult {
  materialName: string;
  materialRequired: number;
  materialUnit: string;
  packagesNeeded: number;
  materialCost: number;
  labourCost: number;
  total: number;
  currency: string;
  currencySymbol: string;
}

// =========================================================
// Screeding Mix Model (Paint + White Cement)
// =========================================================

export interface AdvancedEstimateLineItem {
  label: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
}

export interface AdvancedEstimateData {
  projectType: string;
  netArea: number;
  thickness: number;
  coats: number;
  mixRatio: string;
  paintLiters: number;
  paintBuckets: number;
  cementKg: number;
  cementBags: number;
  lineItems: AdvancedEstimateLineItem[];
  materialCost: number;
  labourCost: number;
  transportCost: number;
  wastePercentage: number;
  wasteAmount: number;
  markupPercentage: number;
  markupAmount: number;
  profitPercentage: number;
  profitAmount: number;
  taxPercentage: number;
  taxAmount: number;
  grandTotal: number;
  currency: string;
  currencySymbol: string;
  notes: string;
  aiRecommendations: string[];
}

export interface SavedEstimate {
  id: string;
  title: string;
  projectType: string;
  totalCost: number;
  currency: string;
  estimateData: AdvancedEstimateData;
  createdAt: string;
}

// =========================================================
// POP Ceiling types
// =========================================================

export interface PopCalcInput {
  workflow: "nigeria" | "international";
  roomLength: number;
  roomWidth: number;
  unit: Unit;
  wasteMargin: number;
  includeDecorative: boolean;
  includeOptional: boolean;
  /**
   * Fitters on site. Materials measured "per_worker" (the MDF plywood a crew
   * stands on) scale with this instead of the ceiling area. Defaults to 1 so
   * a solo fitter still gets a complete, priced estimate.
   */
  workers?: number;
  /**
   * Days the crew is on site. Equipment measured "per_day" (a scaffold tower,
   * a mixer, a grinder) is hired by the day, so it scales with this instead of
   * the ceiling area or the crew size. Defaults to 1.
   */
  days?: number;
}

export interface PopMaterialResult {
  name: string;
  category: string;
  quantity: number;
  unit: string;
  packagesNeeded: number;
  /**
   * How many of `unit` come in one purchase unit. A 20 kg bucket of putty is
   * 20 kg per package; a yard of sandpaper is bought a yard at a time. The
   * quote only names packages when more than one unit is inside.
   */
  packageSize: number;
  cost: number;
  isOptional: boolean;
}

export interface PopCalcResult {
  ceilingArea: number;
  materials: PopMaterialResult[];
  materialCost: number;
  /**
   * Plant and tool hire, kept apart from consumables so a bid can show the
   * client what is hired rather than bought. Already inside grandTotal.
   */
  equipmentCost: number;
  labourCost: number;
  wasteAmount: number;
  grandTotal: number;
  currency: string;
  currencySymbol: string;
  /** Non-blocking configuration problems (missing coverage/price), audit fix */
  warnings?: string[];
}

export interface PopEstimateResult {
  ceilingArea: number;
  materials: PopMaterialResult[];
  materialCost: number;
  labourCost: number;
  wasteAmount: number;
  grandTotal: number;
  currency: string;
  currencySymbol: string;
}

// =========================================================
// Tile types
// =========================================================

export interface TileCalcInput {
  surfaceType: "floor" | "wall";
  method: "traditional" | "adhesive";
  length: number;
  /** Number of identical surfaces (e.g. 3 identical bedroom floors). */
  quantity?: number;
  width: number;
  height: number;
  tileWidthMm: number;
  tileHeightMm: number;
  tilesPerBox: number;
  tilePricePerBox: number;
  // Tile adhesive (used when method === 'adhesive')
  adhesiveCoverageRate: number;
  adhesivePricePerBag: number;
  // Cement (used when method === 'traditional')
  cementCoverageRate: number;
  cementPricePerBag: number;
  cementPackageSize: number;
  // Sharp sand (used when method === 'traditional')
  sandCoverageRate: number;
  /** Price of one purchase unit, not necessarily a bag: a trip, a bulk bag. */
  sandPricePerBag: number;
  sandPackageSize: number;
  /**
   * Cubic metres in the purchase unit the sand is priced in, e.g. 6.25 for a
   * ten tonne tipper trip. When present with bedThicknessMm, sand is costed
   * from the mortar bed volume instead of a bag coverage rate.
   */
  sandUnitCubicMetres?: number;
  /** Site label of that unit, kept so a saved estimate can show "3 trips". */
  sandUnitKey?: string;
  sandUnitLabel?: string;
  /** Mortar bed depth under the tiles, in millimetres. */
  bedThicknessMm?: number;
  /** Market code to resolve market-specific cement packaging */
  marketCode?: string;
  /** Explicit cement bag weight override in kg */
  cementBagKg?: number;
  // Grout (always needed)
  groutCoverageRate: number;
  groutPricePerKg: number;
  // Audit fix F6 (2026-10-26): rigorous grout/adhesive math.
  // When tileThicknessMm + jointWidthMm are provided, grout is computed
  // from tile geometry + joint width + specific gravity instead of a
  // flat m2 coverage rate; when adhesiveNotchMm is provided and no
  // coverage rate is configured, the notch-based consumption table
  // (thin/standard/large-format beds) is used.
  tileThicknessMm?: number;
  jointWidthMm?: number;
  groutSpecificGravity?: number; // g/cm3 of cured grout (default 1.8)
  adhesiveNotchMm?: number; // 4 / 6 / 10 / 12 mm trowel notch
  /**
   * Mass of one bag of tile adhesive in kilograms. The notch table below gives
   * kilograms per square metre, so a bag mass is required to turn that into
   * bags. Defaults to 20 kg, the common Nigerian pack.
   */
  adhesiveBagKg?: number;
  // Tile spacers (always needed)
  spacerCoverageRate: number;
  spacerPricePerPack: number;
  spacerPackageSize: number;
  wasteMargin: number;
  /** Optional total area of wall openings across all identical surfaces, in the selected unit squared. */
  openingArea?: number;
  /** Advisory layout input; it never changes the user-selected waste percentage automatically. */
  layoutPattern?: "straight" | "diagonal";
  labourRatePerSqm: number;
  unit: Unit;
}

export interface TileCalcResult {
  /** Adhesive required as a mass, when it was derived from the notch table. */
  adhesiveMassKg?: number;
  /** Mortar bed volume (wet) under the tiles when bed thickness was given. */
  bedVolumeM3?: number;
  /** Gross measured area, retained for backward compatibility. */
  surfaceArea: number;
  openingArea: number;
  netSurfaceArea: number;
  tileArea: number;
  tilesNeeded: number;
  boxesNeeded: number;
  tileCost: number;
  method: "traditional" | "adhesive";
  adhesiveNeeded: number;
  adhesiveCost: number;
  cementNeeded: number;
  cementCost: number;
  sandNeeded: number;
  sandCost: number;
  /** Sand volume the bed needs in cubic metres, when the bed depth is known. */
  sandVolumeM3?: number;
  groutNeeded: number;
  groutCost: number;
  spacerNeeded: number;
  spacerCost: number;
  wasteAmount: number;
  materialCost: number;
  labourCost: number;
  grandTotal: number;
  currency: string;
  currencySymbol: string;
  /** Non-blocking configuration problems (missing coverage/price), audit fix */
  warnings?: string[];
}

export const colorCategories = [
  "Living Room",
  "Bedroom",
  "Kitchen",
  "Exterior",
  "Modern",
  "Luxury",
  "Neutral",
  "Warm",
  "Bold",
] as const;

export type ColorFilter = {
  query?: string;
  familyId?: string | null;
  categoryId?: string | null;
  isInterior?: boolean | null;
  isExterior?: boolean | null;
  isFeatured?: boolean | null;
  isTrending?: boolean | null;
  sort?: "popularity" | "name" | "newest" | "display_order";
  page?: number;
  pageSize?: number;
};

// =========================================================
// Screeding Material System (Putty + White Cement/Paint)
// =========================================================

export type ScreedingMaterialSystem = "putty" | "white_cement_paint";

/** Configuration for a screeding material system, loaded from DB. */
export interface ScreedingSystemConfig {
  systemType: ScreedingMaterialSystem;
  displayName: string;
  description: string | null;
  coverageAreaM2: number;
  coverageUnit: string;
  defaultCoats: number;
  wastePercentage: number;
  currency: string;
  currencySymbol: string;
  roundingRule: "ceil" | "none";
  // Putty (putty system only)
  puttyName: string | null;
  puttyQuantity: number | null;
  puttyUnit: string | null;
  puttyPricePerUnit: number | null;
  // Screeding Paint (white_cement_paint system only)
  paintName: string | null;
  paintQuantity: number | null;
  paintUnit: string | null;
  paintPricePerUnit: number | null;
  // White Cement (white_cement_paint system only)
  cementName: string | null;
  cementQuantity: number | null;
  cementUnit: string | null;
  cementPricePerUnit: number | null;
  // Generic third material (white_cement_paint system only, optional).
  // Represents Bond today; dormant unless extraEnabled is true.
  // Optional so pre-existing config literals (tests, snapshots) stay valid.
  extraEnabled?: boolean | null;
  extraName?: string | null;
  extraQuantity?: number | null;
  extraUnit?: string | null;
  extraPricePerUnit?: number | null;
}

/** Per-material breakdown in a screeding calculation result. */
export interface ScreedingMaterialBreakdown {
  name: string;
  unit: string;
  baseQuantity: number; // before waste
  wastePercentage: number;
  wasteQuantity: number; // waste amount
  finalQuantity: number; // base + waste
  purchaseQuantity: number; // rounded for purchase (e.g. ceil to whole buckets)
  pricePerUnit: number | null;
  totalCost: number | null; // null when price not configured
}

/** Result for the Putty material system. */
export interface ScreedingPuttyResult {
  systemType: "putty";
  netScreedingArea: number;
  coats: number;
  coverageAreaM2: number;
  putty: ScreedingMaterialBreakdown;
  materialCost: number | null;
  currency: string;
  currencySymbol: string;
  /** Data-requirement warnings: one per missing/invalid config value. */
  warnings: string[];
}

/** Result for the White Cement + Screeding Paint material system. */
export interface ScreedingMixSystemResult {
  systemType: "white_cement_paint";
  netScreedingArea: number;
  coats: number;
  coverageAreaM2: number;
  wastePercentage: number;
  paint: ScreedingMaterialBreakdown;
  cement: ScreedingMaterialBreakdown;
  // Optional third material (e.g. Bond). Null when not enabled/configured.
  extra: ScreedingMaterialBreakdown | null;
  materialCost: number | null;
  currency: string;
  currencySymbol: string;
  /** Data-requirement warnings: one per missing/invalid config value. */
  warnings: string[];
}

/** Union result type for any screeding material system. */
export type ScreedingSystemResult =
  ScreedingPuttyResult | ScreedingMixSystemResult;
