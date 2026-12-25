import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Guards the tinted-box rules in src/index.css.
 *
 * They used to be grouped :is(...) lists inside @layer base. A grouped list at
 * the right of a selector cannot be indexed by the browser, and Tailwind
 * copied the rule once per hover:bg-* class, so every element was tested
 * against about 144 rules on each change. On a phone, adding a room on the
 * Plan Studio board spent most of its restyle time there. The rules are now
 * plain selector lists outside @layer; e2e/tinted-boxes.spec.ts checks what
 * they look like in a browser.
 */

const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");
const START = "FRELUX-TINTED-BOXES:START";
const END = "FRELUX-TINTED-BOXES:END";

// From the opening comment of the block up to the comment that closes it.
const blockStart = css.lastIndexOf("/*", css.indexOf(START));
const blockEnd = css.lastIndexOf("/*", css.indexOf(END));
const block = css.slice(blockStart, blockEnd);
const withoutComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, "");
const rules = withoutComments(block)
  .split("}")
  .map((rule) => rule.trim())
  .filter(Boolean)
  .map((rule) => {
    const [selectorText, body] = rule.split("{");
    return {
      selectors: selectorText.split(",").map((s) => s.trim()),
      body: body.trim(),
    };
  });

const TINTS = [
  "blue", "green", "emerald", "amber", "yellow", "orange", "red",
  "purple", "indigo", "sky", "teal", "rose", "pink", "violet",
].map((c) => `bg-${c}-50`);
const DARK_SURFACES = [
  ...TINTS,
  "bg-blue-100", "bg-green-100", "bg-amber-100", "bg-red-100",
];
const TAGS = "p li span div td th label strong em h1 h2 h3 h4 h5 h6".split(" ");

describe("tinted-box rules", () => {
  it("sit right after @tailwind base, outside any @layer", () => {
    const base = css.indexOf("@tailwind base;");
    const start = css.indexOf(START);
    const end = css.indexOf(END);
    const components = css.indexOf("@tailwind components;");
    expect(base).toBeGreaterThanOrEqual(0);
    expect(start).toBeGreaterThan(base);
    expect(end).toBeGreaterThan(start);
    expect(components).toBeGreaterThan(end);
    expect(withoutComments(css.slice(base, components))).not.toContain(
      "@layer",
    );
  });

  it("use no grouped :is() / :where() lists", () => {
    expect(withoutComments(block)).not.toMatch(/:(is|where|-webkit-any)\(/);
  });

  it("are not grouped again anywhere else in the stylesheet", () => {
    const rest = withoutComments(
      css.slice(0, blockStart) + css.slice(blockEnd),
    );
    expect(rest).not.toMatch(/:(is|where)\(\s*\.bg-[a-z]+-\d+/);
  });

  it("keep every light-mode selector, at the weight the old rules had", () => {
    const light = rules.find((r) => r.body === "color: #000000;");
    expect(light).toBeDefined();
    for (const tint of TINTS) {
      // Doubled class: the old hover: copies lifted plain classes by one step.
      expect(light!.selectors).toContain(`:root:not(.dark) .${tint}.${tint}`);
      expect(light!.selectors).toContain(
        `:root:not(.dark) .hover\\:${tint}:hover`,
      );
      for (const tag of TAGS) {
        expect(light!.selectors).toContain(
          `:root:not(.dark) .${tint}.${tint} ${tag}:not([class*="bg-"])`,
        );
      }
      // Links keep their colour in light mode, as before.
      expect(light!.selectors).not.toContain(
        `:root:not(.dark) .${tint}.${tint} a:not([class*="bg-"])`,
      );
    }
  });

  it("keep every dark-mode surface and text selector", () => {
    const surface = rules.find(
      (r) => r.body === "background-color: hsl(var(--card));",
    );
    const text = rules.filter((r) => r.body === "color: #ffffff;");
    expect(surface).toBeDefined();
    expect(text).toHaveLength(2);
    const textSelectors = text.flatMap((r) => r.selectors);
    for (const tint of DARK_SURFACES) {
      expect(surface!.selectors).toContain(`.dark .${tint}.${tint}`);
      expect(surface!.selectors).toContain(`.dark .hover\\:${tint}:hover`);
      for (const tag of [...TAGS, "a"]) {
        expect(textSelectors).toContain(
          `.dark .${tint}.${tint} ${tag}:not([class*="bg-"])`,
        );
      }
    }
    for (const tint of TINTS) {
      expect(textSelectors).toContain(`.dark .${tint}.${tint}`);
    }
  });

  it("end every selector on a class or a tag the browser can index", () => {
    for (const rule of rules) {
      for (const selector of rule.selectors) {
        const last = selector.split(/\s+/).pop()!;
        expect(last, selector).toMatch(/^(\.|[a-z][a-z0-9]*:not\()/);
      }
    }
  });
});
