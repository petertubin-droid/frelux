import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSeo } from "@/lib/seo";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/shadcn/button";
import tracker from "@/config/seo-tracker.json";
import AdminPageHeader from "@/components/admin/AdminPageHeader";

/**
 * Search performance and listing-change tracker.
 *
 * Two rules this page follows:
 *  - Every number is either live Google Search Console data or a figure the
 *    owner supplied, and each one is labelled with which. There are no sample
 *    or "illustrative" metrics in production.
 *  - When Search Console is not reachable it says so, with the exact reason,
 *    instead of drawing an empty chart.
 */

type GscRow = {
  key: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};
type GscResponse = {
  connected: boolean;
  property?: string;
  reason?: string;
  auth_error?: string;
  google_status?: number;
  visible_properties?: string[];
  setup?: string;
  rows?: GscRow[];
  totals?: {
    clicks: number;
    impressions: number;
    ctr: number;
    position: number;
  };
  startDate?: string;
  endDate?: string;
  range?: Range;
  breakdown?: Breakdown;
  breakdownNote?: string;
  timezone?: string;
  trend?: TrendBucket[];
  queriesNote?: string;
  incompleteFrom?: string;
  fetchedAt?: string;
};

type Range = "24h" | "7d" | "28d" | "3m";
type Breakdown = "4h" | "daily";
type TrendBucket = GscRow & { start: string; label: string };

const RANGES: { value: Range; label: string }[] = [
  { value: "24h", label: "24 hours" },
  { value: "7d", label: "7 days" },
  { value: "28d", label: "28 days" },
  { value: "3m", label: "3 months" },
];
const BREAKDOWNS: { value: Breakdown; label: string }[] = [
  { value: "4h", label: "Every 4 hours" },
  { value: "daily", label: "Daily" },
];
/** Google keeps hourly data for about 10 days. */
const HOURLY_RANGES: Range[] = ["24h", "7d"];
/** While the page stays open it reads Google again on this cadence. */
export const SEO_AUTO_REFRESH_MS = 4 * 60 * 60 * 1000;

const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

type TrackerEntry = {
  path: string;
  pageType: string;
  oldTitle: string;
  newTitle: string;
  oldDescription: string;
  newDescription: string;
  status: string;
  implementedAt: string;
};

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; gsc: GscResponse | null; failure: string | null };

const pct = (v: number) => `${(v * 100).toFixed(2)}%`;

export default function SeoPerformance() {
  const { user, isAdmin, loading } = useAuth();
  const [state, setState] = useState<State>({ kind: "idle" });
  const [filter, setFilter] = useState<
    "all" | "tool" | "market-template" | "colour" | "article"
  >("all");
  const [range, setRange] = useState<Range>("24h");
  const [breakdown, setBreakdown] = useState<Breakdown>("4h");
  const hasRead = useRef(false);

  useSeo({
    title: "SEO Performance | FRELUX",
    description:
      "Search Console performance and the listing-change tracker for freluxtools.com.",
    canonicalPath: "/admin/seo-performance",
    noIndex: true,
  });

  const entries = tracker.entries as TrackerEntry[];
  const filtered = useMemo(
    () =>
      filter === "all" ? entries : entries.filter((e) => e.pageType === filter),
    [entries, filter],
  );

  async function readDirectlyFromSupabase(payload: {
    action: "performance";
    range: Range;
    breakdown: Breakdown;
  }): Promise<GscResponse | null> {
    const projectUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)
      ?.trim()
      .replace(/\/+$/, "");
    const anonKey = (
      import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
    )?.trim();
    if (!projectUrl || !anonKey) return null;
    try {
      const parsed = new URL(projectUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return null;
      }
      const session = await supabase.auth?.getSession?.();
      const accessToken = session?.data?.session?.access_token;
      if (!accessToken) return null;
      const res = await fetch(`${projectUrl}/functions/v1/seo-search-console`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: anonKey,
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as GscResponse;
      return data && typeof data.connected === "boolean" ? data : null;
    } catch {
      return null;
    }
  }

  const load = useCallback(async (forRange: Range, forBreakdown: Breakdown) => {
    hasRead.current = true;
    setState({ kind: "loading" });
    const payload = {
      action: "performance" as const,
      range: forRange,
      breakdown: forBreakdown,
    };
    const { data, error } = await supabase.functions.invoke(
      "seo-search-console",
      { body: payload },
    );
    if (error) {
      setState({ kind: "ready", gsc: null, failure: error.message });
      return;
    }
    const primary = data as GscResponse;
    // Live Search Console credentials currently reside on Supabase Edge
    // Functions. If the edge Worker answers no_credential (before its secrets
    // are mirrored or before redeploy), read directly from Supabase.
    if (primary && !primary.connected && primary.reason === "no_credential") {
      const fallback = await readDirectlyFromSupabase(payload);
      if (
        fallback &&
        (fallback.connected || fallback.reason !== "no_credential")
      ) {
        setState({ kind: "ready", gsc: fallback, failure: null });
        return;
      }
    }
    setState({ kind: "ready", gsc: primary, failure: null });
  }, []);

  // After the first read, changing the period or breakdown reads again.
  useEffect(() => {
    if (hasRead.current) void load(range, breakdown);
  }, [range, breakdown, load]);

  // Like Search Console's own report, keep the numbers current: while the page
  // is open and connected, read Google again every 4 hours.
  const connected = state.kind === "ready" && state.gsc?.connected === true;
  useEffect(() => {
    if (!connected) return;
    const id = setInterval(
      () => void load(range, breakdown),
      SEO_AUTO_REFRESH_MS,
    );
    return () => clearInterval(id);
  }, [connected, range, breakdown, load]);

  function pickRange(next: Range) {
    setRange(next);
    if (!HOURLY_RANGES.includes(next) && breakdown === "4h")
      setBreakdown("daily");
  }

  if (loading)
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-sm text-muted-foreground">
        Checking access…
      </div>
    );
  if (!user || !isAdmin) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <AdminPageHeader
          title={"Administrators only"}
          description={
            <>
              Sign in with an administrator account to view search performance.
            </>
          }
        />
      </div>
    );
  }

  const gsc = state.kind === "ready" ? state.gsc : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Link
        to="/admin"
        className="mb-4 inline-flex min-h-8 items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-brand-purple dark:hover:text-brand-purple-lighter"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Admin
      </Link>
      <AdminPageHeader
        eyebrow="Administration"
        title="SEO performance"
        description={
          <>
            Live Search Console data for{" "}
            <span className="font-medium text-foreground">freluxtools.com</span>
            , plus a record of every search listing that changed and when.
            Nothing on this page is estimated.
          </>
        }
      />

      <section className="mt-8 rounded-lg border border-border p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-medium text-foreground">
            Search Console (last {RANGES.find((r) => r.value === range)?.label},{" "}
            {breakdown === "4h" ? "every 4 hours" : "daily"})
          </h2>
          <Button
            size="sm"
            onClick={() => void load(range, breakdown)}
            disabled={state.kind === "loading"}
          >
            {state.kind === "loading"
              ? "Reading Google…"
              : gsc?.connected
                ? "Refresh"
                : "Connect and read"}
          </Button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
          <div
            role="group"
            aria-label="Period"
            className="flex flex-wrap gap-2"
          >
            {RANGES.map((r) => (
              <Button
                key={r.value}
                size="sm"
                variant={range === r.value ? "default" : "outline"}
                aria-pressed={range === r.value}
                disabled={state.kind === "loading"}
                onClick={() => pickRange(r.value)}
              >
                {r.label}
              </Button>
            ))}
          </div>
          <div
            role="group"
            aria-label="Breakdown"
            className="flex flex-wrap gap-2"
          >
            {BREAKDOWNS.map((b) => {
              const unavailable =
                b.value === "4h" && !HOURLY_RANGES.includes(range);
              return (
                <Button
                  key={b.value}
                  size="sm"
                  variant={breakdown === b.value ? "default" : "outline"}
                  aria-pressed={breakdown === b.value}
                  disabled={state.kind === "loading" || unavailable}
                  title={
                    unavailable
                      ? "Google keeps hourly data for about 10 days, so 4-hour blocks are available for 24 hours and 7 days."
                      : undefined
                  }
                  onClick={() => setBreakdown(b.value)}
                >
                  {b.label}
                </Button>
              );
            })}
          </div>
        </div>
        {!HOURLY_RANGES.includes(range) && (
          <p className="mt-2 text-xs text-muted-foreground">
            Google keeps hourly data for about 10 days, so 4-hour blocks are
            available for 24 hours and 7 days.
          </p>
        )}

        {state.kind === "idle" && (
          <p className="mt-3 text-sm text-muted-foreground">
            Not read yet. This calls Google directly; nothing is cached or
            filled in.
          </p>
        )}

        {state.kind === "ready" && (state.failure || !gsc?.connected) && (
          <div className="mt-3 rounded-md border border-amber-500/40 bg-amber-500/5 p-4 text-sm">
            <p className="font-medium text-foreground">
              Search Console is not returning data
            </p>
            <p className="mt-1 text-muted-foreground">
              {(gsc?.reason ?? state.failure ?? "unknown") ===
              "property_not_in_account"
                ? "The connected Google account cannot see this property. Add that account as a user on the property, or connect the account that owns it."
                : gsc?.reason === "no_credential"
                  ? "The edge function has no Search Console credential configured."
                  : `Google rejected the request (${gsc?.reason ?? state.failure}).`}
            </p>
            {gsc?.auth_error && (
              <p className="mt-2 text-xs text-muted-foreground">
                Authentication detail: {gsc.auth_error}
              </p>
            )}
            {typeof gsc?.google_status === "number" && (
              <p className="mt-1 text-xs text-muted-foreground">
                Google HTTP status: {gsc.google_status}
              </p>
            )}
            {gsc?.visible_properties && gsc.visible_properties.length > 0 && (
              <p className="mt-1 text-xs text-muted-foreground">
                Visible properties: {gsc.visible_properties.join(", ")}
              </p>
            )}
            {gsc?.setup && (
              <p className="mt-2 text-xs text-muted-foreground">{gsc.setup}</p>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              Baseline supplied by the owner for the previous 28 days: 3,930
              impressions, 16 clicks, 0.40% CTR, average position 26.2. Those
              figures are historical and are not live data.
            </p>
          </div>
        )}

        {state.kind === "ready" && gsc?.connected && gsc.totals && (
          <>
            <p className="mt-3 text-xs text-muted-foreground">
              {gsc.startDate} to {gsc.endDate}
              {gsc.timezone
                ? " · Pacific Time, as Search Console reports it"
                : ""}{" "}
              · property {gsc.property}
            </p>
            {gsc.fetchedAt && (
              <p
                className="mt-1 text-xs text-muted-foreground"
                data-testid="gsc-read-at"
              >
                Read from Google at {timeOf(gsc.fetchedAt)}. Reads again
                automatically every 4 hours while this page is open.
              </p>
            )}
            {gsc.breakdownNote && (
              <p className="mt-1 text-xs text-muted-foreground">
                {gsc.breakdownNote}
              </p>
            )}
            {gsc.incompleteFrom && (
              <p className="mt-1 text-xs text-muted-foreground">
                Google is still processing data from {gsc.incompleteFrom}; those
                figures can still rise.
              </p>
            )}
            <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                ["Impressions", gsc.totals.impressions.toLocaleString()],
                ["Clicks", gsc.totals.clicks.toLocaleString()],
                ["CTR", pct(gsc.totals.ctr)],
                ["Avg position", gsc.totals.position.toFixed(1)],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-md border border-border p-3"
                >
                  <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                    {label}
                  </dt>
                  <dd className="mt-1 text-xl font-semibold text-foreground">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            {gsc.trend && (
              <div className="mt-5 overflow-x-auto">
                <h3 className="text-sm font-medium text-foreground">
                  {gsc.breakdown === "4h" ? "Every 4 hours" : "Daily"}
                </h3>
                <table
                  className="mt-2 w-full text-left text-sm"
                  aria-label="Performance over time"
                >
                  <thead className="text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-4">
                        {gsc.breakdown === "4h" ? "Hours (PT)" : "Day"}
                      </th>
                      <th className="py-2 pr-4">Impr.</th>
                      <th className="py-2 pr-4">Clicks</th>
                      <th className="py-2 pr-4">CTR</th>
                      <th className="py-2">Pos.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const peak = Math.max(
                        1,
                        ...gsc.trend.map((b) => b.impressions),
                      );
                      return [...gsc.trend].reverse().map((b) => (
                        <tr key={b.start} className="border-t border-border">
                          <td className="py-2 pr-4 whitespace-nowrap text-foreground">
                            {b.label}
                          </td>
                          <td className="py-2 pr-4 text-muted-foreground">
                            <div className="flex items-center gap-2">
                              <span className="w-14 tabular-nums">
                                {b.impressions.toLocaleString()}
                              </span>
                              <span
                                aria-hidden="true"
                                className="h-1.5 rounded bg-brand-purple/60"
                                style={{
                                  width: `${Math.round((b.impressions / peak) * 80)}px`,
                                }}
                              />
                            </div>
                          </td>
                          <td className="py-2 pr-4 text-muted-foreground">
                            {b.clicks.toLocaleString()}
                          </td>
                          <td className="py-2 pr-4 text-muted-foreground">
                            {pct(b.ctr)}
                          </td>
                          <td className="py-2 text-muted-foreground">
                            {b.position.toFixed(1)}
                          </td>
                        </tr>
                      ));
                    })()}
                  </tbody>
                </table>
                {!gsc.trend.length && (
                  <p className="py-4 text-sm text-muted-foreground">
                    Google has no data for this period yet.
                  </p>
                )}
              </div>
            )}
            <div className="mt-5 overflow-x-auto">
              {gsc.queriesNote && (
                <p className="mb-2 text-xs text-muted-foreground">
                  {gsc.queriesNote}
                </p>
              )}
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4">Query</th>
                    <th className="py-2 pr-4">Impr.</th>
                    <th className="py-2 pr-4">Clicks</th>
                    <th className="py-2 pr-4">CTR</th>
                    <th className="py-2">Pos.</th>
                  </tr>
                </thead>
                <tbody>
                  {(gsc.rows ?? []).map((r) => (
                    <tr key={r.key} className="border-t border-border">
                      <td className="py-2 pr-4 text-foreground">{r.key}</td>
                      <td className="py-2 pr-4 text-muted-foreground">
                        {r.impressions.toLocaleString()}
                      </td>
                      <td className="py-2 pr-4 text-muted-foreground">
                        {r.clicks.toLocaleString()}
                      </td>
                      <td className="py-2 pr-4 text-muted-foreground">
                        {pct(r.ctr)}
                      </td>
                      <td className="py-2 text-muted-foreground">
                        {r.position.toFixed(1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!gsc.rows?.length && (
                <p className="py-4 text-sm text-muted-foreground">
                  Google returned no rows for this range.
                </p>
              )}
            </div>
          </>
        )}
      </section>

      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-medium text-foreground">
            Listing changes ({entries.length} pages)
          </h2>
          <div className="flex flex-wrap gap-2">
            {(
              ["all", "tool", "market-template", "colour", "article"] as const
            ).map((key) => (
              <Button
                key={key}
                size="sm"
                variant={filter === key ? "default" : "outline"}
                onClick={() => setFilter(key)}
              >
                {key === "all" ? "All" : key.replace("-", " ")}
              </Button>
            ))}
          </div>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{tracker.note}</p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="py-2 pr-4">Page</th>
                <th className="py-2 pr-4">Before</th>
                <th className="py-2 pr-4">After</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((e) => (
                <tr key={e.path} className="border-t border-border align-top">
                  <td className="py-3 pr-4">
                    <a
                      href={e.path}
                      className="font-medium text-foreground underline-offset-2 hover:underline"
                    >
                      {e.path}
                    </a>
                    <div className="text-xs text-muted-foreground">
                      {e.pageType}
                    </div>
                  </td>
                  <td className="max-w-xs py-3 pr-4 text-xs text-muted-foreground">
                    <div className="font-medium text-foreground">
                      {e.oldTitle || "(no title)"}
                    </div>
                    <div className="mt-1">
                      {e.oldDescription || "(no description)"}
                    </div>
                  </td>
                  <td className="max-w-xs py-3 pr-4 text-xs">
                    <div className="font-medium text-foreground">
                      {e.newTitle}
                    </div>
                    <div className="mt-1 text-muted-foreground">
                      {e.newDescription}
                    </div>
                  </td>
                  <td className="py-3 text-xs">
                    <div className="text-foreground">{e.status}</div>
                    <div className="text-muted-foreground">
                      {e.implementedAt}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && (
            <p className="py-6 text-sm text-muted-foreground">
              No changes recorded for this filter.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
