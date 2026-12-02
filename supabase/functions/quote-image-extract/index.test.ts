import "./index.ts";
import {
  getHandler,
  givenRows,
  givenUser,
  installDeno,
  json,
  req,
  resetCapture,
  OWNER_AUTH,
  OWNER_ID,
} from "../_shared/testing/harness.ts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const handler = getHandler();
const BASE_ENV = {
  SUPABASE_URL: "https://test-project.supabase.co",
  SUPABASE_ANON_KEY: "test-anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
};

function configure(extra: Record<string, string> = {}) {
  installDeno({ ...BASE_ENV, GEMINI_API_KEY: "test-gemini-key", ...extra });
}

function stubGemini(transcription: string, status = 200) {
  const originalFetch = globalThis.fetch;
  const fetchMock = vi
    .fn()
    .mockImplementation((url: string | URL, init?: RequestInit) => {
      if (!String(url).includes("generativelanguage.googleapis.com")) {
        return originalFetch(url, init);
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ text: JSON.stringify({ transcription }) }],
                },
              },
            ],
          }),
          { status, headers: { "Content-Type": "application/json" } },
        ),
      );
    });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => {
  resetCapture();
  configure();
  givenUser({ id: OWNER_ID, email: "owner@test.local" });
  givenRows("site_settings", [{ ai_enabled: true }]);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("quote-image-extract edge function", () => {
  it("rejects non-POST requests", async () => {
    expect((await handler(req("GET", "", undefined, OWNER_AUTH))).status).toBe(
      405,
    );
  });

  it("requires a supported image data URL", async () => {
    const res = await handler(
      req("POST", "", { imageDataUrl: "not-an-image" }, OWNER_AUTH),
    );
    expect(res.status).toBe(400);
  });

  it("transcribes quote text without persisting the image", async () => {
    const fetchMock = stubGemini(
      "Cement 50 bags @ NGN 10,000\nSharp sand 2 trips @ NGN 80,000",
    );
    const res = await handler(
      req(
        "POST",
        "",
        {
          imageDataUrl: "data:image/jpeg;base64,AQIDBA==",
        },
        OWNER_AUTH,
      ),
    );
    expect(res.status).toBe(200);
    const data = await json(res);
    expect(data.transcription).toContain("Cement 50 bags");
    expect(data.review_required).toBe(true);
    expect(
      fetchMock.mock.calls.filter(([url]) =>
        String(url).includes("generativelanguage.googleapis.com"),
      ),
    ).toHaveLength(1);
  });

  it("honors the site AI setting", async () => {
    givenRows("site_settings", [{ ai_enabled: false }]);
    const fetchMock = stubGemini("should not be called");
    const res = await handler(
      req(
        "POST",
        "",
        {
          imageDataUrl: "data:image/png;base64,AQIDBA==",
        },
        OWNER_AUTH,
      ),
    );
    expect(res.status).toBe(503);
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).includes("generativelanguage.googleapis.com"),
      ),
    ).toBe(false);
  });

  it("returns a safe error when the provider fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("", { status: 500 })),
    );
    const res = await handler(
      req(
        "POST",
        "",
        {
          imageDataUrl: "data:image/webp;base64,AQIDBA==",
        },
        OWNER_AUTH,
      ),
    );
    expect(res.status).toBe(502);
    expect((await json(res)).error).toContain("clearer crop");
  });
});
