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
    expect(link.textContent).toBe("Construction calculators");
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

import {
  EMBED_MARKET_CURRENCY,
  embedPreviewSrc,
  normalizeAccent,
  parseEmbedParams,
  textOnAccent,
} from "@/embed/embed-config";

describe("publisher display options", () => {
  it("puts only non-default settings in the frame address and the snippet", () => {
    expect(embedSrc("NG", { theme: "light", prices: true })).toBe(
      "https://freluxtools.com/embed/block-calculator/?market=NG",
    );
    const src = new URL(embedSrc("GH", { theme: "dark", accent: "#F60", unit: "ft", prices: false }));
    expect(Object.fromEntries(src.searchParams)).toEqual({
      market: "GH",
      theme: "dark",
      accent: "ff6600",
      unit: "ft",
      prices: "0",
    });
    expect(embedPreviewSrc("GH", { theme: "auto" })).toBe("/embed/block-calculator/?market=GH&theme=auto");
    const frame = parse(buildEmbedSnippet({ market: "GH", theme: "dark" })).querySelector("iframe")!;
    expect(new URL(frame.src).searchParams.get("theme")).toBe("dark");
    expect(frame.getAttribute("allow")).toBe("clipboard-write");
  });

  it("reads the frame address and throws away anything it cannot trust", () => {
    const good = parseEmbedParams("?market=ke&theme=auto&accent=%23abc&unit=m&prices=0&length=12&walls=3x2");
    expect(good.market).toBe("KE");
    expect(good.display).toEqual({ theme: "auto", accent: "#aabbcc", unit: "m", prices: false, calcs: EMBED_CALCULATOR_KEYS, calc: "blocks" });
    expect(good.prefill).toEqual({ length: "12", walls: "3x2" });
    const bad = parseEmbedParams("?theme=neon&accent=javascript:1&unit=yards&length=" + "9".repeat(500));
    expect(bad.display).toEqual({ theme: "light", accent: null, unit: null, prices: true, calcs: EMBED_CALCULATOR_KEYS, calc: "blocks" });
    expect(bad.prefill.length).toBeUndefined();
  });

  it("accepts only hex colours and picks readable button text", () => {
    expect(normalizeAccent("1D4ED8")).toBe("#1d4ed8");
    expect(normalizeAccent("#fff")).toBe("#ffffff");
    expect(normalizeAccent("red")).toBeNull();
    expect(normalizeAccent("#12345g")).toBeNull();
    expect(textOnAccent("#1d4ed8")).toBe("#ffffff");
    expect(textOnAccent("#fde047")).toBe("#0f172a");
  });

  it("has a real currency for every market the widget serves", () => {
    for (const code of Object.keys(MASONRY_MARKET_REGISTRY)) {
      const currency = EMBED_MARKET_CURRENCY[code];
      expect(currency, code).toMatch(/^[A-Z]{3}$/);
      expect(() => new Intl.NumberFormat("en", { style: "currency", currency })).not.toThrow();
    }
  });
});

import {
  EMBED_CALCULATOR_KEYS,
  buildEmbedSnippet as snippetFor,
  embedSrc as srcFor,
  parseEmbedParams as parseParams,
  resolveEmbedCalc,
  resolveEmbedCalcs,
} from "@/embed/embed-config";

describe("multi-calculator settings", () => {
  it("keeps the chosen calculators in selector order and falls back to all", () => {
    expect(resolveEmbedCalcs("paving,blocks,paving")).toEqual(["blocks", "paving"]);
    expect(resolveEmbedCalcs("nope")).toEqual(EMBED_CALCULATOR_KEYS);
    expect(resolveEmbedCalcs("")).toEqual(EMBED_CALCULATOR_KEYS);
    expect(resolveEmbedCalc("plaster", ["blocks", "paving"])).toBe("blocks");
    expect(resolveEmbedCalc("PAVING", ["blocks", "paving"])).toBe("paving");
  });

  it("adds calcs and calc to the address only when they differ from the defaults", () => {
    expect(srcFor("NG", { calcs: EMBED_CALCULATOR_KEYS, calc: "blocks" })).toBe(
      "https://freluxtools.com/embed/block-calculator/?market=NG",
    );
    expect(srcFor("NG", { calcs: ["concrete", "paving"], calc: "paving" })).toBe(
      "https://freluxtools.com/embed/block-calculator/?market=NG&calcs=concrete%2Cpaving&calc=paving",
    );
  });

  it("reads calcs and calc back from the frame address", () => {
    const { display } = parseParams("?market=NG&calcs=paving,concrete&calc=paving");
    expect(display.calcs).toEqual(["concrete", "paving"]);
    expect(display.calc).toBe("paving");
  });

  it("names the frame and credit for what it holds", () => {
    const one = snippetFor({ market: "NG", calcs: ["concrete"] });
    expect(one).toContain('title="Concrete calculator by FRELUX"');
    expect(one).toContain("/concrete-takeoff-calculator?");
    const all = snippetFor({ market: "NG" });
    expect(all).toContain('title="Construction calculators by FRELUX"');
  });
});
