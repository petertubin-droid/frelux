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

const VALID_IMAGE = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";

function configure(extra: Record<string, string> = {}) {
  installDeno({
    SUPABASE_URL: "https://test-project.supabase.co",
    SUPABASE_ANON_KEY: "test-anon-key",
    SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
    GEMINI_API_KEY: "test-gemini-key",
    ...extra,
  });
}

function stubGeminiDetect() {
  const answer = {
    verdict: "detected",
    quad: [
      { x: 0.1, y: 0.2 },
      { x: 0.9, y: 0.2 },
      { x: 0.9, y: 0.8 },
      { x: 0.1, y: 0.8 },
    ],
    ridge: null,
    openings: [],
    confidence: 0.91,
    reason: "Clear wall elevation",
  };
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    ),
  );
}

beforeEach(() => {
  resetCapture();
  configure();
  givenRows("site_settings", [{ ai_enabled: true }]);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ai-envelope-detect edge function", () => {
  it("rejects non-POST methods with 405", async () => {
    const res = await handler(new Request("https://edge.local/fn", { method: "GET" }));
    expect(res.status).toBe(405);
  });

  it("returns disabled verdict when ai_enabled is false", async () => {
    givenRows("site_settings", [{ ai_enabled: false }]);
    const res = await handler(req("POST", "", { imageDataUrl: VALID_IMAGE }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.verdict).toBe("disabled");
  });

  it("rejects malformed or empty base64 image data URLs with 400", async () => {
    stubGeminiDetect();
    const emptyRes = await handler(
      req("POST", "", { imageDataUrl: "data:image/jpeg;base64," }),
    );
    expect(emptyRes.status).toBe(400);

    const rawRes = await handler(
      req("POST", "", { imageDataUrl: "data:image/png,notbase64" }),
    );
    expect(rawRes.status).toBe(400);

    const nonImage = await handler(
      req("POST", "", { imageDataUrl: "https://example.com/photo.jpg" }),
    );
    expect(nonImage.status).toBe(400);
  });

  it("returns detected wall quad when Gemini responds validly", async () => {
    stubGeminiDetect();
    const res = await handler(
      req("POST", "", { imageDataUrl: VALID_IMAGE, viewLabel: "front" }),
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.verdict).toBe("detected");
    expect(data.quad).toHaveLength(4);
    expect(data.confidence).toBeCloseTo(0.91);
  });

  it("isolates rate limit buckets per client IP (regression for missing await)", async () => {
    stubGeminiDetect();
    const ipA = "198.51.100.1";
    const ipB = "198.51.100.2";
    let ipAHit429 = false;
    for (let i = 0; i < 30; i++) {
      const r = await handler(
        req(
          "POST",
          "",
          { imageDataUrl: VALID_IMAGE },
          { "x-forwarded-for": ipA },
        ),
      );
      if (r.status === 429) {
        ipAHit429 = true;
        break;
      }
    }
    expect(ipAHit429).toBe(true);

    // Client B must NOT be throttled by Client A's bucket.
    const rB = await handler(
      req(
        "POST",
        "",
        { imageDataUrl: VALID_IMAGE },
        { "x-forwarded-for": ipB },
      ),
    );
    expect(rB.status).toBe(200);
  });
});
