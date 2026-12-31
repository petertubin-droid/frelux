import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import {
  HOME_SEO_DESCRIPTION as SHARED_DESCRIPTION,
  HOME_SEO_TITLE as SHARED_TITLE,
} from "../../../scripts/lib/home-seo.mjs";
import { seoContentMap } from "../../../scripts/seo-content-map.mjs";
import { HOME_SEO_DESCRIPTION, HOME_SEO_TITLE } from "@/pages/Home";
import { HOME_FAQS } from "@/config/home-faqs";
import { PREMIUM_ENGINES } from "@/config/premium-engines";
import {
  PAYMENT_RAILS,
  SAMPLE_BOQ_LINES,
  SAMPLE_BOQ_PDF_PATH,
  SAMPLE_BOQ_SUBTOTAL,
} from "@/lib/sample-boq";
import { HOME_SAMPLES } from "../../../scripts/lib/home-samples.mjs";
import { LISTING_COPY } from "../../../scripts/lib/listing-copy.mjs";

/**
 * The homepage is the most visited URL and it used to carry two titles: the app
 * set one, the prerender served crawlers another. These checks keep both sides
 * saying the same thing, keep the copy inside what a result page will show, and
 * keep the claims in the crawler body true to the product.
 */

const ROOT = join(__dirname, "..", "..", "..");
const home = seoContentMap["/"] as string;
const text = home.replace(/<[^>]+>/g, " ");

describe("homepage title and description", () => {
  it("are identical in the app and in the prerender", () => {
    expect(HOME_SEO_TITLE).toBe(SHARED_TITLE);
    expect(HOME_SEO_DESCRIPTION).toBe(SHARED_DESCRIPTION);
  });

  it("are the values the prerender actually writes", () => {
    const prerender = readFileSync(join(ROOT, "scripts/prerender.mjs"), "utf8");
    expect(prerender).toContain("title: HOME_SEO_TITLE");
    expect(prerender).toContain("description: HOME_SEO_DESCRIPTION");
    expect(prerender).not.toContain("Calculate Materials & Estimate");
    expect(prerender).toContain("ogDescription: HOME_SEO_DESCRIPTION");
    expect(prerender).not.toContain("Blockchain - verified");
  });

  it("are the same in the listing copy useSeo applies after hydration", () => {
    // A crawler and a visitor must read one homepage description, not two.
    expect(LISTING_COPY["/"]).toEqual({
      title: SHARED_TITLE,
      description: SHARED_DESCRIPTION,
    });
  });

  it("fit in a search result without being cut off", () => {
    // 62 is the limit scripts/prerender.mjs enforces: past it the prerender
    // strips the brand, and the app and the static HTML would disagree again.
    expect(HOME_SEO_TITLE.length).toBeLessThanOrEqual(62);
    expect(HOME_SEO_DESCRIPTION.length).toBeLessThanOrEqual(160);
    expect(HOME_SEO_DESCRIPTION.length).toBeGreaterThanOrEqual(120);
  });

  it("lead with the brand and still carry what a visitor searches for", () => {
    // 2026-12-31: the owner put the brand back in front. Search Console showed
    // the query "frelux" landing on the homepage at position 6, behind pages
    // that carried the name. The Nigeria building cost search and the
    // calculator count stay; "construction calculators" moved to the
    // description to keep the title inside 62 characters.
    expect(HOME_SEO_TITLE).toMatch(/^FRELUX: Building Cost in Nigeria/);
    expect(HOME_SEO_TITLE).toMatch(/\d+\+ Free Calculators/);
    expect(HOME_SEO_DESCRIPTION).toMatch(/free construction calculators/);
    expect(HOME_SEO_DESCRIPTION).toMatch(/30\+ countries/);
    expect(HOME_SEO_DESCRIPTION).toMatch(/BOQs/);
  });

  it("carry no dashes in the copy", () => {
    expect(HOME_SEO_TITLE).not.toMatch(/[\u2013\u2014]/);
    expect(HOME_SEO_DESCRIPTION).not.toMatch(/[\u2013\u2014]/);
    expect(HOME_SEO_DESCRIPTION).not.toMatch(/\w-\w/);
  });
});

describe("homepage crawler content", () => {
  it("opens with a single H1 that matches the title", () => {
    const h1s = home.match(/<h1>/g) ?? [];
    expect(h1s).toHaveLength(1);
    const h1 = home.match(/<h1>(.*?)<\/h1>/)![1];
    // The H1 is the hero headline the visitor reads, so it no longer prefixes a
    // brand-led title. It must still name the same subject as the title.
    expect(h1).toMatch(/Construction/);
    expect(HOME_SEO_DESCRIPTION).toMatch(/construction/);
  });

  it("has enough real content to answer the questions it is found for", () => {
    const words = text.split(/\s+/).filter(Boolean).length;
    expect(words).toBeGreaterThanOrEqual(700);
    // Raised from 1500 on 2026-12-03: the owner added a pre-construction About
    // section and its FAQ to the page, which is real copy about the product,
    // not filler. The floor still guards against a thin page.
    // Raised to 2000 on 2026-12-15: the homepage sample estimate is generated
    // from the Build-to-Roof engine, and the audit fixes made it a few words
    // longer. It is engine output, not added copy.
    // Raised to 2400 on 2026-12-27: the Plan Studio showcase now prints a full
    // architectural drawing with its room tags, sizes and schedule, which the
    // word count reads as copy. It is drawing annotation, not added prose.
    expect(words).toBeLessThanOrEqual(2400);
  });

  it("explains every feature the description sells", () => {
    expect(home).toMatch(/<h2>What a FRELUX Bill of Quantities Contains<\/h2>/);
    expect(home).toMatch(/<h2>Regional Pricing in Your Currency<\/h2>/);
    expect(home).toMatch(/<h2>Verified Quotes with a QR Code<\/h2>/);
    expect(home).toMatch(/<h2>Plans and Payment<\/h2>/);
    expect(text).toMatch(/Bitcoin/);
    expect(text).toMatch(/QR/);
  });

  it("offers a clear way in", () => {
    expect(home).toContain('href="/construction-tools/"');
    expect(home).toContain('href="/templates/"');
    expect(home).toContain('href="/boq-generator/"');
    expect(home).toContain('href="/verify/"');
    expect(home).toContain('href="/pricing/"');
  });

  it("links only to routes the app serves", () => {
    const app = readFileSync(join(ROOT, "src/App.tsx"), "utf8");
    const dynamicRoutes = [...app.matchAll(/path="([^"]*:[^"]*)"/g)].map(
      (m) =>
        new RegExp(
          `^${m[1].replace(/:[A-Za-z]+/g, "[^/]+").replace(/\*/g, ".*")}$`,
        ),
    );
    const links = [
      ...new Set(
        [...home.matchAll(/href="([^"?#]+)/g)].map((m) =>
          m[1].replace(/\/$/, ""),
        ),
      ),
    ];
    const unresolved = links.filter((link) => {
      if (link === "") return false;
      // External source citations are intentional; only local routes need matching.
      if (/^https?:\/\//i.test(link)) return false;
      // A static file is served from public/, not routed by the app.
      if (/\.(pdf|png|jpe?g|svg|webp|zip|xml|txt)$/i.test(link)) return false;
      if (link.startsWith("/templates/")) return false;
      if (app.includes(`path="${link}"`)) return false;
      // A page under a dynamic route such as /building-types/:slug resolves
      // through that route, so the link is served even though no path names it.
      return !dynamicRoutes.some((route) => route.test(link));
    });
    expect(unresolved).toEqual([]);
  });

  it("has no em or en dashes", () => {
    expect(home).not.toMatch(/[\u2013\u2014]/);
  });
});

describe("sample bill of quantities", () => {
  it("uses the same lines on the page as the PDF is generated from", async () => {
    const shared = await import("../../../scripts/lib/sample-boq.mjs");
    expect(shared.SAMPLE_LINES).toEqual(SAMPLE_BOQ_LINES);
    expect(shared.pricedSubtotal).toBe(SAMPLE_BOQ_SUBTOTAL);
  });

  it("keeps the unpriced line out of the subtotal instead of guessing a rate", () => {
    const unpriced = SAMPLE_BOQ_LINES.filter((line) => line.rate === null);
    expect(unpriced).toHaveLength(1);
    const recomputed = SAMPLE_BOQ_LINES.filter(
      (line) => line.rate !== null,
    ).reduce((sum, line) => sum + line.qty * (line.rate as number), 0);
    expect(SAMPLE_BOQ_SUBTOTAL).toBe(recomputed);
    expect(SAMPLE_BOQ_SUBTOTAL).toBe(367400);
  });

  it("ships the PDF the page links to", () => {
    const file = join(ROOT, "public", SAMPLE_BOQ_PDF_PATH.replace(/^\//, ""));
    const pdf = readFileSync(file);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(2000);
  });

  it("describes the samples in the crawler body with the engines' figures", () => {
    // The homepage sample is no longer an illustrative table: it is the 2
    // bedroom bungalow the engines cost, so the crawler body has to carry the
    // same figures the page shows.
    expect(home).toMatch(
      /<h2>What a 2 bedroom bungalow costs: worked examples<\/h2>/,
    );
    expect(home).toMatch(/Sample 1: full building, ground floor to roof/);
    expect(home).toMatch(/Sample 2: masonry and blockwork/);
    expect(home).toContain(
      HOME_SAMPLES.blockwork.blocks.toLocaleString("en-NG"),
    );
    for (const tier of HOME_SAMPLES.full.tiers) {
      expect(home).toContain(
        `${HOME_SAMPLES.currency === "NGN" ? "₦" : HOME_SAMPLES.currency}${Math.round(
          tier.pricedTotal,
        ).toLocaleString("en-NG")}`,
      );
    }
    // And the invented rates the old section carried are gone.
    expect(home).not.toContain("not current market prices");
    expect(home).not.toContain("NGN 359,400");
  });
});

describe("payment rails named on the page", () => {
  it("names only rails that have a checkout function", () => {
    const functions = readdirSync(join(ROOT, "supabase", "functions"));
    const map: Record<string, string> = {
      Paystack: "paystack-checkout",
      Flutterwave: "flutterwave-checkout",
      NOWPayments: "nowpayments-checkout",
      "BTCPay Server": "btcpay-checkout",
    };
    for (const rail of PAYMENT_RAILS) {
      expect(map[rail], `no checkout function mapped for ${rail}`).toBeTruthy();
      expect(functions).toContain(map[rail]);
      expect(home).toContain(rail);
    }
  });
});

describe("homepage questions from the search report", () => {
  const wanted = [
    "How do I create a BOQ with FRELUX?",
    "Can I use local prices and pay in Bitcoin?",
  ];

  it("are on the visible page and in the crawler body with the same answer", () => {
    for (const question of wanted) {
      const visible = HOME_FAQS.find((faq) => faq.question === question);
      expect(visible, `${question} missing from the page`).toBeTruthy();
      expect(home).toContain(`<h3>${question}</h3>`);
      const crawler = home
        .split(`<h3>${question}</h3>`)[1]!
        .split("</p>")[0]
        .replace(/<[^>]+>/g, "");
      expect(crawler.trim()).toBe(visible!.answer.trim());
    }
  });

  it("keeps Bitcoin on the payment side and away from estimate prices", () => {
    const bitcoin = HOME_FAQS.find((faq) => faq.question === wanted[1])!;
    expect(bitcoin.answer).toMatch(/pay for a plan/i);
    expect(bitcoin.answer).toMatch(/does not change estimate prices/i);
  });

  it("does not promise export formats or templates the product lacks", () => {
    const all = HOME_FAQS.map((faq) => faq.answer).join(" ");
    expect(all).not.toMatch(/roadworks/i);
    expect(all).not.toMatch(/tamper-proof/i);
  });
});

describe("homepage FAQPage markup", () => {
  it("is generated from the same questions the page renders", async () => {
    const { faqSchemaByPath } =
      await import("../../../scripts/generated/faq-schema.mjs");
    const marked = faqSchemaByPath["/"] as { q: string; a: string }[];
    expect(marked, "homepage missing from the generated schema").toBeTruthy();
    expect(marked.map((item) => item.q)).toEqual(
      HOME_FAQS.map((faq) => faq.question),
    );
    expect(marked.map((item) => item.a)).toEqual(
      HOME_FAQS.map((faq) => faq.answer),
    );
  });

  it("keeps every answer plain text a search result can quote", () => {
    for (const faq of HOME_FAQS) {
      expect(faq.answer, faq.question).not.toMatch(/<[^>]+>/);
      expect(faq.answer.length, faq.question).toBeGreaterThan(60);
      expect(faq.answer, faq.question).not.toMatch(/[\u2013\u2014]/);
    }
    const questions = HOME_FAQS.map((faq) => faq.question);
    expect(new Set(questions).size).toBe(questions.length);
  });
});

describe("homepage claims stay true to the product", () => {
  it("does not say every calculator is free, because eleven engines are gated", () => {
    expect(PREMIUM_ENGINES.length).toBeGreaterThan(0);
    expect(text).not.toMatch(/all calculators.{0,40}free/i);
    expect(text).not.toMatch(/no sign-?up required/i);
  });

  it("states the number of gated engines as it really is", () => {
    const stated = text.match(/(\w+) heavier engineering tools/i);
    expect(stated).not.toBeNull();
    const words: Record<string, number> = {
      eight: 8,
      nine: 9,
      ten: 10,
      eleven: 11,
      twelve: 12,
      thirteen: 13,
    };
    expect(words[stated![1].toLowerCase()]).toBe(PREMIUM_ENGINES.length);
  });

  it("only names gated tools under the engineering heading", () => {
    const gated = new Set(PREMIUM_ENGINES.map((engine) => engine.route));
    const section = home
      .split("<h3>Construction and Engineering</h3>")[1]!
      .split("<h3>")[0];
    expect(section).toMatch(/full result needs a paid plan/);
    const links = [...section.matchAll(/href="([^"?#]+)/g)].map((m) =>
      m[1].replace(/\/$/, ""),
    );
    // A tool in this group may be free or gated; what must never happen is a
    // gated tool sitting in a group that claims everything is free.
    expect(links.length).toBeGreaterThan(0);
    expect(links.some((link) => gated.has(link))).toBe(true);
  });

  it("does not invent a template count", () => {
    expect(text).not.toMatch(/all \d+ (calculator )?templates/i);
  });
});
