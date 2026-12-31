import { describe, expect, it } from "vitest";
import {
  NIGERIAN_HOUSE_TEMPLATES,
  buildNigerianTemplateDocument,
  buildNigerianTemplatePlan,
  listNigerianTemplateSummaries,
} from "./nigerian-house-templates";
import { validatePreset } from "./preset-document";
import {
  ensuiteIssues,
  type RoomKind,
  type RoomRow,
} from "@/lib/templates/room-schedule";

function toScheduleKind(spaceType: string, name: string): RoomKind {
  const lower = name.toLowerCase();
  if (spaceType === "bedroom" && lower.includes("master")) {
    return "master_bedroom";
  }
  if (spaceType === "bedroom") return "bedroom";
  if (spaceType === "bathroom" || spaceType === "ensuite") return "bathroom";
  if (spaceType === "toilet" || spaceType === "wc") return "toilet";
  if (spaceType === "kitchen") return "kitchen";
  if (spaceType === "living" || spaceType === "living_room") return "living_room";
  if (spaceType === "dining") return "dining";
  if (spaceType === "corridor" || spaceType === "hallway") return "corridor";
  return "custom";
}

describe("nigerian-house-templates", () => {
  it("pre-loads 8 common Nigerian house templates with positive areas and rooms", () => {
    const summaries = listNigerianTemplateSummaries("NG");
    expect(summaries).toHaveLength(8);
    expect(summaries.map((s) => s.label)).toEqual(
      expect.arrayContaining([
        "2BR Bungalow",
        "3BR Bungalow",
        "4BR Bungalow",
        "3BR Duplex",
        "4BR Duplex",
        "5BR Duplex",
        "2BR Flat",
        "Self-Contained / BQ",
      ]),
    );
    for (const s of summaries) {
      expect(s.floorAreaM2).toBeGreaterThan(0);
      expect(s.roomCount).toBeGreaterThan(0);
      expect(s.displayLabel).toBe(s.label);
    }
  });

  it("builds valid, non-overlapping PresetDocuments for every Nigerian template", () => {
    for (const def of NIGERIAN_HOUSE_TEMPLATES) {
      const doc = buildNigerianTemplateDocument(def.typeKey, "NG");
      expect(doc, `${def.typeKey} should build a document`).not.toBeNull();
      const errors = validatePreset(doc!).filter(
        (issue) => issue.level === "error",
      );
      expect(
        errors,
        `${def.typeKey} validation errors: ${JSON.stringify(errors)}`,
      ).toEqual([]);
      expect(doc!.rooms.length).toBeGreaterThan(0);
      expect(doc!.name).toContain(def.label);
    }
  });

  it("satisfies the ensuite pattern for multi-bedroom residential templates", () => {
    for (const def of NIGERIAN_HOUSE_TEMPLATES) {
      if (!def.requiresEnsuite) continue;
      const plan = buildNigerianTemplatePlan(def.typeKey, "NG");
      expect(plan).not.toBeNull();
      const rows: RoomRow[] = plan!.rooms.map((room, idx) => {
        const kind = toScheduleKind(room.spaceType, room.name);
        return {
          id: `${def.typeKey}-${idx}`,
          kind,
          label: room.name,
          lengthM: room.lengthM,
          widthM: room.widthM,
          wallHeightM: room.ceilingHeightM,
          count: room.quantity,
          hasEnsuite:
            (kind === "master_bedroom" || kind === "bedroom") &&
            Boolean(room.ensuite),
          doors: room.doors,
          windows: room.windows,
        };
      });
      const issues = ensuiteIssues(rows);
      expect(
        issues,
        `${def.typeKey} ensuite issues: ${JSON.stringify(issues)}`,
      ).toEqual([]);
    }
  });

  it("adapts display labels and wall specs cleanly for non-NG markets", () => {
    const ukSummaries = listNigerianTemplateSummaries("GB");
    expect(ukSummaries).toHaveLength(8);
    expect(ukSummaries.find((s) => s.typeKey === "studio")?.displayLabel).toBe(
      "Studio Unit",
    );
    expect(
      ukSummaries.find((s) => s.typeKey === "4br-duplex")?.displayLabel,
    ).toBe("4BR Two-Storey House");
  });
});
