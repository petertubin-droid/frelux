import { describe, expect, it } from "vitest";

import {
  DOOR_STYLES,
  WINDOW_STYLES,
  openingStyleIssues,
  openingStyleNoun,
  openingStyleOf,
  panesOf,
  styleDefaultWidthMm,
  styleFitsCategory,
  styleMinWidthMm,
  styleOptionsFor,
  widthForStyleChange,
} from "@/lib/plans/opening-styles";
import { openingMarks } from "@/lib/plans/preset-marks";
import {
  addOpening,
  emptyPreset,
  openingSchedule,
  parsePreset,
  serializePreset,
  updateOpening,
  validatePreset,
  type PresetDocument,
  type PresetOpening,
  type PresetRoom,
} from "@/lib/plans/preset-document";
import { openingDefaultsForMarket } from "@/lib/estimation/openings";

const room = (over: Partial<PresetRoom> = {}): PresetRoom => ({
  id: "r1",
  name: "Lounge",
  spaceType: "living_room" as PresetRoom["spaceType"],
  x: 0,
  y: 0,
  w: 5,
  h: 4,
  ceilingM: 3,
  doors: 0,
  windows: 0,
  floor: 0,
  openings: [],
  ...over,
});

const door = (over: Partial<PresetOpening> = {}): PresetOpening => ({
  id: "o1",
  category: "internal_door",
  widthMm: 900,
  heightMm: 2100,
  count: 1,
  wall: "south",
  offsetMm: 1000,
  ...over,
});

const doc = (rooms: PresetRoom[]): PresetDocument => ({
  ...emptyPreset("Styles", "NG"),
  rooms,
});

describe("opening styles", () => {
  it("reads unstyled openings as the plain style of their category", () => {
    expect(openingStyleOf(door())).toBe("single");
    expect(openingStyleOf(door({ category: "window" }))).toBe("casement");
    // A style left behind by a category change does not apply.
    expect(openingStyleOf(door({ category: "window", style: "pocket" }))).toBe(
      "casement",
    );
  });

  it("offers door styles to doors and window styles to windows only", () => {
    expect(styleOptionsFor("internal_door").map((o) => o.value)).toEqual([
      ...DOOR_STYLES,
    ]);
    expect(styleOptionsFor("entrance_door").map((o) => o.value)).toEqual([
      ...DOOR_STYLES,
    ]);
    expect(styleOptionsFor("window").map((o) => o.value)).toEqual([
      ...WINDOW_STYLES,
    ]);
    expect(styleFitsCategory("louvre", "internal_door")).toBe(false);
    expect(styleFitsCategory("bifold", "window")).toBe(false);
  });

  it("names styled openings for the schedule", () => {
    expect(openingStyleNoun(door({ style: "double" }))).toBe("Double door");
    expect(
      openingStyleNoun(door({ category: "entrance_door", style: "double" })),
    ).toBe("Entrance double door");
    expect(openingStyleNoun(door({ category: "entrance_door" }))).toBe(
      "Entrance door",
    );
    expect(
      openingStyleNoun(door({ category: "window", style: "louvre" })),
    ).toBe("Louvre window");
  });

  it("counts panes and leaves sensibly", () => {
    expect(panesOf(door({ style: "double" }))).toBe(2);
    expect(panesOf(door({ style: "single", panes: 4 }))).toBe(1);
    expect(panesOf(door({ style: "bifold", widthMm: 2400 }))).toBe(4);
    expect(panesOf(door({ category: "window", widthMm: 1200 }))).toBe(2);
    expect(panesOf(door({ category: "window", style: "fixed" }))).toBe(1);
    expect(
      panesOf(door({ category: "window", style: "sliding", panes: 1 })),
    ).toBe(2);
    expect(panesOf(door({ category: "window", panes: 99 }))).toBe(8);
  });

  it("sizes wide styles in each market's own units", () => {
    const ng = openingDefaultsForMarket("NG").internal_door.widthMm;
    const us = openingDefaultsForMarket("US").internal_door.widthMm;
    expect(styleDefaultWidthMm("double", "internal_door", "US", us)).toBe(1524);
    expect(styleDefaultWidthMm("double", "internal_door", "NG", ng)).toBe(1500);
    expect(styleDefaultWidthMm("sliding", "entrance_door", "CA", us)).toBe(
      1829,
    );
    expect(styleDefaultWidthMm("single", "internal_door", "NG", ng)).toBe(ng);
    expect(styleDefaultWidthMm("sliding", "window", "GB", 1200)).toBe(1500);
  });

  it("widens a door switched to a style it is too narrow for, and keeps one wide enough", () => {
    expect(
      widthForStyleChange(door({ widthMm: 750 }), "double", "NG", 750),
    ).toBe(1500);
    expect(
      widthForStyleChange(door({ widthMm: 1600 }), "double", "NG", 750),
    ).toBe(1600);
    expect(
      widthForStyleChange(door({ widthMm: 750 }), "pocket", "NG", 750),
    ).toBe(750);
  });

  it("flags a pair of leaves too narrow to walk through", () => {
    const issues = openingStyleIssues(
      door({ style: "double", widthMm: 800 }),
      5000,
      [],
    );
    expect(issues.map((i) => i.code)).toContain("opening-style-too-narrow");
    expect(styleMinWidthMm(door({ style: "double" }))).toBe(1000);
  });

  it("flags a pocket door with no wall to slide into, on the side it slides to", () => {
    const pocket = door({ style: "pocket", offsetMm: 300, widthMm: 800 });
    expect(
      openingStyleIssues(pocket, 5000, [pocket]).map((i) => i.code),
    ).toContain("pocket-no-wall");
    const flipped = { ...pocket, hinge: "end" as const };
    expect(openingStyleIssues(flipped, 5000, [flipped])).toEqual([]);
    // A window in the cavity's way blocks it too.
    const roomy = door({ style: "pocket", offsetMm: 2000, widthMm: 800 });
    const window = door({
      id: "w",
      category: "window",
      offsetMm: 1500,
      widthMm: 400,
    });
    expect(
      openingStyleIssues(roomy, 5000, [roomy, window]).map((i) => i.code),
    ).toContain("pocket-no-wall");
  });

  it("flags an archway used as the way in, and panes glass is not cut to", () => {
    expect(
      openingStyleIssues(
        door({ category: "entrance_door", style: "archway" }),
        5000,
        [],
      ).map((i) => i.code),
    ).toContain("entrance-archway");
    expect(
      openingStyleIssues(
        door({ category: "window", widthMm: 3000, style: "fixed", panes: 1 }),
        5000,
        [],
      ).map((i) => i.code),
    ).toContain("window-panes");
  });
});

describe("styled openings in the plan document", () => {
  it("places a styled opening, keeps the style through save and load, and drops a malformed one", () => {
    let plan = doc([room()]);
    plan = addOpening(
      plan,
      "r1",
      {
        category: "internal_door",
        wall: "south",
        widthMm: 1500,
        style: "double",
      },
      "NG",
    );
    plan = addOpening(
      plan,
      "r1",
      {
        category: "window",
        wall: "north",
        widthMm: 1800,
        style: "louvre",
        panes: 3,
      },
      "NG",
    );
    const restored = parsePreset(serializePreset(plan))!;
    const openings = restored.rooms[0].openings!;
    expect(openings.map((o) => [o.style, o.panes])).toEqual([
      ["double", undefined],
      ["louvre", 3],
    ]);
    const raw = JSON.parse(serializePreset(plan));
    raw.rooms[0].openings[0].style = "louvre"; // not a door style
    raw.rooms[0].openings[1].panes = -2;
    const cleaned = parsePreset(JSON.stringify(raw))!;
    expect(cleaned.rooms[0].openings![0].style).toBeUndefined();
    expect(cleaned.rooms[0].openings![1].panes).toBeUndefined();
  });

  it("drops a style when the category changes under it", () => {
    let plan = doc([
      room({ openings: [door({ style: "pocket", hinge: "end" })] }),
    ]);
    plan = updateOpening(plan, "r1", "o1", { category: "window" });
    expect(plan.rooms[0].openings![0].style).toBeUndefined();
    plan = updateOpening(plan, "r1", "o1", { style: "sliding", panes: 2.6 });
    expect(plan.rooms[0].openings![0]).toMatchObject({
      style: "sliding",
      panes: 3,
    });
  });

  it("reports style problems through the plan's own validation, naming the room", () => {
    const plan = doc([
      room({ openings: [door({ style: "double", widthMm: 800 })] }),
    ]);
    const issue = validatePreset(plan).find(
      (entry) => entry.code === "opening-style-too-narrow",
    );
    expect(issue?.level).toBe("error");
    expect(issue?.message).toMatch(/^Lounge: /);
    expect(issue?.roomIds).toEqual(["r1"]);
  });

  it("never changes what the schedule prices", () => {
    const plain = doc([room({ openings: [door({ widthMm: 1500 })] })]);
    const styled = doc([
      room({ openings: [door({ widthMm: 1500, style: "double" })] }),
    ]);
    const strip = (groups: ReturnType<typeof openingSchedule>) =>
      groups.map(({ category, widthMm, heightMm, count }) => ({
        category,
        widthMm,
        heightMm,
        count,
      }));
    expect(strip(openingSchedule(styled))).toEqual(
      strip(openingSchedule(plain)),
    );
  });
});

describe("styled marks", () => {
  const host = room();
  const kinds = (marks: ReturnType<typeof openingMarks>) =>
    marks.map((mark) => mark.role);

  it("draws a single leaf exactly as before styles existed", () => {
    const marks = openingMarks(host, door());
    expect(kinds(marks)).toEqual(["leaf", "swing"]);
  });

  it("draws a pair as two leaves meeting in the middle", () => {
    const marks = openingMarks(host, door({ style: "double", widthMm: 1600 }));
    expect(kinds(marks)).toEqual(["leaf", "swing", "leaf", "swing"]);
    const leaves = marks.filter((m) => m.role === "leaf") as Array<
      Extract<ReturnType<typeof openingMarks>[number], { type: "line" }>
    >;
    // South wall, swinging in: leaves stand up from y = 4 by 0.8 m each.
    expect(leaves.map((l) => [l.x1, l.y1, l.y2])).toEqual([
      [1, 4, 3.2],
      [2.6, 4, 3.2],
    ]);
  });

  it("swings a pair outward when asked", () => {
    const marks = openingMarks(
      host,
      door({ style: "double", widthMm: 1600, swing: "out" }),
    );
    const leaf = marks[0] as Extract<
      ReturnType<typeof openingMarks>[number],
      { type: "line" }
    >;
    expect(leaf.y2).toBeCloseTo(4.8);
  });

  it("draws sliders, pockets, bifolds and archways with no swing arc", () => {
    for (const style of ["sliding", "pocket", "bifold", "archway"] as const) {
      const marks = openingMarks(host, door({ style, widthMm: 1800 }));
      expect(kinds(marks)).not.toContain("swing");
      expect(marks.length).toBeGreaterThan(0);
    }
    expect(kinds(openingMarks(host, door({ style: "pocket" })))).toContain(
      "pocket",
    );
    expect(kinds(openingMarks(host, door({ style: "archway" })))).toContain(
      "head",
    );
  });

  it("puts a pocket's cavity on the side it slides to", () => {
    const near = openingMarks(
      host,
      door({ style: "pocket", offsetMm: 2000, widthMm: 800 }),
    );
    const far = openingMarks(
      host,
      door({ style: "pocket", offsetMm: 2000, widthMm: 800, hinge: "end" }),
    );
    const cavityX = (marks: ReturnType<typeof openingMarks>) =>
      (marks.find((m) => m.role === "pocket") as { x2: number }).x2;
    expect(cavityX(near)).toBeCloseTo(1.2);
    expect(cavityX(far)).toBeCloseTo(3.6);
  });

  it("divides a window into its panes and draws louvre blades", () => {
    const casement = openingMarks(
      host,
      door({ category: "window", widthMm: 1800, panes: 3, wall: "north" }),
    );
    expect(kinds(casement).filter((k) => k === "pane")).toHaveLength(2);
    const louvre = openingMarks(
      host,
      door({
        category: "window",
        widthMm: 1200,
        style: "louvre",
        wall: "north",
      }),
    );
    expect(
      kinds(louvre).filter((k) => k === "louvre").length,
    ).toBeGreaterThanOrEqual(10);
    const fixed = openingMarks(
      host,
      door({ category: "window", style: "fixed", wall: "north" }),
    );
    expect(kinds(fixed)).toContain("glass");
    const sliding = openingMarks(
      host,
      door({ category: "window", style: "sliding", wall: "north" }),
    );
    expect(kinds(sliding).filter((k) => k === "sash")).toHaveLength(2);
  });

  it("keeps every mark on or beside its wall, inside the opening's span", () => {
    for (const wall of ["north", "east", "south", "west"] as const) {
      for (const style of [
        "single",
        "double",
        "sliding",
        "bifold",
        "archway",
      ] as const) {
        const opening = door({ wall, style, widthMm: 1600, offsetMm: 500 });
        for (const mark of openingMarks(host, opening)) {
          if (mark.type !== "line") continue;
          for (const [x, y] of [
            [mark.x1, mark.y1],
            [mark.x2, mark.y2],
          ]) {
            expect(x).toBeGreaterThanOrEqual(-1);
            expect(x).toBeLessThanOrEqual(host.w + 1);
            expect(y).toBeGreaterThanOrEqual(-1);
            expect(y).toBeLessThanOrEqual(host.h + 1);
          }
        }
      }
    }
  });
});
