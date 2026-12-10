// =========================================================
// Ported: cleanup-old-errors
//
// The retention sweep. It deletes rows, so the gate matters more than the work:
// it is deployed with verify_jwt off so a scheduler can reach it, which means the
// platform gateway is not a gate at all. The caller must present the service role
// key, or the configured cron secret in x-cron-secret, or be a signed-in admin
// running the sweep by hand. A missing cron secret fails closed.
//
// Two counted deletes, all I/O.
// =========================================================

import { json, timingSafeEqual, type EdgeEnv, type EdgeHandler } from "./runtime";
import { authUser, pgDelete, pgSelectOne, rest } from "./postgrest";
import type { PortedFunction } from "./registry";

const RETENTION_DAYS = 90;
const API_USAGE_RETENTION_DAYS = 90;

function bearer(value: string | null): string {
  const match = /^Bearer\s+(.+)$/i.exec((value ?? "").trim());
  return match ? match[1].trim() : "";
}

function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

const handler: EdgeHandler = async (request: Request, env: EdgeEnv, _ctx, cors) => {
  const target = rest(env);
  if (!target) return json({ error: "Not configured" }, 500, cors);

  const token = bearer(request.headers.get("authorization"));
  const cronHeader = (request.headers.get("x-cron-secret") ?? "").trim();
  const cronSecret =
    typeof env.CLEANUP_CRON_SECRET === "string" ? env.CLEANUP_CRON_SECRET.trim() : "";

  const isInternal = token.length > 0 && timingSafeEqual(token, target.key);
  const isCron =
    cronHeader.length > 0 && cronSecret.length > 0 && timingSafeEqual(cronHeader, cronSecret);

  // An administrator running the sweep by hand is also legitimate, so fall back
  // to a signed-in admin rather than an all-or-nothing gate.
  if (!isInternal && !isCron) {
    if (!token) return json({ error: "Unauthorized" }, 401, cors);
    const user = await authUser(env, `Bearer ${token}`);
    if (!user) return json({ error: "Unauthorized" }, 401, cors);
    const profile = await pgSelectOne(
      env,
      "profiles",
      `select=role&id=eq.${encodeURIComponent(user.id)}`,
    );
    const role = String(profile?.role ?? "");
    if (role !== "admin" && role !== "super_admin") {
      return json({ error: "Forbidden" }, 403, cors);
    }
  }

  const errors = await pgDelete(
    env,
    "application_errors",
    `resolved=eq.true&severity=neq.critical&last_seen=lt.${encodeURIComponent(isoDaysAgo(RETENTION_DAYS))}`,
  );
  if (!errors.ok) return json({ error: "Delete failed" }, 500, cors);

  // Billing records in frelux_api_transactions are retained; only per-request
  // metering rows age out.
  const usage = await pgDelete(
    env,
    "frelux_api_usage",
    `created_at=lt.${encodeURIComponent(isoDaysAgo(API_USAGE_RETENTION_DAYS))}`,
  );
  if (!usage.ok) return json({ error: "Delete failed" }, 500, cors);

  return json(
    {
      status: "ok",
      deleted: errors.count,
      retention_days: RETENTION_DAYS,
      api_usage_deleted: usage.count,
      api_usage_retention_days: API_USAGE_RETENTION_DAYS,
    },
    200,
    cors,
  );
};

export const cleanupOldErrorsConfig: PortedFunction = {
  name: "cleanup-old-errors",
  methods: ["POST", "OPTIONS"],
  requiredBindings: ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"],
  handler,
};
