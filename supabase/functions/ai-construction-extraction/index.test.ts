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
    { ai_enabled: true, estimation_enabled: true, estimation_access_mode: "all" },
  ]);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ai-construction-extraction edge function", () => {
  it("rejects non-POST methods with 405", async () => {
    const res = await handler(new Request("https://edge.local/fn", { method: "GET" }));
    expect(res.status).toBe(405);
  });

  it("rejects request with neither documentDataUrl nor textDescription with 400", async () => {
    const res = await handler(
      req("POST", "", {}, { ...OWNER_AUTH, "x-forwarded-for": "10.1.0.1" }),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("NO_INPUT");
  });

  it("returns 400 NO_INPUT for empty base64 payload (regression)", async () => {
    const res = await handler(
      req(
        "POST",
        "",
        { documentDataUrl: "data:image/jpeg;base64," },
        { ...OWNER_AUTH, "x-forwarded-for": "10.1.0.2" },
      ),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("NO_INPUT");
  });

  it("rejects unsupported MIME types like text/html or image/svg+xml with 415 (regression)", async () => {
    const res = await handler(
      req(
        "POST",
        "",
        { documentDataUrl: "data:image/svg+xml;base64,PHN2Zz4=" },
        { ...OWNER_AUTH, "x-forwarded-for": "10.1.0.3" },
      ),
    );
    expect(res.status).toBe(415);
    expect((await res.json()).code).toBe("UNSUPPORTED_TYPE");
  });

  it("extracts building facts from a valid text description via Gemini", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        fields: [
                          { key: "room_count", value: 4, confidence: "high", evidence: "3 bedroom bungalow + living room" },
                          { key: "floor_area", value: 120, confidence: "medium", evidence: "12m by 10m" },
                        ],
                        notes: ["Lagos context"],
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
    );

    const res = await handler(
      req(
        "POST",
        "",
        {
          documentKind: "text_description",
          textDescription: "3 bedroom bungalow, 12m by 10m in Lagos",
        },
        { ...OWNER_AUTH, "x-forwarded-for": "10.1.0.4" },
      ),
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.fields.length).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(data)).toContain("room_count");
  });
});
