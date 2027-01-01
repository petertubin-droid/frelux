// The embeddable calculator has to be frameable by any site, and nothing else
// on FRELUX may be. Both rules live in three host configs; all three must agree.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

function headersBlock(text, path) {
  const lines = text.split("\n");
  const start = lines.indexOf(path);
  assert.ok(start >= 0, `${path} rule present in _headers`);
  const out = {};
  for (const line of lines.slice(start + 1)) {
    if (!line.startsWith("  ")) break;
    const i = line.indexOf(":");
    out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}

function tomlBlock(text, path) {
  // A path can have more than one [[headers]] table; read them all.
  const out = {};
  const parts = text.split("[[headers]]").filter((part) => part.includes(`for = "${path}"`));
  assert.ok(parts.length > 0, `${path} rule present in netlify.toml`);
  for (const part of parts)
    for (const m of part.split("[[")[0].matchAll(/^\s+([A-Za-z-]+) = "(.*)"$/gm)) out[m[1]] = m[2];
  return out;
}

function vercelBlock(json, source) {
  const rule = json.headers.find((h) => h.source === source);
  assert.ok(rule, `${source} rule present in vercel.json`);
  return Object.fromEntries(rule.headers.map((h) => [h.key, h.value]));
}

const vercel = JSON.parse(read("vercel.json"));
const configs = {
  _headers: [headersBlock(read("public/_headers"), "/*"), headersBlock(read("public/_headers"), "/embed/*")],
  netlify: [tomlBlock(read("netlify.toml"), "/*"), tomlBlock(read("netlify.toml"), "/embed/*")],
  vercel: [vercelBlock(vercel, "/(.*)"), vercelBlock(vercel, "/embed/(.*)")],
};

for (const [name, [site, embed]] of Object.entries(configs)) {
  test(`${name}: the rest of the site still refuses framing`, () => {
    assert.equal(site["X-Frame-Options"], "DENY");
  });
  test(`${name}: /embed/ may be framed by any site, and loads only its own code`, () => {
    const csp = embed["Content-Security-Policy"];
    assert.match(csp, /frame-ancestors \*/);
    assert.match(csp, /script-src 'self'(;|$)/);
    assert.notEqual(embed["X-Frame-Options"], "DENY");
    assert.equal(embed["Cross-Origin-Resource-Policy"], "cross-origin");
    assert.match(embed["X-Robots-Tag"], /noindex/);
  });
}

test("the embed page is its own build entry with no app shell or ads", () => {
  const html = read("embed/block-calculator/index.html");
  assert.match(html, /<meta name="robots" content="noindex, follow"/);
  assert.match(html, /rel="canonical" href="https:\/\/freluxtools.com\/masonry-calculator"/);
  assert.doesNotMatch(html, /googlesyndication|adsbygoogle|gtag|supabase/i);
  const scripts = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(scripts, ["/src/embed/block-calculator-main.ts"]);
  assert.match(read("vite.config.ts"), /embed\/block-calculator\/index\.html/);
});
