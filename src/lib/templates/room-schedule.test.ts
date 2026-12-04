import { describe, expect, it } from "vitest";
import {
  clearStoredSchedule,
  defaultSchedule,
  ensuiteIssues,
  hasEnsuitePattern,
  isMeasurable,
  newRoom,
  readStoredSchedule,
  roomFloorAreaM2,
  roomPerimeterM,
  roomWallAreaM2,
  rowErrors,
  scheduleStorageKey,
  scheduleToTemplateInput,
  scheduleTotals,
  writeStoredSchedule,
  type RoomRow,
} from "./room-schedule";

/**
 * Hand arithmetic for two rooms:
 *
 *   master 4.5 x 4.0, 3.0 high, ensuite: perimeter 2 x 8.5 = 17.0 m
 *     wall area 17.0 x 3.0 = 51.00 m2, floor 18.00 m2
 *   toilet 1.8 x 1.5, 2.7 high: perimeter 2 x 3.3 = 6.6 m
 *     wall area 6.6 x 2.7 = 17.82 m2, floor 2.70 m2
 *   totals: rooms 2, floor 20.70, wall 68.82, ceiling 20.70,
 *     toilets 2 (the ensuite and the separate toilet), wet rooms 2,
 *     wet wall area 17.82: the toilet's walls. The master bedroom has an
 *     ensuite but its own walls are not a wet area, so they are not tiled.
 */
const rows: RoomRow[] = [
  {
    id: "master",
    kind: "master_bedroom",
    count: 1,
    lengthM: 4.5,
    widthM: 4.0,
    wallHeightM: 3.0,
    hasEnsuite: true,
  },
  {
    id: "toilet",
    kind: "toilet",
    count: 1,
    lengthM: 1.8,
    widthM: 1.5,
    wallHeightM: 2.7,
  },
];

describe("room schedule geometry", () => {
  it("measures a room from its own dimensions", () => {
    expect(roomPerimeterM(rows[0])).toBeCloseTo(17.0, 10);
    expect(roomWallAreaM2(rows[0])).toBeCloseTo(51.0, 10);
    expect(roomFloorAreaM2(rows[0])).toBeCloseTo(18.0, 10);
    expect(roomWallAreaM2(rows[1])).toBeCloseTo(17.82, 10);
  });

  it("multiplies both areas by the row's count", () => {
    const twoBedrooms: RoomRow[] = [
      { ...rows[0], id: "b", kind: "bedroom", count: 3, hasEnsuite: false },
    ];
    expect(roomFloorAreaM2(twoBedrooms[0])).toBeCloseTo(54.0, 10);
    expect(roomWallAreaM2(twoBedrooms[0])).toBeCloseTo(153.0, 10);
  });

  it("totals floor, ceiling, walls and the wet rooms", () => {
    const totals = scheduleTotals(rows);
    expect(totals.rooms).toBe(2);
    expect(totals.floorAreaM2).toBeCloseTo(20.7, 10);
    expect(totals.ceilingAreaM2).toBeCloseTo(20.7, 10);
    expect(totals.wallAreaM2).toBeCloseTo(68.82, 10);
    expect(totals.toilets).toBe(2);
    expect(totals.wetRooms).toBe(2);
    expect(totals.wetWallAreaM2).toBeCloseTo(17.82, 10);
  });

  it("counts a master ensuite as a toilet without a separate bathroom row", () => {
    const masterOnly: RoomRow[] = [
      {
        id: "m",
        kind: "master_bedroom",
        count: 1,
        lengthM: 4.0,
        widthM: 4.0,
        wallHeightM: 3.0,
        hasEnsuite: true,
      },
    ];
    const totals = scheduleTotals(masterOnly);
    expect(totals.toilets).toBe(1);
    expect(totals.wetRooms).toBe(1);
  });

  it("leaves an unmeasurable row out of the totals and says why", () => {
    const broken: RoomRow[] = [{ ...rows[0], lengthM: 0 }];
    expect(isMeasurable(broken[0])).toBe(false);
    expect(scheduleTotals(broken).rooms).toBe(0);
    expect(rowErrors(broken[0])).toEqual([
      "Master bedroom: length must be greater than 0.",
    ]);
  });

  it("rejects a fractional room count", () => {
    expect(rowErrors({ ...rows[1], count: 1.5 })).toEqual([
      "Toilet: count must be a whole number, at least 1.",
    ]);
  });

  it("ships a default schedule with a master ensuite", () => {
    const totals = scheduleTotals(defaultSchedule());
    expect(totals.rooms).toBe(7); // 1 + 2 + 1 + 1 + 1 + 1
    expect(totals.toilets).toBe(2); // the ensuite and the separate toilet
    expect(totals.wetRooms).toBe(3); // ensuite, bathroom, toilet
  });

  it("starts a new wet room smaller than a dry one", () => {
    expect(newRoom("toilet").lengthM).toBeLessThan(newRoom("bedroom").lengthM);
    expect(newRoom("master_bedroom").hasEnsuite).toBe(true);
  });
});

describe("room schedule to calculator input", () => {
  const totals = scheduleTotals(rows);

  it("gives plaster the wall area", () => {
    expect(scheduleToTemplateInput("plaster", totals)).toEqual({
      grossAreaM2: 68.82,
    });
  });

  it("gives paint the wall area and tile the floor area", () => {
    expect(scheduleToTemplateInput("paint", totals)).toEqual({
      areaM2: 68.82,
    });
    expect(scheduleToTemplateInput("tile", totals)).toEqual({
      areaM2: 20.7,
    });
  });

  it("patches nothing for a calculator it does not know", () => {
    expect(scheduleToTemplateInput("build_to_roof", totals)).toEqual({});
    expect(scheduleToTemplateInput("", totals)).toEqual({});
  });
});

describe("room schedule storage", () => {
  function fakeStorage() {
    const map = new Map<string, string>();
    return {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k),
    };
  }

  it("round trips a schedule", () => {
    const storage = fakeStorage();
    writeStoredSchedule("tpl-1", rows, storage);
    expect(readStoredSchedule("tpl-1", storage)).toEqual(rows);
  });

  it("keeps templates apart", () => {
    const storage = fakeStorage();
    writeStoredSchedule("tpl-1", rows, storage);
    expect(readStoredSchedule("tpl-2", storage)).toBeNull();
    expect(scheduleStorageKey("tpl-1")).toBe("frelux:template-rooms:tpl-1");
  });

  it("drops rows it cannot trust instead of half-reading them", () => {
    const storage = fakeStorage();
    storage.setItem(
      scheduleStorageKey("tpl-3"),
      JSON.stringify([{ id: "x", kind: "nonsense" }, rows[0]]),
    );
    expect(readStoredSchedule("tpl-3", storage)).toEqual([rows[0]]);
  });

  it("survives corrupt JSON and a cleared key", () => {
    const storage = fakeStorage();
    storage.setItem(scheduleStorageKey("tpl-4"), "{not json");
    expect(readStoredSchedule("tpl-4", storage)).toBeNull();
    writeStoredSchedule("tpl-5", rows, storage);
    clearStoredSchedule("tpl-5", storage);
    expect(readStoredSchedule("tpl-5", storage)).toBeNull();
  });

  it("does nothing without storage", () => {
    expect(readStoredSchedule("tpl-6", null)).toBeNull();
    expect(() => writeStoredSchedule("tpl-6", rows, null)).not.toThrow();
  });
});

describe("ensuite pattern", () => {
  it("accepts the default schedule", () => {
    expect(ensuiteIssues(defaultSchedule())).toEqual([]);
    expect(hasEnsuitePattern(defaultSchedule())).toBe(true);
  });

  it("flags a schedule with no WC at all", () => {
    const rows = defaultSchedule().filter(
      (row) => row.kind !== "bathroom" && row.kind !== "toilet" && row.kind !== "master_bathroom",
    ).map((row) => ({ ...row, hasEnsuite: false }));
    expect(ensuiteIssues(rows).join(" ")).toMatch(/No bathroom, toilet or ensuite/);
  });

  it("flags a house whose only WC is a separate toilet", () => {
    const rows = [
      { ...defaultSchedule()[0], hasEnsuite: false },
      {
        id: "t1",
        kind: "toilet" as const,
        count: 1,
        lengthM: 1.5,
        widthM: 1.2,
        wallHeightM: 3,
      },
    ];
    expect(ensuiteIssues(rows).join(" ")).toMatch(/No bedroom carries an ensuite/);
  });

  it("rejects an ensuite flag on a wet room", () => {
    const rows = defaultSchedule().map((row) =>
      row.kind === "bathroom" ? { ...row, hasEnsuite: true } : row,
    );
    expect(ensuiteIssues(rows).join(" ")).toMatch(/already a wet room/);
  });
});
