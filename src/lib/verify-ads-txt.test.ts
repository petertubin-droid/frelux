import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { checkAdsTxt, configuredPublisherId } from "../../scripts/verify-ads-txt.mjs";

const pub = configuredPublisherId();
const good = `google.com, pub-${pub}, DIRECT, f08c47fec0942fa0\n`;

describe("ads.txt deploy gate", () => {
  it("accepts the committed ads.txt and app-ads.txt", () => {
    expect(checkAdsTxt(readFileSync("public/ads.txt", "utf8"), pub)).toEqual([]);
    expect(checkAdsTxt(readFileSync("public/app-ads.txt", "utf8"), pub)).toEqual([]);
  });

  it("rejects a missing or empty file", () => {
    expect(checkAdsTxt(null, pub)).toEqual(["file is missing"]);
    expect(checkAdsTxt("", pub)).toEqual(["file is empty"]);
  });

  it("rejects the SPA/404 HTML document served in place of the file", () => {
    const html = "<!doctype html><html><body>Not found</body></html>";
    expect(checkAdsTxt(html, pub)).toContain("file contains HTML");
  });

  it("rejects a publisher id that does not match the site config", () => {
    const other = good.replace(pub, "1111111111111111");
    expect(checkAdsTxt(other, pub)[0]).toMatch(/site config/);
  });

  it("rejects a BOM and malformed records", () => {
    expect(checkAdsTxt("\ufeff" + good, pub)).toContain("file starts with a UTF-8 BOM");
    expect(checkAdsTxt(good + "example.com, 123\n", pub)[0]).toMatch(/malformed/);
  });

  it("allows comments, blank lines and variables", () => {
    expect(checkAdsTxt(`# note\n\n${good}contact=ads@example.com\n`, pub)).toEqual([]);
  });

  it("is wired into the production build after every step that writes dist/", () => {
    const build = readFileSync("scripts/build.mjs", "utf8");
    const at = build.indexOf("scripts/verify-ads-txt.mjs");
    expect(at).toBeGreaterThan(build.indexOf("scripts/prerender.mjs"));
    expect(at).toBeGreaterThan(build.indexOf("scripts/generate-sitemap.mjs"));
  });
});
