// Frameless glass windows: the normal one and the tall floor-to-ceiling one
// used on duplex corners and stair walls. Hand-worked sizes throughout.
import { describe, expect, it } from "vitest";
import {
  openingStyleIssues,
  openingStyleNoun,
  panesOf,
  sizeForStyleChange,
  styleOptionsFor,
  styleFitsCategory,
} from "@/lib/plans/opening-styles";
import { openingMarks } from "@/lib/plans/preset-marks";
import { buildPresetShell } from "@/lib/plans/preset-shell-scene";
import { validatePreset } from "@/lib/plans/preset-document";
import type {
  PresetDocument,
  PresetOpening,
  PresetRoom,
} from "@/lib/plans/preset-document";

const room = (openings: Partial<PresetOpening>[]): PresetRoom =>
  ({
    id: "r1",
    name: "Living",
    spaceType: "living",
    x: 0,
    y: 0,
    w: 6,
    h: 4,
    ceilingM: 3,
    floor: 0,
    openings: openings.map((o, i) => ({
      id: `o${i}`,
      category: "window",
      wall: "south",
      widthMm: 1200,
      heightMm: 1200,
      sillMm: 900,
      offsetMm: 1000,
      ...o,
    })),
  }) as unknown as PresetRoom;

const base = {
  id: "w",
  wall: "south" as const,
  offsetMm: 0,
  category: "window" as const,
};

describe("frameless glass window styles", () => {
  it("are offered for windows only, with plain names", () => {
    const values = styleOptionsFor("window").map((o) => o.value);
    expect(values).toContain("frameless");
    expect(values).toContain("frameless_tall");
    expect(
      styleOptionsFor("window").find((o) => o.value === "frameless_tall")
        ?.label,
    ).toBe("Tall frameless glass (floor to ceiling)");
    expect(styleFitsCategory("frameless", "internal_door")).toBe(false);
    expect(
      openingStyleNoun({ ...base, widthMm: 1200, style: "frameless" }),
    ).toBe("Frameless glass window");
    expect(
      openingStyleNoun({ ...base, widthMm: 1200, style: "frameless_tall" }),
    ).toBe("Tall frameless glass");
  });

  it("panels: one sheet up to 2400 mm, 3000 mm splits in 2, 5000 mm in 3", () => {
    expect(panesOf({ ...base, widthMm: 2400, style: "frameless" })).toBe(1);
    expect(panesOf({ ...base, widthMm: 3000, style: "frameless_tall" })).toBe(
      2,
    );
    expect(panesOf({ ...base, widthMm: 5000, style: "frameless_tall" })).toBe(
      3,
    );
  });

  it("a 2400 mm single panel passes; 3000 mm forced into one panel is flagged", () => {
    expect(
      openingStyleIssues(
        { ...base, widthMm: 2400, style: "frameless", panes: 1 },
        6000,
        [],
      ),
    ).toEqual([]);
    const issues = openingStyleIssues(
      { ...base, widthMm: 3000, style: "frameless", panes: 1 },
      6000,
      [],
    );
    expect(issues.map((i) => i.code)).toEqual(["window-panes"]);
    expect(issues[0].message).toContain("2400 mm");
  });

  it("choosing tall glass in a 3.0 m room makes it 3000 mm from the floor; switching back restores 1200 on a 900 sill", () => {
    const tall = sizeForStyleChange(
      { category: "window", heightMm: 1200, sillMm: 900, style: "casement" },
      "frameless_tall",
      3000,
      { heightMm: 1200, sillMm: 900 },
    );
    expect(tall).toEqual({ heightMm: 3000, sillMm: 0 });
    expect(
      sizeForStyleChange(
        { category: "window", ...tall, style: "frameless_tall" },
        "casement",
        3000,
        {
          heightMm: 1200,
          sillMm: 900,
        },
      ),
    ).toEqual({ heightMm: 1200, sillMm: 900 });
    // Normal frameless keeps whatever size the window already had.
    expect(
      sizeForStyleChange(
        { category: "window", heightMm: 1500, sillMm: 600, style: "casement" },
        "frameless",
        3000,
        {
          heightMm: 1200,
          sillMm: 900,
        },
      ),
    ).toEqual({ heightMm: 1500, sillMm: 600 });
  });

  it("tall glass on a 900 mm sill is flagged; floor to ceiling is not", () => {
    const short = openingStyleIssues(
      {
        ...base,
        widthMm: 1200,
        style: "frameless_tall",
        heightMm: 1200,
        sillMm: 900,
      },
      6000,
      [],
    );
    expect(short.map((i) => i.code)).toEqual(["frameless-tall-short"]);
    expect(
      openingStyleIssues(
        {
          ...base,
          widthMm: 1200,
          style: "frameless_tall",
          heightMm: 3000,
          sillMm: 0,
        },
        6000,
        [],
      ),
    ).toEqual([]);
  });

  it("plan marks: no frame, one glass line (tall: two), a tick at each end and at each panel joint", () => {
    const r = room([
      { style: "frameless", widthMm: 1200 },
      {
        style: "frameless_tall",
        widthMm: 3000,
        offsetMm: 3000,
        heightMm: 3000,
        sillMm: 0,
      },
    ]);
    const normal = openingMarks(r, r.openings![0]);
    expect(normal.filter((m) => m.role === "frame")).toHaveLength(0);
    expect(normal.filter((m) => m.role === "glass")).toHaveLength(1);
    expect(normal.filter((m) => m.role === "jamb")).toHaveLength(2);
    expect(normal.filter((m) => m.role === "pane")).toHaveLength(0);
    const tall = openingMarks(r, r.openings![1]);
    expect(tall.filter((m) => m.role === "glass")).toHaveLength(2);
    expect(tall.filter((m) => m.role === "pane")).toHaveLength(1);
    // The joint of two 1500 mm panels sits 1.5 m along a wall starting at 3.0 m.
    const joint = tall.find((m) => m.role === "pane")!;
    expect(joint.type === "line" && joint.x1).toBeCloseTo(4.5, 3);
  });

  it("3D: glass panels in a hidden channel, with no projecting sill", () => {
    const doc = {
      version: 1,
      name: "t",
      marketCode: "NG",
      rooms: [
        room([
          {
            style: "frameless_tall",
            widthMm: 3000,
            offsetMm: 1500,
            heightMm: 3000,
            sillMm: 0,
          },
        ]),
      ],
    } as unknown as PresetDocument;
    const shell = buildPresetShell(doc, "NG");
    const fills = shell.fills.filter((f) => f.category === "window");
    expect(fills.filter((f) => f.kind === "glass")).toHaveLength(2);
    expect(fills.filter((f) => f.kind === "sill")).toHaveLength(0);
    expect(fills.filter((f) => f.kind === "frame")).toHaveLength(2);
  });

  it("the plan check reports a short tall glass as a warning, not an error", () => {
    const doc = {
      version: 1,
      name: "t",
      marketCode: "NG",
      rooms: [room([{ style: "frameless_tall", heightMm: 1200, sillMm: 900 }])],
    } as unknown as PresetDocument;
    const found = validatePreset(doc).filter(
      (i) => i.code === "frameless-tall-short",
    );
    expect(found).toHaveLength(1);
    expect(found[0].level).toBe("warning");
  });
});
