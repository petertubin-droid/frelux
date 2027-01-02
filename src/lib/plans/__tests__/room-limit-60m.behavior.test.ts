/**
 * The 60 m single-side limit, end to end (2027-01-02).
 *
 * Hand edits already allowed 60 m. Generated layouts, plans read from images,
 * published templates and floor scaling still stopped at 30 m, so a 45 m hall a
 * person could draw was shrunk, capped or refused everywhere else. These tests
 * follow a long hall through each of those paths, and check the guards that
 * the limit is there for still work above 60 m.
 */
import { describe, expect, it } from "vitest";

import { buildDocumentFromOcr } from "../ocr/build";
import type { OcrInterpretation } from "../ocr/types";
import { MAX_PLAUSIBLE_M } from "../ocr/units";
import {
  PLAN_EDIT_MAX_ROOM_M,
  PRESET_MAX_ROOM_M,
  documentFromPlan,
  scaleFloorPlan,
  validatePreset,
  type PresetDocument,
} from "../preset-document";
import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications } from "../plan-presets";
import { validateDraft, draftFromExtraction, planFromDraft, type PresetDraft } from "../published-presets";
import { extractionFixture } from "./plan-preset-fixtures";

const ocrRoom = (
  name: string,
  spaceType: string,
  widthM: number,
  lengthM: number,
): OcrInterpretation["rooms"][number] => ({
  name,
  spaceType,
  widthM,
  lengthM,
  confidence: 88,
  raw: `${name} ${widthM} x ${lengthM}`,
});

const reading = (rooms: OcrInterpretation["rooms"]): OcrInterpretation => ({
  rooms,
  unresolvedLabels: [],
  unnamedDimensions: [],
  rejectedText: [],
  unsizedOpenings: [],
  areaOnlyRooms: [],
  duplicateDimensions: [],
  faintDimensions: [],
  confidence: 88,
});

const errors = (doc: PresetDocument) =>
  validatePreset(doc).filter((issue) => issue.level === "error");

describe("one limit for every path", () => {
  it("is 60 m for the board, generated plans, reading and publishing", () => {
    expect(PLAN_EDIT_MAX_ROOM_M).toBe(60);
    expect(PRESET_MAX_ROOM_M).toBe(PLAN_EDIT_MAX_ROOM_M);
    // The reader never kept a size the board would then throw away.
    expect(MAX_PLAUSIBLE_M).toBeLessThanOrEqual(PRESET_MAX_ROOM_M);
  });
});

describe("reading a plan from an image", () => {
  it("keeps a 45 m hall at 45 m and does not report it as capped", () => {
    const { document, capped } = buildDocumentFromOcr(
      reading([ocrRoom("Church Hall", "other", 18, 45)]),
    );
    const hall = document.rooms[0];
    expect(Math.max(hall.w, hall.h)).toBeCloseTo(45, 3);
    expect(Math.min(hall.w, hall.h)).toBeCloseTo(18, 3);
    expect(capped).toEqual([]);
    expect(errors(document)).toEqual([]);
  });

  it("still caps and names a size above 60 m as a probable misread", () => {
    const { document, capped } = buildDocumentFromOcr(
      reading([
        ocrRoom("Hall", "other", 4, 75),
        ocrRoom("Office", "office", 3.6, 4.2),
      ]),
    );
    expect(capped).toEqual(["Hall"]);
    const hall = document.rooms.find((room) => room.name === "Hall")!;
    expect(Math.max(hall.w, hall.h)).toBeLessThanOrEqual(60 + 1e-9);
    expect(errors(document)).toEqual([]);
  });

  it("treats exactly 60 m as legal, not capped", () => {
    const { document, capped } = buildDocumentFromOcr(
      reading([ocrRoom("Warehouse Bay", "other", 20, 60)]),
    );
    expect(capped).toEqual([]);
    expect(Math.max(document.rooms[0].w, document.rooms[0].h)).toBeCloseTo(60, 3);
    expect(errors(document)).toEqual([]);
  });
});

describe("published templates", () => {
  const base = (): PresetDraft => {
    const { draft } = draftFromExtraction(extractionFixture(), {
      name: "Long hall",
      typeKey: "1br-bungalow",
      tier: "economy",
      variantLabel: "C",
      sourceImageUrl: "https://storage.example/plan-presets/drawings/a.png",
      sourceImagePath: "drawings/a.png",
    });
    return {
      ...draft,
      rooms: draft.rooms.map((room) => ({
        ...room,
        lengthM: room.lengthM ?? 3,
        widthM: room.widthM ?? 3,
      })),
    };
  };
  const withFirst = (patch: Partial<PresetDraft["rooms"][number]>) => {
    const draft = base();
    return {
      ...draft,
      rooms: draft.rooms.map((room, i) => (i === 0 ? { ...room, ...patch } : room)),
    };
  };
  const tooLarge = (draft: PresetDraft) =>
    validateDraft(draft).filter((issue) => issue.code === "room-too-large");

  it("accepts a 45 m side", () => {
    expect(tooLarge(withFirst({ lengthM: 45, widthM: 12 }))).toEqual([]);
  });

  it("refuses a side just over 60 m and quotes the 60 m limit", () => {
    const issues = tooLarge(withFirst({ lengthM: 60.5 }));
    expect(issues).toHaveLength(1);
    expect(issues[0].level).toBe("error");
    expect(issues[0].message).toContain("60 m");
    expect(issues[0].message).toContain("mm vs m");
  });

  it("still catches millimetres typed as metres", () => {
    expect(tooLarge(withFirst({ lengthM: 3600 }))).toHaveLength(1);
    expect(tooLarge(withFirst({ widthM: 4500 }))).toHaveLength(1);
  });

  it("opens a published 45 m hall in the studio without splitting or errors", () => {
    const draft = withFirst({ lengthM: 45, widthM: 12 });
    const plan = planFromDraft(draft, "NG");
    expect(plan).toBeTruthy();
    const doc = documentFromPlan(plan!);
    const longest = Math.max(...doc.rooms.map((room) => Math.max(room.w, room.h)));
    expect(longest).toBeCloseTo(45, 2);
    expect(doc.rooms.length).toBe(draft.rooms.length);
    expect(errors(doc)).toEqual([]);
  });
});

describe("scaling a floor", () => {
  const hall = (w: number, h: number): PresetDocument =>
    ({
      version: 1,
      name: "Hall",
      rooms: [
        { id: "hall", name: "Hall", spaceType: "other", x: 0, y: 0, w, h, ceilingM: 4, doors: 1, windows: 0 },
      ],
    }) as unknown as PresetDocument;

  it("no longer shrinks a 45 m hand-drawn hall to 30 m when the floor is scaled up", () => {
    const scaled = scaleFloorPlan(hall(45, 10), 0, 1.1);
    expect(scaled.rooms[0].w).toBeCloseTo(49.5, 2);
    expect(scaled.rooms[0].h).toBeCloseTo(11, 2);
  });

  it("stops at 60 m rather than scaling past the limit", () => {
    const scaled = scaleFloorPlan(hall(50, 10), 0, 1.5);
    expect(scaled.rooms[0].w).toBeLessThanOrEqual(60 + 1e-9);
    expect(scaled.rooms[0].w).toBeGreaterThan(59.9);
  });
});

describe("generated layouts", () => {
  it("every catalogue plan still opens with no errors and no side over 60 m", () => {
    const failing: string[] = [];
    for (const market of ["NG", "US", "GB"]) {
      for (const type of BUILDING_TYPE_CATALOGUE) {
        for (const plan of buildPlanSpecifications(type, market)) {
          const doc = documentFromPlan(plan);
          for (const issue of errors(doc)) failing.push(`${market}/${type.key}: ${issue.message}`);
          for (const room of doc.rooms) {
            if (Math.max(room.w, room.h) > 60 + 1e-6)
              failing.push(`${market}/${type.key}: ${room.name} over 60 m`);
          }
        }
      }
    }
    expect(failing).toEqual([]);
  });
});
