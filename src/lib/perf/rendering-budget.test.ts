/**
 * Rendering budget, pinned (2026-12-13).
 *
 * Speed is a property of the whole site, not of one page, and it is easy to
 * give back by accident: one eager import of a 3D library, one hero image that
 * waits for a scroll that never comes. These tests are the guard rail, written
 * as statements about the source rather than about a build, so they fail on the
 * commit that breaks them rather than in a report a month later.
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "fs";
import { join } from "path";

const SRC = join(process.cwd(), "src");

function files(dir = SRC, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      files(path, out);
    } else if (/\.tsx?$/.test(name) && !/\.test\./.test(name)) {
      out.push(path);
    }
  }
  return out;
}

const read = (path: string) => readFileSync(path, "utf8");
const rel = (path: string) => path.slice(process.cwd().length + 1);

/**
 * Every <img ...> tag in a file, read with brace awareness.
 *
 * A JSX tag can contain "=>" inside an event handler, so the obvious lazy regex
 * stops at the arrow and reports attributes that are really there as missing.
 */
function imgTags(source: string): string[] {
  const tags: string[] = [];
  const pattern = /<img\b/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    let index = match.index + 4;
    let depth = 0;
    while (index < source.length) {
      const character = source[index];
      if (character === "{") depth += 1;
      else if (character === "}") depth -= 1;
      else if (character === ">" && depth === 0) break;
      index += 1;
    }
    tags.push(source.slice(match.index, index + 1));
  }
  return tags;
}

/** Files that may hold an image without deferring it: it is the first paint. */
const ABOVE_THE_FOLD = /hero|logo|brand|entry|splash|og-image/i;

describe("the 3D libraries arrive late", () => {
  it("only the viewer components import three directly", () => {
    const importers = files().filter((path) =>
      /from "three"|from 'three'|from "three\//.test(read(path)),
    );
    expect(importers.length).toBeGreaterThan(0);
    for (const path of importers) {
      // The viewer is where the renderer belongs; a page or a calculator that
      // imports it statically drags the whole library into its own chunk.
      expect(rel(path)).toMatch(
        /^src\/(components\/(bim|geometry|plans|roof-view)\/|lib\/(bim|geometry|plans)\/)/,
      );
    }
  });

  it("every page reaches its 3D viewer through a lazy boundary", () => {
    const viewers = [
      "components/bim/IfcModelViewer",
      "components/geometry/EnvelopeViewer3D",
      "components/plans/PresetShell3D",
      "components/roof-view/RoofModel3D",
    ];
    for (const path of files()) {
      if (!rel(path).startsWith("src/pages/")) continue;
      const source = read(path);
      for (const viewer of viewers) {
        if (!source.includes(viewer)) continue;
        const statically = new RegExp(
          `import\\s+\\w+\\s+from\\s+"@/${viewer}"`,
        ).test(source);
        expect(
          statically,
          `${rel(path)} imports ${viewer} statically`,
        ).toBe(false);
      }
    }
  });
});

describe("images do not block what is already on screen", () => {
  it("defers every image that is not the first paint", () => {
    const offenders: string[] = [];
    for (const path of files()) {
      if (!path.endsWith(".tsx")) continue;
      if (ABOVE_THE_FOLD.test(rel(path))) continue;
      const source = read(path);
      const tags = imgTags(source);
      for (const tag of tags) {
        if (!/loading=/.test(tag)) {
          offenders.push(rel(path));
          break;
        }
        if (!/decoding=/.test(tag)) {
          offenders.push(rel(path));
          break;
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("keeps the entry background eager, because it is the largest paint", () => {
    const source = read(join(SRC, "components/entry/EntryExperience.tsx"));
    expect(source).toContain('fetchPriority="high"');
    expect(source).toContain('loading="eager"');
  });
});

describe("third-party scripts do not block the page", () => {
  it("loads the ad script asynchronously and preconnects to it", () => {
    const html = read(join(process.cwd(), "index.html"));
    const adScript = html.match(/<script[^>]*adsbygoogle\.js[^>]*>/);
    expect(adScript?.[0]).toMatch(/\basync\b/);
    expect(html).toMatch(/rel="preconnect"[^>]*pagead2\.googlesyndication\.com/);
  });
});
