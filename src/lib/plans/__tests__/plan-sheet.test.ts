import { describe, expect, it } from "vitest";

import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import {
  addFloor,
  documentFromPlan,
  emptyPreset,
  roomOpenings,
  updateOpening,
  type PresetDocument,
} from "@/lib/plans/preset-document";
import { addFurniture } from "@/lib/plans/furniture";
import {
  SHEET_PAPER_MM,
  chooseScale,
  escapeXml,
  fitLabel,
  paperForMarket,
  planSheet,
  planSheets,
  sheetFileName,
} from "@/lib/plans/plan-sheet";

const parse = (svg: string) => {
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
  return doc.documentElement;
};

const bungalow = (market = "NG"): PresetDocument => {
  const type = BUILDING_TYPE_CATALOGUE.find(
    (entry) => entry.key === "3br-bungalow",
  )!;
  return documentFromPlan(buildPlanSpecifications(type, market)[0]);
};

describe("plan sheet", () => {
  it("prints on Letter in North America and A4 elsewhere", () => {
    expect(paperForMarket("US")).toBe("Letter");
    expect(paperForMarket("CA")).toBe("Letter");
    expect(paperForMarket("NG")).toBe("A4");
    expect(paperForMarket(undefined)).toBe("A4");
  });

  it("picks the largest standard scale that fits", () => {
    expect(chooseScale(14, 16, 250, 150)).toBe(125);
    expect(chooseScale(5, 4, 250, 150)).toBe(50);
    expect(chooseScale(400, 400, 250, 150)).toBe(1000);
  });

  it("draws every room, every opening and every piece of furniture of the floor, at a true scale", () => {
    let plan = bungalow();
    const lounge = plan.rooms.find((room) => /lounge/i.test(room.name))!;
    const door = roomOpenings(lounge).find((o) => o.category !== "window")!;
    plan = updateOpening(plan, lounge.id, door.id, {
      style: "double",
      widthMm: 1500,
    });
    plan = addFurniture(plan, "sofa_3", { roomId: lounge.id }).document;
    const sheet = planSheet(plan, { date: "13 Dec 2026" });
    const svg = parse(sheet.svg);
    expect(svg.querySelectorAll("[data-room]")).toHaveLength(plan.rooms.length);
    const openings = plan.rooms.reduce(
      (sum, room) => sum + roomOpenings(room).length,
      0,
    );
    expect(svg.querySelectorAll("[data-opening]")).toHaveLength(openings);
    expect(svg.querySelectorAll("[data-furniture]")).toHaveLength(1);
    expect(svg.querySelector("[data-scale-label]")!.textContent).toBe(
      `Scale 1:${sheet.scale} at A4`,
    );
    expect(svg.getAttribute("viewBox")).toBe(
      `0 0 ${SHEET_PAPER_MM.A4.w} ${SHEET_PAPER_MM.A4.h}`,
    );
    // The double door draws two leaves.
    const doubleDoor = svg.querySelector(`[data-opening="${door.id}"]`)!;
    expect(doubleDoor.querySelectorAll('[data-mark="leaf"]')).toHaveLength(2);
    // 1:scale means a room's drawn width is its real width in mm divided by the scale.
    const first = plan.rooms[0];
    const points = svg
      .querySelector(`[data-room="${first.id}"]`)!
      .getAttribute("points")!
      .split(" ")
      .map((pair) => pair.split(",").map(Number));
    const xs = points.map((p) => p[0]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(
      (first.w * 1000) / sheet.scale,
      1,
    );
    expect(svg.querySelector("[data-title-block]")!.textContent).toContain(
      "13 Dec 2026",
    );
    expect(svg.querySelector("[data-north-arrow]")).not.toBeNull();
    expect(svg.querySelector("[data-scale-bar]")).not.toBeNull();
  });

  it("keeps the whole drawing inside the paper's border", () => {
    for (const market of ["NG", "US", "GB", "DE"]) {
      const sheet = planSheet(bungalow(market));
      const svg = parse(sheet.svg);
      for (const polygon of Array.from(svg.querySelectorAll("[data-room]"))) {
        for (const pair of polygon.getAttribute("points")!.split(" ")) {
          const [x, y] = pair.split(",").map(Number);
          expect(x).toBeGreaterThan(10);
          expect(x).toBeLessThan(sheet.widthMm - 10);
          expect(y).toBeGreaterThan(10);
          expect(y).toBeLessThan(sheet.heightMm - 36);
        }
      }
    }
  });

  it("prints lengths and areas in the visitor's units", () => {
    const sheet = planSheet(bungalow("US"), {
      formatLength: (m) => `${(m * 3.28084).toFixed(1)} ft`,
      formatArea: (m2) => `${Math.round(m2 * 10.7639)} sq ft`,
    });
    expect(sheet.paper).toBe("Letter");
    expect(sheet.svg).toContain(" ft<");
    expect(sheet.svg).toContain("sq ft");
    expect(sheet.svg).not.toMatch(/\d m²/);
  });

  it("produces a sheet per floor and a sheet for an empty plan", () => {
    const two = addFloor(bungalow());
    const sheets = planSheets(two);
    expect(sheets.map((sheet) => sheet.floor)).toEqual([0, 1]);
    expect(sheets[1].svg).toContain("Floor 2 of 2");
    const empty = planSheet(emptyPreset("Blank", "NG"));
    expect(empty.svg).toContain("No rooms drawn on this floor yet.");
    parse(empty.svg);
  });

  it("escapes names so a plan called <Home & Co> still makes a valid file", () => {
    const plan = { ...bungalow(), name: `<Home & "Co">` };
    plan.rooms = plan.rooms.map((room, index) =>
      index === 0 ? { ...room, name: "Kids' <den>" } : room,
    );
    const svg = parse(planSheet(plan).svg);
    expect(svg.querySelector("[data-title-block]")!.textContent).toContain(
      `<Home & "Co">`,
    );
    expect(escapeXml(`a<b>&"'`)).toBe("a&lt;b&gt;&amp;&quot;&apos;");
  });

  it("fits a long room name inside a narrow room without breaking a word", () => {
    const fitted = fitLabel("V.W.C. (Visitors' Toilet)", 8);
    for (const line of fitted.lines) {
      expect(line.length * 0.56 * fitted.fontMm).toBeLessThanOrEqual(8);
    }
    expect(fitted.lines.join(" ").replace("…", "")).not.toMatch(/Visit$|^ors/);
    expect(fitLabel("Lounge", 40)).toEqual({ lines: ["Lounge"], fontMm: 3.2 });
    expect(fitLabel("Master Toilet & Bath", 14).lines.length).toBeGreaterThan(
      1,
    );
  });

  it("names the download after the plan", () => {
    expect(
      sheetFileName({ ...bungalow(), name: "My 3-bed / Lagos!" }, 0, "png"),
    ).toBe("my-3-bed-lagos-floor-1.png");
    expect(sheetFileName({ ...bungalow(), name: "" }, null, "pdf")).toBe(
      "plan.pdf",
    );
  });
});
