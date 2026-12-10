// =========================================================
// Ported: newsletter-unsubscribe
//
// One click on the link in an email. The token is the credential, so this
// endpoint is public by design, and the page it answers is identical whether the
// token matched or not: a page that differed would be an oracle for which
// addresses are subscribed.
//
// One PostgREST update, then a small HTML page. No CPU worth measuring.
// =========================================================

import { json, type EdgeEnv, type EdgeHandler } from "./runtime";
import { pgUpdate, rest } from "./postgrest";
import type { PortedFunction } from "./registry";

const SITE = "https://freluxtools.com";

function pageHtml(title: string, message: string): string {
  return [
    '<!doctype html><html><head><meta charset="utf-8">',
    `<title>${title}</title>`,
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    "<style>body{font-family:system-ui,sans-serif;background:#fafaf9;color:#1c1917;",
    "display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}",
    ".card{background:#fff;border:1px solid #e7e5e4;border-radius:12px;padding:32px 40px;",
    "max-width:420px;text-align:center}h1{font-size:20px;margin:0 0 8px}",
    "p{color:#57534e;line-height:1.5;margin:0}a{color:#7c3aed}</style></head><body>",
    `<div class="card"><h1>${title}</h1><p>${message}</p></div></body></html>`,
  ].join("");
}

function page(title: string, message: string, status: number): Response {
  return new Response(pageHtml(title, message), {
    status,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

const handler: EdgeHandler = async (request: Request, env: EdgeEnv) => {
  if (request.method !== "GET") {
    return page("Unsupported", "Use the unsubscribe link from the email.", 405);
  }

  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (!/^[0-9a-f]{32}$/.test(token)) {
    return page(
      "Link not recognised",
      "This unsubscribe link is invalid. Use the link from a recent email, or subscribe again from the site.",
      400,
    );
  }

  if (!rest(env)) {
    return page(
      "Try again later",
      "The service is not configured right now. Please try again later.",
      503,
    );
  }

  const updated = await pgUpdate(
    env,
    "newsletter_subscribers",
    { status: "unsubscribed", updated_at: new Date().toISOString() },
    `unsub_token=eq.${encodeURIComponent(token)}&status=eq.active`,
  );
  if (!updated) {
    return page("Try again later", "Something went wrong. Please try again later.", 500);
  }

  // The same page whether the token matched or not: no enumeration.
  return page(
    "You are unsubscribed",
    `You will not receive any more price update emails. Changed your mind? <a href="${SITE}">Subscribe again</a> any time.`,
    200,
  );
};

export const newsletterUnsubscribeConfig: PortedFunction = {
  name: "newsletter-unsubscribe",
  methods: ["GET", "OPTIONS"],
  requiredBindings: ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"],
  handler,
};

// Kept exported for the tests: the page must never vary with the token.
export const unsubscribePage = page;
export { json };
