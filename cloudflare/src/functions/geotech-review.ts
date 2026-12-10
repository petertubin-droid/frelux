// =========================================================
// Ported: geotech-review
//
// Only an administrator or a verified professional may confirm or reject a
// geotechnical finding. The role check happens here, on the server, against the
// caller's verified identity, and the decision is written to the append-only
// audit trail as well as to the report.
//
// Reads and writes only: one identity call, four PostgREST calls.
// =========================================================

import { json, type EdgeEnv, type EdgeHandler } from "./runtime";
import { authUser, pgInsert, pgSelectOne, pgUpdate, rest } from "./postgrest";
import type { PortedFunction } from "./registry";

const handler: EdgeHandler = async (request: Request, env: EdgeEnv, _ctx, cors) => {
  if (request.method !== "POST") {
    return json({ ok: false, error: "Use POST." }, 405, cors);
  }
  if (!rest(env)) {
    return json({ ok: false, error: "Service is not configured." }, 500, cors);
  }

  const user = await authUser(env, request.headers.get("authorization") ?? "");
  if (!user) {
    return json({ ok: false, error: "Sign in to review reports." }, 401, cors);
  }

  const profile = await pgSelectOne(env, "profiles", `select=role&id=eq.${encodeURIComponent(user.id)}`);
  const role = String(profile?.role ?? "");
  if (role !== "admin" && role !== "professional") {
    return json({ ok: false, error: "Reviewer access is required." }, 403, cors);
  }

  let body: { reportId?: string; decision?: "verify" | "reject"; note?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ ok: false, error: "Invalid request body." }, 400, cors);
  }

  const reportId = (body.reportId ?? "").trim();
  const decision = body.decision;
  if (!reportId || (decision !== "verify" && decision !== "reject")) {
    return json({ ok: false, error: "A report and a decision are required." }, 400, cors);
  }

  const report = await pgSelectOne(
    env,
    "geotechnical_reports",
    `select=id,project_site_id,verification_status,bearing_capacity_kpa,title&id=eq.${encodeURIComponent(reportId)}`,
  );
  if (!report) {
    return json({ ok: false, error: "That report was not found." }, 404, cors);
  }

  const nextStatus = decision === "verify" ? "verified" : "rejected";
  if (report.verification_status === nextStatus) {
    return json({ ok: true, status: nextStatus, unchanged: true }, 200, cors);
  }

  const note = (body.note ?? "").trim();
  const saved = await pgUpdate(
    env,
    "geotechnical_reports",
    {
      verification_status: nextStatus,
      verified_by: user.id,
      verified_at: new Date().toISOString(),
      review_note: note || null,
    },
    `id=eq.${encodeURIComponent(reportId)}`,
  );
  if (!saved) {
    return json({ ok: false, error: "The review could not be saved." }, 500, cors);
  }

  await pgInsert(env, "site_intelligence_audit", {
    actor: user.id,
    action: decision === "verify" ? "report_verified" : "report_rejected",
    entity: "geotechnical_reports",
    entity_id: reportId,
    before: { verification_status: report.verification_status },
    after: { verification_status: nextStatus },
    note,
  });

  return json(
    {
      ok: true,
      status: nextStatus,
      report_id: reportId,
      bearing_capacity_kpa: report.bearing_capacity_kpa,
    },
    200,
    cors,
  );
};

export const geotechReviewConfig: PortedFunction = {
  name: "geotech-review",
  methods: ["POST", "OPTIONS"],
  requiredBindings: ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"],
  handler,
};
