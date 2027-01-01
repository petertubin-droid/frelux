import { describe, expect, it } from "vitest";
import {
  EMBED_HEIGHT_MESSAGE,
  EMBED_IFRAME_ID,
  buildEmbedSnippet,
  embedMarkets,
  embedSrc,
  resolveEmbedMarket,
} from "@/embed/embed-config";
import { MASONRY_MARKET_REGISTRY } from "@/lib/estimation/masonry-standalone-engine";

/** Parsed inert, so the test never loads the framed page. */
const parse = (html: string) => {
  const template = document.createElement("template");
  template.innerHTML = html;
  return template.content;
};

describe("embed snippet", () => {
  it("frames the widget for the chosen market and credits FRELUX in the host page", () => {
    const doc = parse(buildEmbedSnippet({ market: "gh" }));
    const frame = doc.querySelector("iframe")!;
    expect(frame.id).toBe(EMBED_IFRAME_ID);
    expect(new URL(frame.src).pathname).toBe("/embed/block-calculator/");
    expect(new URL(frame.src).searchParams.get("market")).toBe("GH");
    expect(frame.title).toMatch(/calculator/i);
    expect(frame.getAttribute("loading")).toBe("lazy");
    const link = doc.querySelector("p a")!;
    expect(link.textContent).toBe("Block and cement calculator");
    expect(new URL(link.getAttribute("href")!).searchParams.get("utm_medium")).toBe("snippet");
  });

  it("only accepts height messages from FRELUX, of a sane size", () => {
    const html = buildEmbedSnippet({ market: "NG" });
    expect(html).toContain('e.origin!=="https://freluxtools.com"');
    expect(html).toContain(EMBED_HEIGHT_MESSAGE);
    expect(html).toContain("e.data.height<4000");
  });

  it("leaves the script out for sites that strip scripts", () => {
    const html = buildEmbedSnippet({ market: "NG", autoResize: false });
    expect(html).not.toContain("<script");
    expect(parse(html).querySelector("iframe")).not.toBeNull();
  });

  it("cannot be broken out of by a crafted market", () => {
    const html = buildEmbedSnippet({ market: '"><script>alert(1)</script>' });
    expect(html).toContain("market=NG");
    expect(html.match(/<script/g)?.length ?? 0).toBe(1);
  });
});

describe("markets", () => {
  it("lists every market with a wall profile, Nigeria first", () => {
    const list = embedMarkets();
    expect(list[0].code).toBe("NG");
    expect(list.map((m) => m.code).sort()).toEqual(Object.keys(MASONRY_MARKET_REGISTRY).sort());
  });

  it("resolves case-insensitively and falls back to Nigeria", () => {
    expect(resolveEmbedMarket(" ke ")).toBe("KE");
    expect(resolveEmbedMarket("XX")).toBe("NG");
    expect(resolveEmbedMarket(undefined)).toBe("NG");
    expect(embedSrc("us")).toBe("https://freluxtools.com/embed/block-calculator/?market=US");
  });
});
