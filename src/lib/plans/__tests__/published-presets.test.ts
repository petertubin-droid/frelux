/**
 * Admin plan ingestion, pure half: extraction -> draft -> validation -> row ->
 * priced plan -> registry. No database, no model.
 */
import { beforeEach, describe, expect, it } from "vitest";

import { extractionFixture } from "./plan-preset-fixtures";
import { findBuildingTypeProgramme } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications } from "../plan-presets";
import { planPrice } from "../plan-pricing";
import { resolvePlanFromQuery } from "../plan-handoff";
import {
  canPublish,
  draftFromExtraction,
  draftFromRow,
  emptyDraft,
  findPublishedPlan,
  planFromDraft,
  planFromRecord,
  plansForProgramme,
  publishedPlanId,
  registerPublishedPresets,
  rowForDraft,
  slugFor,
  validateDraft,
  type PresetDraft,
  type PublishedPresetRow,
} from "../published-presets";

function verifiedDraft(): PresetDraft {
  const { draft } = draftFromExtraction(extractionFixture(), {
    name: "Ante-room bungalow",
    typeKey: "1br-bungalow",
    tier: "economy",
    variantLabel: "C",
    sourceImageUrl: "https://storage.example/plan-presets/drawings/a.png",
    sourceImagePath: "drawings/a.png",
  });
  // The admin types the toilet width the drawing did not give.
  return {
    ...draft,
    rooms: draft.rooms.map((room) => (room.name === "TOILET" ? { ...room, widthM: 1.5 } : room)),
  };
}

describe("draftFromExtraction", () => {
  it("converts drawing millimetres to metres and keeps unread sizes null", () => {
    const { draft, warnings } = draftFromExtraction(extractionFixture());
    const byName = Object.fromEntries(draft.rooms.map((room) => [room.name, room]));
    expect(byName.BEDROOM.lengthM).toBe(3.6);
    expect(byName["LIVING ROOM"].lengthM).toBe(4.8);
    expect(byName.KITCHEN.widthM).toBe(2.4);
    expect(byName.TOILET.widthM).toBeNull();
    expect(byName.BEDROOM.floor).toBe(0);
    expect(warnings).toContain("Toilet width not annotated");
  });

  it("counts doors and windows per room and groups the schedule by size", () => {
    const { draft } = draftFromExtraction(extractionFixture());
    const living = draft.rooms.find((room) => room.name === "LIVING ROOM")!;
    expect(living.doors).toBe(1);
    expect(living.windows).toBe(2);
    const windows = draft.openings.filter((opening) => opening.kind === "window");
    expect(windows).toHaveLength(1);
    expect(windows[0]).toMatchObject({ widthMm: 1200, heightMm: 1200, quantity: 3 });
    expect(windows[0].rooms).toEqual(["BEDROOM", "LIVING ROOM"]);
    expect(draft.openings.filter((opening) => opening.kind === "door").map((o) => o.widthMm).sort()).toEqual([1200, 900]);
  });

  it("takes a ceiling height the drawing states consistently, and the roof", () => {
    const { draft } = draftFromExtraction(extractionFixture());
    expect(draft.ceilingHeightM).toBe(2.9);
    expect(draft.roofStyle).toBe("hip");
  });
});

describe("validateDraft", () => {
  it("blocks publishing while a room is unsized, and names the room", () => {
    const { draft } = draftFromExtraction(extractionFixture(), { name: "X", typeKey: "1br-bungalow" });
    const errors = validateDraft(draft).filter((issue) => issue.level === "error");
    expect(errors.map((issue) => issue.code)).toContain("room-unsized");
    expect(errors.find((issue) => issue.code === "room-unsized")!.message).toMatch(/TOILET/);
    expect(canPublish(draft)).toBe(false);
  });

  it("flags low-confidence reads as warnings, not errors", () => {
    const issues = validateDraft(verifiedDraft());
    expect(issues.some((issue) => issue.code === "low-confidence" && issue.level === "warning")).toBe(true);
    expect(canPublish(verifiedDraft())).toBe(true);
  });

  it("refuses an unknown type, a missing name, duplicates and absurd sizes", () => {
    const base = verifiedDraft();
    const codes = (draft: PresetDraft) => validateDraft(draft).filter((i) => i.level === "error").map((i) => i.code);
    expect(codes({ ...base, typeKey: "" })).toContain("no-type");
    expect(codes({ ...base, typeKey: "castle" })).toContain("unknown-type");
    expect(codes({ ...base, name: "  " })).toContain("no-name");
    expect(codes({ ...base, ceilingHeightM: 9 })).toContain("ceiling-out-of-range");
    expect(codes({ ...base, rooms: [] })).toContain("no-rooms");
    expect(codes({ ...base, rooms: [...base.rooms, { ...base.rooms[0], id: "dup" }] })).toContain("duplicate-room");
    expect(codes({ ...base, rooms: base.rooms.map((r, i) => (i === 0 ? { ...r, lengthM: 3600 } : r)) })).toContain("room-too-large");
    expect(codes({ ...base, rooms: base.rooms.map((r, i) => (i === 0 ? { ...r, widthM: 0.8 } : r)) })).toContain("room-too-small");
    expect(codes({ ...base, openings: [{ ...base.openings[0], widthMm: null }] })).toContain("opening-unsized");
    expect(codes({ ...base, openings: [{ ...base.openings[0], widthMm: 9000 }] })).toContain("opening-out-of-range");
  });
});

describe("planFromDraft", () => {
  it("measures the verified rooms exactly and keeps the drawing's counts", () => {
    const plan = planFromDraft(verifiedDraft(), "NG")!;
    expect(plan).not.toBeNull();
    // 3.6x3.6 + 4.8x3.6 + 3.0x2.4 + 1.8x1.5
    expect(plan.floorAreaM2).toBeCloseTo(12.96 + 17.28 + 7.2 + 2.7, 2);
    const living = plan.rooms.find((room) => room.name === "LIVING ROOM")!;
    expect(living.windows).toBe(2);
    expect(living.doors).toBe(1);
    expect(plan.rooms.every((room) => room.ceilingHeightM === 2.9)).toBe(true);
    expect(plan.preset.wallHeightM).toBe(2.9);
    expect(plan.roofStyle).toBe("hip");
    expect(plan.source).toBe("published");
    expect(plan.name).toBe("Economy C · Ante-room bungalow");
    // The verified schedule, not the standard sizes, is the opening list.
    expect(plan.openings.reduce((n, o) => n + o.quantity, 0)).toBe(5);
    expect(plan.walls.find((w) => w.kind === "external")!.lengthM).toBeGreaterThan(0);
  });

  it("derives standard openings from the counts when no schedule is given", () => {
    const plan = planFromDraft({ ...verifiedDraft(), openings: [] }, "NG")!;
    expect(plan.openings.length).toBeGreaterThan(0);
    expect(plan.openings.every((opening) => opening.widthMm > 0)).toBe(true);
  });

  it("is priced by the same engines as the catalogue in Nigeria", () => {
    const plan = planFromDraft(verifiedDraft(), "NG")!;
    const price = planPrice(plan, "NG", { fresh: true });
    expect(price).not.toBeNull();
    expect(price!.currency).toBe("NGN");
    expect(price!.total).toBeGreaterThan(0);
    expect(price!.perM2).toBeCloseTo(price!.total / plan.floorAreaM2, 6);
  });

  it("a bigger verified room costs more", () => {
    const small = planPrice(planFromDraft(verifiedDraft(), "NG")!, "NG", { fresh: true })!;
    const bigger = verifiedDraft();
    bigger.rooms = bigger.rooms.map((room) => (room.name === "BEDROOM" ? { ...room, lengthM: 5, widthM: 4.5 } : room));
    const large = planPrice(planFromDraft(bigger, "NG")!, "NG", { fresh: true })!;
    expect(large.total).toBeGreaterThan(small.total);
  });

  it("returns null with no type or no sized rooms", () => {
    expect(planFromDraft(emptyDraft(), "NG")).toBeNull();
    expect(planFromDraft({ ...verifiedDraft(), typeKey: "castle" }, "NG")).toBeNull();
  });
});

describe("rows and the registry", () => {
  const row = (): PublishedPresetRow => ({
    id: "row-1",
    ...rowForDraft(verifiedDraft(), "published"),
  }) as PublishedPresetRow;

  beforeEach(() => registerPublishedPresets([]));

  it("stores totals derived from the schedule", () => {
    const stored = rowForDraft(verifiedDraft(), "draft");
    expect(stored.slug).toBe("1br-bungalow-economy-c");
    expect(Number(stored.floor_area_m2)).toBeCloseTo(40.14, 2);
    expect(Number(stored.external_wall_m)).toBeGreaterThan(0);
    expect(Number(stored.wall_area_m2)).toBeGreaterThan(0);
    expect(stored.ceiling_height_m).toBe(2.9);
  });

  it("round-trips a row back into the same draft", () => {
    const back = draftFromRow(row());
    expect(back.rooms).toHaveLength(4);
    expect(back.typeKey).toBe("1br-bungalow");
    expect(planFromRecord(row(), "NG")!.floorAreaM2).toBe(planFromDraft(verifiedDraft(), "NG")!.floorAreaM2);
  });

  it("joins the catalogue plans only once published", () => {
    const programme = findBuildingTypeProgramme("1br-bungalow")!;
    const catalogue = buildPlanSpecifications(programme, "NG").length;
    expect(plansForProgramme(programme, "NG")).toHaveLength(catalogue);
    registerPublishedPresets([{ ...row(), status: "draft" }]);
    expect(plansForProgramme(programme, "NG")).toHaveLength(catalogue);
    registerPublishedPresets([row()]);
    const plans = plansForProgramme(programme, "NG");
    expect(plans).toHaveLength(catalogue + 1);
    expect(plans[plans.length - 1].id).toBe(publishedPlanId("1br-bungalow-economy-c"));
    // Other types are untouched.
    const other = findBuildingTypeProgramme("2br-bungalow")!;
    expect(plansForProgramme(other, "NG")).toHaveLength(buildPlanSpecifications(other, "NG").length);
  });

  it("resolves from a plan link, but only for the type it belongs to", () => {
    registerPublishedPresets([row()]);
    const id = publishedPlanId(slugFor(verifiedDraft()));
    expect(resolvePlanFromQuery("1br-bungalow", id, "NG")?.name).toBe("Economy C · Ante-room bungalow");
    expect(resolvePlanFromQuery("2br-bungalow", id, "NG")).toBeNull();
    expect(findPublishedPlan("1br-bungalow", "published-nope", "NG")).toBeNull();
    // Catalogue links keep working.
    expect(resolvePlanFromQuery("1br-bungalow", "1br-bungalow-economy-a", "NG")?.id).toBe("1br-bungalow-economy-a");
  });
});
