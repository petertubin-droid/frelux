/**
 * Plans an admin publishes from an uploaded drawing.
 *
 * The pipeline is: upload a drawing, let the vision extraction read rooms and
 * openings, correct the numbers by hand, publish. This module is the pure part
 * of it, so every step can be tested without a database or a model:
 *
 *   extraction  -> draftFromExtraction   (metres, nulls kept as nulls)
 *   draft       -> validateDraft         (publish is refused on any error)
 *   draft       -> rowForDraft           (what the table stores, totals derived)
 *   row         -> planFromRecord        (a PlanSpecification the engines price)
 *   rows        -> registerPublishedPresets / publishedPlansForType
 *
 * A published plan goes through `assemblePlan` with the admin's dimensions
 * honoured, so it is measured, drawn and priced by exactly the path the
 * catalogue plans use. Nothing here invents a dimension: a room the drawing did
 * not size stays unsized and blocks publishing until the admin types it.
 */

import {
  findBuildingTypeProgramme,
  BUILDING_TYPE_CATALOGUE,
  type BuildingTypeProgramme,
} from "@/lib/measurement/building-type-catalogue";
import type { SpaceType } from "@/lib/measurement/types";
import type { PlanExtraction } from "@/lib/plan-vision/types";
import { dimensionToMeters } from "@/lib/plan-vision/dimensions";
import {
  assemblePlan,
  buildPlanSpecifications,
  planOpenings,
  planPreset,
  planWalls,
  tierFinishes,
  PLAN_ROOF_LABELS,
  PLAN_TIER_LABELS,
  PLAN_TIERS,
  type PlanOpening,
  type PlanRoofStyle,
  type PlanRoom,
  type PlanSpecification,
  type PlanTier,
} from "./plan-presets";
import {
  LONG_SPAN_REVIEW_M,
  PRESET_MAX_ROOM_M,
  judgeLongSpan,
  minSideForRoom,
} from "./preset-document";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type PublishedPresetStatus = "draft" | "published" | "archived";

export const PRESET_CEILING_MIN_M = 2;
export const PRESET_CEILING_MAX_M = 6;
export const DEFAULT_PRESET_CEILING_M = 2.9;
export const OPENING_MIN_MM = 300;
export const OPENING_MAX_MM = 6000;

/** One room as the admin verifies it. Sizes in metres; null means unread. */
export interface DraftRoom {
  id: string;
  name: string;
  spaceType: SpaceType;
  lengthM: number | null;
  widthM: number | null;
  /** Null takes the plan's default ceiling height. */
  ceilingHeightM: number | null;
  doors: number;
  windows: number;
  /** Zero-based floor. */
  floor: number;
  /** Extraction confidence 0..1, or null for a room the admin added. */
  confidence: number | null;
  /**
   * The side (m) the admin confirmed is really that long, for a compact room
   * over 30 m that would otherwise be refused as a slipped decimal. Tied to
   * the size: change the length or width and the confirmation no longer
   * applies. Absent or null when nothing was confirmed.
   */
  longSpanConfirmedM?: number | null;
}

/**
 * Whether the admin has confirmed this room's current longest side, so a
 * compact room over 30 m (a hall typed as a bedroom, say) may publish.
 */
export function isLongSpanConfirmed(room: DraftRoom): boolean {
  const confirmed = room.longSpanConfirmedM;
  if (typeof confirmed !== "number" || !Number.isFinite(confirmed)) return false;
  const sides = [room.lengthM, room.widthM].filter(
    (side): side is number => typeof side === "number" && Number.isFinite(side),
  );
  if (sides.length === 0) return false;
  return Math.abs(Math.max(...sides) - confirmed) < 0.001;
}

/** One line of the door and window schedule, sizes in millimetres. */
export interface DraftOpening {
  id: string;
  code: string;
  kind: "door" | "window";
  label: string;
  widthMm: number | null;
  heightMm: number | null;
  quantity: number;
  /** Room names the opening serves. */
  rooms: string[];
}

export interface PresetDraft {
  name: string;
  summary: string;
  typeKey: string;
  tier: PlanTier;
  /** Display letter within the tier, e.g. "C". */
  variantLabel: string;
  roofStyle: PlanRoofStyle;
  ceilingHeightM: number;
  rooms: DraftRoom[];
  /** Empty means the schedule is derived from the room counts. */
  openings: DraftOpening[];
  sourceImagePath: string | null;
  sourceImageUrl: string | null;
}

/** A row of public.building_plan_presets. */
export interface PublishedPresetRow {
  id: string;
  slug: string;
  status: PublishedPresetStatus;
  type_key: string;
  tier: PlanTier;
  variant_label: string;
  roof_style: PlanRoofStyle;
  name: string;
  summary: string;
  ceiling_height_m: number | string;
  source_image_path: string | null;
  source_image_url: string | null;
  rooms: DraftRoom[];
  openings: DraftOpening[];
  floor_area_m2: number | string;
  wall_area_m2: number | string;
  external_wall_m: number | string;
  internal_wall_m: number | string;
  extraction?: unknown;
  created_by?: string | null;
  published_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export type PresetDraftIssueLevel = "error" | "warning";

export interface PresetDraftIssue {
  level: PresetDraftIssueLevel;
  code:
    | "no-type"
    | "unknown-type"
    | "no-name"
    | "no-rooms"
    | "room-unsized"
    | "room-too-small"
    | "room-too-large"
    | "room-no-name"
    | "duplicate-room"
    | "ceiling-out-of-range"
    | "opening-unsized"
    | "opening-out-of-range"
    | "opening-room-unknown"
    | "low-confidence"
    | "room-side-suspect"
    | "long-span"
    | "long-span-confirmed"
    | "no-image";
  message: string;
  /** Room or opening id the issue belongs to. */
  target?: string;
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

const round2 = (value: number) => Math.round(value * 100) / 100;
const round05 = (value: number) => Math.round(value * 20) / 20;
const num = (value: number | string | null | undefined, fallback = 0) => {
  const parsed = typeof value === "string" ? Number(value) : value;
  return typeof parsed === "number" && Number.isFinite(parsed) ? parsed : fallback;
};

let idCounter = 0;
export function draftId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

const SPACE_TYPES: ReadonlySet<string> = new Set([
  "bedroom",
  "parlour",
  "living_room",
  "dining",
  "kitchen",
  "bathroom",
  "toilet",
  "corridor",
  "store",
  "staircase",
  "office",
  "garage",
  "balcony",
  "veranda",
  "other",
]);

export function asSpaceType(value: unknown): SpaceType {
  return typeof value === "string" && SPACE_TYPES.has(value)
    ? (value as SpaceType)
    : "other";
}

const WET = new Set<SpaceType>(["bathroom", "toilet", "kitchen"]);

/** URL-safe slug, e.g. "1br-bungalow-economy-c". */
export function slugFor(draft: Pick<PresetDraft, "typeKey" | "tier" | "variantLabel" | "name">): string {
  const base = [draft.typeKey, draft.tier, draft.variantLabel || draft.name]
    .join("-")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  return base.length >= 2 ? base : `plan-${Date.now().toString(36)}`;
}

/** Plan id a published row carries on the site and in links. */
export function publishedPlanId(slug: string): string {
  return `published-${slug}`;
}

/** The building types an admin can publish against. */
export function publishableTypes(): BuildingTypeProgramme[] {
  return [...BUILDING_TYPE_CATALOGUE];
}

export function emptyDraft(): PresetDraft {
  return {
    name: "",
    summary: "",
    typeKey: "",
    tier: "economy",
    variantLabel: "C",
    roofStyle: "hip",
    ceilingHeightM: DEFAULT_PRESET_CEILING_M,
    rooms: [],
    openings: [],
    sourceImagePath: null,
    sourceImageUrl: null,
  };
}

export function emptyRoom(floor = 0): DraftRoom {
  return {
    id: draftId("room"),
    name: "",
    spaceType: "bedroom",
    lengthM: null,
    widthM: null,
    ceilingHeightM: null,
    doors: 1,
    windows: 1,
    floor,
    confidence: null,
  };
}

export function emptyOpening(kind: "door" | "window" = "door"): DraftOpening {
  return {
    id: draftId("opening"),
    code: kind === "door" ? "D" : "W",
    kind,
    label: kind === "door" ? "Door" : "Window",
    widthMm: null,
    heightMm: null,
    quantity: 1,
    rooms: [],
  };
}

// ---------------------------------------------------------------------------
// Extraction -> draft
// ---------------------------------------------------------------------------

/**
 * Turn the vision extraction into an editable draft.
 *
 * Lengths are converted to metres from the unit the drawing used; a dimension
 * the model could not read stays null. Openings are grouped into a schedule by
 * kind and size, and each room keeps its own door and window counts. The
 * extraction's warnings are returned so the review screen can show them.
 */
export function draftFromExtraction(
  extraction: PlanExtraction,
  base: Partial<PresetDraft> = {},
): { draft: PresetDraft; warnings: string[] } {
  const draft: PresetDraft = { ...emptyDraft(), ...base, rooms: [], openings: [] };
  const groups = new Map<string, DraftOpening>();
  let doorCode = 0;
  let windowCode = 0;
  const heights: number[] = [];

  for (const room of extraction.rooms) {
    const lengthM = dimensionToMeters(room.length);
    const widthM = dimensionToMeters(room.width);
    const heightM = dimensionToMeters(room.height);
    if (heightM !== null) heights.push(heightM);
    let doors = 0;
    let windows = 0;
    for (const opening of room.openings ?? []) {
      const count = Math.max(1, Math.round(opening.count || 1));
      if (opening.type === "door") doors += count;
      else windows += count;
      const w = dimensionToMeters(opening.width);
      const h = dimensionToMeters(opening.height);
      const widthMm = w === null ? null : Math.round(w * 1000);
      const heightMm = h === null ? null : Math.round(h * 1000);
      const key = `${opening.type}|${widthMm ?? "?"}|${heightMm ?? "?"}`;
      const existing = groups.get(key);
      if (existing) {
        existing.quantity += count;
        if (!existing.rooms.includes(room.name)) existing.rooms.push(room.name);
        continue;
      }
      const code =
        opening.type === "door" ? `D${++doorCode}` : `W${++windowCode}`;
      groups.set(key, {
        id: draftId("opening"),
        code,
        kind: opening.type,
        label: opening.type === "door" ? "Door" : "Window",
        widthMm,
        heightMm,
        quantity: count,
        rooms: [room.name],
      });
    }
    draft.rooms.push({
      id: draftId("room"),
      name: room.name.trim(),
      spaceType: asSpaceType(room.spaceType),
      lengthM: lengthM === null ? null : round2(lengthM),
      widthM: widthM === null ? null : round2(widthM),
      ceilingHeightM: heightM === null ? null : round2(heightM),
      doors,
      windows,
      floor: Math.max(0, (room.floor ?? 1) - 1),
      confidence: Number.isFinite(room.confidence) ? room.confidence : null,
    });
  }
  draft.openings = [...groups.values()];
  // A ceiling height written on the drawing becomes the plan default when every
  // room that states one agrees; otherwise the admin's default stands.
  if (
    heights.length > 0 &&
    heights.every((h) => Math.abs(h - heights[0]) < 0.01) &&
    heights[0] >= PRESET_CEILING_MIN_M &&
    heights[0] <= PRESET_CEILING_MAX_M
  ) {
    draft.ceilingHeightM = round2(heights[0]);
  }
  if (extraction.roof && !base.roofStyle) {
    if (extraction.roof.roofType === "gable") draft.roofStyle = "gable";
    else if (extraction.roof.roofType === "flat") draft.roofStyle = "flat-parapet";
    else if (extraction.roof.roofType === "hip") draft.roofStyle = "hip";
  }
  const warnings = [
    ...extraction.warnings,
    ...extraction.issues.map((issue) => issue.message),
  ];
  return { draft, warnings };
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/** Confidence below which a room is flagged for a second look. */
export const LOW_CONFIDENCE = 0.6;

export function validateDraft(draft: PresetDraft): PresetDraftIssue[] {
  const issues: PresetDraftIssue[] = [];
  if (!draft.typeKey) {
    issues.push({ level: "error", code: "no-type", message: "Choose the building type this plan belongs to." });
  } else if (!findBuildingTypeProgramme(draft.typeKey)) {
    issues.push({ level: "error", code: "unknown-type", message: `"${draft.typeKey}" is not a building type on the site.` });
  }
  if (!draft.name.trim()) {
    issues.push({ level: "error", code: "no-name", message: "Give the plan a name." });
  }
  if (
    !Number.isFinite(draft.ceilingHeightM) ||
    draft.ceilingHeightM < PRESET_CEILING_MIN_M ||
    draft.ceilingHeightM > PRESET_CEILING_MAX_M
  ) {
    issues.push({
      level: "error",
      code: "ceiling-out-of-range",
      message: `Default ceiling height must be between ${PRESET_CEILING_MIN_M} m and ${PRESET_CEILING_MAX_M} m.`,
    });
  }
  if (draft.rooms.length === 0) {
    issues.push({ level: "error", code: "no-rooms", message: "Add at least one room." });
  }
  const seen = new Map<string, string>();
  for (const room of draft.rooms) {
    const label = room.name.trim() || "Unnamed room";
    if (!room.name.trim()) {
      issues.push({ level: "error", code: "room-no-name", message: "Every room needs a name.", target: room.id });
    }
    const key = `${room.floor}|${room.name.trim().toLowerCase()}`;
    if (room.name.trim() && seen.has(key)) {
      issues.push({ level: "error", code: "duplicate-room", message: `Two rooms are called "${label}" on the same floor. Number them (e.g. Bedroom 1, Bedroom 2).`, target: room.id });
    }
    seen.set(key, room.id);
    if (room.lengthM === null || room.widthM === null || !(room.lengthM > 0) || !(room.widthM > 0)) {
      issues.push({ level: "error", code: "room-unsized", message: `${label}: length and width are required. The drawing did not give them, so type them from the plan.`, target: room.id });
    } else {
      const min = minSideForRoom(room);
      if (Math.min(room.lengthM, room.widthM) < min) {
        issues.push({ level: "error", code: "room-too-small", message: `${label}: each side must be at least ${min} m.`, target: room.id });
      }
      if (Math.max(room.lengthM, room.widthM) > PRESET_MAX_ROOM_M) {
        issues.push({ level: "error", code: "room-too-large", message: `${label}: no side may exceed ${PRESET_MAX_ROOM_M} m. Check the unit (mm vs m).`, target: room.id });
      } else {
        const verdict = judgeLongSpan(room, [room.lengthM, room.widthM]);
        if (verdict.kind === "slipped-decimal" && isLongSpanConfirmed(room)) {
          issues.push({ level: "warning", code: "long-span-confirmed", message: `${label}: ${formatSide(verdict.sideM)} m confirmed as correct, although it is long for this kind of room.`, target: room.id });
        } else if (verdict.kind === "slipped-decimal") {
          issues.push({ level: "error", code: "room-side-suspect", message: `${label}: ${formatSide(verdict.sideM)} m is far too long for this kind of room. Did you mean ${formatSide(verdict.suggestedM)} m? If the space really is that long, confirm the size, name it as one (e.g. "Main hall") or change its type.`, target: room.id });
        } else if (verdict.kind === "long-span") {
          issues.push({ level: "warning", code: "long-span", message: `${label}: a ${formatSide(verdict.sideM)} m side is longer than ${LONG_SPAN_REVIEW_M} m. Check it against the drawing, not a slipped decimal (36 for 3.6 m).`, target: room.id });
        }
      }
    }
    if (
      room.ceilingHeightM !== null &&
      (room.ceilingHeightM < PRESET_CEILING_MIN_M || room.ceilingHeightM > PRESET_CEILING_MAX_M)
    ) {
      issues.push({ level: "error", code: "ceiling-out-of-range", message: `${label}: ceiling height must be between ${PRESET_CEILING_MIN_M} m and ${PRESET_CEILING_MAX_M} m.`, target: room.id });
    }
    if (room.confidence !== null && room.confidence < LOW_CONFIDENCE) {
      issues.push({ level: "warning", code: "low-confidence", message: `${label} was read with low confidence (${Math.round(room.confidence * 100)}%). Check it against the drawing.`, target: room.id });
    }
  }
  const roomNames = new Set(draft.rooms.map((room) => room.name.trim()));
  for (const opening of draft.openings) {
    if (opening.widthMm === null || opening.heightMm === null) {
      issues.push({ level: "error", code: "opening-unsized", message: `${opening.code}: width and height are required, or remove the line to use standard sizes from the room counts.`, target: opening.id });
      continue;
    }
    if (
      opening.widthMm < OPENING_MIN_MM || opening.widthMm > OPENING_MAX_MM ||
      opening.heightMm < OPENING_MIN_MM || opening.heightMm > OPENING_MAX_MM
    ) {
      issues.push({ level: "error", code: "opening-out-of-range", message: `${opening.code}: sizes must be between ${OPENING_MIN_MM} and ${OPENING_MAX_MM} mm.`, target: opening.id });
    }
    for (const name of opening.rooms) {
      if (!roomNames.has(name.trim())) {
        issues.push({ level: "warning", code: "opening-room-unknown", message: `${opening.code} serves "${name}", which is not a room in the schedule.`, target: opening.id });
      }
    }
  }
  if (!draft.sourceImageUrl) {
    issues.push({ level: "warning", code: "no-image", message: "No drawing is attached. The site will show the generated FRELUX plan only." });
  }
  return issues;
}

function formatSide(value: number): string {
  return String(Math.round(value * 100) / 100);
}

export function canPublish(draft: PresetDraft): boolean {
  return validateDraft(draft).every((issue) => issue.level !== "error");
}

// ---------------------------------------------------------------------------
// Draft / row -> PlanSpecification
// ---------------------------------------------------------------------------

interface PlanSource {
  id: string;
  typeKey: string;
  tier: PlanTier;
  variantLabel: string;
  roofStyle: PlanRoofStyle;
  name: string;
  summary: string;
  ceilingHeightM: number;
  rooms: DraftRoom[];
  openings: DraftOpening[];
  imageUrl: string | null;
}

function planFromSource(source: PlanSource, marketCode: string): PlanSpecification | null {
  const programme = findBuildingTypeProgramme(source.typeKey);
  if (!programme) return null;
  const sized = source.rooms.filter(
    (room) => (room.lengthM ?? 0) > 0 && (room.widthM ?? 0) > 0,
  );
  if (sized.length === 0) return null;
  const finishes = tierFinishes(source.tier);
  const rooms: PlanRoom[] = sized.map((room) => {
    const lengthM = round05(room.lengthM as number);
    const widthM = round05(room.widthM as number);
    return {
      name: room.name.trim(),
      spaceType: room.spaceType,
      lengthM,
      widthM,
      ceilingHeightM: room.ceilingHeightM ?? source.ceilingHeightM,
      quantity: 1,
      areaM2: round2(lengthM * widthM),
      floorFinish: finishes.floor,
      ceilingFinish: finishes.ceiling,
      wallTileHeightMm: WET.has(room.spaceType) ? finishes.wallTileMm : null,
      doors: Math.max(0, Math.round(room.doors)),
      windows: Math.max(0, Math.round(room.windows)),
      ensuite: false,
      wardrobe: false,
      floor: room.floor,
    };
  });
  const base = assemblePlan({
    programme,
    rooms,
    tier: source.tier,
    variant: "A",
    layout: "linear",
    id: source.id,
    name: source.name,
    marketCode,
    honourDimensions: true,
  });
  // The assembler reschedules doors from adjacency; a verified drawing's own
  // counts are the truth, so they are put back on every room.
  const verified = new Map(
    rooms.map((room) => [`${room.floor ?? 0}|${room.name}`, room]),
  );
  const restore = (room: PlanRoom): PlanRoom => {
    const own = verified.get(`${room.floor ?? 0}|${room.name}`);
    return own
      ? { ...room, doors: own.doors, windows: own.windows, ceilingHeightM: own.ceilingHeightM }
      : room;
  };
  const finalRooms = base.rooms.map(restore);
  const geometry = {
    ...base.geometry,
    placed: base.geometry.placed.map((entry) => ({ ...entry, room: restore(entry.room) })),
  };
  const openings: PlanOpening[] = source.openings.length
    ? source.openings
        .filter((opening) => opening.widthMm && opening.heightMm && opening.quantity > 0)
        .map((opening) => ({
          code: opening.code,
          kind: opening.kind,
          label: opening.label,
          widthMm: opening.widthMm as number,
          heightMm: opening.heightMm as number,
          quantity: Math.round(opening.quantity),
          rooms: [...opening.rooms],
          areaM2: round2(((opening.widthMm as number) / 1000) * ((opening.heightMm as number) / 1000)),
        }))
    : planOpenings(finalRooms);
  const preset = planPreset(
    programme,
    finalRooms,
    source.id,
    `${programme.label} · ${source.name}`,
    base.storeys,
  );
  preset.wallHeightM = source.ceilingHeightM;
  const wallAreaM2 = round2(
    finalRooms.reduce(
      (total, room) => total + 2 * (room.lengthM + room.widthM) * room.quantity * room.ceilingHeightM,
      0,
    ),
  );
  return {
    ...base,
    name: source.name,
    summary:
      source.summary.trim() ||
      `${finalRooms.length} spaces over ${base.floorAreaM2} m², verified from the architect's drawing, ${PLAN_ROOF_LABELS[source.roofStyle].toLowerCase()}`,
    roofStyle: source.roofStyle,
    rooms: finalRooms,
    geometry,
    walls: planWalls(finalRooms, geometry, marketCode),
    openings,
    wallAreaM2,
    preset,
    source: "published",
    variantLabel: source.variantLabel,
    imageUrl: source.imageUrl,
  };
}

/** Price and draw a draft before it is saved: the review screen's live figure. */
export function planFromDraft(draft: PresetDraft, marketCode: string): PlanSpecification | null {
  return planFromSource(
    {
      id: publishedPlanId(slugFor(draft)),
      typeKey: draft.typeKey,
      tier: draft.tier,
      variantLabel: draft.variantLabel,
      roofStyle: draft.roofStyle,
      name: displayName(draft),
      summary: draft.summary,
      ceilingHeightM: draft.ceilingHeightM,
      rooms: draft.rooms,
      openings: draft.openings,
      imageUrl: draft.sourceImageUrl,
    },
    marketCode,
  );
}

function displayName(draft: Pick<PresetDraft, "tier" | "variantLabel" | "name">): string {
  const prefix = `${PLAN_TIER_LABELS[draft.tier]} ${draft.variantLabel}`.trim();
  const name = draft.name.trim();
  return name.toLowerCase().startsWith(prefix.toLowerCase()) ? name : `${prefix} · ${name}`;
}

/** A stored row as a plan the site lists and the calculators price. */
export function planFromRecord(row: PublishedPresetRow, marketCode: string): PlanSpecification | null {
  return planFromSource(
    {
      id: publishedPlanId(row.slug),
      typeKey: row.type_key,
      tier: row.tier,
      variantLabel: row.variant_label,
      roofStyle: row.roof_style,
      name: displayName({ tier: row.tier, variantLabel: row.variant_label, name: row.name }),
      summary: row.summary ?? "",
      ceilingHeightM: num(row.ceiling_height_m, DEFAULT_PRESET_CEILING_M),
      rooms: Array.isArray(row.rooms) ? row.rooms : [],
      openings: Array.isArray(row.openings) ? row.openings : [],
      imageUrl: row.source_image_url,
    },
    marketCode,
  );
}

/** A stored row back into an editable draft. */
export function draftFromRow(row: PublishedPresetRow): PresetDraft {
  return {
    name: row.name,
    summary: row.summary ?? "",
    typeKey: row.type_key,
    tier: row.tier,
    variantLabel: row.variant_label,
    roofStyle: row.roof_style,
    ceilingHeightM: num(row.ceiling_height_m, DEFAULT_PRESET_CEILING_M),
    rooms: Array.isArray(row.rooms) ? row.rooms : [],
    openings: Array.isArray(row.openings) ? row.openings : [],
    sourceImagePath: row.source_image_path,
    sourceImageUrl: row.source_image_url,
  };
}

/** The columns a save writes; totals derived from the schedule, never typed. */
export function rowForDraft(
  draft: PresetDraft,
  status: PublishedPresetStatus,
  extras: { slug?: string; extraction?: unknown; createdBy?: string | null } = {},
): Omit<PublishedPresetRow, "id" | "created_at" | "updated_at" | "published_at"> {
  const slug = extras.slug ?? slugFor(draft);
  // Wall runs do not depend on the market's wall material; NG is a stable basis.
  const plan = planFromDraft(draft, "NG");
  const external = plan?.walls.find((wall) => wall.kind === "external")?.lengthM ?? 0;
  const internal = plan?.walls.find((wall) => wall.kind === "internal")?.lengthM ?? 0;
  return {
    slug,
    status,
    type_key: draft.typeKey,
    tier: draft.tier,
    variant_label: draft.variantLabel.trim() || "A",
    roof_style: draft.roofStyle,
    name: draft.name.trim(),
    summary: draft.summary.trim(),
    ceiling_height_m: round2(draft.ceilingHeightM),
    source_image_path: draft.sourceImagePath,
    source_image_url: draft.sourceImageUrl,
    rooms: draft.rooms.map((room) => ({ ...room, name: room.name.trim() })),
    openings: draft.openings,
    floor_area_m2: plan?.floorAreaM2 ?? 0,
    wall_area_m2: plan?.wallAreaM2 ?? 0,
    external_wall_m: external,
    internal_wall_m: internal,
    extraction: extras.extraction ?? null,
    created_by: extras.createdBy ?? null,
  };
}

// ---------------------------------------------------------------------------
// Registry of published rows, read by the site and the calculators
// ---------------------------------------------------------------------------

let publishedRows: PublishedPresetRow[] = [];
let version = 0;
const listeners = new Set<() => void>();

/** Replace the published set. Rows that are not published are ignored. */
export function registerPublishedPresets(rows: PublishedPresetRow[]): void {
  publishedRows = rows.filter((row) => row.status === "published");
  version += 1;
  for (const listener of listeners) listener();
}

export function publishedPresetRows(): PublishedPresetRow[] {
  return publishedRows;
}

export function subscribePublishedPresets(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function publishedPresetsVersion(): number {
  return version;
}

/** Published plans for one building type, in tier order. */
export function publishedPlansForType(typeKey: string, marketCode: string): PlanSpecification[] {
  const order = (tier: PlanTier) => PLAN_TIERS.indexOf(tier);
  return publishedRows
    .filter((row) => row.type_key === typeKey)
    .sort((a, b) => order(a.tier) - order(b.tier) || a.variant_label.localeCompare(b.variant_label))
    .map((row) => planFromRecord(row, marketCode))
    .filter((plan): plan is PlanSpecification => plan !== null);
}

/** One published plan by its site id, or null. */
export function findPublishedPlan(
  typeKey: string,
  planId: string,
  marketCode: string,
): PlanSpecification | null {
  if (!planId.startsWith("published-")) return null;
  const slug = planId.slice("published-".length);
  const row = publishedRows.find((entry) => entry.slug === slug && entry.type_key === typeKey);
  return row ? planFromRecord(row, marketCode) : null;
}

/** The catalogue's six plans followed by any published for the type. */
export function plansForProgramme(
  programme: BuildingTypeProgramme,
  marketCode: string,
): PlanSpecification[] {
  return [
    ...buildPlanSpecifications(programme, marketCode),
    ...publishedPlansForType(programme.key, marketCode),
  ];
}
