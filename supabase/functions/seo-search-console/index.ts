/**
 * FRELUX SEO: Google Search Console performance reader.
 *
 * Rules this function enforces:
 *  - It never invents metrics. With no credential, or with a credential that
 *    cannot see the property, it answers `connected: false` and says why. The
 *    dashboard then shows the setup state instead of a chart of guesses.
 *  - It reads only Google's own Search Analytics and sitemap endpoints, so the
 *    numbers on the page are the numbers Google reports, for the exact date
 *    range shown.
 *  - Costs no API call unless asked: the UI passes an action.
 *
 *  - Only signed-in admins may read it, the same check as ga4-report: no
 *    bearer token → 401, a token that is not an admin → 403. The check runs
 *    before any Google credential is touched.
 *
 * Credential: resolved by _shared/google-auth.ts from a service account key, an
 * OAuth refresh token, or a static access token, for an account that can read
 * the property (webmasters.readonly is enough for everything here).
 */
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { serveWithCors } from "../_shared/serve.ts";
import { getGoogleAuth } from "../_shared/google-auth.ts";
import { readPerformance } from "../_shared/gsc-performance.ts";

const API = "https://www.googleapis.com/webmasters/v3";
const PROPERTY = Deno.env.get("GSC_PROPERTY") ?? "https://freluxtools.com/";

type Action = "status" | "query" | "sitemaps" | "performance";

interface QueryBody {
  action?: Action;
  startDate?: string;
  endDate?: string;
  dimensions?: string[];
  rowLimit?: number;
  /** performance: "24h" | "7d" | "28d" | "3m" */
  range?: string;
  /** performance: "4h" | "daily" */
  breakdown?: string;
}

const isoDaysAgo = (days: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
};

async function gsc(token: string, path: string, init: RequestInit = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { ok: res.ok, status: res.status, body };
}

function notConnected(reason: string, extra: Record<string, unknown> = {}) {
  return Response.json(
    {
      connected: false,
      property: PROPERTY,
      reason,
      setup:
        "Set GOOGLE_SERVICE_ACCOUNT_JSON to a service account key whose address is a user on the property, or GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REFRESH_TOKEN, then redeploy this function.",
      ...extra,
    },
    { status: 200 },
  );
}

/**
 * Search data is private to the site owner. Mirror ga4-report: the caller must
 * send a user access token whose user is an admin. Returns a Response to send
 * back when the caller may not read, or null when they may.
 */
async function denyUnlessAdmin(req: Request): Promise<Response | null> {
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const anon = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  if (!url || !anon) return Response.json({ error: "Not configured" }, { status: 500 });

  const asUser = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: isAdmin, error } = await asUser.rpc("is_admin");
  if (error) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (isAdmin !== true) return Response.json({ error: "Forbidden" }, { status: 403 });
  return null;
}

serveWithCors(async (req) => {
    if (req.method === "OPTIONS") return new Response(null, { status: 204 });

    const denied = await denyUnlessAdmin(req);
    if (denied) return denied;

    let body: QueryBody = {};
    if (req.method === "POST") {
      body = (await req.json().catch(() => ({}))) as QueryBody;
    }
    const validActions: Action[] = ["status", "query", "sitemaps", "performance"];
    const action = (body.action ?? "status") as string;
    if (!validActions.includes(action as Action)) {
      return Response.json(
        { connected: false, property: PROPERTY, error: "Invalid action" },
        { status: 400 },
      );
    }

    const { token, error: authError } = await getGoogleAuth();
    if (!token) {
      return notConnected("no_credential", authError ? { auth_error: authError } : {});
    }

    const encoded = encodeURIComponent(PROPERTY);

    if (action === "status") {
      const sites = await gsc(token, "/sites");
      if (!sites.ok) {
        return notConnected("google_rejected_token", {
          google_status: sites.status,
        });
      }
      const list =
        ((sites.body as { siteEntry?: { siteUrl: string; permissionLevel: string }[] })
          ?.siteEntry ?? []);
      const match = list.find((s) => s.siteUrl === PROPERTY);
      if (!match) {
        return notConnected("property_not_in_account", {
          visible_properties: list.map((s) => s.siteUrl).slice(0, 20),
        });
      }
      return Response.json({
        connected: true,
        property: PROPERTY,
        permission: match.permissionLevel,
        visible_properties: list.map((s) => s.siteUrl),
      });
    }

    if (action === "sitemaps") {
      const res = await gsc(token, `/sites/${encoded}/sitemaps`);
      if (!res.ok) {
        return notConnected("google_rejected_request", { google_status: res.status });
      }
      return Response.json({ connected: true, property: PROPERTY, sitemaps: res.body });
    }

    if (action === "performance") {
      const result = await readPerformance(
        (query) =>
          gsc(token, `/sites/${encoded}/searchAnalytics/query`, {
            method: "POST",
            body: JSON.stringify(query),
          }),
        body.range,
        body.breakdown,
      );
      if (!result.ok) {
        return notConnected("google_rejected_request", {
          google_status: result.google_status,
          google_error: result.google_error,
        });
      }
      const { ok: _ok, ...data } = result;
      return Response.json({
        connected: true,
        property: PROPERTY,
        fetchedAt: new Date().toISOString(),
        ...data,
      });
    }

    const startDate = body.startDate ?? isoDaysAgo(28);
    const endDate = body.endDate ?? isoDaysAgo(1);
    const dimensions = body.dimensions?.length ? body.dimensions : ["query"];
    const rawLimit = body.rowLimit == null ? Number.NaN : Number(body.rowLimit);
    const rowLimit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(Math.trunc(rawLimit), 1), 250)
      : 50;

    const res = await gsc(token, `/sites/${encoded}/searchAnalytics/query`, {
      method: "POST",
      body: JSON.stringify({ startDate, endDate, dimensions, rowLimit }),
    });
    if (!res.ok) {
      return notConnected("google_rejected_request", {
        google_status: res.status,
        google_error: res.body,
      });
    }

    const rows =
      ((res.body as { rows?: { keys?: string[]; clicks: number; impressions: number; ctr: number; position: number }[] })
        ?.rows ?? []).map((r) => ({
        key: r.keys?.join(" / ") ?? "",
        keys: r.keys ?? [],
        clicks: r.clicks,
        impressions: r.impressions,
        ctr: r.ctr,
        position: r.position,
      }));

    const totals = rows.reduce(
      (acc, r) => {
        acc.clicks += r.clicks;
        acc.impressions += r.impressions;
        acc.positionWeighted += r.position * r.impressions;
        return acc;
      },
      { clicks: 0, impressions: 0, positionWeighted: 0 },
    );

    return Response.json({
      connected: true,
      property: PROPERTY,
      startDate,
      endDate,
      dimensions,
      rows,
      totals: {
        clicks: totals.clicks,
        impressions: totals.impressions,
        ctr: totals.impressions ? totals.clicks / totals.impressions : 0,
        position: totals.impressions ? totals.positionWeighted / totals.impressions : 0,
      },
    });
  });
