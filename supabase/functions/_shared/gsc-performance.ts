/**
 * Search Console performance windows, shared by the Supabase edge function and
 * the Cloudflare Worker port of `seo-search-console`.
 *
 * Mirrors what the Search Console Performance report offers:
 *  - Periods: last 24 hours, 7 days, 28 days and 3 months.
 *  - Breakdowns: every 4 hours (from Google's hourly data) or daily.
 *
 * Facts this relies on (Google Search Central, April 2025):
 *  - Hourly rows need `dimensions: ["hour"]` with `dataState: "hourly_all"`,
 *    and the API keeps hourly data for about the last 10 days. So the 4-hour
 *    breakdown exists for 24 hours and 7 days only, as in Google's own report.
 *  - Search Console dates are Pacific Time, so "today" is computed there.
 *  - `dataState: "all"` includes fresh, not-yet-final days, as the report does.
 *
 * It never invents a metric: every figure is summed from rows Google returned.
 * Pure module (no Deno or Worker globals) so both runtimes and Vitest share it.
 */

export type PerfRange = "24h" | "7d" | "28d" | "3m";
export type PerfBreakdown = "4h" | "daily";

export const PERF_RANGES: PerfRange[] = ["24h", "7d", "28d", "3m"];
export const PERF_BREAKDOWNS: PerfBreakdown[] = ["4h", "daily"];
export const GSC_TIMEZONE = "America/Los_Angeles";

/** Hours covered by each period. */
const RANGE_HOURS: Record<PerfRange, number> = {
  "24h": 24,
  "7d": 7 * 24,
  "28d": 28 * 24,
  "3m": 90 * 24,
};

/** Periods Google keeps hourly data for (about 10 days). */
export const HOURLY_RANGES: PerfRange[] = ["24h", "7d"];

export interface GscApiRow {
  keys?: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface GscApiResult {
  ok: boolean;
  status: number;
  body: unknown;
}

/** Runs one Search Analytics query body against the property. */
export type GscQueryRunner = (
  body: Record<string, unknown>,
) => Promise<GscApiResult>;

export interface PerfRow {
  key: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface PerfBucket extends PerfRow {
  /** Pacific Time start of the bucket, `YYYY-MM-DDTHH:00` or `YYYY-MM-DD`. */
  start: string;
  /** Human label, e.g. `2026-12-30 08:00–12:00` or `2026-12-30`. */
  label: string;
}

export type PerfResult =
  | {
      ok: true;
      range: PerfRange;
      breakdown: PerfBreakdown;
      breakdownNote?: string;
      timezone: string;
      startDate: string;
      endDate: string;
      trend: PerfBucket[];
      totals: Omit<PerfRow, "key">;
      rows: PerfRow[];
      queriesNote?: string;
      incompleteFrom?: string;
    }
  | { ok: false; google_status: number; google_error: unknown };

export function normaliseRange(value: unknown): PerfRange {
  return PERF_RANGES.includes(value as PerfRange)
    ? (value as PerfRange)
    : "28d";
}

export function normaliseBreakdown(value: unknown): PerfBreakdown {
  return PERF_BREAKDOWNS.includes(value as PerfBreakdown)
    ? (value as PerfBreakdown)
    : "daily";
}

/** Pacific Time calendar date `daysBack` days before `now`, as YYYY-MM-DD. */
export function pacificDate(now: Date, daysBack = 0): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: GSC_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const d = new Date(Date.UTC(get("year"), get("month") - 1, get("day")));
  d.setUTCDate(d.getUTCDate() - daysBack);
  return d.toISOString().slice(0, 10);
}

function apiRows(body: unknown): GscApiRow[] {
  const rows = (body as { rows?: GscApiRow[] } | null)?.rows;
  return Array.isArray(rows) ? rows : [];
}

function incompleteMarker(body: unknown): string | undefined {
  const meta = (body as { metadata?: Record<string, unknown> } | null)
    ?.metadata;
  const value =
    meta?.first_incomplete_hour ??
    meta?.firstIncompleteHour ??
    meta?.first_incomplete_date ??
    meta?.firstIncompleteDate;
  return typeof value === "string" ? value : undefined;
}

type Acc = { clicks: number; impressions: number; positionWeighted: number };
const emptyAcc = (): Acc => ({
  clicks: 0,
  impressions: 0,
  positionWeighted: 0,
});
function add(acc: Acc, r: GscApiRow) {
  acc.clicks += Number(r.clicks) || 0;
  acc.impressions += Number(r.impressions) || 0;
  acc.positionWeighted +=
    (Number(r.position) || 0) * (Number(r.impressions) || 0);
}
function finish(acc: Acc): Omit<PerfRow, "key"> {
  return {
    clicks: acc.clicks,
    impressions: acc.impressions,
    ctr: acc.impressions ? acc.clicks / acc.impressions : 0,
    position: acc.impressions ? acc.positionWeighted / acc.impressions : 0,
  };
}

/** `2026-12-30T09:00:00-08:00` → Pacific date and hour as Google wrote them. */
function hourParts(
  key: string,
): { date: string; hour: number; ms: number } | null {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2})/.exec(key);
  const ms = Date.parse(key);
  if (!m || Number.isNaN(ms)) return null;
  return { date: m[1], hour: Number(m[2]), ms };
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Keep the latest `windowHours` hours of hourly rows (measured back from the
 * newest hour Google returned, like the report's "last available 24 hours"),
 * then group them into 4-hour or daily buckets.
 */
export function bucketHourly(
  rows: GscApiRow[],
  windowHours: number,
  breakdown: PerfBreakdown,
): {
  buckets: PerfBucket[];
  totals: Omit<PerfRow, "key">;
  windowStartMs: number;
  latestMs: number;
} {
  const parsed = rows
    .map((r) => ({ r, p: hourParts(r.keys?.[0] ?? "") }))
    .filter(
      (
        x,
      ): x is { r: GscApiRow; p: NonNullable<ReturnType<typeof hourParts>> } =>
        !!x.p,
    );
  if (!parsed.length) {
    return {
      buckets: [],
      totals: finish(emptyAcc()),
      windowStartMs: 0,
      latestMs: 0,
    };
  }
  const latestMs = Math.max(...parsed.map((x) => x.p.ms));
  const windowStartMs = latestMs - (windowHours - 1) * 3_600_000;
  const groups = new Map<string, { label: string; acc: Acc }>();
  const total = emptyAcc();
  for (const { r, p } of parsed) {
    if (p.ms < windowStartMs) continue;
    add(total, r);
    let start: string;
    let label: string;
    if (breakdown === "4h") {
      const from = Math.floor(p.hour / 4) * 4;
      start = `${p.date}T${pad(from)}:00`;
      label = `${p.date} ${pad(from)}:00–${pad(from + 4)}:00`;
    } else {
      start = p.date;
      label = p.date;
    }
    const g = groups.get(start) ?? { label, acc: emptyAcc() };
    add(g.acc, r);
    groups.set(start, g);
  }
  const buckets = [...groups.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([start, g]) => ({
      key: start,
      start,
      label: g.label,
      ...finish(g.acc),
    }));
  return { buckets, totals: finish(total), windowStartMs, latestMs };
}

/** Keep the latest `days` dates Google returned, oldest first. */
export function lastDays(rows: GscApiRow[], days: number): PerfBucket[] {
  return rows
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.keys?.[0] ?? ""))
    .sort((a, b) => (a.keys![0] < b.keys![0] ? -1 : 1))
    .slice(-days)
    .map((r) => {
      const acc = emptyAcc();
      add(acc, r);
      const date = r.keys![0];
      return { key: date, start: date, label: date, ...finish(acc) };
    });
}

function topQueries(rows: GscApiRow[], limit: number): PerfRow[] {
  return rows
    .map((r) => ({
      key: r.keys?.join(" / ") ?? "",
      clicks: r.clicks,
      impressions: r.impressions,
      ctr: r.ctr,
      position: r.position,
    }))
    .slice(0, limit);
}

/**
 * Read one performance window. Two Search Analytics calls: the trend (hourly
 * or by date) and the top queries for the same window.
 */
export async function readPerformance(
  run: GscQueryRunner,
  rangeInput: unknown,
  breakdownInput: unknown,
  now: Date = new Date(),
  queryLimit = 50,
): Promise<PerfResult> {
  const range = normaliseRange(rangeInput);
  let breakdown = normaliseBreakdown(breakdownInput);
  let breakdownNote: string | undefined;
  if (breakdown === "4h" && !HOURLY_RANGES.includes(range)) {
    breakdown = "daily";
    breakdownNote =
      "Google keeps hourly data for about 10 days, so periods longer than 7 days are shown daily.";
  }
  const windowHours = RANGE_HOURS[range];
  const hourly =
    HOURLY_RANGES.includes(range) && (breakdown === "4h" || range === "24h");
  const days = windowHours / 24;
  const endDate = pacificDate(now, 0);

  if (hourly) {
    // One extra Pacific day so the window still fills when Google lags.
    const startDate = pacificDate(now, Math.ceil(days) + 1);
    const trendRes = await run({
      startDate,
      endDate,
      dimensions: ["hour"],
      dataState: "hourly_all",
      rowLimit: 25000,
    });
    if (!trendRes.ok) {
      return {
        ok: false,
        google_status: trendRes.status,
        google_error: trendRes.body,
      };
    }
    const { buckets, totals, windowStartMs, latestMs } = bucketHourly(
      apiRows(trendRes.body),
      windowHours,
      breakdown,
    );

    let rows: PerfRow[] = [];
    let queriesNote: string | undefined;
    if (buckets.length) {
      const qRes = await run({
        startDate,
        endDate,
        dimensions: ["hour", "query"],
        dataState: "hourly_all",
        rowLimit: 25000,
      });
      if (qRes.ok) {
        const byQuery = new Map<string, Acc>();
        for (const r of apiRows(qRes.body)) {
          const p = hourParts(r.keys?.[0] ?? "");
          const q = r.keys?.[1];
          if (!p || !q || p.ms < windowStartMs || p.ms > latestMs) continue;
          const acc = byQuery.get(q) ?? emptyAcc();
          add(acc, r);
          byQuery.set(q, acc);
        }
        rows = [...byQuery.entries()]
          .map(([key, acc]) => ({ key, ...finish(acc) }))
          .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions)
          .slice(0, queryLimit);
      } else {
        queriesNote = `Google did not return queries for this window (HTTP ${qRes.status}). The totals above are still Google's.`;
      }
    }
    return {
      ok: true,
      range,
      breakdown,
      breakdownNote,
      timezone: GSC_TIMEZONE,
      startDate: buckets[0]?.start.slice(0, 10) ?? startDate,
      endDate: buckets.at(-1)?.start.slice(0, 10) ?? endDate,
      trend: buckets,
      totals,
      rows,
      queriesNote,
      incompleteFrom: incompleteMarker(trendRes.body),
    };
  }

  const fetchStart = pacificDate(now, days + 2);
  const trendRes = await run({
    startDate: fetchStart,
    endDate,
    dimensions: ["date"],
    dataState: "all",
    rowLimit: 25000,
  });
  if (!trendRes.ok) {
    return {
      ok: false,
      google_status: trendRes.status,
      google_error: trendRes.body,
    };
  }
  const trend = lastDays(apiRows(trendRes.body), days);
  const total = emptyAcc();
  for (const b of trend) {
    total.clicks += b.clicks;
    total.impressions += b.impressions;
    total.positionWeighted += b.position * b.impressions;
  }
  const startDate = trend[0]?.start ?? pacificDate(now, days);
  const lastDate = trend.at(-1)?.start ?? endDate;

  let rows: PerfRow[] = [];
  let queriesNote: string | undefined;
  if (trend.length) {
    const qRes = await run({
      startDate,
      endDate: lastDate,
      dimensions: ["query"],
      dataState: "all",
      rowLimit: queryLimit,
    });
    if (qRes.ok) rows = topQueries(apiRows(qRes.body), queryLimit);
    else
      queriesNote = `Google did not return queries for this window (HTTP ${qRes.status}). The totals above are still Google's.`;
  }

  return {
    ok: true,
    range,
    breakdown,
    breakdownNote,
    timezone: GSC_TIMEZONE,
    startDate,
    endDate: lastDate,
    trend,
    totals: finish(total),
    rows,
    queriesNote,
    incompleteFrom: incompleteMarker(trendRes.body),
  };
}
