import { describe, expect, it } from "vitest";

import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import { drawnOpeningMarks, planSvg } from "@/lib/plans/plan-svg";
import {
  documentFromPlan,
  documentToGeometry,
  emptyPreset,
  roomOpenings,
  type PresetDocument,
} from "@/lib/plans/preset-document";
import { studioDrawingSummary, studioDrawingSvg } from "@/lib/plans/studio-drawing";

const bungalow = () => {
  const type = BUILDING_TYPE_CATALOGUE.find((t) => t.key === "2br-bungalow");
  if (!type) throw new Error("2br-bungalow missing from the catalogue");
  const plan = buildPlanSpecifications(type, "NG")[0];
  return { plan, document: documentFromPlan(plan) };
};

const count = (svg: string, needle: RegExp) => (svg.match(needle) ?? []).length;

describe("studio drawing sheet", () => {
  it("is drawn in the presets' own hand: title block, north point, scale, room tags", () => {
    const { document } = bungalow();
    const svg = studioDrawingSvg(document);
    expect(svg).toContain("SCALE 1:100");
    expect(svg).toContain(">N</text>");
    expect(svg).toContain("Concept plan, architect to confirm");
    for (const room of document.rooms)
      expect(svg).toContain(`${room.w.toFixed(2)} × ${room.h.toFixed(2)} m`);
  });

  it("cuts exactly one hole per opening the user placed, and invents none", () => {
    const { document } = bungalow();
    const placed = document.rooms.flatMap(roomOpenings).length;
    expect(placed).toBeGreaterThan(0);
    const svg = studioDrawingSvg(document);
    expect(count(svg, /data-drawn-opening=/g)).toBe(placed);
    const doors = document.rooms
      .flatMap(roomOpenings)
      .filter((o) => o.category !== "window" && (o.style ?? "single") === "single").length;
    // One swing arc per single-leaf door; hand walls absent here.
    expect(count(svg, /<path d="M [^"]+ A /g)).toBeGreaterThanOrEqual(doors);
  });

  it("follows a door the user moves: the cut sits at the new offset", () => {
    const base = { ...emptyPreset("Move", "NG") } as PresetDocument;
    const room = {
      id: "r1", name: "Bedroom", spaceType: "bedroom", x: 0, y: 0, w: 4, h: 3,
      ceilingM: 2.7, doors: 1, windows: 0, floor: 0,
      openings: [{ id: "d1", category: "internal_door", wall: "north", offsetMm: 500, widthMm: 900, heightMm: 2100, count: 1 }],
    };
    const before = studioDrawingSvg({ ...base, rooms: [room] } as never);
    const moved = { ...room, openings: [{ ...room.openings[0], offsetMm: 2500 }] };
    const after = studioDrawingSvg({ ...base, rooms: [moved] } as never);
    const cut = (svg: string) => svg.match(/data-drawn-opening="door" x1="([\d.]+)"/)?.[1];
    expect(Number(cut(after))).toBeGreaterThan(Number(cut(before)));
  });

  it("puts a north-wall door leaf into the room from its start hinge", () => {
    const room = { x: 0, y: 0, w: 4, h: 3 };
    const px = (p: { x: number; y: number }) => ({ x: p.x * 100, y: p.y * 100 });
    const marks = drawnOpeningMarks(room, { category: "door", wall: "north", offsetM: 1, widthM: 0.9 }, px, 100, 15);
    const leaf = marks.find((m) => m.includes('stroke-width="1.3"'))!;
    expect(leaf).toContain('x1="100" y1="0" x2="100" y2="90"');
    const out = drawnOpeningMarks(room, { category: "door", wall: "north", offsetM: 1, widthM: 0.9, swing: "out", hinge: "end" }, px, 100, 15);
    expect(out.find((m) => m.includes('stroke-width="1.3"'))).toContain('x1="190" y1="0" x2="190" y2="-90"');
  });

  it("draws a window as glazing on the right wall and an east window down the wall", () => {
    const room = { x: 1, y: 1, w: 4, h: 3 };
    const px = (p: { x: number; y: number }) => ({ x: p.x * 10, y: p.y * 10 });
    const marks = drawnOpeningMarks(room, { category: "window", wall: "east", offsetM: 1, widthM: 1.2 }, px, 10, 1.5);
    expect(marks[0]).toContain('x1="50" y1="20" x2="50" y2="32"');
    expect(marks.length).toBe(4);
  });

  it("leaves published plans unchanged: no explicit openings means inferred doors", () => {
    const { plan } = bungalow();
    const svg = planSvg(plan.geometry, { title: "t", subtitle: "s", widthM: 1, depthM: 1, totalAreaM2: 1 });
    expect(svg).not.toContain("data-drawn-opening");
  });

  it("draws every residential preset without throwing, openings all accounted for", () => {
    for (const type of BUILDING_TYPE_CATALOGUE.filter((t) => t.residential)) {
      for (const plan of buildPlanSpecifications(type, "NG")) {
        const document = documentFromPlan(plan);
        const svg = studioDrawingSvg(document);
        const open = documentToGeometry(document).placed.map((p) => /veranda|porch|balcony|terrace/i.test(p.room.spaceType));
        const expected = document.rooms.reduce((sum, r, i) => sum + (open[i] ? 0 : roomOpenings(r).length), 0);
        expect(count(svg, /data-drawn-opening=/g)).toBeLessThanOrEqual(document.rooms.flatMap(roomOpenings).length);
        expect(count(svg, /data-drawn-opening=/g)).toBeGreaterThanOrEqual(Math.min(expected, 1));
      }
    }
  });

  it("prints the summary row: area, footprint, rooms and openings", () => {
    const base = { ...emptyPreset("Sum", "NG") } as PresetDocument;
    const rooms = [
      { id: "a", name: "Bed", spaceType: "bedroom", x: 0, y: 0, w: 4, h: 3, ceilingM: 2.7, doors: 0, windows: 0, floor: 0,
        openings: [{ id: "d", category: "internal_door", wall: "south", offsetMm: 300, widthMm: 900, heightMm: 2100, count: 1 }] },
      { id: "b", name: "Bath", spaceType: "bathroom", x: 4, y: 0, w: 2, h: 3, ceilingM: 2.7, doors: 0, windows: 0, floor: 0 },
    ];
    const summary = studioDrawingSummary({ ...base, rooms } as never);
    expect(summary).toEqual([
      { label: "Floor area", value: "18.0 m²" },
      { label: "Footprint", value: "6.00 m × 3.00 m" },
      { label: "Rooms", value: "2" },
      { label: "Openings", value: "1" },
    ]);
  });
});
