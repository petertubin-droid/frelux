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
    { estimation_enabled: true, estimation_access_mode: "all" },
  ]);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ai-plan-extraction edge function", () => {
  it("rejects unauthenticated requests with 401", async () => {
    givenUser(null);
    const res = await handler(
      req("POST", "", { documentDataUrl: "data:image/png;base64,iVBORw0KGgo=" }),
    );
    expect(res.status).toBe(401);
  });

  it("returns 400 NO_INPUT for empty document or empty base64 payload (regression)", async () => {
    const emptyDoc = await handler(req("POST", "", { documentDataUrl: "" }, OWNER_AUTH));
    expect(emptyDoc.status).toBe(400);
    expect((await emptyDoc.json()).code).toBe("NO_INPUT");

    const emptyBase64 = await handler(
      req("POST", "", { documentDataUrl: "data:image/jpeg;base64," }, OWNER_AUTH),
    );
    expect(emptyBase64.status).toBe(400);
    expect((await emptyBase64.json()).code).toBe("NO_INPUT");
  });

  it("rejects unsupported MIME types with 415", async () => {
    const res = await handler(
      req("POST", "", { documentDataUrl: "data:image/svg+xml;base64,PHN2Zz4=" }, OWNER_AUTH),
    );
    expect(res.status).toBe(415);
    expect((await res.json()).code).toBe("UNSUPPORTED_TYPE");
  });

  it("returns 403 when estimation feature gate is disabled", async () => {
    givenRows("site_settings", [
      { estimation_enabled: false, estimation_access_mode: "disabled" },
    ]);
    const res = await handler(
      req("POST", "", { documentDataUrl: "data:image/png;base64,iVBORw0KGgo=" }, OWNER_AUTH),
    );
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe("AI_DISABLED");
  });

  it("extracts dimensions from a valid plan image via Gemini", async () => {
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
                        rooms: [{ label: "Living Room", length: 5, width: 4, unit: "m" }],
                        dimensions: [],
                        summary: "One living room extracted",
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
          documentKind: "floor_plan",
          documentDataUrl: "data:image/png;base64,iVBORw0KGgo=",
        },
        OWNER_AUTH,
      ),
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(JSON.stringify(data)).toContain("Living Room");
  });
});
