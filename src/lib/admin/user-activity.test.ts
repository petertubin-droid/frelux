import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import {
  VISIT_PING_INTERVAL_MS,
  clearUserVisitPingCache,
  formatLastVisitedExact,
  formatLastVisitedRelative,
  getUserActivityBucket,
  markUserVisitPinged,
  shouldPingUserVisit,
} from "./user-activity";

const NOW = Date.parse("2027-01-01T14:00:00.000Z");
const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe("user activity helpers", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    clearUserVisitPingCache();
  });

  it("classifies users into clear activity buckets", () => {
    expect(getUserActivityBucket(null, NOW)).toBe("never");
    expect(getUserActivityBucket(undefined, NOW)).toBe("never");
    expect(getUserActivityBucket("not-a-date", NOW)).toBe("never");
    expect(getUserActivityBucket(new Date(NOW - 30 * MIN).toISOString(), NOW)).toBe("today");
    expect(getUserActivityBucket(new Date(NOW - 24 * HOUR).toISOString(), NOW)).toBe("today");
    expect(getUserActivityBucket(new Date(NOW - 3 * DAY).toISOString(), NOW)).toBe("week");
    expect(getUserActivityBucket(new Date(NOW - 14 * DAY).toISOString(), NOW)).toBe("month");
    expect(getUserActivityBucket(new Date(NOW - 45 * DAY).toISOString(), NOW)).toBe("inactive");
  });

  it("formats relative timestamps cleanly for admins", () => {
    expect(formatLastVisitedRelative(null, NOW)).toBe("Never recorded");
    expect(formatLastVisitedRelative(new Date(NOW - 20_000).toISOString(), NOW)).toBe("Just now");
    expect(formatLastVisitedRelative(new Date(NOW - 12 * MIN).toISOString(), NOW)).toBe("12m ago");
    expect(formatLastVisitedRelative(new Date(NOW - 5 * HOUR).toISOString(), NOW)).toBe("5h ago");
    expect(formatLastVisitedRelative(new Date(NOW - 4 * DAY).toISOString(), NOW)).toBe("4d ago");
    expect(formatLastVisitedRelative(new Date(NOW - 65 * DAY).toISOString(), NOW)).toBe("2mo ago");
    expect(formatLastVisitedRelative(new Date(NOW - 400 * DAY).toISOString(), NOW)).toBe("1y ago");
    // Clock skew ahead of now clamps safely instead of printing negative times.
    expect(formatLastVisitedRelative(new Date(NOW + 5 * MIN).toISOString(), NOW)).toBe("Just now");
  });

  it("formats exact tooltip timestamps and handles missing values", () => {
    expect(formatLastVisitedExact(null)).toBe("No visit timestamp recorded yet");
    expect(formatLastVisitedExact("2027-01-01T13:30:00.000Z")).toContain("2027");
  });

  it("throttles visit heartbeat pings to once every 15 minutes per user", () => {
    expect(shouldPingUserVisit("", NOW)).toBe(false);
    expect(shouldPingUserVisit("user-1", NOW)).toBe(true);

    markUserVisitPinged("user-1", NOW);
    expect(shouldPingUserVisit("user-1", NOW + 10 * MIN)).toBe(false);
    expect(shouldPingUserVisit("user-2", NOW + 10 * MIN)).toBe(true);
    expect(shouldPingUserVisit("user-1", NOW + VISIT_PING_INTERVAL_MS)).toBe(true);

    // Still throttled in memory even if sessionStorage is cleared.
    window.sessionStorage.clear();
    expect(shouldPingUserVisit("user-1", NOW + 5 * MIN)).toBe(false);
  });
});

describe("last_visited_at SQL migration safeguards", () => {
  const sql = readFileSync(
    resolve(
      process.cwd(),
      "supabase/migrations/20270101143000_profiles_last_visited_at.sql",
    ),
    "utf8",
  );

  it("uses a self-scoped, search_path-pinned, throttled SECURITY DEFINER RPC", () => {
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS last_visited_at timestamptz");
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.record_user_visit()");
    expect(sql).toContain("SECURITY DEFINER");
    expect(sql).toContain("SET search_path = public");
    expect(sql).toContain("auth.uid()");
    expect(sql).toContain("WHERE id = own_id");
    expect(sql).toContain("interval '15 minutes'");
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.record_user_visit() FROM PUBLIC");
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.record_user_visit() TO authenticated");
  });
});
