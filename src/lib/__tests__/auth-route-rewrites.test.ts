import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A new user lands on these pages straight from an email link or a typed URL.
 * Without a rewrite the host answers 404 before the app (and its Turnstile
 * check) ever loads, which read to users as "the check never appears".
 */
const toml = readFileSync(resolve(__dirname, "../../../netlify.toml"), "utf8");

describe("sign-up pages load on a hard visit", () => {
  for (const path of ["/login", "/register", "/signup", "/complete-registration", "/confirm-summary", "/price-book"]) {
    it(`${path} is served by the app, before the 404 catch-all`, () => {
      const rule = toml.indexOf(`from = "${path}"\n  to = "/index.html"\n  status = 200`);
      expect(rule).toBeGreaterThan(-1);
      const catchAll = toml.search(/from = "\/\*"\s*\n\s*to = "\/404\.html"/);
      if (catchAll > -1) expect(rule).toBeLessThan(catchAll);
    });
  }
});
