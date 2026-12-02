// Quote image OCR for FRELUX Quote Check.
// Images are passed to Gemini for verbatim transcription and are not persisted.
// Parsing and price comparisons remain deterministic and user-reviewed on the client.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import {
  checkRateLimit,
  getRateLimitKey,
  rateLimitHeaders,
  RATE_LIMITS,
} from "../_shared/rate-limit.ts";
import { serveWithCors } from "../_shared/serve.ts";

const CORS = {
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey",
};
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MODEL = "gemini-3.6-flash";

function response(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, ...extraHeaders, "Content-Type": "application/json" },
  });
}

function imageParts(
  dataUrl: string,
): { data: string; mimeType: string; bytes: number } | null {
  const match = dataUrl.match(
    /^data:(image\/(?:jpeg|png|webp|heic|heif));base64,([A-Za-z0-9+/=]+)$/i,
  );
  if (!match) return null;
  const data = match[2];
  return {
    mimeType: match[1].toLowerCase(),
    data,
    bytes: Math.floor((data.length * 3) / 4),
  };
}

async function transcribe(
  apiKey: string,
  image: { data: string; mimeType: string },
): Promise<string> {
  const prompt = `Transcribe the visible text in this contractor quote, invoice, or WhatsApp screenshot as faithfully as possible. Preserve line breaks, item descriptions, quantities, units, currency symbols/codes, prices, totals, spelling, and punctuation. Do not calculate, correct, infer missing values, or add explanatory text. If a region is illegible, write [illegible] at that position. If the image contains no readable quote text, return an empty string. Return JSON only: {"transcription":"..."}.`;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            { inlineData: { mimeType: image.mimeType, data: image.data } },
          ],
        },
      ],
      generationConfig: {
        temperature: 0,
        maxOutputTokens: 2500,
        responseMimeType: "application/json",
      },
    }),
  });
  if (!res.ok) throw new Error(`OCR provider returned ${res.status}`);
  const payload = await res.json();
  const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof text !== "string")
    throw new Error("OCR provider returned no transcription");
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("OCR response was not valid JSON");
  }
  if (
    !parsed ||
    typeof parsed !== "object" ||
    typeof (parsed as Record<string, unknown>).transcription !== "string"
  ) {
    throw new Error("OCR response did not match the expected format");
  }
  return (parsed as { transcription: string }).transcription.slice(0, 20_000);
}

serveWithCors(async (req: Request) => {
  if (req.method !== "POST") return response({ error: "POST required" }, 405);
  const rate = checkRateLimit(getRateLimitKey(req), RATE_LIMITS.AI);
  if (!rate.allowed) {
    return response(
      { error: "Too many requests. Please wait and try again." },
      429,
      rateLimitHeaders(rate.remaining, rate.resetAt),
    );
  }

  let body: { imageDataUrl?: unknown };
  try {
    body = await req.json();
  } catch {
    return response({ error: "Invalid JSON body" }, 400);
  }
  if (typeof body.imageDataUrl !== "string")
    return response({ error: "A quote image is required" }, 400);
  const image = imageParts(body.imageDataUrl);
  if (!image)
    return response({ error: "Upload a JPEG, PNG, WebP, or HEIC image" }, 400);
  if (image.bytes > MAX_IMAGE_BYTES)
    return response({ error: "Image exceeds the 8 MB limit" }, 413);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  const { data: settings } = await supabase
    .from("site_settings")
    .select("ai_enabled")
    .limit(1)
    .maybeSingle();
  if (settings?.ai_enabled === false)
    return response({ error: "AI extraction is currently disabled" }, 503);
  const apiKey =
    Deno.env.get("GEMINI_API_KEY") ?? Deno.env.get("GOOGLE_AI_API_KEY") ?? "";
  if (!apiKey)
    return response({ error: "Quote image extraction is not configured" }, 503);

  try {
    const transcription = await transcribe(apiKey, image);
    return response({ transcription, review_required: true });
  } catch (error) {
    console.error("[quote-image-extract] transcription failed", error);
    return response(
      {
        error:
          "Could not read this image. Try a clearer crop or paste the quote text instead.",
      },
      502,
    );
  }
});
