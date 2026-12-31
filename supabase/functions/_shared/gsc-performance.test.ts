import { describe, expect, it } from "vitest";
import {
  bucketHourly,
  lastDays,
  pacificDate,
  readPerformance,
  type GscApiRow,
  type GscQueryRunner,
} from "./gsc-performance.ts";

const row = (
  keys: string[],
  clicks: number,
  impressions: number,
  position = 10,
): GscApiRow => ({
  keys,
  clicks,
  impressions,
  ctr: impressions ? clicks / impressions : 0,
  position,
});

/** 30 hourly rows ending 2026-12-31 05:00 PT; hour n has n impressions, 1 click. */
function hourlyRows(): GscApiRow[] {
  const rows: GscApiRow[] = [];
  const end = Date.parse("2026-12-31T05:00:00-08:00");
  for (let i = 29; i >= 0; i -= 1) {
    const d = new Date(end - i * 3_600_000 - 8 * 3_600_000); // PT wall clock
    const iso = d.toISOString().slice(0, 13);
    rows.push(row([`${iso}:00:00-08:00`], 1, 30 - i));
  }
  return rows;
}

describe("Search Console windows", () => {
  it("dates are Search Console's Pacific Time, not UTC", () => {
    // 07:00 UTC on 1 January is still 23:00 on 31 December in California.
    expect(pacificDate(new Date("2027-01-01T07:00:00Z"))).toBe("2026-12-31");
    expect(pacificDate(new Date("2027-01-01T07:00:00Z"), 2)).toBe("2026-12-29");
  });

  it("keeps exactly the latest 24 hours and groups them into 4-hour blocks", () => {
    const { buckets, totals } = bucketHourly(hourlyRows(), 24, "4h");
    // Latest hour is 05:00, so the window is 06:00 the day before to 05:00.
    expect(totals.clicks).toBe(24);
    expect(buckets.map((b) => b.label)).toEqual([
      "2026-12-30 04:00–08:00",
      "2026-12-30 08:00–12:00",
      "2026-12-30 12:00–16:00",
      "2026-12-30 16:00–20:00",
      "2026-12-30 20:00–24:00",
      "2026-12-31 00:00–04:00",
      "2026-12-31 04:00–08:00",
    ]);
    // 06:00 and 07:00 only in the first block; 04:00 and 05:00 in the last.
    expect(buckets[0].clicks).toBe(2);
    expect(buckets.at(-1)!.clicks).toBe(2);
    expect(buckets.reduce((n, b) => n + b.clicks, 0)).toBe(24);
  });

  it("the same 24 hours grouped daily splits at Pacific midnight", () => {
    const { buckets } = bucketHourly(hourlyRows(), 24, "daily");
    expect(buckets.map((b) => [b.label, b.clicks])).toEqual([
      ["2026-12-30", 18],
      ["2026-12-31", 6],
    ]);
  });

  it("weights average position by impressions and derives CTR from the sums", () => {
    const { totals } = bucketHourly(
      [
        row(["2026-12-31T01:00:00-08:00"], 1, 100, 4),
        row(["2026-12-31T02:00:00-08:00"], 3, 300, 8),
      ],
      24,
      "4h",
    );
    expect(totals.impressions).toBe(400);
    expect(totals.ctr).toBeCloseTo(0.01);
    expect(totals.position).toBeCloseTo(7);
  });

  it("daily periods keep the latest N dates Google returned, oldest first", () => {
    const rows = ["2026-12-31", "2026-12-28", "2026-12-30", "2026-12-29"].map(
      (d) => row([d], 1, 10),
    );
    expect(lastDays(rows, 3).map((b) => b.label)).toEqual([
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
    ]);
  });
});

function fakeGoogle(handler: (body: Record<string, unknown>) => unknown): {
  run: GscQueryRunner;
  calls: Record<string, unknown>[];
} {
  const calls: Record<string, unknown>[] = [];
  return {
    calls,
    run: async (body) => {
      calls.push(body);
      const out = handler(body);
      if (typeof out === "number")
        return { ok: false, status: out, body: { error: "x" } };
      return { ok: true, status: 200, body: out };
    },
  };
}

const NOW = new Date("2026-12-31T14:00:00Z"); // 06:00 PT

describe("readPerformance", () => {
  it("24 hours every 4 hours asks Google for hourly data and its queries", async () => {
    const g = fakeGoogle((b) => {
      const dims = b.dimensions as string[];
      if (dims.length === 1)
        return {
          rows: hourlyRows(),
          metadata: { first_incomplete_hour: "2026-12-31T03:00:00-08:00" },
        };
      return {
        rows: [
          row(["2026-12-31T05:00:00-08:00", "block calculator"], 2, 20, 3),
          row(["2026-12-30T07:00:00-08:00", "block calculator"], 1, 10, 6),
          // Outside the 24-hour window: must not count.
          row(["2026-12-29T23:00:00-08:00", "block calculator"], 9, 90, 1),
          row(["2026-12-31T04:00:00-08:00", "paint calculator"], 0, 50, 12),
        ],
      };
    });
    const res = await readPerformance(g.run, "24h", "4h", NOW);
    expect(g.calls[0]).toMatchObject({
      dimensions: ["hour"],
      dataState: "hourly_all",
      startDate: "2026-12-29",
      endDate: "2026-12-31",
    });
    expect(g.calls[1]).toMatchObject({
      dimensions: ["hour", "query"],
      dataState: "hourly_all",
    });
    if (!res.ok) throw new Error("expected ok");
    expect(res.breakdown).toBe("4h");
    expect(res.totals.clicks).toBe(24);
    expect(res.trend).toHaveLength(7);
    expect(res.incompleteFrom).toBe("2026-12-31T03:00:00-08:00");
    expect(res.rows.map((r) => [r.key, r.clicks, r.impressions])).toEqual([
      ["block calculator", 3, 30],
      ["paint calculator", 0, 50],
    ]);
    expect(res.rows[0].position).toBeCloseTo(4);
  });

  it("28 days asks for 4-hour blocks but gets daily, and says why", async () => {
    const dates = Array.from({ length: 31 }, (_, i) =>
      row([pacificDate(NOW, 30 - i)], 1, 10),
    );
    const g = fakeGoogle((b) =>
      (b.dimensions as string[])[0] === "date"
        ? { rows: dates }
        : { rows: [row(["frelux"], 5, 50)] },
    );
    const res = await readPerformance(g.run, "28d", "4h", NOW);
    if (!res.ok) throw new Error("expected ok");
    expect(res.breakdown).toBe("daily");
    expect(res.breakdownNote).toMatch(/hourly data for about 10 days/);
    expect(g.calls[0]).toMatchObject({
      dimensions: ["date"],
      dataState: "all",
    });
    expect(res.trend).toHaveLength(28);
    expect(res.totals.clicks).toBe(28);
    expect(res.startDate).toBe(pacificDate(NOW, 27));
    expect(res.endDate).toBe("2026-12-31");
    expect(g.calls[1]).toMatchObject({
      dimensions: ["query"],
      startDate: res.startDate,
      endDate: res.endDate,
    });
    expect(res.rows[0].key).toBe("frelux");
  });

  it("7 days every 4 hours covers 168 hours of hourly data", async () => {
    const g = fakeGoogle((b) =>
      (b.dimensions as string[]).length === 1
        ? { rows: hourlyRows() }
        : { rows: [] },
    );
    const res = await readPerformance(g.run, "7d", "4h", NOW);
    if (!res.ok) throw new Error("expected ok");
    expect(g.calls[0]).toMatchObject({
      dimensions: ["hour"],
      startDate: "2026-12-23",
    });
    expect(res.totals.clicks).toBe(30); // all 30 sample hours fit in 7 days
  });

  it("a Google refusal of the trend is passed on, never filled in", async () => {
    const g = fakeGoogle(() => 403);
    const res = await readPerformance(g.run, "24h", "4h", NOW);
    expect(res).toEqual({
      ok: false,
      google_status: 403,
      google_error: { error: "x" },
    });
  });

  it("a refused query list keeps the totals and says the queries are missing", async () => {
    const g = fakeGoogle((b) =>
      (b.dimensions as string[]).length === 1 ? { rows: hourlyRows() } : 400,
    );
    const res = await readPerformance(g.run, "24h", "daily", NOW);
    if (!res.ok) throw new Error("expected ok");
    expect(res.totals.clicks).toBe(24);
    expect(res.rows).toEqual([]);
    expect(res.queriesNote).toMatch(/HTTP 400/);
  });

  it("unknown period and breakdown fall back to 28 days daily", async () => {
    const g = fakeGoogle(() => ({ rows: [] }));
    const res = await readPerformance(g.run, "forever", "minutely", NOW);
    if (!res.ok) throw new Error("expected ok");
    expect([res.range, res.breakdown]).toEqual(["28d", "daily"]);
    expect(res.trend).toEqual([]);
    expect(g.calls).toHaveLength(1); // no query call when there is no data
  });
});
