import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

/**
 * Bing Webmaster Tools reported five images on the homepage with no alt
 * attribute. The source had alt on every tag, but several were the empty
 * string, which is what the renderer sends and what a crawler reads as
 * missing. Every image now carries text a person would want read out, so the
 * rule is simply that the empty literal cannot come back.
 */
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return walk(full);
    return full.endsWith(".tsx") ? [full] : [];
  });
}

/**
 * A decorative image is the one case where the empty alt is correct: WCAG asks
 * for it so a screen reader skips the image instead of announcing a filename,
 * and the tag says so itself with aria-hidden="true" or role="presentation".
 * What Bing reported was the other kind: an image that carries meaning with no
 * text at all. This rule keeps that from coming back while leaving the
 * decorative pattern alone.
 */
const IMG_TAG = /<img\b[^>]*>/g;
const DECORATIVE = /aria-hidden=["']true["']|role=["']presentation["']/;

function offendersIn(source: string): string[] {
  return [...source.matchAll(IMG_TAG)]
    .map((m) => m[0])
    .filter((tag) => /alt=["']{2}/.test(tag))
    .filter((tag) => !DECORATIVE.test(tag));
}

describe("image alt text", () => {
  it("never ships an empty alt attribute", () => {
    const root = resolve(process.cwd(), "src");
    const offenders = walk(root)
      .filter((file) => !file.includes(".test."))
      .filter((file) => offendersIn(readFileSync(file, "utf8")).length > 0)
      .map((file) => relative(process.cwd(), file));
    expect(offenders).toEqual([]);
  });

  it("still catches an empty alt on an image that is not marked decorative", () => {
    expect(offendersIn('<img src="/a.jpg" alt="" />')).toHaveLength(1);
    expect(
      offendersIn('<img src="/a.jpg" alt="" aria-hidden="true" />'),
    ).toHaveLength(0);
    expect(
      offendersIn('<img src="/a.jpg" alt="" role="presentation" />'),
    ).toHaveLength(0);
  });
});
