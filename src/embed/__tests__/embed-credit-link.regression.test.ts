import { describe, expect, it } from "vitest";
import { buildEmbedSnippet, EMBED_CALCULATOR_KEYS } from "@/embed/embed-config";

/**
 * The credit link a publisher pastes must not pass ranking signal. Google
 * treats followed, pre-worded links distributed through widgets as unnatural
 * links and can take manual action on the site they point to, so this link
 * stays rel="nofollow" in every configuration of the snippet.
 */
const anchors = (html: string) => {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return [...doc.querySelectorAll("a")];
};

describe("embed snippet credit link", () => {
  const configs = [
    {},
    { market: "US" },
    { market: "GB", autoResize: false },
    ...EMBED_CALCULATOR_KEYS.map((key) => ({ calcs: [key], calc: key })),
    { calcs: ["concrete", "paving"] as const, calc: "paving" as const, theme: "dark" as const },
  ];

  it.each(configs.map((c, i) => [i, c] as const))("is nofollow in configuration %i", (_i, config) => {
    const links = anchors(buildEmbedSnippet(config));
    expect(links).toHaveLength(1);
    const rel = (links[0].getAttribute("rel") ?? "").split(/\s+/);
    expect(rel).toContain("nofollow");
    expect(rel).not.toContain("dofollow");
    expect(links[0].getAttribute("href")).toMatch(/^https:\/\/freluxtools\.com\//);
  });

  it("still credits FRELUX in the visible text", () => {
    const html = buildEmbedSnippet();
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect(doc.querySelector("p")?.textContent).toMatch(/by FRELUX$/);
  });
});
