import "./index.ts";
import {
  getHandler,
  givenRows,
  installDeno,
  req,
  resetCapture,
} from "../_shared/testing/harness.ts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const handler = getHandler();

function configure(extra: Record<string, string> = {}) {
  installDeno({
    SUPABASE_URL: "https://test-project.supabase.co",
    SUPABASE_ANON_KEY: "test-anon-key",
    SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
    GEMINI_API_KEY: "test-gemini-key",
    ...extra,
  });
}

beforeEach(() => {
  resetCapture();
  configure();
  givenRows("site_settings", [{ ai_enabled: true }]);
  givenRows("ai_request_log", []);
  givenRows("learn_articles", []);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ai-livechat edge function", () => {
  it("returns 503 when global AI switch is turned off", async () => {
    givenRows("site_settings", [{ ai_enabled: false }]);
    const res = await handler(
      req("POST", "", { question: "How much paint for 40sqm?" }),
    );
    expect(res.status).toBe(503);
  });

  it("rejects empty question with 400", async () => {
    const res = await handler(
      req("POST", "", { question: "   ", clientId: "c1" }, { "x-forwarded-for": "10.0.0.1" }),
    );
    expect(res.status).toBe(400);
  });

  it("rejects invalid JSON body with 400", async () => {
    const res = await handler(
      new Request("https://edge.local/fn", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.0.2" },
        body: "{bad json",
      }),
    );
    expect(res.status).toBe(400);
  });

  it("answers safely and does not interpret $& replacement patterns in market or knowledge base", async () => {
    givenRows("learn_articles", [
      {
        title: "Pricing Guide",
        excerpt: "Use $& literal and $$ symbols carefully.",
        content: "Cost is $'100 per bag.",
        slug: "pricing-guide",
        status: "published",
      },
    ]);

    let capturedBody = "";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((_url: string | URL, init?: RequestInit) => {
        capturedBody = String(init?.body ?? "");
        return Promise.resolve(
          new Response(
            JSON.stringify({
              candidates: [{ content: { parts: [{ text: "Estimate 8 litres for two coats." }] } }],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );
      }),
    );

    const res = await handler(
      req(
        "POST",
        "",
        {
          question: "How much paint do I need?",
          market: "Nigeria $& test",
          clientId: "client-kb-test",
        },
        { "x-forwarded-for": "10.0.0.3" },
      ),
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(JSON.stringify(data)).toContain("Estimate 8 litres");
    // Regression: $& must stay literal instead of expanding to {{MARKET_CONTEXT}} / {{KNOWLEDGE_BASE}}.
    expect(capturedBody).toContain("Nigeria $& test");
    expect(capturedBody).not.toContain("Nigeria {{MARKET_CONTEXT}} test");
  });
});
