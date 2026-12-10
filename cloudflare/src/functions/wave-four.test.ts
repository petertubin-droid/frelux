// =========================================================
// Wave three: the seven ports, held to the same contract as the rest.
//
// Every test drives the real handler through a fake fetch that records the calls
// it makes, so a port that answers 200 without writing anything fails here. The
// two properties that matter most are stated explicitly: an endpoint that needs
// an identity refuses without one, and an endpoint that needs the operator secret
// refuses without it.
// =========================================================

import { afterEach, describe, expect, it, vi } from "vitest";

import { cleanupOldErrorsConfig } from "./cleanup-old-errors";
import { geotechReviewConfig } from "./geotech-review";
import { newsletterUnsubscribeConfig } from "./newsletter-unsubscribe";
import { projectEvidenceLinkConfig } from "./project-evidence-link";
import { recordActivityConfig } from "./record-activity";
import { verifyCopyPurgeConfig } from "./verify-copy-purge";
import { vitalsReportConfig } from "./vitals-report";
import { getPortedFunction, portedFunctionNames } from "./registry";
import type { EdgeEnv } from "./runtime";

const CORS = { "access-control-allow-origin": "https://freluxtools.com" };
const ENV: EdgeEnv = {
  SUPABASE_URL: "https://project.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
  SUPABASE_ANON_KEY: "anon-key",
  VERIFY_PURGE_SECRET: "purge-secret",
  CLEANUP_CRON_SECRET: "cron-secret",
};

interface Call {
  url: string;
  method: string;
  body: unknown;
}

/** Routes a fake fetch by method and path, recording every call made. */
function fakeFetch(routes: Array<{ match: RegExp; status?: number; json?: unknown; headers?: Record<string, string> }>) {
  const calls: Call[] = [];
  const stub = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input.toString();
    const method = (init?.method ?? "GET").toUpperCase();
    let body: unknown = null;
    if (typeof init?.body === "string") {
      try {
        body = JSON.parse(init.body);
      } catch {
        body = init.body;
      }
    }
    calls.push({ url, method, body });
    const route = routes.find((entry) => entry.match.test(`${method} ${url}`));
    if (!route) return new Response("not found", { status: 404 });
    const status = route.status ?? 200;
    // A 204 must carry no body, and Response throws if one is passed.
    const bodyText = status === 204 || status === 205 ? null : JSON.stringify(route.json ?? {});
    return new Response(bodyText, {
      status,
      headers: { "content-type": "application/json", ...(route.headers ?? {}) },
    });
  });
  vi.stubGlobal("fetch", stub);
  return calls;
}

const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

afterEach(() => vi.unstubAllGlobals());

describe("wave three is registered", () => {
  it("serves all seven by name", () => {
    for (const config of [
      vitalsReportConfig,
      newsletterUnsubscribeConfig,
      verifyCopyPurgeConfig,
      geotechReviewConfig,
      projectEvidenceLinkConfig,
      recordActivityConfig,
      cleanupOldErrorsConfig,
    ]) {
      expect(getPortedFunction(config.name)?.name).toBe(config.name);
      expect(portedFunctionNames()).toContain(config.name);
    }
  });
});

describe("vitals-report", () => {
  it("refuses an unknown metric and an out of range value", async () => {
    fakeFetch([]);
    const bad = await vitalsReportConfig.handler(
      post("https://w/api/fn/vitals-report", { metric: "NOPE", rating: "good", value: 1, path: "/" }),
      ENV,
      {},
      CORS,
    );
    expect(bad.status).toBe(400);
    const range = await vitalsReportConfig.handler(
      post("https://w/api/fn/vitals-report", { metric: "LCP", rating: "good", value: 900_000, path: "/" }),
      ENV,
      {},
      CORS,
    );
    expect(range.status).toBe(400);
  });

  it("writes one row for a real measurement", async () => {
    const calls = fakeFetch([{ match: /POST .*\/rest\/v1\/web_vitals/, status: 201 }]);
    const res = await vitalsReportConfig.handler(
      post("https://w/api/fn/vitals-report", {
        metric: "LCP",
        rating: "good",
        value: 1840,
        path: "/paint-calculator",
        device: "phone",
      }),
      ENV,
      {},
      CORS,
    );
    expect(res.status).toBe(200);
    const write = calls.find((call) => call.url.includes("/rest/v1/web_vitals"));
    expect(write?.method).toBe("POST");
    expect((write?.body as Record<string, unknown>).metric).toBe("LCP");
  });

  it("answers 503 rather than inventing a success when unconfigured", async () => {
    fakeFetch([]);
    const res = await vitalsReportConfig.handler(
      post("https://w/api/fn/vitals-report", { metric: "LCP", rating: "good", value: 1, path: "/" }),
      {},
      {},
      CORS,
    );
    expect(res.status).toBe(503);
  });
});

describe("newsletter-unsubscribe", () => {
  it("answers the same page whether or not the token matched", async () => {
    fakeFetch([{ match: /PATCH .*newsletter_subscribers/, status: 204 }]);
    const matched = await newsletterUnsubscribeConfig.handler(
      new Request("https://w/api/fn/newsletter-unsubscribe?token=0123456789abcdef0123456789abcdef"),
      ENV,
      {},
      CORS,
    );
    const unknown = await newsletterUnsubscribeConfig.handler(
      new Request("https://w/api/fn/newsletter-unsubscribe?token=fedcba9876543210fedcba9876543210"),
      ENV,
      {},
      CORS,
    );
    const matchedText = await matched.text();
    const unknownText = await unknown.text();
    expect(matched.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(matchedText).toBe(unknownText);
    expect(matchedText).not.toContain("fedcba");
  });

  it("rejects a token that is not the expected shape", async () => {
    fakeFetch([]);
    const res = await newsletterUnsubscribeConfig.handler(
      new Request("https://w/api/fn/newsletter-unsubscribe?token=short"),
      ENV,
      {},
      CORS,
    );
    expect(res.status).toBe(400);
  });
});

describe("verify-copy-purge", () => {
  it("refuses without the operator secret", async () => {
    fakeFetch([]);
    const res = await verifyCopyPurgeConfig.handler(
      post("https://w/api/fn/verify-copy-purge", {}, { authorization: "Bearer wrong" }),
      ENV,
      {},
      CORS,
    );
    expect(res.status).toBe(401);
  });

  it("deletes expired copies and clears their records", async () => {
    const calls = fakeFetch([
      {
        match: /GET .*blockchain_document_records/,
        json: [
          { id: "r1", hosted_copy_path: "copies/a.pdf" },
          { id: "r2", hosted_copy_path: "copies/b.pdf" },
        ],
      },
      { match: /DELETE .*storage\/v1\/object\/verify-copies/, status: 200 },
      { match: /PATCH .*blockchain_document_records/, status: 204 },
    ]);
    const res = await verifyCopyPurgeConfig.handler(
      post("https://w/api/fn/verify-copy-purge", {}, { authorization: "Bearer purge-secret" }),
      ENV,
      {},
      CORS,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.copies_deleted).toBe(2);
    expect(body.expired_records).toBe(2);
    const storage = calls.find((call) => call.url.includes("/storage/v1/object/verify-copies"));
    expect((storage?.body as { prefixes?: string[] }).prefixes).toEqual([
      "copies/a.pdf",
      "copies/b.pdf",
    ]);
  });
});

describe("geotech-review", () => {
  it("refuses without an identity", async () => {
    fakeFetch([]);
    const res = await geotechReviewConfig.handler(
      post("https://w/api/fn/geotech-review", { reportId: "r", decision: "verify" }),
      ENV,
      {},
      CORS,
    );
    expect(res.status).toBe(401);
  });

  it("refuses a caller who is not a reviewer", async () => {
    fakeFetch([
      { match: /GET .*\/auth\/v1\/user/, json: { id: "user-1" } },
      { match: /GET .*\/rest\/v1\/profiles/, json: [{ role: "visitor" }] },
    ]);
    const res = await geotechReviewConfig.handler(
      post(
        "https://w/api/fn/geotech-review",
        { reportId: "r", decision: "verify" },
        { authorization: "Bearer user-token" },
      ),
      ENV,
      {},
      CORS,
    );
    expect(res.status).toBe(403);
  });

  it("writes the decision and its audit row", async () => {
    const calls = fakeFetch([
      { match: /GET .*\/auth\/v1\/user/, json: { id: "admin-1" } },
      { match: /GET .*\/rest\/v1\/profiles/, json: [{ role: "admin" }] },
      {
        match: /GET .*geotechnical_reports/,
        json: [{ id: "rep-1", verification_status: "unverified", bearing_capacity_kpa: 180 }],
      },
      { match: /PATCH .*geotechnical_reports/, status: 204 },
      { match: /POST .*site_intelligence_audit/, status: 201 },
    ]);
    const res = await geotechReviewConfig.handler(
      post(
        "https://w/api/fn/geotech-review",
        { reportId: "rep-1", decision: "verify", note: "boreholes confirm" },
        { authorization: "Bearer admin-token" },
      ),
      ENV,
      {},
      CORS,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.status).toBe("verified");
    const audit = calls.find((call) => call.url.includes("site_intelligence_audit"));
    expect((audit?.body as Record<string, unknown>).action).toBe("report_verified");
  });
});

describe("project-evidence-link", () => {
  it("answers 404 for unknown evidence and 403 for a non-member", async () => {
    fakeFetch([{ match: /GET .*\/auth\/v1\/user/, json: { id: "user-1" } }]);
    const missing = await projectEvidenceLinkConfig.handler(
      post(
        "https://w/api/fn/project-evidence-link",
        { attachmentId: "att-1" },
        { authorization: "Bearer t" },
      ),
      ENV,
      {},
      CORS,
    );
    expect(missing.status).toBe(404);

    fakeFetch([
      { match: /GET .*\/auth\/v1\/user/, json: { id: "user-1" } },
      {
        match: /GET .*project_attachments/,
        json: [{ id: "att-1", project_id: "p-1", storage_path: "p-1/a.pdf", deleted_at: null }],
      },
      { match: /GET .*project_members/, json: [] },
      { match: /GET .*contractor_projects/, json: [{ user_id: "someone-else" }] },
      { match: /GET .*\/rest\/v1\/profiles/, json: [{ role: "visitor" }] },
    ]);
    const forbidden = await projectEvidenceLinkConfig.handler(
      post(
        "https://w/api/fn/project-evidence-link",
        { attachmentId: "att-1" },
        { authorization: "Bearer t" },
      ),
      ENV,
      {},
      CORS,
    );
    expect(forbidden.status).toBe(403);
  });

  it("signs a short lived link for the project owner", async () => {
    fakeFetch([
      { match: /GET .*\/auth\/v1\/user/, json: { id: "owner-1" } },
      {
        match: /GET .*project_attachments/,
        json: [{ id: "att-1", project_id: "p-1", storage_path: "p-1/a.pdf", deleted_at: null }],
      },
      { match: /GET .*project_members/, json: [] },
      { match: /GET .*contractor_projects/, json: [{ user_id: "owner-1" }] },
      { match: /GET .*\/rest\/v1\/profiles/, json: [{ role: "user" }] },
      { match: /POST .*storage\/v1\/object\/sign/, json: { signedURL: "/object/sign/p-1/a.pdf?token=abc" } },
    ]);
    const res = await projectEvidenceLinkConfig.handler(
      post(
        "https://w/api/fn/project-evidence-link",
        { attachmentId: "att-1" },
        { authorization: "Bearer t" },
      ),
      ENV,
      {},
      CORS,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { url: string; expiresIn: number };
    expect(body.expiresIn).toBe(120);
    expect(body.url).toContain("/object/sign/p-1/a.pdf");
  });
});

describe("record-activity", () => {
  it("refuses without an identity and without an activity type", async () => {
    fakeFetch([]);
    const anonymous = await recordActivityConfig.handler(
      post("https://w/api/fn/record-activity", { activityType: "view" }),
      ENV,
      {},
      CORS,
    );
    expect(anonymous.status).toBe(401);

    fakeFetch([{ match: /GET .*\/auth\/v1\/user/, json: { id: "user-1" } }]);
    const empty = await recordActivityConfig.handler(
      post("https://w/api/fn/record-activity", {}, { authorization: "Bearer t" }),
      ENV,
      {},
      CORS,
    );
    expect(empty.status).toBe(400);
  });

  it("records the activity for the token's own user", async () => {
    const calls = fakeFetch([
      { match: /GET .*\/auth\/v1\/user/, json: { id: "user-1" } },
      { match: /POST .*rpc\/generate_weekly_mission_if_needed/, json: null },
      { match: /POST .*rpc\/record_activity/, json: [{ streak_awarded: 3 }] },
    ]);
    const res = await recordActivityConfig.handler(
      post(
        "https://w/api/fn/record-activity",
        { activityType: "calculator_used" },
        { authorization: "Bearer t" },
      ),
      ENV,
      {},
      CORS,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.streakAwarded).toBe(3);
    const record = calls.find((call) => call.url.includes("rpc/record_activity"));
    expect((record?.body as Record<string, unknown>).p_user_id).toBe("user-1");
  });
});

describe("cleanup-old-errors", () => {
  it("refuses a caller with no credential", async () => {
    fakeFetch([]);
    const res = await cleanupOldErrorsConfig.handler(
      post("https://w/api/fn/cleanup-old-errors", {}),
      ENV,
      {},
      CORS,
    );
    expect(res.status).toBe(401);
  });

  it("runs the sweep for the cron secret and reports both counts", async () => {
    fakeFetch([
      { match: /DELETE .*application_errors/, status: 200, headers: { "content-range": "0-4/5" } },
      { match: /DELETE .*frelux_api_usage/, status: 200, headers: { "content-range": "0-1/2" } },
    ]);
    const res = await cleanupOldErrorsConfig.handler(
      post("https://w/api/fn/cleanup-old-errors", {}, { "x-cron-secret": "cron-secret" }),
      ENV,
      {},
      CORS,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.deleted).toBe(5);
    expect(body.api_usage_deleted).toBe(2);
    expect(body.retention_days).toBe(90);
  });

  it("fails closed when the cron secret is not configured", async () => {
    fakeFetch([]);
    const res = await cleanupOldErrorsConfig.handler(
      post("https://w/api/fn/cleanup-old-errors", {}, { "x-cron-secret": "anything" }),
      { SUPABASE_URL: "https://project.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "service-key" },
      {},
      CORS,
    );
    expect(res.status).toBe(401);
  });
});
