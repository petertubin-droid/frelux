import { SITE_URL } from "@/lib/site-config";
import { publisherSchema } from "@/lib/editorial";
// Structured data schemas for SEO, generates JSON-LD for various page types
// Used by the useSeo hook and injected into <head> as <script type="application/ld+json">

const SITE_NAME = "FRELUX";

/** Stable @id anchors so every page describes the same entities. */
export const SCHEMA_IDS = {
  organization: `${SITE_URL}/#organization`,
  website: `${SITE_URL}/#website`,
  app: `${SITE_URL}/#app`,
  service: `${SITE_URL}/#service`,
  logo: `${SITE_URL}/#logo`,
} as const;

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

// Organization entity. The identity lives in src/lib/editorial.ts, which holds
// the legal entity, registration, address and contact details the owner
// supplied. This function only wraps it with a context and the market scope, so
// the site never ships two different Organizations under one @id.
export function organizationSchema() {
  return {
    "@context": "https://schema.org",
    ...publisherSchema(),
    areaServed: { "@type": "Place", name: "Worldwide" },
  };
}

/**
 * The site entity graph: Organization, WebSite, the one SoftwareApplication and
 * the Service that describes what the platform does. Emitted once per page so
 * Google sees a single entity per @id instead of four competing descriptions.
 */
export function siteGraph(opts: { inLanguage?: string } = {}) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      organizationSchema(),
      {
        "@type": "WebSite",
        "@id": SCHEMA_IDS.website,
        url: `${SITE_URL}/`,
        name: SITE_NAME,
        // Google's site name and AI answer engines resolve the brand from
        // these: people search for "FRELUXTOOLS" as often as "FRELUX".
        alternateName: ["FRELUXTOOLS", "FRELUX SMART CALC"],
        publisher: { "@id": SCHEMA_IDS.organization },
        inLanguage: opts.inLanguage ?? "en",
      },
      {
        "@type": "SoftwareApplication",
        "@id": SCHEMA_IDS.app,
        name: SITE_NAME,
        url: `${SITE_URL}/`,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        description:
          "Global construction estimation platform with localized material calculators, project templates and a tamper-proof BOQ engine.",
        publisher: { "@id": SCHEMA_IDS.organization },
        isPartOf: { "@id": SCHEMA_IDS.website },
      },
      {
        "@type": "Service",
        "@id": SCHEMA_IDS.service,
        name: "FRELUX construction estimation",
        serviceType: "Construction calculators and estimation",
        provider: { "@id": SCHEMA_IDS.organization },
        areaServed: { "@type": "Place", name: "Worldwide" },
      },
    ],
  };
}

// Breadcrumb schema
export function breadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
    })),
  };
}

// FAQ schema
export function faqSchema(items: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

// Colour reference schema for colour pages.
// A paint colour is a reference entity (name, hex, RGB, HSL), not a
// merchant product with a price, stock or reviews. Typing it as
// Product triggered Search Console "Product snippets" warnings
// (missing aggregateRating / review / offers), so it is a DefinedTerm
// within a colour DefinedTermSet instead. No ratings are ever invented.
export function productSchema(opts: {
  name: string;
  description: string;
  slug: string;
  image?: string;
  category?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: opts.name,
    description: opts.description,
    url: `${SITE_URL}/colors/${opts.slug}`,
    ...(opts.image ? { image: opts.image } : {}),
    inDefinedTermSet: {
      "@type": "DefinedTermSet",
      name: opts.category
        ? `${SITE_NAME} ${opts.category} colours`
        : `${SITE_NAME} paint colours`,
      url: `${SITE_URL}/colors`,
    },
  };
}

// Calculator / How-To schema
export function howToSchema(opts: {
  name: string;
  description: string;
  steps: { name: string; text: string }[];
  slug: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: opts.name,
    description: opts.description,
    step: opts.steps.map((step, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      name: step.name,
      text: step.text,
    })),
    tool: {
      "@type": "HowToTool",
      name: SITE_NAME,
    },
  };
}

// WebPage schema with breadcrumbs
export function webPageSchema(opts: {
  name: string;
  description: string;
  path: string;
  breadcrumbs?: BreadcrumbItem[];
}) {
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: opts.name,
    description: opts.description,
    url: `${SITE_URL}${opts.path}`,
    inLanguage: "en",
    isPartOf: { "@id": SCHEMA_IDS.website },
  };
  if (opts.breadcrumbs && opts.breadcrumbs.length > 0) {
    schema.breadcrumb = breadcrumbSchema(opts.breadcrumbs);
  }
  return schema;
}

/** Safely serializes schema object into a JSON-LD script string */
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

