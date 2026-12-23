import "./index.ts";
import {
  getHandler,
  givenRows,
  givenUser,
  installDeno,
  OWNER_AUTH,
  OWNER_ID,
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
  givenUser({ id: OWNER_ID, email: "owner@test.local" });
  givenRows("site_settings", [
    {
      ai_enabled: true,
      ai_access_mode: "free",
      ai_daily_free_uses: 10,
      ai_admin_override: true,
    },
  ]);
  givenRows("profiles", [{ id: OWNER_ID, role: "user" }]);
  givenRows("user_paid_status", []);
  givenRows("ai_usage_daily", []);
  givenRows("ai_request_log", []);
  givenRows("reward_redemptions", []);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ai-color-consult edge function", () => {
  it("responds healthy to health_check payload", async () => {
    const res = await handler(
      req("POST", "", { health_check: true }, { "x-forwarded-for": "10.2.0.1" }),
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
  });

  it("rejects non-POST methods with 405", async () => {
    const res = await handler(
      new Request("https://edge.local/fn", {
        method: "GET",
        headers: { "x-forwarded-for": "10.2.0.2" },
      }),
    );
    expect(res.status).toBe(405);
  });

  it("returns 400 BAD_REQUEST for invalid mode or missing text description", async () => {
    const badMode = await handler(
      req("POST", "", { mode: "video" }, { "x-forwarded-for": "10.2.0.3" }),
    );
    expect(badMode.status).toBe(400);

    const noDesc = await handler(
      req("POST", "", { mode: "text", description: "  " }, { "x-forwarded-for": "10.2.0.4" }),
    );
    expect(noDesc.status).toBe(400);
  });

  it("returns 400 BAD_REQUEST instead of throwing 500 for malformed imageDataUrl (regression)", async () => {
    const res = await handler(
      req(
        "POST",
        "",
        { mode: "image", imageDataUrl: "not-a-data-url" },
        { "x-forwarded-for": "10.2.0.5" },
      ),
    );
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.code).toBe("BAD_REQUEST");
  });

  it("returns normalized color recommendation in text mode", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              candidates: [
                {
                  content: {
                    parts: [
                      {
                        text: JSON.stringify({
                          paletteSummary: "Warm earthy living room palette",
                          colors: [
                            { name: "Warm Linen", hex: "#f5efe6", role: "main" },
                            { name: "Clay", hex: "#b57c5e", role: "secondary" },
                            { name: "Charcoal", hex: "#333", role: "accent" },
                          ],
                          finishSuggestion: "Matte on walls, satin on trim",
                          whyItWorks: "Balanced warm undertones",
                          additionalSuggestions: "Test swatches in daylight",
                        }),
                      },
                    ],
                  },
                },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        ),
      ),
    );

    const res = await handler(
      req(
        "POST",
        "",
        { mode: "text", description: "Sunny living room with oak floors" },
        { ...OWNER_AUTH, "x-forwarded-for": "10.2.0.6" },
      ),
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.recommendation.colors[0].hex).toBe("#F5EFE6");
    expect(data.recommendation.colors[2].hex).toBe("#333333");
    expect(JSON.stringify(data)).toContain("Warm Linen");
  });
});
