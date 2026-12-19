// =========================================================
// price-digest — weekly material price email (Phase 12)
//
// pg_cron calls this every Monday (07:15 UTC) with the
// x-digest-token header. The token lives server-side in
// public.price_digest_tokens (same pattern as signup-digest),
// so anyone without the token gets 401.
//
// What it sends:
//   1. Newsletter subscribers: the current tracked material
//      prices with the change versus the previous week (from
//      material_price_history plus the current live price).
//   2. Intelligence users who switched price alerts on: their
//      OWN market's prices from market_material_prices, with
//      only the moves that cross the threshold they set. The
//      market and threshold have been stored since the
//      dashboard shipped and nothing read them, so a UK user
//      received Nigerian prices every week whether or not a
//      material had moved.
//   3. The owner as a blind copy of the newsletter digest so
//      deliverability is visible.
//
// Behavioural rules:
//  - Zero active subscribers: sends ONE heartbeat to the
//    owner only (so the cron is provably alive).
//  - Zero configured prices: still emails, with an honest
//    "no tracked prices yet" body.
//  - A failing individual send never aborts the batch.
//
// Required env:
// - SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY (always set)
// - RESEND_API_KEY           for the email (skipped without)
// - OWNER_NOTIFY_EMAIL or CONTACT_NOTIFY_EMAIL  heartbeat/blind copy
//
// Deploy with --no-verify-jwt (the token header IS the gate).
// =========================================================

// ---------------------------------------------------------
// Resend key resolution: env var first (existing deploys
// unchanged), then the operator-pasted key in
// integration_secrets (Admin → Integration Center → Provider
// Keys). Server-side only — the browser never sees this key.
// ---------------------------------------------------------
async function resolveResendKey(): Promise<string | null> {
  const envKey = Deno.env.get("RESEND_API_KEY");
  if (envKey) return envKey;
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return null;
  try {
    const res = await fetch(
      `${url}/rest/v1/integration_secrets?select=key_value&provider_id=eq.resend&status=eq.active`,
      {
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
        },
      },
    );
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) && rows[0]?.key_value ? rows[0].key_value : null;
  } catch {
    return null;
  }
}

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { serveWithCors } from "../_shared/serve.ts";
import {
  buildAlertDigest,
  formatMoney,
  marketAlertRows,
  splitByThreshold,
  type MarketPriceRow,
} from "../_shared/price-alert-digest.ts";
import {
  dispatchPushToUser,
  resolveVapidKeys,
} from "../_shared/push-dispatch.ts";

const RESEND_ENDPOINT = "https://api.resend.com/emails";
const FROM = "Frelux <noreply@freluxtools.com>";
const REPLY_TO = "Frelux <freluxtools@gmail.com>";
const SITE = "https://freluxtools.com";
const FUNCTIONS_URL = `${Deno.env.get("SUPABASE_URL") ?? ""}/functions/v1`;

interface MaterialPrice {
  name: string;
  category: string | null;
  unit: string | null;
  price: number | null;
  currency: string | null;
}

interface PriceChange {
  material_name: string;
  old_price: number | null;
  new_price: number | null;
  created_at: string;
}

function htmlEscape(value: string | null): string {
  return (value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function money(v: number | null, currency: string | null): string {
  if (v === null || !Number.isFinite(v)) return "n/a";
  const symbol = currency === "NGN" ? "₦" : currency ? `${currency} ` : "";
  return `${symbol}${v.toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
}

// Latest change row per material within the last 8 days.
function latestChangePerMaterial(
  changes: PriceChange[],
): Map<string, PriceChange> {
  const latest = new Map<string, PriceChange>();
  for (const c of changes) {
    const prev = latest.get(c.material_name);
    if (!prev || new Date(c.created_at) > new Date(prev.created_at)) {
      latest.set(c.material_name, c);
    }
  }
  return latest;
}

function digestHtml(
  prices: MaterialPrice[],
  changes: PriceChange[],
  unsubUrl: string,
): string {
  const latest = latestChangePerMaterial(changes);
  const rows = prices
    .map((p) => {
      const change = latest.get(p.name);
      let delta = "";
      if (change && change.old_price && change.new_price) {
        const pct =
          ((change.new_price - change.old_price) / change.old_price) * 100;
        const sign = pct > 0 ? "+" : "";
        const cls = pct > 0 ? "#b91c1c" : pct < 0 ? "#15803d" : "#57534e";
        delta = ` <span style="color:${cls};font-size:12px;">(${sign}${pct.toFixed(1)}% this week)</span>`;
      }
      const category = p.category
        ? ` <span style="color:#888;font-size:12px;">(${htmlEscape(p.category)})</span>`
        : "";
      return `<li><strong>${htmlEscape(p.name)}</strong>${category}: ${money(p.price, p.currency)} per ${htmlEscape(p.unit) ?? "unit"}${delta}</li>`;
    })
    .join("");

  const body = prices.length
    ? `<p>Here are this week's tracked building material prices. Change your project prices to match, then re-run your estimates before you buy.</p><ul style="line-height:1.9;">${rows}</ul>`
    : "<p>No tracked prices are configured yet. When the team adds them, they will appear here every Monday.</p>";

  return [
    "<p>Your weekly Frelux price check.</p>",
    body,
    `<p>Run your numbers: <a href="${SITE}/material-prices/">price tracker</a>, <a href="${SITE}/paint-calculator/">paint calculator</a>, <a href="${SITE}/build-to-roof-estimator/">build-to-roof estimator</a>.</p>`,
    "<p>Build well,<br>The Frelux team</p>",
    `<p style="color:#888;font-size:12px;"><a href="${unsubUrl}">Unsubscribe</a> at any time.</p>`,
  ].join("\n");
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const apiKey = await resolveResendKey();
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(
      JSON.stringify({ sent: false, reason: "not configured" }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }

  const vapidKeys = await resolveVapidKeys({
    supabaseUrl,
    serviceRoleKey,
    envPublic: Deno.env.get("VAPID_PUBLIC_KEY"),
    envPrivate: Deno.env.get("VAPID_PRIVATE_KEY"),
  });
  const weekKey = new Date().toISOString().slice(0, 10);

  const db = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  // Token gate (same pattern as signup-digest).
  const supplied = req.headers.get("x-digest-token") ?? "";
  const { data: tokenRow } = await db
    .from("price_digest_tokens")
    .select("token")
    .limit(1)
    .maybeSingle();
  if (!tokenRow?.token || supplied !== tokenRow.token) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { data: prices } = await db
    .from("material_prices")
    .select("name, category, unit, price, currency")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  const { data: changes } = await db
    .from("material_price_history")
    .select("material_name, old_price, new_price, created_at")
    .gte(
      "created_at",
      new Date(Date.now() - 8 * 24 * 3600 * 1000).toISOString(),
    );

  const { data: subscribers } = await db
    .from("newsletter_subscribers")
    .select("email, unsub_token")
    .eq("status", "active")
    .order("created_at", { ascending: true })
    .limit(5000);

  const ownerEmail =
    Deno.env.get("OWNER_NOTIFY_EMAIL") ??
    Deno.env.get("CONTACT_NOTIFY_EMAIL") ??
    "freluxtools@gmail.com";
  const activeSubscribers = subscribers ?? [];
  const priceList = (prices ?? []) as MaterialPrice[];
  const changeList = (changes ?? []) as PriceChange[];

  // Intelligence users who asked for price alerts, each with the market and
  // threshold they chose.
  const { data: alertPrefs } = await db
    .from("intelligence_preferences")
    .select("user_id, market_code, price_move_threshold, digest_frequency")
    .eq("price_alerts", true)
    .limit(5000);

  const alertRecipients = (alertPrefs ?? [])
    .map((row: Record<string, unknown>) => ({
      userId: String(row.user_id ?? ""),
      market: String(row.market_code ?? "")
        .trim()
        .toUpperCase(),
      threshold: Number(row.price_move_threshold ?? 0),
      cadence: row.digest_frequency ? String(row.digest_frequency) : null,
    }))
    .filter((r: { userId: string; market: string }) => r.userId && r.market);

  // One email address per opted-in user.
  const emails = new Map<string, string>();
  const userIds = alertRecipients.map((r: { userId: string }) => r.userId);
  for (let i = 0; i < userIds.length; i += 400) {
    const chunk = userIds.slice(i, i + 400);
    const { data: profileRows } = await db
      .from("profiles")
      .select("id, email")
      .in("id", chunk);
    for (const profile of profileRows ?? []) {
      if (profile.email) emails.set(String(profile.id), String(profile.email));
    }
  }

  // The market books the recipients actually live in, fetched once.
  const wantedMarkets = Array.from(
    new Set(alertRecipients.map((r: { market: string }) => r.market)),
  );
  const marketPrices = new Map<
    string,
    { rows: MarketPriceRow[]; name: string | null }
  >();
  for (let i = 0; i < wantedMarkets.length; i += 20) {
    const chunk = wantedMarkets.slice(i, i + 20);
    const { data: rows } = await db
      .from("market_material_prices")
      .select(
        "market, market_name, material_slug, product_name, unit, currency, current_price, previous_price, price_change_percent, verification_status, supplier_name, last_verified_at",
      )
      .in("market", chunk)
      .order("current_price", { ascending: false })
      .limit(2000);
    for (const row of (rows ?? []) as (MarketPriceRow & {
      market_name?: string;
    })[]) {
      const key = String(row.market ?? "").toUpperCase();
      const bucket = marketPrices.get(key) ?? { rows: [], name: null };
      bucket.rows.push(row);
      if (!bucket.name && row.market_name) bucket.name = row.market_name;
      marketPrices.set(key, bucket);
    }
  }

  let alertsSent = 0;
  let alertsFailed = 0;
  let alertsSkipped = 0;
  let pushSent = 0;
  let pushFailed = 0;
  let pushPruned = 0;
  const pushedUsers = new Set<string>();

  for (const recipient of alertRecipients as {
    userId: string;
    market: string;
    threshold: number;
    cadence: string | null;
  }[]) {
    const book = marketPrices.get(recipient.market);
    const { prices: marketRows, unusable } = marketAlertRows(
      book?.rows ?? [],
      recipient.market,
    );
    const digest = buildAlertDigest({
      market: recipient.market,
      marketName: book?.name ?? null,
      prices: marketRows,
      thresholdPct: recipient.threshold,
      unusable,
      cadence: recipient.cadence,
    });

    if (digest.hasMoves) {
      const { moved } = splitByThreshold(marketRows, recipient.threshold);
      const lead = moved[0];
      const marketLabel = (book?.name ?? "").trim() || recipient.market;
      const pushBody = lead
        ? `${lead.name} is ${formatMoney(lead.price, lead.currency)} (${lead.changePct !== null && lead.changePct > 0 ? "+" : ""}${lead.changePct?.toFixed(1) ?? "0"}%)${moved.length > 1 ? ` · +${moved.length - 1} more` : ""}`
        : `${moved.length} material price ${moved.length === 1 ? "move" : "moves"} in ${marketLabel}.`;
      const pushResult = await dispatchPushToUser(db, {
        userId: recipient.userId,
        keys: vapidKeys,
        dedupeKey: `price-alert:${recipient.market}:${weekKey}`,
        payload: {
          title: `${marketLabel} price alert`,
          body: pushBody,
          url: "/intelligence",
          tag: `price-alert-${recipient.market}`,
          category: "price_update",
        },
      });
      pushSent += pushResult.sent;
      pushFailed += pushResult.failed;
      pushPruned += pushResult.pruned;
      pushedUsers.add(recipient.userId);
    }

    const email = emails.get(recipient.userId);
    if (!email || !apiKey) {
      alertsSkipped += 1;
      continue;
    }
    try {
      const res = await fetch(RESEND_ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: FROM,
          reply_to: REPLY_TO,
          to: [email],
          subject: digest.subject,
          html: digest.html,
        }),
      });
      if (res.ok) alertsSent += 1;
      else alertsFailed += 1;
    } catch {
      alertsFailed += 1;
    }
  }

  const latestChanges = Array.from(latestChangePerMaterial(changeList).values()).filter(
    (c) => c.old_price && c.new_price && c.old_price !== c.new_price,
  );
  if (latestChanges.length > 0) {
    const { data: disabledAlertRows } = await db
      .from("intelligence_preferences")
      .select("user_id")
      .eq("price_alerts", false)
      .limit(10000);
    const disabledUsers = new Set(
      (disabledAlertRows ?? []).map((r: { user_id: string }) => String(r.user_id)),
    );
    const { data: subUsers } = await db
      .from("push_subscriptions")
      .select("user_id")
      .eq("is_active", true)
      .limit(10000);
    const extraPushUserIds = Array.from(
      new Set((subUsers ?? []).map((r: { user_id: string }) => String(r.user_id))),
    ).filter((id) => !pushedUsers.has(id) && !disabledUsers.has(id));

    if (extraPushUserIds.length > 0) {
      const top = latestChanges
        .map((c) => ({
          name: c.material_name,
          pct: ((c.new_price! - c.old_price!) / c.old_price!) * 100,
        }))
        .sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct))[0];
      const pctText = `${top.pct > 0 ? "+" : ""}${top.pct.toFixed(1)}%`;
      const summaryBody =
        latestChanges.length === 1
          ? `${top.name} moved ${pctText} this week. Check current prices before you buy.`
          : `${top.name} (${pctText}) and ${latestChanges.length - 1} other material${latestChanges.length - 1 === 1 ? "" : "s"} changed this week.`;

      for (const userId of extraPushUserIds) {
        const res = await dispatchPushToUser(db, {
          userId,
          keys: vapidKeys,
          dedupeKey: `price-digest:${weekKey}`,
          payload: {
            title: "Weekly material price update",
            body: summaryBody,
            url: "/material-prices",
            tag: "frelux-price-update",
            category: "price_update",
          },
        });
        pushSent += res.sent;
        pushFailed += res.failed;
        pushPruned += res.pruned;
      }
    }
  }

  if (activeSubscribers.length === 0 && alertRecipients.length === 0 && pushSent === 0) {
    if (ownerEmail && apiKey) {
      await fetch(RESEND_ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: FROM,
          reply_to: REPLY_TO,
          to: [ownerEmail],
          subject: "Frelux weekly price digest: 0 subscribers",
          html: "<p>Weekly price digest heartbeat: no newsletter subscribers yet, so no subscriber email was sent. The cron is alive and prices are tracked.</p>",
        }),
      }).catch(() => undefined);
    }
    return new Response(
      JSON.stringify({
        sent: 0,
        subscribers: 0,
        prices: priceList.length,
        pushSent,
        pushFailed,
        pushPruned,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }

  if (activeSubscribers.length === 0 || !apiKey) {
    return new Response(
      JSON.stringify({
        sent: 0,
        failed: 0,
        subscribers: activeSubscribers.length,
        prices: priceList.length,
        alertsSent,
        alertsFailed,
        alertsSkipped,
        pushSent,
        pushFailed,
        pushPruned,
        ...(apiKey ? {} : { emailReason: "not configured" }),
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }

  let sent = 0;
  let failed = 0;
  for (const sub of activeSubscribers) {
    const unsubUrl = `${FUNCTIONS_URL}/newsletter-unsubscribe?token=${sub.unsub_token}`;
    try {
      const res = await fetch(RESEND_ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: FROM,
          reply_to: REPLY_TO,
          to: [sub.email],
          subject: "Your weekly Frelux price check",
          html: digestHtml(priceList, changeList, unsubUrl),
        }),
      });
      if (res.ok) sent += 1;
      else failed += 1;
    } catch {
      failed += 1;
    }
  }

  return new Response(
    JSON.stringify({
      sent,
      failed,
      subscribers: activeSubscribers.length,
      prices: priceList.length,
      alertsSent,
      alertsFailed,
      alertsSkipped,
      pushSent,
      pushFailed,
      pushPruned,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
};

serveWithCors(handler);
