import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  LEGACY_PRICE_UPDATE_JOB_NAME,
  PRICE_UPDATE_CRON,
  PRICE_UPDATE_JOB_NAME,
  PRICE_UPDATE_SCHEDULE_LABEL,
  describeNextPriceUpdate,
  isScheduledPriceUpdateTime,
  nextPriceUpdateRun,
  parseTwiceWeeklyCron,
  rotationGroupForRun,
} from "@/lib/pricing/price-update-schedule";

const repoRoot = process.cwd();

describe("twice-weekly price updater schedule (Mon & Thu 09:00 WAT / 08:00 UTC)", () => {
  it("encodes Mondays and Thursdays at 09:00 WAT (08:00 UTC) in cron format", () => {
    const parsed = parseTwiceWeeklyCron(PRICE_UPDATE_CRON);
    expect(parsed).toEqual({
      minute: 0,
      hourUtc: 8,
      dayOfMonth: "*",
      month: "*",
      daysOfWeek: [1, 4],
    });
    expect(PRICE_UPDATE_SCHEDULE_LABEL).toContain("Mondays and Thursdays");
    expect(PRICE_UPDATE_SCHEDULE_LABEL).toContain("09:00 WAT");
    expect(PRICE_UPDATE_SCHEDULE_LABEL).toContain("08:00 UTC");
  });

  it("rejects malformed cron strings safely", () => {
    expect(parseTwiceWeeklyCron("not a cron")).toBeNull();
    expect(parseTwiceWeeklyCron("99 8 * * 1,4")).toBeNull();
    expect(parseTwiceWeeklyCron("0 8 * * 1,9")).toBeNull();
  });

  it("matches only Monday and Thursday at 08:00 UTC (09:00 WAT)", () => {
    // 2027-01-04 is Monday, 2027-01-07 is Thursday
    expect(isScheduledPriceUpdateTime(new Date("2027-01-04T08:00:00Z"))).toBe(true);
    expect(isScheduledPriceUpdateTime(new Date("2027-01-07T08:00:00Z"))).toBe(true);
    // Wrong hour (old 06:40 UTC schedule)
    expect(isScheduledPriceUpdateTime(new Date("2027-01-04T06:40:00Z"))).toBe(false);
    // Wrong day (Tuesday / Wednesday / Sunday)
    expect(isScheduledPriceUpdateTime(new Date("2027-01-05T08:00:00Z"))).toBe(false);
    expect(isScheduledPriceUpdateTime(new Date("2027-01-06T08:00:00Z"))).toBe(false);
    expect(isScheduledPriceUpdateTime(new Date("2027-01-03T08:00:00Z"))).toBe(false);
  });

  it("computes the exact next run across every weekday and boundary", () => {
    // Saturday 2027-01-02 -> Monday 2027-01-04 08:00 UTC
    expect(
      nextPriceUpdateRun(new Date("2027-01-02T11:00:00Z")).toISOString(),
    ).toBe("2027-01-04T08:00:00.000Z");

    // Monday 1 second before run -> same Monday 08:00 UTC
    expect(
      nextPriceUpdateRun(new Date("2027-01-04T07:59:59Z")).toISOString(),
    ).toBe("2027-01-04T08:00:00.000Z");

    // Monday at exact run timestamp -> advances to Thursday 08:00 UTC
    expect(
      nextPriceUpdateRun(new Date("2027-01-04T08:00:00Z")).toISOString(),
    ).toBe("2027-01-07T08:00:00.000Z");

    // Thursday 1 minute after run -> advances to next Monday 08:00 UTC
    expect(
      nextPriceUpdateRun(new Date("2027-01-07T08:01:00Z")).toISOString(),
    ).toBe("2027-01-11T08:00:00.000Z");

    // Year rollover: Thursday 2026-12-31 09:00 UTC -> Monday 2027-01-04 08:00 UTC
    expect(
      nextPriceUpdateRun(new Date("2026-12-31T09:00:00Z")).toISOString(),
    ).toBe("2027-01-04T08:00:00.000Z");

    // Human-readable WAT label always includes 09:00 and WAT
    const formatted = describeNextPriceUpdate(new Date("2027-01-02T11:00:00Z"));
    expect(formatted).toContain("09:00");
    expect(formatted).toContain("WAT");
  });

  it("rotates HTML search source groups across Monday and Thursday within 3 weeks", () => {
    const mon1 = new Date("2027-01-04T08:00:00Z");
    const thu1 = new Date("2027-01-07T08:00:00Z");
    expect(rotationGroupForRun(thu1)).not.toBe(rotationGroupForRun(mon1));

    const seen = new Set<number>();
    const start = mon1.getTime();
    for (let i = 0; i < 6; i += 1) {
      const days = Math.floor(i / 2) * 7 + (i % 2 === 1 ? 3 : 0);
      seen.add(rotationGroupForRun(new Date(start + days * 24 * 3600 * 1000)));
    }
    expect(seen.size).toBe(6);
  });

  it("aligns the Supabase migration, GitHub Actions workflow, config.toml, and edge function", () => {
    const migration = readFileSync(
      join(
        repoRoot,
        "supabase/migrations/20270102090000_price_updater_mon_thu_0900.sql",
      ),
      "utf8",
    );
    expect(migration).toContain(
      `cron.unschedule('${LEGACY_PRICE_UPDATE_JOB_NAME}')`,
    );
    expect(migration).toContain(`'${PRICE_UPDATE_JOB_NAME}'`);
    expect(migration).toContain(`'${PRICE_UPDATE_CRON}'`);
    expect(migration).toContain("coalesce(t.is_active, true) = true");
    expect(migration).toContain("t.expires_at is null or t.expires_at > now()");
    expect(migration).toContain("v_token text;");
    expect(migration).not.toMatch(/select\s+token\s+into\s+token/i);
    expect(migration).toMatch(
      /revoke all on function public\.dispatch_scheduled_price_scan\(text\)\s+from public, anon, authenticated/i,
    );
    expect(migration).toMatch(
      /grant execute on function public\.dispatch_scheduled_price_scan\(text\)\s+to service_role/i,
    );
    expect(migration).toMatch(
      /revoke all on function public\.dispatch_due_price_scans\(\)\s+from public, anon, authenticated/i,
    );

    const workflow = readFileSync(
      join(repoRoot, ".github/workflows/price-scan.yml"),
      "utf8",
    );
    expect(workflow).toContain(`cron: "${PRICE_UPDATE_CRON}"`);
    expect(workflow).toContain("09:00 Africa/Lagos");

    const configToml = readFileSync(
      join(repoRoot, "supabase/config.toml"),
      "utf8",
    );
    expect(configToml).toMatch(
      /\[functions\.price-intel-scan\]\s+verify_jwt\s*=\s*false/,
    );

    const edgeFn = readFileSync(
      join(repoRoot, "supabase/functions/price-intel-scan/index.ts"),
      "utf8",
    );
    expect(edgeFn).toContain('.select("token, is_active, expires_at")');
    expect(edgeFn).toContain("tokenRow.is_active === false || tokenExpired");
    expect(edgeFn).toContain("(epochWeek * 2 + slotInWeek) % ROTATION_GROUPS");
  });
});
