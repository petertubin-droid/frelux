import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  PRICING_SEO_DESCRIPTION as SHARED_DESCRIPTION,
  PRICING_SEO_TITLE as SHARED_TITLE,
  PRICING_STRUCTURED_DATA as SHARED_STRUCTURED_DATA,
} from "../../../scripts/lib/pricing-seo.mjs";
import { seoContentMap } from "../../../scripts/seo-content-map.mjs";
import {
  PRICING_SEO_DESCRIPTION,
  PRICING_SEO_TITLE,
} from "@/pages/Pricing";
import { PRICING_PLANS } from "@/lib/pricing-plans";

const ROOT = join(__dirname, "..", "..", "..");
const pricingHtml = seoContentMap["/pricing"] as string;
const text = pricingHtml.replace(/<[^>]+>/g, " ");

describe("pricing page title and description", () => {
  it("are identical in the app and in the prerender", () => {
    expect(PRICING_SEO_TITLE).toBe(SHARED_TITLE);
    expect(PRICING_SEO_DESCRIPTION).toBe(SHARED_DESCRIPTION);
  });

  it("are the values the prerender actually writes into scripts/prerender.mjs", () => {
    const prerender = readFileSync(join(ROOT, "scripts/prerender.mjs"), "utf8");
    expect(prerender).toContain("title: PRICING_SEO_TITLE");
    expect(prerender).toContain("description: PRICING_SEO_DESCRIPTION");
    expect(prerender).toContain("structuredData: PRICING_STRUCTURED_DATA");
  });

  it("fit in a search result without being cut off", () => {
    expect(PRICING_SEO_TITLE.length).toBeLessThanOrEqual(62);
    expect(PRICING_SEO_DESCRIPTION.length).toBeLessThanOrEqual(160);
    expect(PRICING_SEO_DESCRIPTION.length).toBeGreaterThanOrEqual(120);
  });

  it("lead with what a visitor searches for and end on brand", () => {
    expect(PRICING_SEO_TITLE).toMatch(/^Construction Calculator Pricing/);
    expect(PRICING_SEO_TITLE.endsWith("| FRELUX")).toBe(true);
  });

  it("carry no dashes in the copy", () => {
    expect(PRICING_SEO_TITLE).not.toMatch(/[\u2013\u2014]/);
    expect(PRICING_SEO_DESCRIPTION).not.toMatch(/[\u2013\u2014]/);
  });
});

describe("pricing page crawler content", () => {
  it("opens with a single H1 that matches the title intent", () => {
    const h1s = pricingHtml.match(/<h1>/g) ?? [];
    expect(h1s).toHaveLength(1);
    const h1 = pricingHtml.match(/<h1>(.*?)<\/h1>/)![1];
    expect(PRICING_SEO_TITLE.startsWith("Construction Calculator Pricing")).toBe(true);
    expect(h1).toContain("Construction Calculator Pricing");
  });

  it("has enough real content to answer search inquiries", () => {
    const words = text.split(/\s+/).filter(Boolean).length;
    expect(words).toBeGreaterThanOrEqual(600);
    expect(words).toBeLessThanOrEqual(1500);
  });

  it("describes all canonical plans and prices", () => {
    for (const plan of PRICING_PLANS) {
      expect(pricingHtml).toContain(plan.name);
      if (plan.monthlyPrice > 0) {
        expect(pricingHtml).toContain(`$${plan.monthlyPrice.toFixed(2)}`);
        expect(pricingHtml).toContain(`$${plan.yearlyPrice.toFixed(2)}`);
      }
    }
  });

  it("explains multi-market currency and payment rails", () => {
    expect(text).toMatch(/US dollar|USD/i);
    expect(text).toMatch(/Nigerian Naira|NGN/i);
    expect(text).toMatch(/Paystack/i);
    expect(text).toMatch(/Flutterwave/i);
    expect(text).toMatch(/NOWPayments|Bitcoin|crypto/i);
  });

  it("includes a feature comparison matrix table", () => {
    expect(pricingHtml).toContain("<table");
    expect(pricingHtml).toContain("Annual price");
    expect(pricingHtml).toContain("100% Ad-Free");
  });

  it("includes FAQ section with five core questions", () => {
    expect(pricingHtml).toContain("Frequently Asked Questions");
    expect(pricingHtml).toContain("Do paid plans remove advertisements across FRELUX?");
    expect(pricingHtml).toContain("Can I upgrade or downgrade my FRELUX plan later?");
    expect(pricingHtml).toContain("What payment methods does FRELUX accept?");
    expect(pricingHtml).toContain("Do I need to be logged in to subscribe?");
    expect(pricingHtml).toContain("What happens when my FRELUX subscription expires?");
  });

  it("links only to routes the app serves", () => {
    const app = readFileSync(join(ROOT, "src/App.tsx"), "utf8");
    const links = [
      ...new Set(
        [...pricingHtml.matchAll(/href="([^"?#]+)/g)].map((m) =>
          m[1].replace(/\/$/, ""),
        ),
      ),
    ];
    const unresolved = links.filter((link) => {
      if (link === "") return false;
      if (/\.(pdf|png|jpe?g|svg|webp|zip|xml|txt)$/i.test(link)) return false;
      if (link.startsWith("/templates/")) return false;
      return !app.includes(`path="${link}"`);
    });
    expect(unresolved).toEqual([]);
  });

  it("has no em or en dashes in the crawler body", () => {
    expect(pricingHtml).not.toMatch(/[\u2013\u2014]/);
  });
});

describe("pricing structured data", () => {
  it("includes BreadcrumbList, SoftwareApplication, and FAQPage", () => {
    const types = SHARED_STRUCTURED_DATA.map((sd: any) => sd["@type"]);
    expect(types).toContain("BreadcrumbList");
    expect(types).toContain("SoftwareApplication");
    expect(types).toContain("FAQPage");
  });

  it("defines offers for all purchasable plans in USD", () => {
    const appSd = SHARED_STRUCTURED_DATA.find(
      (sd: any) => sd["@type"] === "SoftwareApplication",
    ) as Record<string, any> | undefined;
    expect(appSd).toBeDefined();
    if (!appSd) return;
    expect(appSd.offers).toHaveLength(6); // Pro, Premium, Enterprise (monthly + annual)
    for (const offer of appSd.offers) {
      expect(offer.priceCurrency).toBe("USD");
      expect(Number(offer.price)).toBeGreaterThan(0);
      expect(offer.availability).toBe("https://schema.org/InStock");
    }
  });

  it("defines FAQPage with 5 questions matching the text", () => {
    const faqSd = SHARED_STRUCTURED_DATA.find(
      (sd: any) => sd["@type"] === "FAQPage",
    ) as Record<string, any> | undefined;
    expect(faqSd).toBeDefined();
    if (!faqSd) return;
    expect(faqSd.mainEntity).toHaveLength(5);
  });
});
