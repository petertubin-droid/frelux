/**
 * Prerender static HTML for all public routes.
 * Reads the built index.html, injects route-specific <title>, meta description,
 * canonical URL, OG tags, and structured data, then writes one HTML file per route.
 *
 * Usage: node scripts/prerender.mjs
 * Run AFTER `vite build` (reads from dist/).
 */
import {
  buildProductPage as buildMarketplaceProductPage,
  buildJobPage as buildMarketplaceJobPage,
  PRODUCT_SELECT as MARKETPLACE_PRODUCT_SELECT,
  JOB_SELECT as MARKETPLACE_JOB_SELECT,
} from "./lib/marketplace-seo-page.mjs";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  readdirSync,
} from "fs";
import { join, dirname } from "path";
import { seoContentMap } from "./seo-content-map.mjs";
import { HOME_SEO_TITLE, HOME_SEO_DESCRIPTION } from "./lib/home-seo.mjs";
import { listingCopyFor } from "./lib/listing-copy.mjs";
import {
  noticeFromSettings,
  noticeHeadTags,
  noticeStripHtml,
} from "./lib/notice-strip.mjs";
import { PACK_ROWS, renderDrywallPage } from "./lib/drywall-page.mjs";
import {
  PRICE_INDEX_PAGE_SIZE,
  loadIndexRows,
  pagePath,
  paginateRows,
  renderIndexPage,
} from "./lib/price-index-static.mjs";
import {
  PRICING_SEO_TITLE,
  PRICING_SEO_DESCRIPTION,
  PRICING_STRUCTURED_DATA,
} from "./lib/pricing-seo.mjs";
import { marketLandingRoutes } from "./market-landing-data.mjs";
import {
  NG_PRICE_GUIDE_PATH,
  NG_PRICE_GUIDE_SLUGS,
  buildGuideRows,
  formatNaira,
  guideUpdatedOn,
  monthYear,
  renderGuideHtml,
} from "./lib/ng-material-prices.mjs";
import {
  FULL_BOOK_MIN_ROWS,
  hasFullBook,
  loadMarketBookDepth,
} from "./lib/market-publishing.mjs";
import {
  marketLandingDescription,
  marketLandingTitle,
} from "./lib/market-description.mjs";
import { publicHubRoutes } from "./lib/public-hub-routes.mjs";
import { marketHreflang } from "./lib/market-hreflang.mjs";
import { pruneHreflang } from "./lib/hreflang-cluster.mjs";
import {
  boardPath as discussionBoardPath,
  boardSeoTitle,
  boardStructuredData,
  breadcrumbList as discussionBreadcrumbs,
  renderBoardHtml,
  renderHomeDiscussionsHtml,
  renderHubHtml,
  renderThreadHtml,
  threadPath as discussionThreadPath,
  threadSeoDescription,
  threadSeoTitle,
  threadStructuredData,
} from "./lib/discussions-seo.mjs";
import {
  articlesInCategory as articlesInLearnCategory,
  childSlugsByParent,
} from "./lib/learn-category-articles.mjs";
import { isThinPage } from "./lib/thin-pages.mjs";
import {
  fetchAll,
  hasCategoryPrices,
  hasVerifiedPrices,
  loadMarketPriceFacts,
  renderCategoryPrices,
  renderPriceFacts,
} from "./lib/market-price-facts.mjs";
import {
  hasTilePrices,
  loadTileMaterialFacts,
  renderTilePriceFacts,
} from "./lib/tile-price-facts.mjs";
import { ROLES_BY_TYPE, ROLE_LABELS } from "./lib/template-price-roles.mjs";
import {
  isHubIndexable,
  isTemplatePageIndexable,
} from "./lib/market-publishing.mjs";
import { TEMPLATE_CATALOG } from "./lib/template-catalog.mjs";
import {
  articleFor,
  colourFaq,
  colourFaqJsonLd,
  lrvFromHex,
  rgbToHex,
  toneWordForLrv,
  colourSeo,
  mixRecipe,
  recipeCaveat,
  recipeSentence,
} from "./lib/color-mixing.mjs";
import { renderTemplateInputs } from "./lib/template-input-summary.mjs";
import {
  PS_ROLE_FAMILY,
  renderPolystyreneMaterials,
  renderPolystyreneTakeoff,
} from "./lib/polystyrene-template.mjs";
import { legalPageContent } from "./lib/legal-page-content.mjs";
import { repairInternalLinks } from "./lib/internal-link-repair.mjs";
import { loadToolRegistry } from "./lib/tool-registry.mjs";
import {
  buildToolsDirectoryContent,
  buildToolPageContent,
  CATEGORY_LABELS as DIRECTORY_CATEGORY_LABELS,
  CATEGORY_PATHS as DIRECTORY_CATEGORY_PATHS,
} from "./lib/tools-directory-content.mjs";
import {
  buildToolContent,
  toolSeoDescription,
  toolSeoTitle,
} from "./lib/tool-seo.mjs";
import { faqPrerenderRoutes } from "./generated/faq-prerender.mjs";
import { faqSchemaByPath } from "./generated/faq-schema.mjs";
import { buildingTypeRoutes } from "./generated/building-types.mjs";
import { planningApprovalsHtml } from "./generated/planning-approvals.mjs";
import {
  calculatorGuideHtml,
  calculatorGuideFaqs,
} from "./generated/calculator-guides.mjs";
import { toolPathsForArticle } from "./lib/article-tool-match.mjs";
import { toolAnchorText } from "./lib/tool-seo.mjs";
import { SITE_URL } from "./lib/site-url.mjs";
import {
  normalizeSchemaList,
  hasPageNode,
  webPageNode,
} from "./lib/site-schema.mjs";
import {
  clampDescription,
  loadRouteAliases,
  normalizePath,
} from "./lib/route-aliases.mjs";
import { howManyHtml, howManyFaq } from "./lib/how-many.mjs";
import {
  CEMENT_REPORT_DESCRIPTION,
  CEMENT_REPORT_HTML,
  CEMENT_REPORT_TITLE,
} from "./lib/cement-price-report.mjs";
import { trackMyBuildHtml } from "./lib/track-my-build-links.mjs";

const distDir = "dist";

// Google indexing fix (2026-09-25): prerendered pages are served at their
// trailing-slash URL (Netlify pretty URLs: /paint-calculator 301s to
// /paint-calculator/). Structured-data URLs must therefore (a) use the
// trailing-slash form that is actually served and (b) point at final
// destinations, not at legacy 301 sources. A JSON-LD/canonical URL that
// redirects back to the page itself is a redirect loop for Googlebot and
// lands the page in GSC as "Page with redirect" instead of indexed.
const LEGACY_REDIRECT_TARGETS = {
  "/cost-estimator": "/paint-calculator",
  "/painting-estimator": "/paint-calculator",
  "/screeding-cost-estimator": "/screeding-calculator",
  "/pop-ceiling-cost-estimator": "/pop-ceiling-calculator",
  "/tile-cost-estimator": "/tile-calculator",
  "/tyrolene-estimator": "/finish-estimator",
};
const normalizeSdUrls = (json) => {
  const siteUrlRe = new RegExp(
    `"${SITE_URL.replace(/\./g, "\\.")}(\/[^"]*)?"`,
    "g",
  );
  return json.replace(siteUrlRe, (m, p) => {
    if (!p) return m; // bare home URL — correct as-is
    if (/\.(png|jpe?g|svg|webp|ico|xml|json|txt|css|js)$/i.test(p)) return m; // assets keep extension URLs
    if (LEGACY_REDIRECT_TARGETS[p])
      return `"${SITE_URL}${LEGACY_REDIRECT_TARGETS[p]}"`;
    // Only the path takes the trailing slash. A fragment or query stays as
    // written: "/#organization" is an @id, and "/#organization/" would be a
    // different node that nothing on the hydrated page refers to.
    const cut = p.search(/[#?]/);
    const path = cut === -1 ? p : p.slice(0, cut);
    const rest = cut === -1 ? "" : p.slice(cut);
    return `"${SITE_URL}${path.endsWith("/") ? path : `${path}/`}${rest}"`;
  });
};
const ogImage = `${SITE_URL}/social-cover.png`;

// ── Route metadata ──────────────────────────────────────────────────
const routes = [
  {
    path: "/engineering-standards",
    title: "Engineering Methodology & Accuracy | FRELUX",
    description:
      "Explore how selected FRELUX construction calculators derive quantities, view disclosed assumptions, and review tool-specific engineering references. Informational only, not a certification.",
    priority: "0.7",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: "Engineering Methodology & Accuracy",
        description:
          "Public summaries of selected FRELUX construction calculators, their calculation methods, assumptions and tool-specific references.",
        url: `${SITE_URL}/engineering-standards/`,
        inLanguage: "en",
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "@id": `${SITE_URL}/engineering-standards/#faq`,
        url: `${SITE_URL}/engineering-standards/`,
        mainEntity: [
          {
            "@type": "Question",
            name: "Do FRELUX standards references certify that an estimate complies with building codes?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "No. References describe context documented in selected tool implementations. They are not a compliance certificate, and current standards, local amendments, project specifications and professional review still apply.",
            },
          },
          {
            "@type": "Question",
            name: "Are all FRELUX calculators verified for every market?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "No. Market availability, product data and documented calculation scope vary by tool. A configured market does not by itself prove that every input, material or local requirement has been independently validated.",
            },
          },
          {
            "@type": "Question",
            name: "How does FRELUX calculate material quantities?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Each selected tool uses its documented inputs and calculation method. Where a tool exposes a methodology breakdown, review the measurements, product coverage, allowances and package rounding shown there; confirm product-specific values with current manufacturer data.",
            },
          },
          {
            "@type": "Question",
            name: "Does FRELUX provide structural or professional design approval?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "No. Quantity estimates and preliminary calculations do not replace structural design, code-compliance checks, site investigation or review by a qualified professional.",
            },
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Engineering & Accuracy",
            item: `${SITE_URL}/engineering-standards/`,
          },
        ],
      },
    ],
  },
  {
    path: "/learn/build-in-nigeria-from-abroad",
    title: "Budget a Nigeria Build from the US or UK | FRELUX",
    description:
      "A practical process for diaspora builders: measure in feet or metres, price quantities in naira, read costs in USD or GBP without mistaking a conversion for a local price, and send a builder a document.",
    priority: "0.8",
    changefreq: "monthly",
  },
  {
    path: "/map",
    title: "Construction Map: Pros, Projects, Materials | FRELUX",
    description:
      "Explore construction professionals, open projects and material stock on one globe. Search any place and see real distances from your site.",
    priority: "0.7",
    changefreq: "weekly",
  },
  {
    path: "/market-intelligence",
    title: "Construction Market Data: Prices, Indices, Companies | FRELUX",
    description:
      "FRELUX market intelligence: construction material price indices by market, listed construction companies, and sourced industry news. Every figure carries its publisher and date.",
  },
  {
    path: "/market-intelligence/stocks",
    title: "Construction Stocks: Listed Builders & Firms | FRELUX",
    description:
      "Track listed construction and infrastructure companies: quotes, daily change, market capitalisation and interactive charts, with the provider and delay shown on every price.",
  },
  {
    path: "/market-intelligence/materials",
    title: "Material Prices & Official Index by Market | FRELUX",
    description:
      "Compare construction material prices across markets and follow official producer price indices for cement, steel, timber, paints and plumbing, with publisher attribution and update dates.",
  },
  {
    path: "/market-intelligence/trends",
    title: "Construction Industry Trends and Index Movements | FRELUX",
    description:
      "Follow index movements across cement, steel, timber, paints and plumbing categories, with percentage change, publisher, licence and the period each figure covers.",
  },
  {
    path: "/market-intelligence/investment",
    title: "Construction Investment & Sector Performance | FRELUX",
    description:
      "Construction investment context: listed company performance, sector composition of the tracked universe, funding and consolidation news, and sourced market developments.",
  },
  {
    path: "/market-intelligence/news",
    title: "Construction Market News with Sources and Dates | FRELUX",
    description:
      "Curated construction industry headlines with the publication named and the date shown, organised by market, materials, companies and policy.",
  },
  {
    path: "/market-intelligence/companies",
    title: "Listed Building Materials Company Profiles | FRELUX",
    description:
      "Profiles of the listed companies tracked on FRELUX: what each one does, where it lists, its sector, and the market data available for it.",
  },
  {
    path: "/unit-converter",
    title: "Unit Converter: Feet, Metres, Tonnes, Bags | FRELUX",
    description:
      "Convert feet to metres, plots to square metres, tonnes and 50 kg bags, litres and buckets. Every conversion factor is exact and each assumption is stated.",
    priority: "0.8",
    changefreq: "monthly",
  },
  {
    path: "/",
    title: HOME_SEO_TITLE,
    description: HOME_SEO_DESCRIPTION,
    ogDescription: HOME_SEO_DESCRIPTION,
    priority: "1.0",
    changefreq: "weekly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUXTOOLS",
        url: "https://freluxtools.com",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        description:
          "Global construction estimation platform offering localized material calculators, tamper-proof QR and Bitcoin blockchain-verified BOQs (FRELUX VERIFY), and borderless Bitcoin billing (FRELUX PAY).",
        featureList: [
          "Multi-market construction material and cost calculators",
          "FRELUX VERIFY: QR-coded and Bitcoin-timestamped tamper-proof BOQs",
          "FRELUX PAY: Borderless multi-cryptocurrency subscription payments via NOWPayments & BTCPay Server",
          "40+ localized project templates across global markets",
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: "FRELUX SMART CALC",
        url: SITE_URL,
      },
      {
        "@context": "https://schema.org",
        "@type": "Organization",
        name: "FRELUX SMART CALC",
        url: SITE_URL,
        description:
          "Multi-market construction calculator and estimation platform. Price books, units and building practice are configured per market.",
        // Stated, not implied: without an explicit reach, a search engine
        // infers the organisation's home market from whichever country the
        // copy and internal links mention most. The list is generated from
        // the same market registry the hubs and price books use.
        areaServed: [...marketLandingRoutes]
          .sort((a, b) => a.countryName.localeCompare(b.countryName, "en"))
          .map((m) => ({ "@type": "Country", name: m.countryName })),
      },
      {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: "Featured Calculator Templates",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Standard Living Room Painting",
            url: `${SITE_URL}/templates/standard-living-room-painting`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "2-Bedroom Flat Painting",
            url: `${SITE_URL}/templates/2-bedroom-flat-full-painting`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Exterior Duplex Painting",
            url: `${SITE_URL}/templates/exterior-duplex-painting`,
          },
          {
            "@type": "ListItem",
            position: 4,
            name: "Standard Floor Tiling",
            url: `${SITE_URL}/templates/standard-floor-tiling`,
          },
          {
            "@type": "ListItem",
            position: 5,
            name: "Large Format Porcelain Floor",
            url: `${SITE_URL}/templates/terrazzo-porcelain-floor-tiling`,
          },
          {
            "@type": "ListItem",
            position: 6,
            name: "Standard Room Screeding",
            url: `${SITE_URL}/templates/standard-room-screeding`,
          },
          {
            "@type": "ListItem",
            position: 7,
            name: "Living Room + Ceiling Screeding",
            url: `${SITE_URL}/templates/living-room-ceiling-screeding`,
          },
          {
            "@type": "ListItem",
            position: 8,
            name: "Large Living Room POP Ceiling",
            url: `${SITE_URL}/templates/large-living-room-pop-ceiling`,
          },
          {
            "@type": "ListItem",
            position: 9,
            name: "Master Bedroom POP Ceiling",
            url: `${SITE_URL}/templates/master-bedroom-pop-ceiling`,
          },
        ],
      },
    ],
  },
  {
    path: "/verify",
    title: "Verify Document: Cryptographic Proof & Bitcoin Timestamp",
    description:
      "Verify the cryptographic SHA-256 fingerprint and Bitcoin blockchain timestamp of any FRELUX Bill of Quantities or construction document.",
    priority: "0.8",
    changefreq: "weekly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: "FRELUX VERIFY",
        url: `${SITE_URL}/verify`,
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Verify",
            item: `${SITE_URL}/verify`,
          },
        ],
      },
    ],
  },
  {
    path: "/escrow",
    title: "Cross-Border Diaspora Escrow for Construction | FRELUX",
    description:
      "How milestone-based escrow works for diaspora-funded builds: funds are held against verified construction stages and released as work is confirmed, with a documented audit trail.",
    priority: "0.6",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: "Cross-Border Diaspora Escrow",
        url: `${SITE_URL}/escrow`,
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Pro Connect",
            item: `${SITE_URL}/pro-connect`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Escrow",
            item: `${SITE_URL}/escrow`,
          },
        ],
      },
    ],
  },
  {
    path: "/developers/merchant-webhooks",
    title: "Merchant Inventory Webhooks (Preview) | FRELUX Developers",
    description:
      "Preview of the planned FRELUX merchant inventory webhook API, shown with sample retailer data. No retailer is connected yet and the endpoint is not live.",
    priority: "0.6",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: "FRELUX Merchant API and Webhooks",
        url: `${SITE_URL}/developers/merchant-webhooks`,
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Developers",
            item: `${SITE_URL}/developers`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Merchant API",
            item: `${SITE_URL}/developers/merchant-webhooks`,
          },
        ],
      },
    ],
  },
  {
    path: "/start-building",
    title: "Start Building: What Are You Building Today?",
    description:
      "Start your construction project with FRELUX. Estimate materials and costs from foundation to roof, then finishing: paint, screeding, POP ceiling, tiles, and exterior. Free construction calculators and estimators.",
    priority: "0.9",
    changefreq: "weekly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: "Start Building",
        description:
          "Choose what you are building and FRELUX will help you calculate materials, quantities and estimated project costs.",
        url: `${SITE_URL}/start-building`,
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Start Building",
            item: `${SITE_URL}/start-building`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: "FRELUX Building Categories",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Build to Roof",
            url: `${SITE_URL}/build-to-roof-estimator`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Painting",
            url: `${SITE_URL}/paint-calculator`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Screeding",
            url: `${SITE_URL}/screeding-calculator`,
          },
          {
            "@type": "ListItem",
            position: 4,
            name: "POP Ceiling",
            url: `${SITE_URL}/pop-ceiling-calculator`,
          },
          {
            "@type": "ListItem",
            position: 5,
            name: "Tiles & Flooring",
            url: `${SITE_URL}/tile-calculator`,
          },
          {
            "@type": "ListItem",
            position: 6,
            name: "Exterior Finishing",
            url: `${SITE_URL}/tyrolene-estimator`,
          },
          {
            "@type": "ListItem",
            position: 7,
            name: "Colour & Design",
            url: `${SITE_URL}/colors`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "What is the Build-to-Roof Estimator?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "The Build-to-Roof Estimator calculates materials and costs for a complete building project from foundation through roofing, including blocks, cement, sand, granite, roofing sheets, structural members, and labour based on practical construction standards.",
            },
          },
          {
            "@type": "Question",
            name: "Can I estimate finishing costs after the build?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. After your structure is built, use FRELUX finishing calculators for paint, screeding, POP ceiling, tiles, and exterior finishes to estimate materials and costs for each stage.",
            },
          },
          {
            "@type": "Question",
            name: "Are FRELUX calculators free to use?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. All calculators and estimators are free to use with no sign-up required. Pro features like saved estimates and PDF exports are available with a Pro account.",
            },
          },
        ],
      },
    ],
  },
  {
    path: "/paint-calculator",
    title: "Paint Calculator: How Much Paint Do I Need? | FRELUX",
    description:
      "Enter room size, doors, windows and coats to get litres, containers and a paint budget at your market's prices. Free, no account needed.",
    priority: "0.9",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Paint Calculator",
        url: `${SITE_URL}/paint-calculator/`,
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: "Paint Calculator",
            item: `${SITE_URL}/paint-calculator`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "How does the FRELUX paint calculator differ from a generic area-based calculator?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "FRELUX uses a room-based approach: you enter room dimensions (not raw m²), and the calculator handles all area math internally. Coverage rates are verified from the database. Surface condition, colour condition, and wall height all affect the final quantity.",
            },
          },
          {
            "@type": "Question",
            name: "Why does the calculator recommend 20-litre buckets?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "20-litre buckets are a standard purchase unit in many paint markets. The calculator shows both theoretical litres needed and the practical number of buckets to buy.",
            },
          },
          {
            "@type": "Question",
            name: "Do I need primer?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "FRELUX recommends primer for new/unpainted surfaces and when painting light colours over dark surfaces. The calculator flags these conditions automatically based on your colour condition selection.",
            },
          },
        ],
      },
    ],
  },
  {
    path: "/screeding-calculator",
    title: "Screeding Calculator: Cement, Sand & Cost | FRELUX",
    description:
      "Enter floor or wall area and screed thickness to get cement bags, sand in cubic metres and the cost at your market's rates.",
    priority: "0.9",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Wall Screeding Calculator",
        url: `${SITE_URL}/screeding-calculator/`,
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: "Screeding Calculator",
            item: `${SITE_URL}/screeding-calculator`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "Does FRELUX use a cement:sand mix ratio for screeding?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "No. The FRELUX screeding methodology calculates screeding paint (litres) and white cement (kg) based on the surface area in m² and verified coverage and consumption rates.",
            },
          },
          {
            "@type": "Question",
            name: "Can I calculate screeding for fences?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. Enter fence dimensions in feet or metres. The calculator converts the surface area to m² and calculates materials using the same methodology.",
            },
          },
          {
            "@type": "Question",
            name: "Is the screeding area shown in m²?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. All screeding calculations use square metres (m²) as the unit of measurement, even when input dimensions are in feet.",
            },
          },
        ],
      },
    ],
  },
  {
    path: "/cost-estimator",
    title: "Paint Cost Estimator: Free Room Paint Calculator",
    description:
      "Estimate the practical cost of your painting project. Paint, primer, materials, based on real product prices and your paint quantity.",
    priority: "0.9",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Cost Estimator",
        url: `${SITE_URL}/cost-estimator/`,
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: "Cost Estimator",
            item: `${SITE_URL}/cost-estimator`,
          },
        ],
      },
    ],
  },
  {
    path: "/pop-ceiling-calculator",
    title: "POP Ceiling Calculator: Materials and Cost | FRELUX",
    description:
      "Enter ceiling area and design to get POP cement, boards, screws, mesh and labour at your market's rates, with the waste stated.",
    priority: "0.8",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX POP Ceiling Calculator",
        url: `${SITE_URL}/construction-tools/`,
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      ,
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Calculators",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "POP Ceiling Calculator",
            item: `${SITE_URL}/pop-ceiling-calculator`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "How do I calculate POP ceiling materials?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Enter your room length and width into the FRELUX POP Ceiling Calculator. It estimates POP cement, fibreglass mesh, bonding agent, and other materials based on your ceiling area.",
            },
          },
          {
            "@type": "Question",
            name: "What is a POP ceiling?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Plaster of Paris (POP) ceilings are smooth, elegant ceiling finishes popular in many homes. POP is mixed with water and applied to ceilings, often with decorative mouldings and cornices.",
            },
          },
        ],
      },
    ],
  },
  {
    path: "/wallpaper-calculator",
    title: "Wallpaper Calculator: Rolls, Repeat & Waste | FRELUX",
    description:
      "Enter wall area, roll size, pattern repeat and trimming allowance to get the rolls to buy, the waste and the cost at your market's price.",
    priority: "0.8",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Wallpaper Calculator",
        url: `${SITE_URL}/construction-tools/`,
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: "Construction Tools",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Wallpaper Calculator",
            item: `${SITE_URL}/wallpaper-calculator`,
          },
        ],
      },
    ],
  },
  {
    path: "/mineral-stone-calculator",
    title: "Mineral Stone Paint Calculator: Coverage & Cost",
    description:
      "Enter the area and the stone product's coverage to get bags or packs, the waste allowance and the cost from the product data you select.",
    priority: "0.7",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Mineral Stone Calculator",
        url: `${SITE_URL}/construction-tools/`,
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: "Construction Tools",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Mineral Stone Calculator",
            item: `${SITE_URL}/mineral-stone-calculator`,
          },
        ],
      },
    ],
  },
  {
    path: "/stucco-calculator",
    title: "Stucco Calculator: Stucco Render Coats, Bags & Cost",
    description:
      "Enter wall area and coat thickness to get the stucco quantity, the package count and the waste allowance, priced at the rate you enter.",
    priority: "0.7",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Stucco Calculator",
        url: `${SITE_URL}/construction-tools/`,
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: "Construction Tools",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Stucco Calculator",
            item: `${SITE_URL}/stucco-calculator`,
          },
        ],
      },
    ],
  },
  {
    path: "/tile-calculator",
    title: "Tile Calculator: How Many Tiles and Boxes | FRELUX",
    description:
      "Enter room size and tile size to get tiles, boxes, adhesive, grout and cutting allowance, priced at the rate you enter.",
    priority: "0.8",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Tile Calculator",
        url: `${SITE_URL}/construction-tools/`,
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      ,
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Calculators",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Tile Calculator",
            item: `${SITE_URL}/tile-calculator`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "How many tiles do I need?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Enter your floor or wall dimensions and tile size into the FRELUX Tile Calculator. It calculates the number of tiles, boxes, adhesive, and grout including a waste factor for cuts and breakages.",
            },
          },
          {
            "@type": "Question",
            name: "How much extra tile should I buy?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Always add 10-15% extra tiles for cuts, breakages, and future repairs. The calculator includes this waste factor automatically.",
            },
          },
        ],
      },
    ],
  },
  {
    path: "/painting-estimator",
    title: "Painting Estimator: Paint and Cost per Room | FRELUX",
    description:
      "Pick a room, enter walls, ceiling and openings, and get paint litres, primer, containers and a labour-inclusive budget at your own rates.",
    priority: "0.8",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Painting Estimator",
        url: `${SITE_URL}/construction-tools/`,
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      ,
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Calculators",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Painting Estimator",
            item: `${SITE_URL}/painting-estimator`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "How does the Painting Estimator work?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Enter each room with its dimensions. The estimator calculates paint quantity and project cost for all rooms combined using the FRELUX methodology with real market product prices.",
            },
          },
        ],
      },
    ],
  },
  {
    path: "/screeding-cost-estimator",
    title: "Wall Screeding Cost Calculator: Cost per Square Metre",
    description:
      "Estimate the cost of wall screeding based on your wall area and current material prices. Cement, sand, and labour cost breakdown.",
    priority: "0.8",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Screeding Cost Estimator",
        url: `${SITE_URL}/cost-estimator/`,
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: "Cost Estimators",
            item: `${SITE_URL}/cost-estimator`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Screeding Cost Estimator",
            item: `${SITE_URL}/screeding-cost-estimator`,
          },
        ],
      },
    ],
  },
  {
    path: "/pop-ceiling-cost-estimator",
    title: "POP Ceiling Cost Calculator: Bags, Boards & Labour",
    description:
      "Estimate the cost of your POP ceiling project. POP cement, mesh, and other material costs based on your ceiling area.",
    priority: "0.8",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX POP Ceiling Cost Estimator",
        url: `${SITE_URL}/cost-estimator/`,
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: "Cost Estimators",
            item: `${SITE_URL}/cost-estimator`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "POP Ceiling Cost Estimator",
            item: `${SITE_URL}/pop-ceiling-cost-estimator`,
          },
        ],
      },
    ],
  },
  {
    path: "/tile-cost-estimator",
    title: "Tiling Cost Calculator: Tiles, Adhesive, Grout & Labour",
    description:
      "What does tiling cost? Price a bathroom, kitchen or floor tiling job: tiles, adhesive, grout and labour from your measured area and local rates.",
    priority: "0.8",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Tile Cost Estimator",
        url: `${SITE_URL}/cost-estimator/`,
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: "Cost Estimators",
            item: `${SITE_URL}/cost-estimator`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Tile Cost Estimator",
            item: `${SITE_URL}/tile-cost-estimator`,
          },
        ],
      },
    ],
  },
  {
    path: "/finish-estimator",
    title: "Finish Estimator: Painting, Tyrolene & Grafitex | FRELUX",
    description:
      "Cost a wall finish across paint, tyrolene and grafitex from the same measurements, with quantities, containers and your own market rates.",
    priority: "0.7",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Finish Estimator",
        url: `${SITE_URL}/construction-tools/`,
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Calculators",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Finish Estimator",
            item: `${SITE_URL}/finish-estimator`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "What finishes does the Finish Estimator support?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "The Finish Estimator calculates materials and costs for painting, Tyrolene, and Grafitex wall finishes using real coverage rates and standard package sizes.",
            },
          },
        ],
      },
    ],
  },
  {
    path: "/tyrolene-estimator",
    title: "Tyrolene Estimator: Texture Coat Quantity | FRELUX",
    description:
      "Enter wall area and the coat build-up to get tyrolene bags, primer and labour at your market's rates, with the waste stated.",
    priority: "0.7",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Tyrolene Estimator",
        url: `${SITE_URL}/construction-tools/`,
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Calculators",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Tyrolene Estimator",
            item: `${SITE_URL}/tyrolene-estimator`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "What is a standard partition in FRELUX?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "A standard partition is 3m × 3m (9m²). You can enter the number of standard partitions directly, or provide actual wall dimensions and the calculator converts them to equivalent standard partitions.",
            },
          },
          {
            "@type": "Question",
            name: "Can I use the Tyrolene estimator for interior walls?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "No. Tyrolene is an exterior-only finish. The FRELUX Tyrolene Estimator is designed for exterior wall applications only.",
            },
          },
          {
            "@type": "Question",
            name: "Does the calculator include labour costs?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "No. Labour is negotiated separately and is not part of the Tyrolene material estimation.",
            },
          },
        ],
      },
    ],
  },
  {
    path: "/colors",
    title: "Paint Color Library: Browse Building Shades | FRELUX",
    description:
      "Browse hundreds of paint colors with real names and codes. Search, filter, and compare colors for your painting project.",
    priority: "0.8",
    changefreq: "weekly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Paint Color Library",
        url: `${SITE_URL}/colors/`,
        description:
          "Browse hundreds of paint colors with real names and codes. Search, filter, and compare colors for your painting project.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Color Library",
            item: `${SITE_URL}/colors`,
          },
        ],
      },
    ],
  },
  {
    path: "/colors/compare",
    title: "Compare Paint Colors Side by Side: FRELUX",
    description:
      "Compare paint colors side by side. See how different shades look together and choose the perfect palette for your space.",
    priority: "0.7",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Color Library",
            item: `${SITE_URL}/colors`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Compare Colors",
            item: `${SITE_URL}/colors/compare`,
          },
        ],
      },
    ],
  },
  {
    path: "/ai-color-assistant",
    title: "Smart Color Assistant: AI Paint Color Ideas",
    description:
      "Get AI-powered paint color recommendations. Describe your room, lighting, and mood to receive personalized color suggestions.",
    priority: "0.7",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Smart Color Assistant",
            item: `${SITE_URL}/ai-color-assistant`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "How does the AI Color Assistant work?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Describe your room, lighting, and mood. The AI recommends paint colors that suit your space, with direct links to purchase from the color library.",
            },
          },
        ],
      },
    ],
  },
  {
    path: "/paint-comparison",
    title: "Paint Comparison Tool: Compare Colours Side by Side",
    description:
      "Compare paint colours, finishes, and prices side by side to choose the right option for your project.",
    priority: "0.7",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Paint Comparison",
            item: `${SITE_URL}/paint-comparison`,
          },
        ],
      },
    ],
  },
  {
    path: "/gallery",
    title: "Project Gallery: Real FRELUX Estimates",
    description:
      "Browse real painting, tiling, screeding and POP ceiling projects with site photos, surface areas, material quantities and verified cost breakdowns.",
    priority: "0.7",
    changefreq: "daily",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Gallery",
            item: `${SITE_URL}/gallery`,
          },
        ],
      },
    ],
  },
  {
    path: "/case-studies",
    title: "Before & After Case Studies",
    description:
      "In-depth before and after walkthroughs of Nigerian painting, screeding, POP ceiling and tiling example projects: scope, challenges, outcome and cost breakdown.",
    priority: "0.7",
    changefreq: "weekly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Case Studies",
            item: `${SITE_URL}/case-studies`,
          },
        ],
      },
    ],
  },
  {
    path: "/material-prices",
    title: "Material Price Tracker: Building Prices Today | FRELUX",
    description:
      "Track cement, sand, blocks, paint and steel prices by market, with the date each price was verified and where the number came from.",
    priority: "0.7",
    changefreq: "daily",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Material Prices",
            item: `${SITE_URL}/material-prices`,
          },
        ],
      },
    ],
  },
  {
    path: "/surface-assessment",
    title: "Surface Assessment Tool: Check Wall Conditions",
    description:
      "Assess wall and ceiling surface conditions to get accurate paint absorption factors and material estimates.",
    priority: "0.7",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Surface Assessment",
            item: `${SITE_URL}/surface-assessment`,
          },
        ],
      },
    ],
  },
  {
    path: "/learn",
    title: "Painting & Construction Guides, Tips & Methods",
    description:
      "Expert guides on paint selection, surface preparation, application techniques, and cost planning for your painting projects.",
    priority: "0.8",
    changefreq: "weekly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Learn",
            item: `${SITE_URL}/learn`,
          },
        ],
      },
    ],
  },
  {
    path: "/printables",
    title: "Free Printable Templates: Quotes, Schedules & Checklists",
    description:
      "Free, print-ready project sheets from FRELUX: a quote comparison sheet, a paint project schedule, and a material shopping checklist.",
    priority: "0.8",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Free Templates",
            item: `${SITE_URL}/printables`,
          },
        ],
      },
    ],
  },
  {
    path: "/glossary",
    title: "Construction Glossary: Building Terms Explained",
    description:
      "A plain-language glossary of construction, painting and finishing terms: primers, screeds, coverage rates, bills of quantities and more.",
    priority: "0.8",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "DefinedTermSet",
        name: "FRELUX Construction Glossary",
        url: `${SITE_URL}/glossary`,
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Glossary",
            item: `${SITE_URL}/glossary`,
          },
        ],
      },
    ],
  },
  {
    path: "/prices",
    title: "Construction Material Prices by Market | FRELUX",
    description:
      "See what building materials cost in each market FRELUX covers, with the verified date, the currency and the source behind every price.",
    priority: "0.8",
    changefreq: "daily",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Material Prices",
            item: `${SITE_URL}/prices`,
          },
        ],
      },
    ],
  },
  {
    path: "/learn/library",
    title: "All Guides: The Complete FRELUX Learn Library",
    description:
      "Browse every published guide in the FRELUX Learn library: painting, screeding, POP ceiling, tiling, finishing, and construction tutorials.",
    priority: "0.7",
    changefreq: "daily",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Learn",
            item: `${SITE_URL}/learn`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "All Guides",
            item: `${SITE_URL}/learn/library`,
          },
        ],
      },
    ],
  },
  {
    path: "/user-guide",
    title: "FRELUX User Guide: How to Use Every Calculator and Feature",
    description:
      "Step by step guide to FRELUX: paint, screeding, tiling and POP ceiling calculators, AI floor plan estimation, saving estimates, PDF export, projects, pricing and regional settings.",
    priority: "0.7",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Learn",
            item: `${SITE_URL}/learn`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "User Guide",
            item: `${SITE_URL}/user-guide`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "Do I need an account to use FRELUX calculators?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "No. All calculators are free to use with no sign-up required. A free account is only needed to save projects and estimate history.",
            },
          },
          {
            "@type": "Question",
            name: "Can I enter measurements in feet?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. Pick metres or feet before you calculate and FRELUX converts internally. Results are always shown in metric units because materials are sold that way.",
            },
          },
          {
            "@type": "Question",
            name: "Where do FRELUX prices come from?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Prices come from, in order of preference: a price you entered yourself, a verified market price for your region where FRELUX has one, or nothing. FRELUX tells you a price is needed instead of guessing.",
            },
          },
          {
            "@type": "Question",
            name: "Is FRELUX a substitute for a qualified engineer?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "No. Structural, foundation and roof quantities are budgeting estimates. A qualified engineer must review and approve anything structural before you build.",
            },
          },
          {
            "@type": "Question",
            name: "Does the AI invent numbers?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "No. The AI extracts data such as room dimensions from a floor plan image and marks its confidence. All quantities come from the same deterministic calculators, and unconfirmed values are never used.",
            },
          },
        ],
      },
    ],
  },
  {
    path: "/templates",
    title: "Free Calculator Templates: Room & Project Presets",
    description:
      "Professionally curated templates for common painting, tiling, screeding, and POP ceiling projects using the FRELUX calculation engine.",
    priority: "0.6",
    changefreq: "weekly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Free Calculator Templates",
        url: `${SITE_URL}/templates/`,
        description:
          "Professionally curated templates for common painting, tiling, screeding, and POP ceiling projects using the FRELUX calculation engine.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Templates",
            item: `${SITE_URL}/templates`,
          },
        ],
      },
    ],
  },
  {
    path: "/templates/standard-living-room-painting",
    title: "Paint Calculator Template: Standard Living Room",
    description:
      "Calculate paint needed for a standard living room with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/master-bedroom-painting",
    title: "Paint Calculator Template: Master Bedroom",
    description:
      "Calculate paint needed for a master bedroom with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/single-accent-wall-painting",
    title: "Paint Calculator Template: Single Accent Wall",
    description:
      "Calculate paint for a single accent wall with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/exterior-bungalow-painting",
    title: "Paint Calculator Template: Exterior Bungalow",
    description:
      "Calculate paint for exterior bungalow walls with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/dining-room-painting",
    title: "Paint Calculator Template: Dining Room",
    description:
      "Calculate paint needed for a dining room with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/childrens-room-painting",
    title: "Paint Calculator Template: Children's Room",
    description:
      "Calculate paint needed for a children's room with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/kitchen-walls-painting",
    title: "Paint Calculator Template: Kitchen Walls",
    description:
      "Calculate paint needed for kitchen walls with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/corridor-stairwell-painting",
    title: "Paint Calculator Template: Corridor & Stairwell",
    description:
      "Calculate paint for corridors and stairwells with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/2-bedroom-flat-full-painting",
    title: "Paint Calculator Template: 2-Bedroom Flat",
    description:
      "Calculate paint for a complete 2-bedroom flat with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/office-space-painting",
    title: "Paint Calculator Template: Office Space",
    description:
      "Calculate paint needed for office space with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/exterior-duplex-painting",
    title: "Paint Calculator Template: Exterior Duplex",
    description:
      "Calculate paint for exterior duplex walls with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/shop-retail-front-painting",
    title: "Paint Calculator Template: Shop / Retail Front",
    description:
      "Calculate paint for shop and retail fronts with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/standard-floor-tiling",
    title: "Tile Calculator Template: Standard Floor Tiling",
    description:
      "Calculate tiles, adhesive, and grout for a standard floor with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/bathroom-wall-tiling",
    title: "Tile Calculator Template: Bathroom Wall Tiles",
    description:
      "Calculate tiles for bathroom walls with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/large-hall-floor-tiling",
    title: "Tile Calculator Template: Large Hall Floor",
    description:
      "Calculate tiles for a large hall floor with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/kitchen-backsplash-tiling",
    title: "Tile Calculator Template: Kitchen Backsplash",
    description:
      "Calculate tiles for a kitchen backsplash with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/balcony-floor-tiling",
    title: "Tile Calculator Template: Balcony Floor Tiling",
    description:
      "Calculate tiles for balcony floors with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/kitchen-floor-tiling",
    title: "Tile Calculator Template: Kitchen Floor Tiles",
    description:
      "Calculate tiles for kitchen floors with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/guest-toilet-wall-tiling",
    title: "Tile Calculator Template: Guest Toilet Wall Tiles",
    description:
      "Calculate tiles for guest toilet walls with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/staircase-tiling",
    title: "Tile Calculator Template: Staircase Tiling",
    description: "Calculate tiles for staircases with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/terrazzo-porcelain-floor-tiling",
    title: "Tile Calculator Template: Large Format Porcelain Floor",
    description:
      "Calculate tiles for large format porcelain floors with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/wall-feature-strip-tiling",
    title: "Tile Calculator Template: Wall Feature Strip",
    description:
      "Calculate tiles for decorative wall feature strips with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/standard-room-screeding",
    title: "Screeding Template: Standard Room | FRELUX",
    description:
      "A pre-filled screeding calculator for a standard room: wall and ceiling areas, coat thickness and mix, giving cement, sand and cost at your rates.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/single-wall-screeding",
    title: "Screeding Template: Single Wall | FRELUX",
    description:
      "A pre-filled screeding calculator for one wall: measured length and height, coat thickness and mix, giving cement bags, sand and the cost at your rates.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/living-room-ceiling-screeding",
    title: "Screeding Template: Living Room and Ceiling | FRELUX",
    description:
      "Pre-filled screeding template for a living room plus its ceiling: measured areas, coat thickness and mix, giving cement, sand and cost.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/corridor-walls-screeding",
    title: "Screeding Template: Corridor Walls | FRELUX",
    description:
      "Pre-filled screeding template for corridor walls: the measured run, coat thickness and mix, giving cement bags, sand and cost at your rates.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/dining-room-screeding",
    title: "Screeding Template: Dining Room | FRELUX",
    description:
      "Pre-filled screeding calculator for a dining room: wall and ceiling areas, coat thickness and mix, giving cement, sand and cost at your rates.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/office-screeding",
    title: "Screeding Template: Office Walls | FRELUX",
    description:
      "Pre-filled screeding calculator for office walls: the measured runs, coat thickness and mix, giving cement bags, sand and cost at your rates.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/corridor-screeding",
    title: "Screeding Template: Corridor and Ceiling | FRELUX",
    description:
      "Pre-filled screeding calculator for a corridor and its ceiling: measured areas, coat thickness and mix, giving cement, sand and cost.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/single-feature-wall-screeding",
    title: "Screeding Template: Single Feature Wall | FRELUX",
    description:
      "Pre-filled screeding template for one feature wall: area, coat thickness and mix, giving cement, sand and the cost at the rate you enter.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/shop-front-screeding",
    title: "Screeding Template: Shop Front | FRELUX",
    description:
      "Pre-filled screeding calculator for a shop front: frontage area, coat thickness and mix, giving cement bags, sand and the cost at your rates.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/standard-bedroom-pop-ceiling",
    title: "POP Ceiling Calculator Template: Standard Bedroom",
    description:
      "Calculate POP ceiling materials for a standard bedroom with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/large-living-room-pop-ceiling",
    title: "POP Ceiling Calculator Template: Large Living Room",
    description:
      "Calculate POP ceiling materials for a large living room with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/small-office-pop-ceiling",
    title: "POP Ceiling Calculator Template: Small Office",
    description:
      "Calculate POP ceiling materials for a small office with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/hall-cornice-pop-ceiling",
    title: "POP Ceiling Calculator Template: Hall Ceiling with Cornice",
    description:
      "Calculate POP ceiling materials for a large hall with cornice with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/dining-room-pop-ceiling",
    title: "POP Ceiling Calculator Template: Dining Room",
    description:
      "Calculate POP ceiling materials for a dining room with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/kitchen-pop-ceiling",
    title: "POP Ceiling Calculator Template: Kitchen",
    description:
      "Calculate POP ceiling materials for a kitchen with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/corridor-pop-ceiling",
    title: "POP Ceiling Calculator Template: Corridor",
    description:
      "Calculate POP ceiling materials for a corridor with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/master-bedroom-pop-ceiling",
    title: "POP Ceiling Calculator Template: Master Bedroom",
    description:
      "Calculate POP ceiling materials for a master bedroom with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/templates/conference-room-pop-ceiling",
    title: "POP Ceiling Calculator Template: Conference Room",
    description:
      "Calculate POP ceiling materials for a large conference room with this FRELUX template.",
    priority: "0.5",
    changefreq: "monthly",
  },

  // ── Construction calculators & estimators (missing from original) ──
  {
    path: "/steel-framing-calculator",
    title: "Steel Framing Calculator: Metal Studs, Track and Weight | FRELUX",
    description:
      "Free light gauge steel framing calculator. Count metal studs, track, headers, bridging, joists, rafters, screws and anchors from your walls, with cut lengths, steel weight and stock lengths.",
    priority: "0.8",
    changefreq: "monthly",
  },
  {
    path: "/tv-console-calculator",
    title: "TV Console & Media Unit Calculator | FRELUX",
    description:
      "Choose from 10 TV-console concepts, adjust dimensions, and review a preliminary board-area estimate. AI image parsing is optional and Pro-gated.",
    priority: "0.7",
    changefreq: "monthly",
  },
  {
    path: "/tall-building-structure",
    title: "Skyscraper Structure and Foundation Calculator | FRELUX",
    description:
      "Screen a high rise: lateral system by height, ASCE 7-22 wind base shear and drift, seismic base shear, raft and pile foundation sizing, quantities and programme. Deterministic arithmetic, not a structural design.",
    priority: "0.8",
    changefreq: "monthly",
  },
  {
    path: "/mathematical-plan-elevation",
    title: "Mathematical Building Elevation Calculator | FRELUX",
    description:
      "Create an indicative building elevation and preliminary quantity schedule from dimensions you enter. Includes roof-pitch geometry; it does not interpret uploaded plans or verify structural design or code compliance.",
    priority: "0.7",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: "FRELUX Mathematical Plan Elevation",
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        description:
          "Create an indicative elevation and quantity schedule from manually entered dimensions. No plan-image interpretation or code-compliance review.",
        featureList: [
          "Dimension-based roof pitch geometry",
          "Animated elevation illustration",
          "Preliminary quantity schedule",
          "Optional user-entered supplier rates",
        ],
      },
    ],
  },
  {
    path: "/floor-plan-ocr",
    title: "Floor Plan OCR: Photo to Editable Plan, Free | FRELUX",
    description:
      "Turn a photo of a floor plan into an editable plan in seconds. Reads room names and sizes in mm, m or feet, in 11 languages. Free, private, in your browser.",
    priority: "0.8",
    changefreq: "monthly",
    keywords:
      "floor plan OCR, floor plan OCR scanner, photo to floor plan converter online, convert sketch to floor plan free, blueprint to 3D floor plan converter, blueprint text and dimension recognition, extract dimensions from floor plan image, floor plan from photo, read floor plan image, image to floor plan converter, plan photo to editable plan, building plan reader, OCR construction drawings, floor plan to estimate, free floor plan converter",
    content:
      "<h1>Read a floor plan from a photo</h1>" +
      "<p>Photograph a printed or hand-drawn plan. The reader pulls every room name and size off it, in your units, and opens them as an editable plan you can measure and price. Free, with no sign-up, and the text recognition runs in your browser, so the drawing is not uploaded to a FRELUX server.</p>" +
      "<h2>What it reads off a drawing</h2>" +
      "<ul><li>Millimetres as plans write them (3600), metres with a decimal point or comma (3.6 m, 3,6), centimetres (360 cm)</li><li>Feet and inches (12'6\"), and bare feet on an imperial drawing</li><li>A size written twice in two units, read as one room</li><li>Room areas in m², square feet and jō, drawn square and flagged to reshape</li><li>Door, window and entrance marks (D, D1, W2, DW) with the size beside them; imperial opening sizes read as inches</li><li>Room words in English, Spanish, French, German, Dutch, Portuguese, Italian, Arabic, Chinese and Japanese</li></ul>" +
      "<h2>From a photo to a priced building</h2>" +
      "<ol><li><strong>Photograph the plan.</strong> Take a straight, evenly lit photo or scan of the drawing, square to the camera, with the room names and dimension text legible.</li><li><strong>Read the drawing.</strong> Choose the drawing's units and language, then read it. Every room comes back with its size, the confidence behind it and how any figure without a unit was read.</li><li><strong>Check and open it in Plan Studio.</strong> Review what was read and what could not be paired, then open the rooms on the Plan Studio board, where every side snaps to the drafting grid.</li><li><strong>Price the same building.</strong> The board hands the plan to the estimators, which measure the walls, roof, finishes and services from the rooms on it, at your market's rates.</li></ol>" +
      "<h2>What it will not do</h2>" +
      "<p>It does not guess a room's size, name a room it cannot read, or replace the drawing: a name with no size is listed, a size with no name becomes an unnamed space, and the board is laid out room by room for measuring, so check it against the original plan.</p>" +
      "<h2>Where it fits</h2>" +
      '<p>Open the result in <a href="/plan-studio/">Plan Studio</a>, or start from the <a href="/design-plans/">published plan library</a> and the <a href="/building-types/">building type schedules</a>. A plan read from a photograph is measured by the same engines, in the same market, as one drawn by hand.</p>' +
      "<h2>Questions</h2>" +
      "<h3>Can I get a floor plan from a photograph of a drawing?</h3><p>Yes. Photograph or scan a printed or hand-drawn plan, and the reader returns the rooms it can see with their sizes, then opens them on the Plan Studio board so you can finish the drawing, check the doors and windows, and price the building.</p>" +
      "<h3>Which dimensions can it read?</h3><p>Millimetres as plans write them (3600), metres (3.6 m or 3,6 m), centimetres (360 cm), feet and inches (12'6\"), bare feet on an imperial drawing, and floor areas in m², square feet or Japanese jō (帖, 畳). A number with no unit is read as millimetres on a metric drawing and feet on an imperial one, and the review screen says which reading it used for each room.</p>" +
      "<h3>Which languages can it read on a drawing?</h3><p>English, Spanish, French, German, Dutch, Portuguese, Italian, Arabic, Simplified and Traditional Chinese, and Japanese, each read together with English. The language follows your market and can be changed before reading; the first read in a language downloads its text model once.</p>" +
      "<h3>Does it invent rooms or sizes it cannot read?</h3><p>No. A label with no dimension near it is listed as named but not sized, and a dimension with no label becomes an unnamed space rather than a guessed room. A room the drawing sizes only by area is drawn square and flagged for you to reshape. Nothing is averaged, filled in or copied from a template.</p>" +
      "<h3>Are doors and windows read from the drawing?</h3><p>Yes, when the drawing marks them: D, D1, W2, DW, door, window and entrance marks, with the size beside the code when the drawing states one. A mark with no size takes the market standard and the review screen names it, and a room with no marks starts with none rather than a guessed door.</p>" +
      "<h3>Can I upload a PDF or an iPhone HEIC photo?</h3><p>Not directly. The reader opens PNG, JPG, WebP and BMP images up to 20 MB. Export the plan page of a PDF as an image, or save the HEIC photo as JPG or take a screenshot of it, and read that.</p>" +
      "<h3>What happens after the rooms are read?</h3><p>The rooms become a plan in the Plan Studio, where every side is on the drafting grid. From there the plan feeds the estimators, so the wall, roof, plastering, tiling, painting, electrical and plumbing quantities are measured from the rooms you can see on the board.</p>" +
      "<h3>Is my drawing uploaded anywhere?</h3><p>No. The text recognition runs in your browser, and the image is not sent to a FRELUX server. Only the language model is downloaded to your browser. Only the plan you accept is saved, and only where you choose to save it.</p>",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Floor Plan OCR",
        url: "https://freluxtools.com/floor-plan-ocr/",
        description:
          "Turn a photo of a floor plan into an editable plan in seconds. Reads room names and sizes in mm, m or feet, in 11 languages. Free, private, in your browser.",
        applicationCategory: "DesignApplication",
        operatingSystem: "Web",
        isAccessibleForFree: true,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        featureList: [
          "Reads room names and dimensions from a photo or scan of a floor plan",
          "Millimetres, metres, centimetres, feet and inches, decimal comma",
          "Room areas in m², square feet and jō",
          "Door and window marks with stated sizes",
          "11 drawing languages read with English",
          "Runs in the browser, no upload to a server",
          "Opens the result in an editable plan editor",
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "Can I get a floor plan from a photograph of a drawing?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. Photograph or scan a printed or hand-drawn plan, and the reader returns the rooms it can see with their sizes, then opens them on the Plan Studio board so you can finish the drawing, check the doors and windows, and price the building.",
            },
          },
          {
            "@type": "Question",
            name: "Which dimensions can it read?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Millimetres as plans write them (3600), metres (3.6 m or 3,6 m), centimetres (360 cm), feet and inches (12'6\"), bare feet on an imperial drawing, and floor areas in m², square feet or Japanese jō (帖, 畳). A number with no unit is read as millimetres on a metric drawing and feet on an imperial one, and the review screen says which reading it used for each room.",
            },
          },
          {
            "@type": "Question",
            name: "Which languages can it read on a drawing?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "English, Spanish, French, German, Dutch, Portuguese, Italian, Arabic, Simplified and Traditional Chinese, and Japanese, each read together with English. The language follows your market and can be changed before reading; the first read in a language downloads its text model once.",
            },
          },
          {
            "@type": "Question",
            name: "Does it invent rooms or sizes it cannot read?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "No. A label with no dimension near it is listed as named but not sized, and a dimension with no label becomes an unnamed space rather than a guessed room. A room the drawing sizes only by area is drawn square and flagged for you to reshape. Nothing is averaged, filled in or copied from a template.",
            },
          },
          {
            "@type": "Question",
            name: "Are doors and windows read from the drawing?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes, when the drawing marks them: D, D1, W2, DW, door, window and entrance marks, with the size beside the code when the drawing states one. A mark with no size takes the market standard and the review screen names it, and a room with no marks starts with none rather than a guessed door.",
            },
          },
          {
            "@type": "Question",
            name: "Can I upload a PDF or an iPhone HEIC photo?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Not directly. The reader opens PNG, JPG, WebP and BMP images up to 20 MB. Export the plan page of a PDF as an image, or save the HEIC photo as JPG or take a screenshot of it, and read that.",
            },
          },
          {
            "@type": "Question",
            name: "What happens after the rooms are read?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "The rooms become a plan in the Plan Studio, where every side is on the drafting grid. From there the plan feeds the estimators, so the wall, roof, plastering, tiling, painting, electrical and plumbing quantities are measured from the rooms you can see on the board.",
            },
          },
          {
            "@type": "Question",
            name: "Is my drawing uploaded anywhere?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "No. The text recognition runs in your browser, and the image is not sent to a FRELUX server. Only the language model is downloaded to your browser. Only the plan you accept is saved, and only where you choose to save it.",
            },
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: "https://freluxtools.com/",
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Design plans",
            item: "https://freluxtools.com/design-plans/",
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Floor plan OCR",
            item: "https://freluxtools.com/floor-plan-ocr/",
          },
        ],
      },
    ],
  },
  {
    // Copy mirrors src/content/plan-studio.ts; plan-studio-seo-parity.test.ts
    // holds the two together.
    path: "/plan-studio",
    title: "Plan Studio: Free 2D & 3D Floor Plan Editor | FRELUX",
    description:
      "Draw 2D & 3D floor plans free online. Add rooms, curved walls, doors, windows, furniture & roofs, check plot setbacks, export PDF & price live. Try now.",
    priority: "0.9",
    changefreq: "monthly",
    keywords:
      "free online floor plan maker, 2D and 3D floor plan creator, draw floor plan online free, blueprint to 3D floor plan, interactive floor plan creator, free floor plan maker, draw floor plan online, 2D floor plan editor, 3D house plan viewer, architectural floor plan creator, house plan designer free, building plan drawing software, floor plan with dimensions, floor plan cost calculator, floor plan to BOQ, plot setback checker, curved wall floor plan editor, multi-storey duplex floor plan maker, room schedule generator, door and window schedule, floor plan PDF export, printable architectural drawing sheet, floor plan OCR photo to drawing, floor plan furniture layout, roof plan gable hip flat, masonry block count from floor plan, metric and imperial floor plan, mobile touch floor plan app, angled room floor plan, 45 degree room layout, one-click curved wall tool, bay and bow window floor plan, plan studio",
    content:
      '<h1>Plan Studio: draw a building plan and measure it as you draw</h1><p>A free 2D drafting board and 3D viewer for building plans. Start from a published plan, a photo of a drawing or a blank board, draw rooms on a 50 mm grid, add floors, reshape curved or bent walls, place doors and windows on the walls, lay out furniture, preview roofs in 3D, check the building against your plot and setbacks, and export PDF or PNG drawing sheets. The floor area, wall area and block count are measured as you draw, and the cost is shown where your market has reference prices.</p><h2>How it works</h2><ol><li><strong>Start a plan.</strong> Open a published plan, read one from a photo, or start with a blank board and add rooms.</li><li><strong>Draw and place openings.</strong> Size and move each room, draw the other floors, and hang doors and windows on the walls.</li><li><strong>Check the plot.</strong> Choose your plot and setbacks. A building that runs past a setback is flagged and cannot be handed on.</li><li><strong>Measure and price.</strong> Read the live quantities, then use the plan in the calculators so every trade measures the same rooms.</li></ol><h2>Tutorial: using Plan Studio step by step</h2><ol><li><strong>Welcome to Plan Studio.</strong> This tour walks through drawing a plan from an empty board to a measured, priced building in about two minutes. You can keep working while it is open: every step points at the real control.</li><li><strong>Start a plan.</strong> Begin from a published plan, read one from a photo of a drawing, or press New blank preset for an empty board. Starting from a published plan is the fastest way to learn the board.</li><li><strong>Add rooms and spaces.</strong> Press Add room for a new room, Add staircase for a flight, or one of the outdoor buttons for a sit-out, balcony or other space outside the walls. Each new room is selected so you can size it straight away.</li><li><strong>Select, move and resize on the board.</strong> Click a room to select it, then drag it to move. A selected room has eight grips: drag a corner or an edge to resize, and the opposite edge stays put. Double-click a wall or opening to edit it (or a room interior for its turn grip). Triple-click a room (or press M) to anchor-hold and move it, or set its angle in the room panel. Zoom with the buttons or Ctrl + wheel (a trackpad pinch works too) and, once zoomed, drag the empty grid to pan.</li><li><strong>Choose a room by name.</strong> The chips above the board list every room on this floor. Click one to select a room that is hard to reach with the mouse, such as a store tucked behind a corridor.</li><li><strong>Type exact sizes.</strong> The Selected room panel holds the name, the use, the drawn size and the rotation. Type a width or depth and the board redraws when you leave the field; the room keeps its place.</li><li><strong>Place doors and windows.</strong> With a room selected, open Doors and windows, choose the type and the wall, and place it. Use the middle-of-wall buttons for a centred opening, or drag the opening along its wall on the board; the magnet holds the corners and the middle. Choose a placed opening to set its style: a single, double, sliding, pocket or bifold door or an archway, and a casement, sliding, fixed or louvre window with its panes.</li><li><strong>Draw and edit walls.</strong> In Walls, press Draw wall, then press and drag on the board. Walls run square to the grid; hold Shift to free the angle. A wall between two rooms can be chosen and slid, or removed to join the rooms into one.</li><li><strong>Try the furniture.</strong> Choose a room, then pick a piece under Furniture: it is placed in that room at a standard size for your market. Drag it on the board, or use the arrows to move it, R to turn it and Delete to remove it. Furniture checks warn when a piece leaves its room, overlaps another or blocks a door. Furniture is never priced and never changes a measure.</li><li><strong>Add floors.</strong> The floor tabs above the board are the storeys. Add floor starts a new storey as a copy of the one below, so a duplex is edited floor by floor. Each tab shows how many rooms it holds.</li><li><strong>Give the board more room.</strong> Choose a compact, standard or tall board while you draw a large footprint, or press Full screen to give the whole screen to the drawing. Exit full screen gives it back.</li><li><strong>Undo, redo and the magnet.</strong> Every change can be undone: Ctrl + Z to undo, Ctrl + Shift + Z or Ctrl + Y to redo, or the buttons on the board. The magnet button switches snapping to neighbouring edges and centres on and off.</li><li><strong>Fit the plan to the plot.</strong> In Plot and walls, choose a common plot size or enter your own, set the front, side and rear setbacks, and pick the external and internal wall thicknesses. The site plan shows the buildable area and flags a building that runs past a setback.</li><li><strong>Read the live quantities and checks.</strong> Live cost measures floor area, wall area, openings and block count from the drawing as it changes, and prices them where your market has reference prices. Checks lists what would stop the plan being built or measured: rooms too small or overlapping, openings that do not fit their wall, a floor with no staircase up, or a building past a setback.</li><li><strong>See it in 3D.</strong> Show 3D shell draws the rooms, walls and openings as a solid at your market\'s wall thicknesses. Drag to turn it. It is a second view of the same drawing, so nothing you do there changes the plan.</li><li><strong>Save, export and price every trade.</strong> Save keeps the plan in this browser, Export JSON downloads it, and Export PNG or Export PDF prints a drawing sheet. Use in the calculators makes this plan the shared building, so blockwork, roofing, plastering, tiling, painting, electrical and plumbing all measure the same rooms.</li><li><strong>Keyboard shortcuts.</strong> Click a room on the board, then: arrows move it one grid step (Shift + arrows, ten), Alt + arrows resize it, [ and ] turn it a degree (Shift for 15°), Ctrl + D copies it, Delete removes it and Escape lets it go. A chosen piece of furniture moves with the arrows, turns with R and goes with Delete. On a Mac use ⌘ for Ctrl.</li></ol><h3>On a phone or tablet</h3><ul><li>Tap: Select a room, opening, wall or piece of furniture</li><li>Tap a room chip: Select a room by name, however small it is</li><li>One-finger drag: Move a room or a piece of furniture, or drag a grip to resize a room; a magnified view in the corner shows where it lands</li><li>Double-tap a chosen room: Bring out the turning grip, then drag it to turn the room</li><li>Two-finger pinch: Zoom the board without moving anything</li><li>Turn the phone: Board takes the full height in landscape</li><li>Landscape / Full screen: The same, without turning the phone</li></ul><p><strong>When to switch to a computer.</strong> A phone is fine for sketching, checking and small changes. For a full set of rooms or precise wall work, open the same page on a computer: Save or Export JSON here, then Import JSON there.</p><h2>About This Tool &amp; Methodology</h2><h3>What it covers</h3><p>Plan Studio is a free browser-based 2D drafting board, realistic 3D building viewer and movable 2D elevation studio for residential and light building plans. Start from a blank board, a published building plan, a photograph read with OCR, or a saved JSON file. Your active drawing automatically saves in your browser as you work so a refresh or exit will not lose progress. Draw rooms, staircases and outdoor spaces across multiple floors; reshape straight, shifted, bent or curved walls; place and edit six door styles and fourteen window styles, bay and bow windows included (including promoting counted living room openings directly onto walls); lay out furniture with clearance checks; inspect a textured 3D building model with lighting presets, roof styles and PNG export; pan and zoom all four realistic 2D elevations; check the footprint against your plot and setbacks; and measure areas, block counts and live costs as you draw.</p><h3>Inputs and results</h3><p><strong>Inputs:</strong> Starting source (blank board, published plan, OCR drawing photo, saved preset or JSON file), room names, uses, sizes and angles, floor count, wall thicknesses and shapes (straight, shift, bend or curve), door and window types, styles, widths, heights and positions, roof style and pitch, optional furniture items, plot width/depth and front/side/rear setbacks, and your selected market.</p><p><strong>Result:</strong> Measured gross floor area, external and partition wall runs, opening and room schedules, estimated masonry block count, live Build-to-Roof cost (where your market has reference prices), buildability and setback checks, a realistic rotatable 3D building preview with PNG export, movable 2D cardinal elevations with SVG export, automatic browser draft recovery, printable A4/A3/Letter PNG and PDF drawing sheets at 200 DPI with standard architectural scales, downloadable JSON project files, and direct handoff to all FRELUX trade calculators.</p><h3>How the drawing is measured, checked and priced</h3><p>Every room, wall and opening snaps to a 50 mm metric grid (1 inch in imperial markets) so drawn sizes map to buildable dimensions. Floor area sums the drawn rooms on each storey, and multi-storey totals add every floor together. A new drawing starts with the selected market\'s usual walls and roof: for example a 203 mm block or stud wall and an asphalt-shingle gable in the United States, a 275 mm brick-and-block cavity wall and a tiled gable in the United Kingdom, and a 225 mm block wall with a longspan hip roof in Nigeria (markets without a verified wall profile start at 225 mm external and 150 mm partition). Opening areas are deducted from wall runs to estimate masonry block counts. Geometric checks run after each edit to flag overlapping rooms, rooms narrower than their selected use allows, openings that exceed their wall, upper floors without a staircase, furniture blocking a door or leaving its room, and footprints that cross a plot setback. Where your selected market has a local price book, the drawing feeds the Build-to-Roof engine directly for live pricing in that market\'s currency; elsewhere it reports measured quantities only rather than inventing prices.</p><h3>Formulas, assumptions &amp; local standards</h3><ul><li>Drafting grid snaps to 50 mm in metric markets and 1 inch in imperial markets, with magnet alignment to neighbouring edges and wall centres.</li><li>Default walls and roof follow the selected market (225 mm external and 150 mm partition where no verified local wall profile exists); every thickness, roof style, pitch, eave and covering can be changed, a saved plan keeps its own, and masonry block counts assume hollow/solid blockwork.</li><li>Setback validation is strictly geometric against the front, side and rear distances you enter; it does not replace statutory planning approval.</li><li>Furniture and fixtures use market-aware standard sizes (such as Twin, Full, Queen and King beds in North America) and are never priced or added to material quantities.</li><li>The realistic 3D building view uses procedural surface textures, daylight presets (Morning, Noon, Golden hour, Studio), foundation plinth grounding and the exact drawn plan and roof style (gable, hip, flat with parapet, or none at 10 to 45 degrees pitch) as a read-only preview.</li><li>The 2D elevation views project doors, windows, floor levels, roof silhouettes and heights from the same model as the 3D view across all four cardinal facades (front, rear, right and left), with pan, zoom and SVG export.</li><li>Automatic draft save stores your active drawing inside this browser\'s local storage as you draw and restores it on reload; clearing the board or starting a blank preset clears the draft.</li><li>Exported PNG and PDF drawing sheets render at 200 DPI on A4, A3 or Letter paper using standard architectural scales and local market paper defaults.</li></ul><p><strong>Scope:</strong> Preliminary planning and quantity information only. This tool is not a certified design, code-compliance determination, site inspection, or supplier quotation. Verify dimensions, product data, local requirements, and safety-critical decisions with the relevant qualified professional.</p><h2>Plan Studio: frequently asked questions</h2><h3>What is Plan Studio?</h3><p>Plan Studio is a free drafting board for building plans. Start from a published plan, a photo of a drawing or a blank board, then add, size, move and rename rooms, reshape the outer wall, draw each floor, and place doors and windows on a chosen wall. The floor area, wall runs and schedules are measured from the drawing as it changes.</p><h3>Is Plan Studio free to use without signing up?</h3><p>Yes. Drawing, 3D previewing, setback checking, live quantity measurement, browser saving, JSON import/export, and PNG or PDF drawing sheet export all work free in your browser without creating an account. Signing in is optional and only needed if you want to store presets in your own cloud library across devices.</p><h3>Can I draw more than one floor?</h3><p>Yes. Each floor is its own drawing with its own rooms and openings, and the building total is the sum of the floors. A new floor starts as a copy of the one below, so a duplex or storey building can be edited floor by floor.</p><h3>Can I preview my floor plan in realistic 3D and add a roof?</h3><p>Yes. Open the 3D model view to inspect your drawn plan as a textured 3D building with stucco walls, roof tiles, timber/tile/concrete/paving floors, walnut doors, reflective glass, a grounded foundation plinth and sky horizon. Switch between Render, White model and Lines finishes, choose Morning, Noon, Golden hour or Studio lighting, inspect 3D, Top, Front, Back, Side or Left camera views, toggle Cutaway, add gable, hip, flat parapet or open roofs (10 to 45 degrees pitch), and download a PNG image. Nothing you rotate in 3D alters the 2D drawing.</p><h3>Are the 2D elevations realistic and movable?</h3><p>Yes. Switch to 2D elevations inside the preview panel to inspect all four facades (Front south, Rear north, Right east and Left west) with real doors, windows, glass reflections, frames, sills, roof tile courses, floor datum ticks and dimension strings. Drag to pan, scroll or use plus and minus buttons to zoom, double-click or press 0 to reset, view all four together or focus on one facade, and export crisp SVG files.</p><h3>Does Plan Studio support curved, bent and partition walls?</h3><p>Yes. You can draw new walls square to the grid or hold Shift for free angles, slide or delete shared walls to join two rooms into one, and reshape wall sections with shift (recess or bay), bend (chamfer) or curve geometry. External and internal partition walls can each be edited without losing connected openings.</p><h3>What door and window styles can I place?</h3><p>Plan Studio supports six door styles (single leaf, double, sliding, pocket, bifold and archway) and fourteen window styles (casement, sliding, fixed, louvre, frameless glass, tall floor-to-ceiling frameless glass, awning, hopper, tilt and turn, pivot, sash, clerestory, and bay and bow windows that stand out from the wall) with configurable pane counts. Drag any opening along its wall with magnet snapping to corners or centres.</p><h3>Can I add furniture and check room clearances?</h3><p>Yes. Place standard bedroom, living, kitchen, bathroom and office furniture inside any room at market-aware sizes (including Twin, Full, Queen and King beds in North America). Drag to reposition, press R to rotate 90 degrees and Delete to remove. Checks warn if a piece leaves its room, overlaps another item or blocks a door. Furniture is never priced or counted in material quantities.</p><h3>Does the plan have to fit a plot?</h3><p>You can check it. Choose a common plot size in feet or metres, or enter your own, then set the front, side and rear setbacks your planning authority requires. The site plan shows the buildable area and whether the building fits, and a plan that runs past a setback is refused, so it cannot be priced as if it were buildable.</p><h3>Does the drawing show what the building costs?</h3><p>Where your market has its own price book, yes: the live cost panel prices the drawing with the Build-to-Roof engine as it changes, in your market\'s currency. Everywhere else the panel still measures the floor area, wall area, openings and block count, and says plainly that no local prices are available rather than showing another country\'s prices in your currency.</p><h3>Which units and wall thicknesses does it use?</h3><p>Rooms are drawn in metres on a 50 mm grid, and plot sizes can be chosen in feet or metres with both shown. New drawings start with your market\'s usual wall thickness (for example 203 mm in the United States, 275 mm in the United Kingdom, 225 mm in Nigeria), the common block sizes stay selectable, and the block count follows the thickness you choose. The count assumes a masonry building.</p><h3>Can I turn a photo of a floor plan into an editable drawing?</h3><p>Yes. Use Read a plan photo inside Plan Studio, or open the dedicated Floor plan OCR page and send the result straight into the editor. The reader pulls room names and dimensions from printed or hand-drawn plans in your browser so you can snap, verify and edit every room on the grid.</p><h3>Can I export my plan as PDF, PNG or JSON?</h3><p>Yes. Export PNG and Export PDF generate 200 DPI architectural drawing sheets with a title block, scale bar, north arrow and room totals on A4, A3 or Letter paper (defaulting to Letter in North America and A4 elsewhere) at standard scales. Export JSON saves the complete editable drawing so you can share it or reopen it anytime with Import JSON.</p><h3>Can I add staircases, balconies and outdoor spaces?</h3><p>Yes. Use Add staircase to place flights connecting storeys, and use the outdoor space buttons to add balconies, sit-outs and exterior areas outside the main walls. Checks also warn if an upper floor is missing a staircase connecting it to the level below.</p><h3>Do the plans feed the calculators?</h3><p>Yes. Use in the calculators makes the drafted plan the shared building, so blockwork, roofing, plastering, tiling, painting, electrical and plumbing all measure the same rooms and openings.</p><h3>Does Plan Studio work on a phone or tablet?</h3><p>Yes. On touch screens it adapts with one-finger dragging, a magnified loupe while moving or resizing grips, double-tap rotation, two-finger pinch zoom that never shifts rooms, room chips to pick tiny spaces by name, and Landscape or Full screen modes. For intensive multi-room drafting you can export JSON and continue on a computer.</p><h3>Which languages and markets are supported?</h3><p>Plan Studio supports English alongside 12 translated interface languages (Arabic, German, Spanish, French, Hindi, Indonesian, Japanese, Dutch, Portuguese, Russian, Swahili and Chinese). Paper defaults, bed sizes, units and live price books follow the market you select.</p><h3>How do live Checks catch drawing mistakes?</h3><p>After every change, Checks scans the drawing and marks each finding with an icon and clear label: Error items block handoff (such as overlapping rooms, rooms narrower than their use allows, openings too wide for their wall or buildings crossing a plot setback), while Check warnings highlight items to review before building.</p><h3>Is my drawing saved automatically if I refresh or leave?</h3><p>Yes. Plan Studio automatically saves your active drawing in this browser as you draw and flushes changes when you refresh or close the tab, then restores your work when you return. You can also click Save to keep named plans in your browser library, Export JSON to download a shareable file, or sign in to save presets to your account cloud library. Starting a blank preset or clearing the board removes the autosaved draft, and nothing is ever published publicly unless you publish it.</p><h3>Can I draw angled rooms and curved walls?</h3><p>Yes. Use the one-click Angled room button to place a 45 degree room or set any room to 0, 15, 30, 45, 60 or -45 degrees with the quick angle presets. For arcs, pick the Curved wall tool (or click Curve whole wall on an existing edge) and tune bow depth or tap Flip bow with a live arc preview.</p><h2>Measure and price the plan you draw</h2><ul><li><a href="/floor-plan-ocr/">Floor plan OCR</a>: Read rooms and sizes off a photo of a drawing</li><li><a href="/build-to-roof-estimator/">Build-to-Roof Estimator</a>: Foundation to roof materials and cost</li><li><a href="/mathematical-plan-elevation/">Mathematical Plan Elevation</a>: Heights, roof area and quantities from dimensions</li><li><a href="/design-plans/">Design plans</a>: Published plans with room and opening schedules</li><li><a href="/building-types/">Building types</a>: Room schedules for every building type</li><li><a href="/boq-generator/">BOQ Generator</a>: Structured bill of quantities from your building</li></ul><p><small>Plan Studio measures the rooms you draw and prices them with reference rates where your market has them. It is not an architectural or structural design: have a qualified professional check the plan, the setbacks and the quantities before you build, order or quote.</small></p>',
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Plan Studio",
        url: `${SITE_URL}/plan-studio/`,
        description:
          "Draw 2D & 3D floor plans free online. Add rooms, curved walls, doors, windows, furniture & roofs, check plot setbacks, export PDF & price live. Try now.",
        applicationCategory: "DesignApplication",
        applicationSubCategory: "Floor Plan Drawing and Construction Costing",
        operatingSystem: "Web",
        browserRequirements: "Requires JavaScript and HTML5 Canvas/SVG",
        isAccessibleForFree: true,
        inLanguage: [
          "en",
          "ar",
          "de",
          "es",
          "fr",
          "hi",
          "id",
          "ja",
          "nl",
          "pt",
          "ru",
          "sw",
          "zh",
        ],
        keywords:
          "free online floor plan maker, 2D and 3D floor plan creator, draw floor plan online free, blueprint to 3D floor plan, interactive floor plan creator, free floor plan maker, draw floor plan online, 2D floor plan editor, 3D house plan viewer, architectural floor plan creator, house plan designer free, building plan drawing software, floor plan with dimensions, floor plan cost calculator, floor plan to BOQ, plot setback checker, curved wall floor plan editor, multi-storey duplex floor plan maker, room schedule generator, door and window schedule, floor plan PDF export, printable architectural drawing sheet, floor plan OCR photo to drawing, floor plan furniture layout, roof plan gable hip flat, masonry block count from floor plan, metric and imperial floor plan, mobile touch floor plan app, angled room floor plan, 45 degree room layout, one-click curved wall tool, bay and bow window floor plan, plan studio",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        featureList: [
          "Interactive 2D floor plan drafting board with 50 mm metric and 1 inch imperial grid snapping",
          "Start from a blank board, published building plan, OCR floor plan photo, browser library, account library or JSON import",
          "Multi-storey building editor with floor tabs, copy-from-floor-below and staircase checks",
          "Room, angled room (45° one-click), staircase and outdoor space palettes (balconies, sit-outs and exterior spaces) with exact dimensions and angle presets (0°, 15°, 30°, 45°, 60°, -45°)",
          "Direct curved wall drawing mode with live bow depth and Flip bow controls, one-click Curve whole wall, plus straight, bent, shifted and partition walls with edge-sliding and room joining",
          "Six door styles (single, double, sliding, pocket, bifold, archway) and fourteen window styles (casement, sliding, fixed, louvre, frameless glass, tall frameless glass, awning, hopper, tilt and turn, pivot, sash, clerestory, bay and bow) with configurable panes",
          "Furniture and fixture library (bedroom, living, kitchen, bathroom, office) with overlap and door-blocking checks",
          "Realistic 3D building view with procedural plaster, roof tile, timber, tile, concrete and walnut textures, lighting moods (Morning, Noon, Golden hour, Studio), foundation plinth, cutaway, 6 camera angles and PNG export",
          "Realistic movable 2D elevation views (Front, Rear, Right and Left) with projected doors, windows, roof shading, datum dimensions, pan and zoom controls, and SVG export",
          "Automatic browser draft save and restore as you draw so refreshes or accidental tab exits never lose work, alongside named browser saves, cloud library and JSON export",
          "Plot size and front/side/rear setback checker with scaled site plan preview",
          "Live area, wall run, opening schedule, masonry block count and local Build-to-Roof cost panel",
          "Live geometric and buildability checks highlighting overlapping rooms, minimum sizes, misplaced openings and setback overflows",
          "Printable 200 DPI PNG and PDF architectural drawing sheets (A4, A3, Letter) at standard scales with title block and schedules",
          "Full undo/redo history, magnet snapping, keyboard shortcuts, touch pinch-zoom, magnified loupe, landscape and full-screen modes",
          "Direct handoff to FRELUX trade calculators for blockwork, roofing, plastering, tiling, painting, electrical and plumbing",
          "Available in English plus 12 translated interface languages across global markets",
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Design plans",
            item: `${SITE_URL}/design-plans/`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Plan Studio",
            item: `${SITE_URL}/plan-studio/`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "What is Plan Studio?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Plan Studio is a free drafting board for building plans. Start from a published plan, a photo of a drawing or a blank board, then add, size, move and rename rooms, reshape the outer wall, draw each floor, and place doors and windows on a chosen wall. The floor area, wall runs and schedules are measured from the drawing as it changes.",
            },
          },
          {
            "@type": "Question",
            name: "Is Plan Studio free to use without signing up?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. Drawing, 3D previewing, setback checking, live quantity measurement, browser saving, JSON import/export, and PNG or PDF drawing sheet export all work free in your browser without creating an account. Signing in is optional and only needed if you want to store presets in your own cloud library across devices.",
            },
          },
          {
            "@type": "Question",
            name: "Can I draw more than one floor?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. Each floor is its own drawing with its own rooms and openings, and the building total is the sum of the floors. A new floor starts as a copy of the one below, so a duplex or storey building can be edited floor by floor.",
            },
          },
          {
            "@type": "Question",
            name: "Can I preview my floor plan in realistic 3D and add a roof?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. Open the 3D model view to inspect your drawn plan as a textured 3D building with stucco walls, roof tiles, timber/tile/concrete/paving floors, walnut doors, reflective glass, a grounded foundation plinth and sky horizon. Switch between Render, White model and Lines finishes, choose Morning, Noon, Golden hour or Studio lighting, inspect 3D, Top, Front, Back, Side or Left camera views, toggle Cutaway, add gable, hip, flat parapet or open roofs (10 to 45 degrees pitch), and download a PNG image. Nothing you rotate in 3D alters the 2D drawing.",
            },
          },
          {
            "@type": "Question",
            name: "Are the 2D elevations realistic and movable?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. Switch to 2D elevations inside the preview panel to inspect all four facades (Front south, Rear north, Right east and Left west) with real doors, windows, glass reflections, frames, sills, roof tile courses, floor datum ticks and dimension strings. Drag to pan, scroll or use plus and minus buttons to zoom, double-click or press 0 to reset, view all four together or focus on one facade, and export crisp SVG files.",
            },
          },
          {
            "@type": "Question",
            name: "Does Plan Studio support curved, bent and partition walls?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. You can draw new walls square to the grid or hold Shift for free angles, slide or delete shared walls to join two rooms into one, and reshape wall sections with shift (recess or bay), bend (chamfer) or curve geometry. External and internal partition walls can each be edited without losing connected openings.",
            },
          },
          {
            "@type": "Question",
            name: "What door and window styles can I place?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Plan Studio supports six door styles (single leaf, double, sliding, pocket, bifold and archway) and fourteen window styles (casement, sliding, fixed, louvre, frameless glass, tall floor-to-ceiling frameless glass, awning, hopper, tilt and turn, pivot, sash, clerestory, and bay and bow windows that stand out from the wall) with configurable pane counts. Drag any opening along its wall with magnet snapping to corners or centres.",
            },
          },
          {
            "@type": "Question",
            name: "Can I add furniture and check room clearances?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. Place standard bedroom, living, kitchen, bathroom and office furniture inside any room at market-aware sizes (including Twin, Full, Queen and King beds in North America). Drag to reposition, press R to rotate 90 degrees and Delete to remove. Checks warn if a piece leaves its room, overlaps another item or blocks a door. Furniture is never priced or counted in material quantities.",
            },
          },
          {
            "@type": "Question",
            name: "Does the plan have to fit a plot?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "You can check it. Choose a common plot size in feet or metres, or enter your own, then set the front, side and rear setbacks your planning authority requires. The site plan shows the buildable area and whether the building fits, and a plan that runs past a setback is refused, so it cannot be priced as if it were buildable.",
            },
          },
          {
            "@type": "Question",
            name: "Does the drawing show what the building costs?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Where your market has its own price book, yes: the live cost panel prices the drawing with the Build-to-Roof engine as it changes, in your market's currency. Everywhere else the panel still measures the floor area, wall area, openings and block count, and says plainly that no local prices are available rather than showing another country's prices in your currency.",
            },
          },
          {
            "@type": "Question",
            name: "Which units and wall thicknesses does it use?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Rooms are drawn in metres on a 50 mm grid, and plot sizes can be chosen in feet or metres with both shown. New drawings start with your market's usual wall thickness (for example 203 mm in the United States, 275 mm in the United Kingdom, 225 mm in Nigeria), the common block sizes stay selectable, and the block count follows the thickness you choose. The count assumes a masonry building.",
            },
          },
          {
            "@type": "Question",
            name: "Can I turn a photo of a floor plan into an editable drawing?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. Use Read a plan photo inside Plan Studio, or open the dedicated Floor plan OCR page and send the result straight into the editor. The reader pulls room names and dimensions from printed or hand-drawn plans in your browser so you can snap, verify and edit every room on the grid.",
            },
          },
          {
            "@type": "Question",
            name: "Can I export my plan as PDF, PNG or JSON?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. Export PNG and Export PDF generate 200 DPI architectural drawing sheets with a title block, scale bar, north arrow and room totals on A4, A3 or Letter paper (defaulting to Letter in North America and A4 elsewhere) at standard scales. Export JSON saves the complete editable drawing so you can share it or reopen it anytime with Import JSON.",
            },
          },
          {
            "@type": "Question",
            name: "Can I add staircases, balconies and outdoor spaces?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. Use Add staircase to place flights connecting storeys, and use the outdoor space buttons to add balconies, sit-outs and exterior areas outside the main walls. Checks also warn if an upper floor is missing a staircase connecting it to the level below.",
            },
          },
          {
            "@type": "Question",
            name: "Do the plans feed the calculators?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. Use in the calculators makes the drafted plan the shared building, so blockwork, roofing, plastering, tiling, painting, electrical and plumbing all measure the same rooms and openings.",
            },
          },
          {
            "@type": "Question",
            name: "Does Plan Studio work on a phone or tablet?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. On touch screens it adapts with one-finger dragging, a magnified loupe while moving or resizing grips, double-tap rotation, two-finger pinch zoom that never shifts rooms, room chips to pick tiny spaces by name, and Landscape or Full screen modes. For intensive multi-room drafting you can export JSON and continue on a computer.",
            },
          },
          {
            "@type": "Question",
            name: "Which languages and markets are supported?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Plan Studio supports English alongside 12 translated interface languages (Arabic, German, Spanish, French, Hindi, Indonesian, Japanese, Dutch, Portuguese, Russian, Swahili and Chinese). Paper defaults, bed sizes, units and live price books follow the market you select.",
            },
          },
          {
            "@type": "Question",
            name: "How do live Checks catch drawing mistakes?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "After every change, Checks scans the drawing and marks each finding with an icon and clear label: Error items block handoff (such as overlapping rooms, rooms narrower than their use allows, openings too wide for their wall or buildings crossing a plot setback), while Check warnings highlight items to review before building.",
            },
          },
          {
            "@type": "Question",
            name: "Is my drawing saved automatically if I refresh or leave?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. Plan Studio automatically saves your active drawing in this browser as you draw and flushes changes when you refresh or close the tab, then restores your work when you return. You can also click Save to keep named plans in your browser library, Export JSON to download a shareable file, or sign in to save presets to your account cloud library. Starting a blank preset or clearing the board removes the autosaved draft, and nothing is ever published publicly unless you publish it.",
            },
          },
          {
            "@type": "Question",
            name: "Can I draw angled rooms and curved walls?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. Use the one-click Angled room button to place a 45 degree room or set any room to 0, 15, 30, 45, 60 or -45 degrees with the quick angle presets. For arcs, pick the Curved wall tool (or click Curve whole wall on an existing edge) and tune bow depth or tap Flip bow with a live arc preview.",
            },
          },
        ],
      },
    ],
  },
  {
    path: "/build-to-roof-estimator",
    title: "Build-to-Roof Estimator: Foundation to Roof | FRELUX",
    description:
      "Cost a building from foundation to roof: concrete, blocks, timber, roofing sheets and labour, with quantities from your own measurements.",
    priority: "0.9",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Build-to-Roof Estimator",
        url: `${SITE_URL}/construction-tools/`,
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Calculators",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Build-to-Roof Estimator",
            item: `${SITE_URL}/build-to-roof-estimator`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "What does the Build-to-Roof Estimator calculate?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "It estimates materials and costs for a full building project from foundation through roof, including blocks, cement, sand, granite, roofing sheets, structural members, and labour based on practical construction standards.",
            },
          },
          {
            "@type": "Question",
            name: "Can I estimate costs for different building types?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. The estimator supports bungalows, duplexes, and multi-storey buildings with configurable foundation types, wall heights, and roofing materials.",
            },
          },
        ],
      },
    ],
  },
  {
    path: "/image-estimator",
    title: "AI Photo Estimator: Quantities from a Photo | FRELUX",
    description:
      "Upload a photo of the work and get a starting material and cost estimate you can correct, with every assumption shown on the page.",
    priority: "0.8",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX AI Photo Estimator",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Calculators",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "AI Photo Estimator",
            item: `${SITE_URL}/image-estimator`,
          },
        ],
      },
    ],
  },
  {
    path: "/smart-calculator",
    title: "AI Photo & Smart Calculator: Estimate from a Photo | FRELUX",
    description:
      "Describe the job or upload a photo and get a structured material and cost estimate you can edit, using your market's units and prices.",
    priority: "0.8",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Smart Calculator",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Calculators",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Smart Calculator",
            item: `${SITE_URL}/smart-calculator`,
          },
        ],
      },
    ],
  },
  {
    path: "/structural-calculator",
    title: "Structural Calculator: Beams, Columns & Slabs | FRELUX",
    description:
      "Size beams, columns and slabs against ACI 318, Eurocode 2, BS 8110, IS 456 or AS 3600, with concrete, steel and formwork quantities.",
    priority: "0.8",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Structural Calculator",
        url: `${SITE_URL}/construction-tools/`,
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Calculators",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Structural Calculator",
            item: `${SITE_URL}/structural-calculator`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "What does the Structural Calculator compute?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "It calculates beam depths and widths, column cross-sections, slab thickness, and reinforcement quantities based on span, loading, and standard concrete mix practice.",
            },
          },
        ],
      },
    ],
  },
  {
    path: "/foundation-calculator",
    title: "Foundation Calculator: Footings and Materials | FRELUX",
    description:
      "Size pad, strip and raft footings from load and bearing capacity, then get concrete, blinding, rebar and formwork quantities.",
    priority: "0.8",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Foundation Calculator",
        url: `${SITE_URL}/construction-tools/`,
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Calculators",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Foundation Calculator",
            item: `${SITE_URL}/foundation-calculator`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "What foundation types does the calculator support?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "The Foundation Calculator supports strip footings, pad foundations, and raft foundations with typical soil bearing capacities for preliminary sizing and budgeting.",
            },
          },
          {
            "@type": "Question",
            name: "Do I need a soil test before using the foundation calculator?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes. A geotechnical investigation is mandatory for actual foundation design. The calculator uses typical soil bearing capacities for preliminary sizing only.",
            },
          },
        ],
      },
    ],
  },
  {
    path: "/construction-sequence",
    title: "Construction Sequence Planner",
    description:
      "Plan your building project step by step. From site clearance to finishing, get a construction timeline with material and labour requirements for each phase.",
    priority: "0.7",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Construction Sequence Planner",
        applicationCategory: "ProjectManagementApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Calculators",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Construction Sequence",
            item: `${SITE_URL}/construction-sequence`,
          },
        ],
      },
    ],
  },
  {
    path: "/project-timeline",
    title: "Project Timeline Builder",
    description:
      "Create a construction project timeline with phases, milestones, and material schedules. Track progress from foundation to finishing.",
    priority: "0.7",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Project Timeline",
        applicationCategory: "ProjectManagementApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Calculators",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Project Timeline",
            item: `${SITE_URL}/project-timeline`,
          },
        ],
      },
    ],
  },
  {
    path: "/pricing",
    title: PRICING_SEO_TITLE,
    description: PRICING_SEO_DESCRIPTION,
    priority: "0.8",
    changefreq: "monthly",
    structuredData: PRICING_STRUCTURED_DATA,
  },
  {
    path: "/marketplace",
    title: "Construction Marketplace: Buy & Sell Building Materials",
    description:
      "Browse construction materials, tools, and services from suppliers across supported markets. Find paints, tiles, cement, tools, and professional services near you.",
    priority: "0.8",
    changefreq: "daily",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: "FRELUX Construction Marketplace",
        description:
          "Buy and sell construction materials, tools, and services across supported markets.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Marketplace",
            item: `${SITE_URL}/marketplace`,
          },
        ],
      },
    ],
  },
  {
    path: "/marketplace/category/building-materials",
    title: "Building Materials & Masonry Suppliers | FRELUX",
    description:
      "Find blocks, bricks, stone, and foundation masonry supplies from local depots and manufacturers on FRELUX Marketplace.",
    priority: "0.8",
    changefreq: "daily",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Building Materials & Masonry Suppliers",
        description:
          "Browse verified building material suppliers, compare quoted unit prices, delivery terms and locations, and contact sellers directly from each listing.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Marketplace",
            item: `${SITE_URL}/marketplace`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Building Materials",
            item: `${SITE_URL}/marketplace/category/building-materials`,
          },
        ],
      },
    ],
  },
  {
    path: "/marketplace/category/cement-aggregates",
    title: "Cement, Sand & Aggregates Suppliers | FRELUX",
    description:
      "Compare Portland cement, sharp sand, granite and gravel prices from listed depots, with pack sizes, haulage options, markets and listing dates.",
    priority: "0.8",
    changefreq: "daily",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Cement, Sand & Aggregates Suppliers",
        description:
          "Compare cement, sharp sand, granite and aggregate suppliers by unit price, pack size, delivery option and market served, with listing dates shown.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Marketplace",
            item: `${SITE_URL}/marketplace`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Cement & Aggregates",
            item: `${SITE_URL}/marketplace/category/cement-aggregates`,
          },
        ],
      },
    ],
  },
  {
    path: "/marketplace/category/iron-steel",
    title: "Structural Steel & Iron Rods Suppliers | FRELUX",
    description:
      "Compare high-tensile rebar, BRC mesh, structural H-beams and binding wire prices from mills and distributors, with bar sizes and delivery areas.",
    priority: "0.8",
    changefreq: "daily",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Structural Steel & Iron Rods Suppliers",
        description:
          "Compare rebar, steel beams, iron rods and reinforcement mesh suppliers by bar diameter, unit price, market served and last confirmed listing date.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Marketplace",
            item: `${SITE_URL}/marketplace`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Structural Steel",
            item: `${SITE_URL}/marketplace/category/iron-steel`,
          },
        ],
      },
    ],
  },
  {
    path: "/marketplace/category/sand-gravel",
    title: "Sand, Gravel & Aggregates Suppliers | FRELUX",
    description:
      "Quarry-direct tipper trips of sharp sand, plaster sand, granite gravel and hardcore filling. Compare supplier listings and request delivery.",
    priority: "0.8",
    changefreq: "daily",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Sand, Gravel & Aggregates Suppliers",
        description:
          "Direct tipper haulage, sharp sand, granite, and filling supplies.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Marketplace",
            item: `${SITE_URL}/marketplace`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Sand & Gravel",
            item: `${SITE_URL}/marketplace/category/sand-gravel`,
          },
        ],
      },
    ],
  },
  {
    path: "/marketplace/category/painting-materials",
    title: "Paints, Primers & Wall Finish Suppliers | FRELUX",
    description:
      "Browse emulsion, satin, gloss, screeding putty and textured exterior paint suppliers, compare bucket prices and coverage, and contact sellers directly.",
    priority: "0.8",
    changefreq: "daily",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Paints, Primers & Wall Finishes Suppliers",
        description:
          "Direct paint distributor pricing and decorative finishes on FRELUX.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Marketplace",
            item: `${SITE_URL}/marketplace`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Painting Materials",
            item: `${SITE_URL}/marketplace/category/painting-materials`,
          },
        ],
      },
    ],
  },
  {
    path: "/marketplace/category/roofing",
    title: "Roofing Sheets & Gutters Suppliers | FRELUX",
    description:
      "Stone-coated metal tiles, aluminium corrugated sheets, timber trusses and rainwater guttering. Compare roofing suppliers in your city.",
    priority: "0.8",
    changefreq: "daily",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Roofing Sheets & Gutters Suppliers",
        description:
          "Roofing sheets, aluminium gutters and trusses from listed suppliers.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Marketplace",
            item: `${SITE_URL}/marketplace`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Roofing",
            item: `${SITE_URL}/marketplace/category/roofing`,
          },
        ],
      },
    ],
  },
  {
    path: "/marketplace/category/flooring",
    title: "Tiles, Marble & Flooring Suppliers | FRELUX",
    description:
      "Compare porcelain floor tiles, ceramic wall tiles, granite slabs, adhesives and epoxy grouts by size, unit price, coverage and delivery market.",
    priority: "0.8",
    changefreq: "daily",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Tiles, Marble & Flooring Suppliers",
        description:
          "Compare porcelain tiles, marble slabs, grout and tile adhesives from listed distributors by size, coverage, unit price and market served.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Marketplace",
            item: `${SITE_URL}/marketplace`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Tiles & Flooring",
            item: `${SITE_URL}/marketplace/category/flooring`,
          },
        ],
      },
    ],
  },
  {
    path: "/marketplace/category/pop-ceiling",
    title: "POP & Suspended Ceilings Suppliers | FRELUX",
    description:
      "Plaster of Paris (POP) cement, gypsum plasterboards, suspended metal grid tees and cornices. Compare ceiling suppliers near your site.",
    priority: "0.8",
    changefreq: "daily",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "POP & Suspended Ceilings Suppliers",
        description:
          "Compare suppliers of gypsum plasterboard, POP cement, cornices and metal framing accessories by pack size, price, market and listing date.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Marketplace",
            item: `${SITE_URL}/marketplace`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "POP & Ceiling",
            item: `${SITE_URL}/marketplace/category/pop-ceiling`,
          },
        ],
      },
    ],
  },
  {
    path: "/marketplace/category/plumbing",
    title: "Plumbing, Pipes & Sanitary Suppliers | FRELUX",
    description:
      "PPR, PVC, and HDPE pressure pipes, brass fittings, borehole submersible pumps, and bathroom sanitary fixtures.",
    priority: "0.8",
    changefreq: "daily",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Plumbing & Sanitary Ware Suppliers",
        description:
          "Browse plumbing suppliers for pressure pipes, pumps, valves and sanitaryware, compare unit prices and delivery options, and contact vendors directly.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Marketplace",
            item: `${SITE_URL}/marketplace`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Plumbing",
            item: `${SITE_URL}/marketplace/category/plumbing`,
          },
        ],
      },
    ],
  },
  {
    path: "/marketplace/category/electrical",
    title: "Electrical, Cables & Solar Suppliers | FRELUX",
    description:
      "Find copper wiring cables, conduit pipes, breakers, distribution boards, inverters and solar panels from verified suppliers, with unit rates shown.",
    priority: "0.8",
    changefreq: "daily",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Electrical & Solar Suppliers",
        description:
          "Find suppliers of copper cables, breakers, switchgear, solar panels and inverters, compare unit prices and specs, and request quotes directly.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Marketplace",
            item: `${SITE_URL}/marketplace`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Electrical & Solar",
            item: `${SITE_URL}/marketplace/category/electrical`,
          },
        ],
      },
    ],
  },
  {
    path: "/marketplace/category/doors-windows",
    title: "Doors, Windows & Glass Suppliers | FRELUX",
    description:
      "Compare security steel doors, hardwood doors, aluminium casement windows and architectural glazing by size, frame finish, unit price and market.",
    priority: "0.8",
    changefreq: "daily",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Doors, Windows & Glass Suppliers",
        description:
          "Browse security doors, aluminium window frames, glass and glazing suppliers, compare quoted units and delivery areas, and contact vendors directly.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Marketplace",
            item: `${SITE_URL}/marketplace`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Doors & Windows",
            item: `${SITE_URL}/marketplace/category/doors-windows`,
          },
        ],
      },
    ],
  },
  {
    path: "/marketplace/category/tools-kits",
    title: "Construction Tools & Equipment Suppliers | FRELUX",
    description:
      "Concrete mixers, power tools, tile cutters, scaffolding and site safety equipment to buy or hire. Compare tool and equipment suppliers.",
    priority: "0.8",
    changefreq: "daily",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Construction Tools & Equipment Suppliers",
        description:
          "Browse concrete mixers, power tools, scaffolding and site equipment from listed suppliers, compare purchase or hire rates, and contact sellers directly.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Marketplace",
            item: `${SITE_URL}/marketplace`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Tools & Equipment",
            item: `${SITE_URL}/marketplace/category/tools-kits`,
          },
        ],
      },
    ],
  },
  {
    path: "/marketplace/category/services",
    title: "Specialist Construction Services | FRELUX",
    description:
      "Contractors, equipment leasing, site soil testing and construction trade services. Compare providers and request quotes for your project.",
    priority: "0.8",
    changefreq: "daily",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Specialist Construction Services",
        description:
          "Explore construction service providers and site trades by market, compare listed work and unit rates, and send direct quote enquiries to vendors.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Marketplace",
            item: `${SITE_URL}/marketplace`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Construction Services",
            item: `${SITE_URL}/marketplace/category/services`,
          },
        ],
      },
    ],
  },
  {
    path: "/pro-connect",
    title: "Pro Connect: Find Verified Construction Professionals",
    description:
      "Connect with verified painters, tilers, screeders, POP ceiling specialists, and builders across supported markets. Browse profiles, compare services, and hire professionals.",
    priority: "0.8",
    changefreq: "weekly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: "FRELUX Pro Connect Directory",
        description:
          "Find painters, tilers, screeders, ceiling specialists and builders by market and trade, see the work they list, and request a quote directly.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Pro Connect",
            item: `${SITE_URL}/pro-connect`,
          },
        ],
      },
    ],
  },
  // ── About / Contact / Legal ──
  {
    path: "/about",
    title: "About FRELUX: Construction Estimation Tools",
    description:
      "Learn about FRELUX, a construction intelligence and project estimation platform designed for international use, with localized settings and market data available where supported.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/contact",
    title: "Contact FRELUX: Support and Feedback",
    description:
      "Get in touch with the FRELUX team. Send us your questions, feedback, or partnership inquiries.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/privacy-policy",
    title: "Privacy Policy: What FRELUX Stores and Why",
    description:
      "What FRELUX collects, where it is stored, how long it is kept, and how to export or delete your data, including estimates saved without an account.",
    priority: "0.3",
    changefreq: "yearly",
  },
  {
    path: "/terms",
    title: "Terms of Service: Using FRELUX",
    description:
      "The terms that govern use of FRELUX: what the estimates are, what they are not, who owns the data you enter, and how the paid plans and exports work.",
    priority: "0.3",
    changefreq: "yearly",
  },
  {
    path: "/cookie-policy",
    title: "Cookie Policy: Storage FRELUX Uses",
    description:
      "The cookies and local storage FRELUX relies on, what each one holds, which are optional, and how to clear or refuse them without losing saved work.",
    priority: "0.3",
    changefreq: "yearly",
  },
  {
    path: "/disclaimer",
    title: "Disclaimer: Estimates and Reference Data",
    description:
      "Estimates, prices and quantities from FRELUX are for planning guidance only and must be verified by a qualified professional before ordering.",
    priority: "0.3",
    changefreq: "yearly",
  },
  {
    path: "/bim-ifc-import",
    title: "BIM IFC Import",
    description:
      "Import IFC building models and generate material quantities and cost estimates from your BIM data.",
  },
  {
    path: "/boq-generator",
    title: "BOQ Generator: Bill of Quantities Calculator | FRELUX",
    description:
      "Free bill of quantities calculator and automated BOQ generator. Build itemized estimates with preliminaries, VAT, contingency, BESMM4, SMM7, NRM2 & PDF.",
    keywords:
      "BOQ generator, automated BOQ generator, bill of quantities calculator online, itemized construction estimate generator, construction BOQ and cost estimator, BESMM4 BOQ, SMM7 bill of quantities, NRM2 BOQ",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX BOQ Generator",
        url: `${SITE_URL}/boq-generator/`,
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        description:
          "Free bill of quantities calculator and automated BOQ generator. Build itemized estimates with preliminaries, VAT, contingency, BESMM4, SMM7, NRM2 & PDF.",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        featureList: [
          "Itemized Bill of Quantities generation from saved FRELUX estimates",
          "Supports BESMM4, SMM7 and NRM2 measurement formats",
          "Configurable preliminaries, rate build-up, VAT and contingency percentages",
          "Client-ready PDF export with itemized construction cost breakdowns",
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "BOQ Generator",
            item: `${SITE_URL}/boq-generator/`,
          },
        ],
      },
    ],
  },
  {
    path: "/suppliers",
    title: "Construction material suppliers and verified prices",
    description:
      "Find construction material suppliers by city, category and verification level. Compare specifications, prices and delivery coverage, then request quotations.",
  },
  {
    path: "/suppliers/register",
    title: "Register a construction material supply business",
    description:
      "List your material catalogue, delivery coverage and prices for FRELUX buyers. Registration starts unverified and each level states what was checked.",
  },
  {
    path: "/suppliers/compare",
    title: "Compare material suppliers and landed prices",
    description:
      "Compare supplier prices, specifications and delivery charges. Offers with different specifications are shown separately, never ranked as identical.",
  },
  {
    path: "/procurement",
    title: "Material requests and supplier quotations",
    description:
      "Post a material request, collect supplier quotations, compare them line by line, award the best one and track delivery.",
  },
  {
    path: "/boq-studio",
    title: "Bill of Quantities (BOQ) Studio & Export Tool",
    description:
      "Build a structured bill of quantities from your FRELUX calculator results and export it to PDF, Excel or print.",
  },
  {
    path: "/brand-studio",
    title: "FRELUX Brand Studio",
    description:
      "FRELUX brand assets, usage guidance, and design resources for partners and contributors.",
  },
  {
    path: "/carbon-footprint",
    title: "Carbon Footprint Calculator",
    description:
      "Estimate the embodied carbon of your construction materials and compare choices.",
  },
  {
    path: "/cash-flow-timeline",
    title: "Cash Flow Timeline",
    description:
      "Map project payments against construction milestones to see when money is needed.",
  },
  {
    path: "/circular-reuse",
    title: "Circular Reuse Planner",
    description:
      "Plan material reuse across projects to cut cost and construction waste.",
  },
  {
    path: "/construction-tools",
    title: "All Construction Tools and Calculators",
    description:
      "Browse every FRELUX construction calculator, cost estimator, and property intelligence tool in one directory. Free, no sign-up required.",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "All Construction Tools and Calculators",
        url: `${SITE_URL}/construction-tools/`,
        description:
          "Browse every FRELUX construction calculator, cost estimator, and property intelligence tool in one directory. Free, no sign-up required.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Construction Tools",
            item: `${SITE_URL}/construction-tools/`,
          },
        ],
      },
    ],
  },
  {
    path: "/tools/finishes",
    title: "Materials & Finishes Calculators | FRELUX",
    description:
      "Browse FRELUX calculators and estimators for paint, screeding, tiling, flooring, waterproofing, and ceiling finishes.",
    priority: "0.8",
    changefreq: "monthly",
  },
  {
    path: "/tools/structure",
    title: "Building Structure Calculators | FRELUX",
    description:
      "Browse deterministic calculators for building structure, concrete slabs, footings, reinforcement rebar, blockwork, roofing and build-to-roof planning.",
    priority: "0.8",
    changefreq: "monthly",
  },
  {
    path: "/tools/services",
    title: "Building Services Tools: Electrical & Plumbing | FRELUX",
    description:
      "Browse the FRELUX electrical, plumbing, solar, backup power and comfort calculators, with the inputs and outputs each one takes.",
    priority: "0.8",
    changefreq: "monthly",
  },
  {
    path: "/tools/interiors",
    title: "Home Decor Tools and Calculators",
    description:
      "Estimate wallpaper rolls, mural panels, window blinds and interior finishes from measured dimensions and product details.",
    priority: "0.8",
    changefreq: "monthly",
  },
  {
    path: "/tools/components",
    title: "Building Components Tools: Doors and Windows | FRELUX",
    description:
      "Browse FRELUX calculators for doors, windows and configurable building components, with the inputs and outputs each one produces.",
    priority: "0.7",
    changefreq: "monthly",
  },
  {
    path: "/tools/project",
    title: "Project Planning & Cost Calculators | FRELUX",
    description:
      "Browse project and cost tools for budgets, bills of quantities, labour schedules, cash flow timelines, quote checks and material price tracking.",
    priority: "0.8",
    changefreq: "monthly",
  },
  {
    path: "/tools/ai",
    title: "AI Construction Tools: Photo and Vision Estimating | FRELUX",
    description:
      "Browse the FRELUX photo, chat and vision assistants, and see exactly which numbers each one produces before you rely on them.",
    priority: "0.7",
    changefreq: "monthly",
  },
  {
    path: "/tools/pro",
    title: "Pro and Field Tools for Contractors | FRELUX",
    description:
      "Browse FRELUX tools for plans, takeoff, site data and project records, built for quantity surveyors, engineers and site teams.",
    priority: "0.7",
    changefreq: "monthly",
  },
  {
    path: "/contractor-credit",
    title: "Contractor Credit",
    description:
      "Explore credit options for contractors and material financing for your projects.",
  },
  {
    path: "/conversational-estimator",
    title: "Conversational Estimator",
    description:
      "Describe your project in plain language and get a structured material and cost estimate you can refine.",
  },
  {
    path: "/count-vision",
    title: "Count Vision",
    description:
      "Count construction objects such as blocks, bags, and tiles from a photo using AI vision, then feed the numbers into estimates.",
  },
  {
    path: "/credits",
    title: "FRELUX Credits",
    description:
      "Buy AI credits and token packs to power FRELUX AI features. Check balances and purchase history.",
  },
  {
    path: "/data-request",
    title: "Data Subject Request: Export or Delete Data",
    description:
      "Request a copy of your FRELUX account data or ask us to delete it. We verify your identity and respond within statutory timeframes.",
  },
  {
    path: "/defect-diagnosis",
    title: "Defect Diagnosis",
    description:
      "Diagnose common construction defects, understand causes, and get remediation guidance.",
  },
  {
    path: "/developers",
    title: "FRELUX Developer Resources",
    description:
      "FRELUX APIs, integration guides, and developer documentation.",
  },
  {
    path: "/global-markets",
    title: "Construction Markets and Regional Standards",
    description:
      "Browse FRELUX market profiles, including available local standards, electrical and plumbing practices, currencies, and calculator settings. Coverage varies by market and feature.",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Construction Markets and Regional Standards",
        url: `${SITE_URL}/global-markets/`,
        description:
          "Browse FRELUX market profiles, including available local standards, electrical and plumbing practices, currencies, and calculator settings. Coverage varies by market and feature.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Global Markets",
            item: `${SITE_URL}/global-markets/`,
          },
        ],
      },
    ],
  },
  {
    path: "/faq",
    title: "Construction and Material Questions, Answered",
    description:
      "Answers to the questions people ask before buying building materials: paint and tile quantities, screed and POP materials, foundation concrete, retaining wall footings, gutters, conduit and steel beam weight.",
  },
  {
    path: "/icf-wall-estimator",
    title: "ICF Wall Estimator: Blocks, Concrete & Rebar | FRELUX",
    description:
      "Calculate Insulated Concrete Form (ICF) form blocks, core concrete volume, rebar grid, turnbuckle bracing, rough bucking, and continuous R-value scorecard.",
    priority: "0.8",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Construction Tools",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "ICF Wall Estimator",
            item: `${SITE_URL}/icf-wall-estimator`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX ICF Wall Estimator",
        operatingSystem: "Web",
        applicationCategory: "DesignApplication",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
      },
    ],
  },
  {
    path: "/plaster-render-calculator",
    title:
      "Plaster & Render Calculator: Gipsputz, Aussenputz, Tyrolene | FRELUX",
    description:
      "Calculate gypsum plaster to EN 13279, exterior render to EN 15824 and Tyrolene by layer: primer, plaster or topcoat, mesh with 100 mm overlaps, beads and sealer, in local bag and pail sizes.",
    priority: "0.9",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Construction Tools",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Plaster & Render Calculator",
            item: `${SITE_URL}/plaster-render-calculator`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Plaster & Render Calculator",
        operatingSystem: "Web",
        applicationCategory: "DesignApplication",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      },
    ],
  },
  {
    path: "/eifs-wall-estimator",
    title: "EIFS / ETICS Wall Estimator: Insulation, Mesh & Finish | FRELUX",
    description:
      "Calculate Exterior Insulation and Finish Systems (EIFS / ETICS) materials: fluid-applied WRB, rigid continuous insulation boards, reinforcing fiberglass mesh, base coat mortar, synthetic acrylic finish, and R-value compliance.",
    priority: "0.8",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Construction Tools",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "EIFS / ETICS Wall Estimator",
            item: `${SITE_URL}/eifs-wall-estimator`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX EIFS Wall Estimator",
        operatingSystem: "Web",
        applicationCategory: "DesignApplication",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
      },
    ],
  },
  {
    path: "/parapet-fascia-calculator",
    title: "Parapet & Concrete Fascia Calculator | FRELUX",
    description:
      "Enter the parapet run and height to get blocks, concrete, cement, sand, aggregate, reinforcement, formwork and coping, plus the concrete fascia at the slab edge, priced at your rates.",
  },
  {
    path: "/retaining-wall-calculator",
    title: "Retaining Wall Calculator: Material & Cost | FRELUX",
    description:
      "Enter wall length, height and stem thickness to get concrete, blockwork, backfill and reinforcement quantities, priced at your rates.",
  },
  {
    path: "/slab-prop-formwork-calculator",
    title: "Acrow Prop & Formwork Calculator | FRELUX",
    description:
      "Acrow prop and formwork calculator for slabs, beams and columns: prop size for your headroom, prop count, wet concrete load check, deck boards or steel panels, clamps, and buy or rent pricing at your rates.",
    priority: "0.9",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Construction Tools",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Acrow Prop & Formwork Calculator",
            item: `${SITE_URL}/slab-prop-formwork-calculator`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Slab Props and Formwork Calculator",
        operatingSystem: "Web",
        applicationCategory: "BusinessApplication",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "How many props does a suspended slab need?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Props are counted on a grid, at every intersection, including the slab edges. A 6 m by 4 m slab on a 1.2 m grid needs 30 props: six rows by five columns. Dividing the area by the square of the grid gives 17, which under-orders the frame because it counts the spaces between props instead of the props themselves.",
            },
          },
          {
            "@type": "Question",
            name: "How much plywood does slab formwork need?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "The contact area, not the plan area: the soffit is length times width, and the edges add the perimeter times the slab thickness wherever the edge is formed. Cutting waste is added on top and the total is converted into whole 2440 by 1220 mm sheets, because plywood is bought by the sheet.",
            },
          },
          {
            "@type": "Question",
            name: "How long should slab props stay in place?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Until the concrete reaches the strength the designer specified for striking, which is checked from cubes cured beside the slab rather than counted in days. Cold weather slows that strength gain sharply, so a slab poured in winter may need far longer than the same slab poured in heat.",
            },
          },
          {
            "@type": "Question",
            name: "Can formwork plywood be reused?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Yes, typically four to eight pours for a sealed 18 mm sheet that is stripped and cleaned carefully. Reuse lowers the cost per pour but does not reduce the number of sheets you need for the first one, so the calculator shows both the set you need now and the pours each sheet is expected to survive.",
            },
          },
          {
            "@type": "Question",
            name: "Is this a propping design?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "No. It prices the material for a prop layout you choose. Prop spacing, bearer sizes, prop capacity at the extended height and striking time depend on the slab, the building and the pour sequence, and they are temporary works engineering decisions.",
            },
          },
        ],
      },
    ],
  },
  {
    path: "/external-scaffolding-calculator",
    title: "External Scaffolding Estimator: Tube or Bamboo | FRELUX",
    description:
      "Estimate access scaffold for an elevation in steel tube and fitting or lashed bamboo: standards, ledgers, transoms, boards, couplers, poles, lashings, ties and netting.",
    priority: "0.9",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Construction Tools",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "External Scaffolding Estimator",
            item: `${SITE_URL}/external-scaffolding-calculator`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX External Scaffolding Estimator",
        operatingSystem: "Web",
        applicationCategory: "BusinessApplication",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "How many scaffold standards do I need?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Standards are counted two per bay plus one at the end of each row, so a 30 m elevation at 2.4 m bays needs 28 standards. Shorter bays increase the count and stiffen the frame, which is why bay length is an input rather than a fixed rule.",
            },
          },
          {
            "@type": "Question",
            name: "Can bamboo be used instead of steel scaffold?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "On many West African sites it is the standard access method, and it can be sound when the poles are good, every joint is lashed tightly, the frame is braced and the deck is wide enough to stand on. It is not a designed structural system with a published capacity, so it should not carry stacked materials and must be rebuilt rather than patched if a pole cracks.",
            },
          },
          {
            "@type": "Question",
            name: "Why are couplers counted separately from tube?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Because tube alone is a pile of pipes. Couplers clamp ledgers and transoms to the standards, and two are needed at every member end, so a takeoff that lists tube without couplers stops the erector partway up the elevation.",
            },
          },
          {
            "@type": "Question",
            name: "How close should scaffold wall ties be?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Four metres by four metres is the common maximum grid for a standard access scaffold, and closer spacing is needed on tall or exposed elevations and wherever netting or sheeting is fitted. The tie pattern belongs to the scaffold design, not to a rule applied on site.",
            },
          },
          {
            "@type": "Question",
            name: "Is scaffold hired or bought?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Nearly always hired for any job shorter than a few months, charged on the face area for the weeks the scaffold stands. This estimator gives the face area and the material list, and the hire charge itself is a commercial quote that is deliberately not part of the material total.",
            },
          },
        ],
      },
    ],
  },
  {
    path: "/rainwater-gutter-soffit-cost-estimator",
    title: "Soffit, Fascia & Rainwater Gutter Estimator | FRELUX",
    description:
      "Measure the eaves to get soffit boards, fascia, gutter runs, downpipes, brackets and fixings, with cost at the rates you enter.",
  },
  {
    path: "/electrical-conduit-wiring-estimator",
    title: "Conduit & Wiring Estimator: Cable and Conduit | FRELUX",
    description:
      "Count points and runs to get conduit, cable, boxes, switches and accessories for the circuit schedule you enter, priced at your rates.",
  },
  {
    path: "/water-tower-staging-estimator",
    title: "Water Tower Staging Estimator: Stand and Tanks | FRELUX",
    description:
      "Size a water tower stand from tank volume and height, then get the steel, concrete, staging and fixing quantities at your rates.",
  },
  {
    path: "/borehole-water-system-estimator",
    title: "Borehole & Water Supply System Estimator | FRELUX",
    description:
      "Cost a borehole from drilling depth, casing, pump, tank and pipe runs, with every item listed separately at the rates you enter.",
    priority: "0.8",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Construction Tools",
            item: `${SITE_URL}/construction-tools`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Borehole Water System Estimator",
            item: `${SITE_URL}/borehole-water-system-estimator`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "Autonomous Borehole & Water Supply System Estimator",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: "How does the engine calculate pump depth and total dynamic head from drilling yield?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Pump setting depth is calculated below the pumping dynamic water level with adequate submerged submergence. Total dynamic head combines static water lift, the elevated tower height, pipe friction calculated using the Hazen-Williams equation, and fitting losses.",
            },
          },
          {
            "@type": "Question",
            name: "Why is sanitary surface casing grouting necessary and how is its volume estimated?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Surface casing grouting seals the annular space between the drill hole and casing wall to prevent surface runoff and latrine leachate from entering the aquifer. The engine calculates grout volume from drill diameter, casing diameter, and seal depth.",
            },
          },
          {
            "@type": "Question",
            name: "How does the system determine whether iron removal, water softening, or UV disinfection is required?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "The treatment selector checks your laboratory water test inputs against health and aesthetic thresholds. Elevated turbidity triggers sediment filtration, high iron prompts catalytic oxidation media, hardness adds ion exchange softening, and microbial risks trigger ultraviolet disinfection.",
            },
          },
          {
            "@type": "Question",
            name: "Why does the elevated water tower buffer peak demand instead of using direct pumping?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "A borehole pump operates at a steady, energy-efficient duty point to fill elevated storage. The overhead tank then buffers simultaneous domestic peak usage through gravity flow, preventing pump short-cycling, motor overheating, and pressure spikes.",
            },
          },
          {
            "@type": "Question",
            name: "How are solar photovoltaic array wattage and generator sizes calculated for submersible pumps?",
            acceptedAnswer: {
              "@type": "Answer",
              text: "Motor shaft power and electrical demand are calculated from flow rate and head. The engine sizes an AC generator with starting surge headroom to handle inductive inrush current, or calculates a solar photovoltaic DC array based on peak sun hours and inverter derating.",
            },
          },
        ],
      },
    ],
  },
  {
    path: "/global-site-safety-estimator",
    title: "Site Safety Estimator: Fencing, Signage & PPE | FRELUX",
    description:
      "Estimate site safety items from perimeter, workforce and duration: hoarding, signage, PPE, first aid and welfare, at your rates.",
  },
  {
    path: "/diaspora-budget-tracker",
    title: "Diaspora Construction Budget and Inflation Tracker",
    description:
      "Track overseas construction funds against local currency inflation, parallel exchange rates, and on-site material deviations.",
  },
  {
    path: "/build-expense-tracker",
    title: "Build Expense & Receipt Tracker | FRELUX",
    description:
      "Record site disbursements against your market budget, attach receipt photos, and export a browser ledger with user-entered exchange rates.",
  },
  {
    path: "/structural-steel-i-beam-calculator",
    title: "Steel I-Beam Calculator: Weight and Cost | FRELUX",
    description:
      "Pick a section and span to get beam weight per metre, total tonnage, priming area and cost, with the section table you selected.",
  },
  {
    path: "/doors-windows",
    title: "Doors and Windows Estimator",
    description:
      "Estimate door and window quantities, hardware, and installation labour.",
  },
  {
    path: "/electrical",
    title: "Electrical Estimator",
    description:
      "Estimate electrical materials, wiring, fittings, and labour for residential and commercial projects.",
  },
  {
    path: "/estimate-refresh",
    title: "Estimate Refresh",
    description:
      "Reprice saved estimates with current market prices so old numbers stay useful.",
  },
  {
    path: "/feedback",
    title: "Send Feedback to FRELUX",
    description:
      "Share feedback on FRELUX calculators, estimators, and the website. Tell us what to improve.",
  },
  {
    path: "/field-sync",
    title: "Field Sync",
    description:
      "Sync project measurements and estimates between the office and the construction site.",
  },
  {
    path: "/flooring",
    title: "Flooring Estimator: Boards, Tiles & Screed | FRELUX",
    description:
      "Enter room areas and pick a floor finish to get boards, tiles, adhesive, underlay and screed quantities with waste allowances.",
  },
  {
    path: "/foundation",
    title: "Foundation Estimator",
    description:
      "Estimate foundation materials and cost from footings to ground slab, with engineer referral for structural sizing.",
  },
  {
    path: "/generator",
    title: "Generator Estimator",
    description:
      "Size a generator for your load profile and estimate purchase and installation cost.",
  },
  {
    path: "/heat-comfort",
    title: "Heat and Comfort Analyser",
    description:
      "Analyse indoor heat comfort for your building design and material choices.",
  },
  {
    path: "/material-price-index",
    title: "Live Material Price Index",
    description:
      "Construction material prices across Lagos, Abuja, Port Harcourt, Onitsha, Ibadan, Kano and more, with sample sizes, sources and last verification dates. Figures are published only when at least three independent prices support them.",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Live Material Price Index",
        url: `${SITE_URL}/material-price-index/`,
        description:
          "Construction material prices across Lagos, Abuja, Port Harcourt, Onitsha, Ibadan, Kano and more, with sample sizes, sources and last verification dates. Figures are published only when at least three independent prices support them.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Material Price Index",
            item: `${SITE_URL}/material-price-index/`,
          },
        ],
      },
    ],
  },
  {
    path: "/planning-approvals",
    title: "Building Permit and Setback Guide by State and Country",
    description:
      "Who issues the building permit in every Nigerian state and the FCT, the law they work under, the approval stages from plot check to certificate of fitness, and an honest note where set back figures are not published.",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Building Permit and Setback Guide by State and Country",
        url: `${SITE_URL}/planning-approvals/`,
        description:
          "Who issues the building permit in every Nigerian state and the FCT, the law they work under, the approval stages from plot check to certificate of fitness, and an honest note where set back figures are not published.",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${SITE_URL}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Planning Approvals",
            item: `${SITE_URL}/planning-approvals/`,
          },
        ],
      },
    ],
  },
  {
    path: "/code-reference",
    title: "International Building Code Reference",
    description:
      "Select your project country and building type to see the applicable building code, edition and standards for concrete, reinforcement, loads, wind, snow, foundations, durability and materials, with unsupported regulations identified and no cross-country parameter substitution.",
  },
  {
    path: "/material-advisor",
    title: "Climate-Responsive Material Advisor",
    description:
      "Choose your project location and get construction material guidance for its real climate: rainfall, humidity, UV, coastal exposure and frost, across paints, waterproofing, roofing, tiles, concrete exposure, steel protection, insulation and drainage.",
  },
  {
    path: "/diaspora-tracker",
    title: "Diaspora Site Tracker",
    description:
      "Monitor a construction project in Nigeria from abroad: daily site reports, owner-approved expenditure, material delivery discrepancies, milestone decisions and private photographic evidence, with role-based access for owners, site managers, contractors and inspectors.",
  },
  {
    path: "/site-intelligence",
    title: "Site & Soil Intelligence",
    description:
      "Screen a project location for soil classification, groundwater, flood and terrain signals, compare preliminary foundation scenarios on a bearing capacity you supply, and attach geotechnical reports for review. Screening information only, never a foundation design.",
  },
  {
    path: "/labour-estimator",
    title: "Labour Estimator: Rates by Trade and Task | FRELUX",
    description:
      "Build a labour budget trade by trade: day rates or task rates, gang size and duration, with the total split for each trade.",
  },
  {
    path: "/maintenance-planner",
    title: "Maintenance Planner",
    description:
      "Plan building maintenance schedules with cost estimates for each task.",
  },
  {
    path: "/concrete-takeoff-calculator",
    title: "Concrete Slab Takeoff",
    description:
      "Estimate concrete slab quantities from measured dimensions, a specified mix ratio and an optional engineer-provided rebar schedule.",
  },
  {
    path: "/margin-calculator",
    title: "Margin Calculator for Construction Quotes | FRELUX",
    description:
      "Enter material, labour and overhead costs to see markup, gross margin and the price to quote, with the difference explained.",
  },
  {
    path: "/quote-check",
    title: "Contractor Quote Check Against Market Prices | FRELUX",
    description:
      "Upload or paste a contractor's quote and see if you are being overcharged: lines checked against market prices, stages against your Frelux estimate, sums and payment terms checked.",
  },
  {
    path: "/track-my-build",
    title: "Track My Build: Construction Expense Tracker vs Budget | FRELUX",
    description:
      "Track site spending against your building budget stage by stage. See if a contractor is paid ahead of the work and if your money will finish the build.",
  },
  {
    path: "/plumbing",
    title: "Plumbing Estimator: Pipes, Fittings & Labour | FRELUX",
    description:
      "Estimate water supply and drainage from fixture counts and pipe runs: pipes, fittings, tanks, traps and labour at your rates.",
  },
  {
    path: "/regional-cost-index",
    title: "Regional Cost Index",
    description:
      "Compare construction costs across regions with the FRELUX regional cost index.",
  },
  {
    path: "/reinforcement",
    title: "Reinforcement Estimator: Bars, Mesh & BBS | FRELUX",
    description:
      "Get bar counts, cutting lengths, laps and mesh areas for slabs, beams, columns and footings, with a BS 8666 or ACI bar schedule.",
  },
  {
    path: "/partners",
    title: "Partner with FRELUX: Suppliers & Platforms",
    description:
      "Partner with FRELUX as a material supplier, manufacturer, trade body or platform to integrate construction calculators, price books and quote tools.",
  },
  {
    path: "/rewards",
    title: "FRELUX Rewards",
    description:
      "Earn FRELUX credits through rewards, referrals, and community contributions.",
  },
  {
    path: "/solar-pv-estimator",
    title: "Solar PV Estimator",
    description:
      "Size a solar power system, get the bill of materials, and estimate installation cost for your market.",
  },
  {
    path: "/masonry-calculator",
    title: "Masonry Calculator: Blocks and Mortar | FRELUX",
    description:
      "Enter wall length, height, openings and block size to get blocks, mortar, cement and sand, using the market's own wall unit.",
  },
  {
    path: "/cement-price-report",
    title: CEMENT_REPORT_TITLE,
    description: CEMENT_REPORT_DESCRIPTION,
  },
  {
    path: "/embed-calculator",
    title: "Free Construction Calculators for Your Website | FRELUX",
    description:
      "Add free block, concrete, plaster and paving calculators to your website with one snippet. Works on phones, no sign-up, no ads.",
  },
  {
    path: "/plastering-calculator",
    title: "Plastering Calculator: Cement and Sand | FRELUX",
    description:
      "Enter wall or ceiling area and coat thickness to get plaster volume, cement bags and sand in cubic metres and supplier trips.",
  },
  {
    path: "/drywall-calculator",
    title: "Drywall Calculator: Boards, Studs and Screws | FRELUX",
    description:
      "Enter wall and ceiling areas to get plasterboard sheets, studs, track, jointing compound and screws, in your market's board size.",
  },
  {
    path: "/paving-calculator",
    title: "Paving Calculator: Pavers, Sand and Sub-base | FRELUX",
    description:
      "Enter the paved area and paver size to get paver counts, bedding sand, sub-base volume and edge restraints, with cutting allowance.",
  },
  {
    path: "/drainage-calculator",
    title: "Drainage Calculator: Pipe, Trench and Bedding | FRELUX",
    description:
      "Enter run lengths and pipe diameters to get pipe counts, trench excavation, bedding and surround volumes; not a hydraulic design.",
  },
  {
    path: "/septic-sizing-calculator",
    title: "Septic & Soakaway Worksheet",
    description:
      "Estimate preliminary tank volume and soakaway area from locally approved, user-entered design criteria.",
  },
  {
    path: "/temporary-works-calculator",
    title: "Temporary Works Calculator: Formwork Contact Area | FRELUX",
    description:
      "Get formwork contact area and simplified propping quantities from the concrete elements you enter; not a temporary works design.",
  },
  {
    path: "/insulation-calculator",
    title: "Insulation Calculator: Boards, Rolls and Coverage | FRELUX",
    description:
      "Enter area, thickness and product coverage to get insulation boards or rolls, fixings and the waste allowance for your market.",
  },
  {
    path: "/demolition-calculator",
    title: "Demolition Calculator: Debris Volume and Skips | FRELUX",
    description:
      "Enter the elements being removed to get debris volume, bulking, skip or lorry loads and an indicative haulage count for the job.",
  },
  {
    path: "/blueprint-takeoff",
    title: "Blueprint Takeoff: Measure Plans, Compare Revisions | FRELUX",
    description:
      "Calibrate a drawing, measure linear, area and counted quantities, and compare revisions with the drift flagged sheet by sheet.",
  },
  {
    path: "/wall-finish-estimator",
    title: "Wall Finish Estimator",
    description:
      "Estimate modern wall finish systems including mineral stone and stucco with layers, labour, and quality control.",
  },
  {
    path: "/warranty-certificate",
    title: "Warranty Certificate",
    description:
      "Generate a professional warranty certificate for completed construction work.",
  },
  {
    path: "/waterproofing",
    title: "Waterproofing Estimator: Membrane and Coating | FRELUX",
    description:
      "Enter wet areas and detail lengths to get membrane rolls, coating litres, primer, laps and the protection layer at your rates.",
  },
  {
    path: "/ai-disclaimer",
    title: "AI Disclaimer: Where AI Is Used in FRELUX",
    description:
      "Which parts of FRELUX use AI, which are deterministic engines, and why a calculated quantity is authoritative while an AI reading is a starting point.",
    priority: "0.3",
    changefreq: "yearly",
  },
  {
    path: "/earthworks-cut-fill",
    title: "Earthworks Cut & Fill Calculator",
    description:
      "Calculate cut, fill and haul quantities from surveyed or designed cross-sections using the average-end-area method.",
  },
  {
    path: "/roof-framing-calculator",
    title: "Roof Framing & Board Feet Calculator",
    description:
      "Calculate timber quantities, member counts, lengths, linear metres and board feet for regular gable and hip roofs.",
  },
  {
    path: "/increte-flooring-calculator",
    title: "Increte Flooring Calculator & Estimator",
    description:
      "Estimate decorative concrete flooring quantities using explicit product coverage, coats, waste, local prices and installation inputs.",
  },
  {
    path: "/tools/visual-finishing-estimator",
    title: "Visual Finishing Estimator: Finish by Area | FRELUX",
    description:
      "Estimate paint, tile, screed and cladding finishes from measured areas, with quantities, waste and cost at your own market rates.",
  },
];
// Hub pages: same shared list the sitemap uses. Only added when absent, so a
// route that is already declared above keeps its hand-written copy and
// structured data.
for (const hub of publicHubRoutes) {
  if (!routes.some((route) => route.path === hub.path)) routes.push(hub);
}

// Locales whose reviewed translations are live. A locale page is only
// indexable when a published content_translations row exists for it; every
// other locale page is emitted as a noindex stub pointing at the English
// canonical. Keep in sync with src/lib/translation-index.ts.
// Mirrors INDEXABLE_LOCALES in src/lib/translation-index.ts. Raising this list
// alone does nothing yet: the loop below only emits locale pages for translated
// learn articles. Locale route emission has to exist before a locale goes live.
// Empty since 2026-12-26: netlify.toml force-serves every /es/* URL as the
// English page (noindex, English canonical), so listing Spanish pages or
// hreflang alternates advertised URLs Google is told to drop. Restore "es"
// in all three lists (see src/lib/translation-index.ts) only once the edge
// serves the translated pages.
const INDEXABLE_LOCALES = [];

// ── Learn section: dynamic article + category pages from Supabase ───
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || "";

// Convert article markdown into safe static HTML for prerendered routes.
function escapeHtml(s) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
function mdInline(s) {
  let out = escapeHtml(s);
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');
  return out;
}
function markdownToHtml(md) {
  const lines = md.split("\n");
  const out = [];
  let i = 0;
  let listType = null; // 'ul' | 'ol'
  const closeList = () => {
    if (listType) {
      out.push(`</${listType}>`);
      listType = null;
    }
  };
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      closeList();
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(escapeHtml(lines[i]));
        i++;
      }
      i++;
      out.push(`<pre><code>${codeLines.join("\n")}</code></pre>`);
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(trimmed);
    if (h) {
      closeList();
      const lvl = h[1].length;
      out.push(`<h${lvl}>${mdInline(h[2])}</h${lvl}>`);
      i++;
      continue;
    }
    const ul = /^[-*]\s+(.*)$/.exec(trimmed);
    if (ul) {
      if (listType !== "ul") {
        closeList();
        out.push("<ul>");
        listType = "ul";
      }
      out.push(`<li>${mdInline(ul[1])}</li>`);
      i++;
      continue;
    }
    const ol = /^\d+\.\s+(.*)$/.exec(trimmed);
    if (ol) {
      if (listType !== "ol") {
        closeList();
        out.push("<ol>");
        listType = "ol";
      }
      out.push(`<li>${mdInline(ol[1])}</li>`);
      i++;
      continue;
    }
    if (trimmed === "") {
      closeList();
      i++;
      continue;
    }
    // Table rows: render as a simple definition list (pipes are rare in prose)
    if (trimmed.startsWith("|")) {
      const cells = trimmed
        .split("|")
        .map((c) => c.trim())
        .filter((c) => c && !/^[\-: ]+$/.test(c));
      if (cells.length) {
        if (!out.length || !out[out.length - 1].startsWith("<table>")) {
          closeList();
          out.push("<table>");
        }
        out.push(
          `<tr>${cells.map((c) => `<td>${mdInline(c)}</td>`).join("")}</tr>`,
        );
        i++;
        continue;
      }
    }
    if (out.length && out[out.length - 1].startsWith("<table>")) {
      out.push("</table>");
    }
    closeList();
    out.push(`<p>${mdInline(trimmed)}</p>`);
    i++;
  }
  if (out.length && out[out.length - 1].startsWith("<table>"))
    out.push("</table>");
  closeList();
  return out.join("\n");
}

// On Netlify builds, a failed Supabase fetch must fail the build: without
// prerendered article pages every /learn/<slug> URL serves a duplicate
// of the home page, which Google and AdSense both read as low-value
// content. Local dev (no env / no NETLIFY) keeps the skip.
const failBuildIfNetlify = (reason) => {
  if (process.env.NETLIFY) {
    console.error(
      `\n ❌ ${reason} — failing the build so article pages cannot silently vanish.\n`,
    );
    process.exit(1);
  }
  console.log(`  ⚠️  ${reason} — skipping dynamic Learn pages (local dev)`);
};

/**
 * The notice strip, read at build time from site_settings.
 *
 * The selection rules and the markup live in scripts/lib/notice-strip.mjs so the
 * build and its test read one implementation.
 */
// The strip a scan published, baked into every page. Filled once per build from
// site_settings; empty when no notice is running.
let prerenderNoticeHtml = "";

async function fetchPrerenderNotice() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/site_settings?select=maintenance_banner_enabled,maintenance_banner_kind,maintenance_banner_title,maintenance_banner_message,maintenance_banner_expires_at,price_notice_enabled,price_notice_message,price_notice_at&limit=1`,
      {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
      },
    );
    if (!res.ok) return null;
    const rows = await res.json();
    return noticeFromSettings(Array.isArray(rows) ? rows[0] : null);
  } catch {
    return null;
  }
}

async function fetchLearnPages() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    failBuildIfNetlify(
      "Supabase env vars missing — dynamic Learn article pages skipped",
    );
    return { routes: [], content: {} };
  }
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  };
  const learnRoutes = [];
  // Article bodies carry their own markdown H1 for the title. Each page injects
  // exactly one H1, so every body H1 is demoted to H2 (315 pages previously
  // shipped two H1s with the same text).
  const demoteH1 = (md) => String(md || "").replace(/^#[ \t]+/gm, "## ");

  const learnContent = {};
  // Hoisted so the wall-finishing market hubs below can read them even when
  // the Learn tables are unreachable (local dev, rate limits).
  let cats = [];
  let arts = [];
  try {
    const [catRes, artRes] = await Promise.all([
      fetch(
        `${SUPABASE_URL}/rest/v1/learn_categories?select=slug,name,description,is_active,parent_slug&is_active=eq.true&order=sort_order.asc`,
        { headers },
      ),
      fetch(
        `${SUPABASE_URL}/rest/v1/learn_articles?select=slug,title,excerpt,content,meta_title,meta_description,category_slug,author,read_time_minutes,cover_image_url,published_at,updated_at,wall_market_code&status=eq.published&order=published_at.desc&limit=1000`,
        { headers },
      ),
    ]);

    if (catRes.ok && artRes.ok) {
      cats = await catRes.json();
      arts = await artRes.json();

      // Reviewed translations: the ONLY source of indexable locale pages.
      let translations = [];
      try {
        const trRes = await fetch(
          `${SUPABASE_URL}/rest/v1/content_translations?select=content_type,content_key,locale,title,description,body_md&status=eq.published&content_type=eq.article`,
          { headers },
        );
        if (trRes.ok) translations = await trRes.json();
      } catch {
        // Never fail a build over translations: English pages still ship, and
        // unpreviewed locales simply stay noindex.
        translations = [];
      }
      const trByLocaleKey = new Map(
        translations.map((t) => [`${t.locale}:${t.content_key}`, t]),
      );
      const catBySlug = Object.fromEntries(cats.map((c) => [c.slug, c]));

      // A parent category owns its children's guides. The articles are filed
      // under the leaf category ("painting-guides"), so filtering on the parent
      // slug alone found nothing: /learn/category/painting/ published "No guide
      // has been published in this category yet" beside a list of 120 published
      // guides, was marked noindex for being empty, and still sat in the
      // sitemap. Search Console reads that pair as a soft 404.
      const childrenByParent = childSlugsByParent(cats);
      const articlesInCategory = (slug) =>
        articlesInLearnCategory(arts, childrenByParent, slug);

      // Category pages — /learn/category/{slug}
      for (const c of cats) {
        const catArts = articlesInCategory(c.slug);
        learnRoutes.push({
          path: `/learn/category/${c.slug}`,
          // An active category with no published article is an empty list;
          // it stays reachable but is not offered to search engines.
          ...(catArts.length === 0 ? { robots: "noindex, follow" } : {}),
          // Category names already end in "Guides" ("Tile Guides"); adding it
          // again produced "Tile Guides Guides".
          title: `${/\bguides?$/i.test(c.name.trim()) ? c.name.trim() : `${c.name.trim()} Guides`} | FRELUX Learn`,
          description: (
            c.description ||
            `Guides and articles about ${c.name.toLowerCase()} from the FRELUX Learn hub.`
          ).slice(0, 160),
          priority: "0.6",
          changefreq: "weekly",
          structuredData: [
            {
              "@context": "https://schema.org",
              "@type": "BreadcrumbList",
              itemListElement: [
                {
                  "@type": "ListItem",
                  position: 1,
                  name: "Home",
                  item: SITE_URL,
                },
                {
                  "@type": "ListItem",
                  position: 2,
                  name: "Learn",
                  item: `${SITE_URL}/learn`,
                },
                {
                  "@type": "ListItem",
                  position: 3,
                  name: c.name,
                  item: `${SITE_URL}/learn/category/${c.slug}`,
                },
              ],
            },
            {
              "@context": "https://schema.org",
              "@type": "CollectionPage",
              name: `${c.name} | FRELUX Learn`,
              description: (c.description || "").slice(0, 300),
              url: `${SITE_URL}/learn/category/${c.slug}`,
            },
          ],
        });
        const listing = catArts
          .map(
            (a) =>
              `<li><a href="/learn/${a.slug}">${escapeHtml(a.title)}</a>${a.excerpt ? `: ${escapeHtml(a.excerpt.slice(0, 140))}` : ""}</li>`,
          )
          .join("");
        // An active category with no published article yet is not a dead end:
        // say so plainly and route the reader to the categories that do have
        // guides, with their real counts. No placeholder article is invented.
        const siblings = cats
          .filter((other) => other.slug !== c.slug)
          .map((other) => ({
            name: other.name,
            slug: other.slug,
            count: arts.filter((a) => a.category_slug === other.slug).length,
          }))
          .filter((other) => other.count > 0)
          .sort((a, b) => b.count - a.count)
          .slice(0, 8);
        const siblingList = siblings
          .map(
            (other) =>
              `<li><a href="/learn/category/${other.slug}">${escapeHtml(other.name)}</a>: ${other.count} published ${
                other.count === 1 ? "guide" : "guides"
              }</li>`,
          )
          .join("");
        const emptyBody =
          `<p>No guide has been published in this category yet. Everything below is already written and published, and the calculators cover the same work.</p>` +
          (siblingList
            ? `<h2>Categories with published guides</h2><ul>${siblingList}</ul>`
            : "") +
          `<p><a href="/construction-tools">Browse the calculators</a> &middot; <a href="/learn">Back to the Learn hub</a> &middot; <a href="/faq">Read the most asked questions</a></p>`;
        learnContent[`/learn/category/${c.slug}`] =
          `<h1>${escapeHtml(c.name)} Guides</h1><nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; <a href="/learn">Learn</a> &rsaquo; ${escapeHtml(c.name)}</nav>${c.description ? `<p>${escapeHtml(c.description)}</p>` : ""}${listing ? `<h2>Articles in this category</h2><ul>${listing}</ul>` : emptyBody}`;
      }

      // Article pages — /learn/{slug}
      for (const a of arts) {
        const cat = catBySlug[a.category_slug];
        const desc = (a.meta_description || a.excerpt || a.title).slice(0, 160);
        const datePublished = (a.published_at || a.updated_at || "").split(
          "T",
        )[0];
        const dateModified = (a.updated_at || a.published_at || "").split(
          "T",
        )[0];
        // Wall-finishing articles are canonical on their market path
        // (src/pages/learn/WallFinishingArticle.tsx). Writing them at
        // /learn/<slug> would leave the sitemap URL serving an SPA shell.
        const articlePath = a.wall_market_code
          ? `/learn/wall-finishing/${String(a.wall_market_code).toLowerCase()}/${a.slug}`
          : `/learn/${a.slug}`;
        learnRoutes.push({
          path: articlePath,
          title: (a.meta_title || `${a.title} | FRELUX Learn`).slice(0, 100),
          description: desc,
          priority: "0.7",
          changefreq: "monthly",
          structuredData: [
            {
              "@context": "https://schema.org",
              "@type": "Article",
              headline: a.title.slice(0, 110),
              description: desc,
              image: a.cover_image_url || ogImage,
              author: { "@type": "Organization", name: "FRELUX" },
              publisher: {
                "@type": "Organization",
                name: "FRELUX",
                logo: {
                  "@type": "ImageObject",
                  // Google needs a logo of at least 112 px; a 32 px favicon fails.
                  url: `${SITE_URL}/icon-512.png`,
                  width: 512,
                  height: 512,
                },
              },
              datePublished,
              dateModified,
              mainEntityOfPage: `${SITE_URL}${articlePath}`,
            },
            {
              "@context": "https://schema.org",
              "@type": "BreadcrumbList",
              itemListElement: [
                {
                  "@type": "ListItem",
                  position: 1,
                  name: "Home",
                  item: SITE_URL,
                },
                {
                  "@type": "ListItem",
                  position: 2,
                  name: "Learn",
                  item: `${SITE_URL}/learn`,
                },
                ...(cat
                  ? [
                      {
                        "@type": "ListItem",
                        position: 3,
                        name: cat.name,
                        item: `${SITE_URL}/learn/category/${cat.slug}`,
                      },
                    ]
                  : []),
                {
                  "@type": "ListItem",
                  position: cat ? 4 : 3,
                  name: a.title,
                  item: `${SITE_URL}${articlePath}`,
                },
              ],
            },
          ],
        });
        // A published translation is what makes a locale page real, not the
        // absence of a market tag: 50 US wall-finishing guides carry reviewed
        // Spanish copy and were left with no way to reach it.
        const altLocales = INDEXABLE_LOCALES.filter((l) =>
          trByLocaleKey.has(`${l}:${a.slug}`),
        );
        if (altLocales.length) {
          learnRoutes[learnRoutes.length - 1].alternates = [
            { hreflang: "x-default", href: `${SITE_URL}${articlePath}/` },
            { hreflang: "en", href: `${SITE_URL}${articlePath}/` },
            ...altLocales.map((l) => ({
              hreflang: l,
              href: `${SITE_URL}/${l}${articlePath}/`,
            })),
          ];
        }

        // One localized page per launched locale. A published translation is
        // indexable in its own language; without one the page still works for
        // readers (same English body) but stays noindex and canonical to the
        // English URL, so it can never compete with it.
        //
        // Market-tagged articles take their localized page on the market path
        // (/es/learn/wall-finishing/us/<slug>), which is where their canonical
        // English URL lives. Skipping them entirely used to strand 50 published
        // Spanish translations: rows in the database that no reader or crawler
        // could reach.
        for (const locale of INDEXABLE_LOCALES) {
          const t = trByLocaleKey.get(`${locale}:${a.slug}`);
          // A market article is written for one market, so an untranslated
          // locale copy would be an English body under a /es/ URL: pure
          // duplication with no reader. Only a real translation earns a page.
          if (a.wall_market_code && !t) continue;
          const altSet = t
            ? [
                { hreflang: "x-default", href: `${SITE_URL}${articlePath}/` },
                { hreflang: "en", href: `${SITE_URL}${articlePath}/` },
                ...INDEXABLE_LOCALES.filter((l) =>
                  trByLocaleKey.has(`${l}:${a.slug}`),
                ).map((l) => ({
                  hreflang: l,
                  href: `${SITE_URL}/${l}${articlePath}/`,
                })),
              ]
            : undefined;
          learnRoutes.push({
            path: `/${locale}${articlePath}`,
            title: ((t && t.title) || a.meta_title || a.title).slice(0, 100),
            description: ((t && t.description) || desc).slice(0, 160),
            priority: "0.5",
            changefreq: "monthly",
            lang: locale,
            robots: t
              ? "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"
              : "noindex, follow",
            alternates: altSet,
            canonical: t ? undefined : `${SITE_URL}${articlePath}/`,
            structuredData: t
              ? [
                  {
                    "@context": "https://schema.org",
                    "@type": "Article",
                    headline: t.title.slice(0, 110),
                    description: (t.description || desc || "").slice(0, 300),
                    image: a.cover_image_url || ogImage,
                    inLanguage: locale,
                    author: { "@type": "Organization", name: "FRELUX" },
                    publisher: { "@type": "Organization", name: "FRELUX" },
                    datePublished: (
                      t.published_at ||
                      a.published_at ||
                      ""
                    ).split("T")[0],
                    dateModified: (a.updated_at || a.published_at || "").split(
                      "T",
                    )[0],
                    mainEntityOfPage: `${SITE_URL}/${locale}${articlePath}`,
                  },
                ]
              : undefined,
          });
          const localizedBody = t && t.body_md ? t.body_md : a.content || "";
          const localizedBodySafe = demoteH1(localizedBody);
          // A market library has no Spanish hub page, so a translated market
          // article was reachable only through the sitemap: no link from any
          // page in the site pointed at it. Siblings in the same market give
          // each one a crawl path and a reader somewhere to go next.
          const marketCode = String(a.wall_market_code || "").toLowerCase();
          const spanishSiblings = marketCode
            ? arts
                .filter(
                  (r) =>
                    r.slug !== a.slug &&
                    String(r.wall_market_code || "").toLowerCase() ===
                      marketCode &&
                    trByLocaleKey.has(`${locale}:${r.slug}`),
                )
                .slice(0, 6)
            : [];
          const siblingNav = spanishSiblings.length
            ? `<nav aria-label="Guías relacionadas"><h2>Guías relacionadas</h2><ul>${spanishSiblings
                .map((r) => {
                  const rt = trByLocaleKey.get(`${locale}:${r.slug}`);
                  return `<li><a href="/${locale}/learn/wall-finishing/${marketCode}/${r.slug}">${escapeHtml((rt && rt.title) || r.title)}</a></li>`;
                })
                .join("")}</ul></nav>`
            : "";
          learnContent[`/${locale}${articlePath}`] =
            `<div lang="${locale}"><h1>${escapeHtml((t && t.title) || a.title)}</h1><nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; <a href="/learn">Learn</a> &rsaquo; ${escapeHtml((t && t.title) || a.title)}</nav>${markdownToHtml(localizedBodySafe)}${siblingNav}</div>`;
        }

        const bodySource = demoteH1(a.content);
        const bodyHtml = markdownToHtml(bodySource);
        // Related guides give every article a second crawl path from the hub
        // and from its siblings. Wall-finishing articles are excluded because
        // their canonical URL lives on the market path, not /learn/<slug>.
        const relPool = arts.filter(
          (r) => r.slug !== a.slug && !r.wall_market_code,
        );
        const related = [
          ...relPool.filter((r) => r.category_slug === a.category_slug),
          ...relPool.filter((r) => r.category_slug !== a.category_slug),
        ].slice(0, 6);
        const relatedHtml = related.length
          ? `<nav aria-label="Related guides"><h2>Related guides</h2><ul>${related
              .map(
                (r) =>
                  `<li><a href="/learn/${r.slug}">${escapeHtml(r.title)}</a></li>`,
              )
              .join("")}</ul></nav>`
          : "";
        learnContent[articlePath] =
          `<h1>${escapeHtml(a.title)}</h1><nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; <a href="/learn">Learn</a>${cat ? ` &rsaquo; <a href="/learn/category/${cat.slug}">${escapeHtml(cat.name)}</a>` : ""} &rsaquo; ${escapeHtml(a.title)}</nav>${bodyHtml}${relatedHtml}`;
      }
      // The /learn hub was a 120 word shell with no crawlable article links.
      // Give it real content: what the library is for, the categories with
      // counts, and the most recent guides.
      const hubCats = cats
        .map((c) => {
          const n = arts.filter((a) => a.category_slug === c.slug).length;
          return `<li><a href="/learn/category/${c.slug}">${escapeHtml(c.name)}</a> (${n} guides)${c.description ? `: ${escapeHtml(String(c.description).slice(0, 140))}` : ""}</li>`;
        })
        .join("");
      const hubRecent = arts
        .filter((a) => !a.wall_market_code)
        .slice(0, 40)
        .map(
          (a) =>
            `<li><a href="/learn/${a.slug}">${escapeHtml(a.title)}</a>${a.excerpt ? `: ${escapeHtml(String(a.excerpt).slice(0, 140))}` : ""}</li>`,
        )
        .join("");
      // The library page is the complete index: every published guide grouped
      // by category, so no article depends on a single crawl path.
      const libSections = cats
        .map((c) => {
          const items = arts
            .filter((a) => a.category_slug === c.slug && !a.wall_market_code)
            .map(
              (a) =>
                `<li><a href="/learn/${a.slug}">${escapeHtml(a.title)}</a></li>`,
            )
            .join("");
          return items ? `<h2>${escapeHtml(c.name)}</h2><ul>${items}</ul>` : "";
        })
        .join("");
      const libTotal = arts.filter((a) => !a.wall_market_code).length;
      learnContent["/learn/library"] =
        `<h1>All Guides: The Complete FRELUX Learn Library</h1>` +
        `<nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; <a href="/learn">Learn</a> &rsaquo; Library</nav>` +
        `<p>Every published guide in one place: ${libTotal} articles on painting, screeding, plastering, drywall, structural work, measurement, pricing and project management. Each one works through real quantities and real costs rather than general advice, and each links to the calculators that will do the arithmetic for you.</p>` +
        `<p>New here? Start with the <a href="/learn/">Learn hub</a> for the latest guides, or browse the categories below.</p>` +
        libSections;
      learnContent["/learn"] =
        `<h1>FRELUX Learn: construction and painting guides</h1>` +
        `<p>Measured, practical guides for people who price and build work. Every article works through the quantities, the specification and the cost, written for contractors, site managers and owners who need a number they can defend rather than a rough idea.</p>` +
        (hubCats ? `<h2>Browse by category</h2><ul>${hubCats}</ul>` : "") +
        (hubRecent ? `<h2>Latest guides</h2><ul>${hubRecent}</ul>` : "");
      console.log(
        `  ✅ Learn: ${learnRoutes.length} dynamic pages (${arts.length} articles, ${cats.length} categories)`,
      );
    } else {
      failBuildIfNetlify(
        `Learn fetch failed (${catRes.status}/${artRes.status})`,
      );
    }
  } catch (err) {
    failBuildIfNetlify(`Learn fetch failed (${err.message})`);
  }
  // Wall-finishing market hubs: the library page each market's articles
  // belong to (/learn/wall-finishing/<market>).
  const wallMarketCodes = [
    ...new Set(
      arts
        .filter((a) => a.wall_market_code)
        .map((a) => String(a.wall_market_code).toLowerCase()),
    ),
  ];
  for (const code of wallMarketCodes) {
    const country =
      marketLandingRoutes.find((mm) => mm.code.toLowerCase() === code)
        ?.countryName || code.toUpperCase();
    const path = `/learn/wall-finishing/${code}`;
    const marketArts = arts.filter(
      (a) => String(a.wall_market_code || "").toLowerCase() === code,
    );
    learnRoutes.push({
      path,
      title: `Wall Finishing Guides for ${country} | FRELUX Learn`,
      description: `Wall finishing library for ${country}: paint, screeding, POP ceiling and tiling guides written against ${country} materials, units and standards.`,
      priority: "0.6",
      changefreq: "weekly",
      structuredData: [
        {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: `Wall Finishing Guides for ${country}`,
          url: `${SITE_URL}${path}`,
        },
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
            {
              "@type": "ListItem",
              position: 2,
              name: "Learn",
              item: `${SITE_URL}/learn`,
            },
            {
              "@type": "ListItem",
              position: 3,
              name: country,
              item: `${SITE_URL}${path}`,
            },
          ],
        },
      ],
    });
    const listing = marketArts
      .map(
        (a) =>
          `<li><a href="${path}/${a.slug}">${escapeHtml(a.title)}</a>${a.excerpt ? `: ${escapeHtml(a.excerpt.slice(0, 140))}` : ""}</li>`,
      )
      .join("");
    learnContent[path] =
      `<h1>Wall Finishing Guides for ${escapeHtml(country)}</h1><nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; <a href="/learn">Learn</a> &rsaquo; ${escapeHtml(country)}</nav><ul>${listing}</ul>`;
  }

  return { routes: learnRoutes, content: learnContent };
}

const { routes: learnDynamicRoutes, content: learnDynamicContent } =
  await fetchLearnPages();
routes.push(...learnDynamicRoutes);
// Building type library: the hub plus one page per type, generated from the
// same catalogue the calculators compile, so a page cannot describe a schedule
// the engine does not have.
routes.push(...buildingTypeRoutes);
const contentMap = { ...seoContentMap, ...learnDynamicContent };
// The publisher page for the embeddable block calculator: what it does and how
// to add it, readable without JavaScript.
// The cement price report: the whole table readable without JavaScript, from
// scripts/lib/cement-price-report.mjs (generated from the app's own builder).
contentMap["/cement-price-report"] = CEMENT_REPORT_HTML;
contentMap["/embed-calculator"] =
  "<h1>Add free construction calculators to your website</h1>" +
  "<p>Give your readers blocks and cement for a wall, concrete for a slab, plaster for walls and pavers for a drive, in one frame with a selector to switch between them. Paste one snippet into your page. It works on phones, needs no account and shows no ads.</p>" +
  "<h2>How to add it</h2><ol><li>WordPress: add a Custom HTML block and paste the code.</li><li>Blogger, Wix or Squarespace: add an HTML or Embed element and paste the code.</li><li>Any other site: paste it where the calculator should appear.</li></ol>" +
  '<p>The figures come from the same engines as the FRELUX <a href="/masonry-calculator">masonry</a>, <a href="/concrete-takeoff-calculator">concrete</a>, <a href="/plastering-calculator">plastering</a> and <a href="/paving-calculator">paving</a> calculators.</p>';

// ── Construction tool pages ─────────────────────────────────────────
// Titles and descriptions come from the tool registry through one composer, so
// the listing can only promise what the calculator does. The same module drives
// the React page, which removes the old drift between the prerendered title and
// the hydrated one. Body copy is only added where the old content map had
// nothing, so hand-written pages keep their own text.
const toolRegistry = loadToolRegistry();
const toolByPath = new Map(toolRegistry.map((t) => [t.path, t]));
const toolsByCategory = new Map();
for (const t of toolRegistry) {
  if (!toolsByCategory.has(t.category)) toolsByCategory.set(t.category, []);
  toolsByCategory.get(t.category).push(t);
}
for (const tool of toolRegistry) {
  let route = routes.find((r) => r.path === tool.path);
  if (!route) {
    route = {
      path: tool.path,
      title: toolSeoTitle(tool),
      description: toolSeoDescription(tool),
      priority: "0.8",
      changefreq: "monthly",
    };
    routes.push(route);
  } else {
    route.title = toolSeoTitle(tool);
    route.description = toolSeoDescription(tool);
  }
  if (tool.path === "/color-preview") {
    route.robots = "noindex, nofollow";
  }
  if (!contentMap[tool.path]) {
    contentMap[tool.path] = buildToolContent(
      tool,
      toolsByCategory.get(tool.category) ?? [],
    );
  } else if (!/<h1[\s>]/i.test(contentMap[tool.path])) {
    // Some tool pages receive their static body from a fragment that starts at
    // an H2 (the build-sequence copy for masonry and paving). Prepending the
    // registry title keeps exactly one H1 on every tool page instead of leaving
    // those two with none.
    contentMap[tool.path] =
      `<h1>${escapeHtml(tool.title)}</h1>` + contentMap[tool.path];
  }
  // Every tool page carries the same two blocks of structured data: the
  // calculator as a free web application, and the breadcrumb that the static
  // body already renders. Routes that were written by hand keep their own
  // richer set rather than being overwritten here.
  if (!route.structuredData) {
    const categoryPath = DIRECTORY_CATEGORY_PATHS[tool.category];
    const categoryLabel = DIRECTORY_CATEGORY_LABELS[tool.category];
    const crumbs = [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      {
        "@type": "ListItem",
        position: 2,
        name: "Construction tools",
        item: `${SITE_URL}/construction-tools`,
      },
    ];
    if (categoryPath && categoryLabel) {
      crumbs.push({
        "@type": "ListItem",
        position: 3,
        name: categoryLabel,
        item: `${SITE_URL}${categoryPath}`,
      });
    }
    crumbs.push({
      "@type": "ListItem",
      position: crumbs.length + 1,
      name: tool.title,
      item: `${SITE_URL}${tool.path}`,
    });
    route.structuredData = [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: `FRELUX ${tool.title}`,
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: crumbs,
      },
    ];
  }
}

// Categorized tool subroutes from App.tsx: ensure each alias is prerendered
// with its target tool or directory content so sitemap inventory matches prerender.
try {
  const appSrc = readFileSync("src/App.tsx", "utf8");
  const navMap = new Map();
  for (const match of appSrc.matchAll(
    /path="(\/tools[^"]*)"\s+element=\{<Navigate to="([^"]+)"/g,
  )) {
    navMap.set(match[1], match[2]);
  }
  for (const match of appSrc.matchAll(/path="(\/tools[^"]*)"/g)) {
    const subPath = match[1].replace(/\/+$/, "") || "/tools";
    if (subPath.includes(":") || subPath.startsWith("/admin")) continue;
    let route = routes.find((r) => r.path === subPath);
    if (!route) {
      const target = navMap.get(subPath);
      const targetTool = target ? toolByPath.get(target) : undefined;
      const targetRoute = target
        ? routes.find((r) => r.path === target)
        : undefined;
      route = {
        path: subPath,
        title: targetTool
          ? toolSeoTitle(targetTool)
          : (targetRoute?.title ?? "Construction Tools | FRELUX"),
        description: targetTool
          ? toolSeoDescription(targetTool)
          : (targetRoute?.description ??
            "Construction tools and estimators by FRELUX."),
        priority: "0.8",
        changefreq: "monthly",
      };
      routes.push(route);
    }
    if (subPath === "/tools/offline-sync" || subPath === "/color-preview") {
      route.robots = "noindex, nofollow";
    }
    const target = navMap.get(subPath);
    if (target && contentMap[target] && !contentMap[subPath]) {
      contentMap[subPath] = contentMap[target];
    } else if (
      subPath === "/tools" &&
      contentMap["/construction-tools"] &&
      !contentMap["/tools"]
    ) {
      contentMap["/tools"] = contentMap["/construction-tools"];
    }
  }
} catch (e) {
  console.warn("Could not load /tools subtree routes for prerender:", e);
}

// ── Colour library, palette and template families (2026-11-01) ───────
// These routes have always existed in the SPA router, but nothing prerendered
// them. A crawler therefore received the home shell with canonical "/", which
// is why they could not be advertised in the sitemap and why ~800 pages were
// unindexable. Each page below is built from the same database row the React
// page renders, so the static copy cannot drift from the live one, and nothing
// is invented: only stored fields are published.
const dbRows = async (table, query) => {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return [];
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
    });
    if (!res.ok) {
      console.warn(`[prerender] ${table} skipped: HTTP ${res.status}`);
      return [];
    }
    return await res.json();
  } catch (err) {
    console.warn(`[prerender] ${table} skipped:`, err.message);
    return [];
  }
};

// Some columns are text[] rather than text; normalise before interpolating.
const asText = (v) =>
  Array.isArray(v) ? v.filter(Boolean).join(", ") : v == null ? "" : String(v);

const swatch = (hex, label) =>
  `<span style="display:inline-block;width:18px;height:18px;border-radius:4px;border:1px solid rgba(0,0,0,.25);background:${escapeHtml(hex || "#fff")};vertical-align:-3px"></span> ${escapeHtml(label || "")}`;

const paintColors = await dbRows(
  "paint_colors",
  "select=slug,name,hex_code,rgb_r,rgb_g,rgb_b,hsl_h,hsl_s,hsl_l,recommended_usage,is_interior,is_exterior,finish_compatibility,updated_at&is_active=eq.true&order=slug.asc&limit=1000",
);
const colorPalettes = await dbRows(
  "color_combinations",
  "select=slug,title,description,style,property_type,recommended_rooms,main_color_name,main_color_code,secondary_color_name,secondary_color_code,accent_color_name,accent_color_code,trim_color_name,trim_color_code,ceiling_color_name,ceiling_color_code,door_color_name,door_color_code,updated_at&is_published=eq.true&order=slug.asc&limit=500",
);
const dbTemplates = await dbRows(
  "calculator_templates",
  "select=slug,name,description,is_published,calculator_type,input_data&is_published=eq.true&order=slug.asc&limit=500",
);

// Only templates the catalog does not already cover: catalog templates are
// prerendered (and cross-linked into every market) further down.
// Case studies: the hub ranks around 6th for 340 impressions a month with no
// text in the static HTML (the list is fetched in the browser), so a crawler
// saw an empty page. The published set is read here and written into the page.
const caseStudies = await dbRows(
  "case_studies",
  "select=id,headline,summary,project_scope,challenges,outcome,materials_used,project_duration,budget,currency,updated_at&is_published=eq.true&order=updated_at.desc&limit=50",
);

// Glossary: 51 definitions lived only in a client-side fetch, so /glossary/
// shipped with no H1 and no text. Read once here and render the definitions,
// grouped the way the page groups them.
const glossaryTerms = await dbRows(
  "construction_glossary",
  "select=term,slug,definition,category&is_active=eq.true&order=category.asc,sort_order.asc&limit=500",
);

// Price book coverage, used to describe /prices/ honestly. Only counts and
// category names are read: prices themselves are deliberately left out of the
// static HTML so a crawler never caches a figure that has since moved.
const priceMaterials = await dbRows(
  "estimation_materials",
  "select=category&limit=2000",
);

const catalogSlugs = new Set(TEMPLATE_CATALOG.map((t) => t.slug));
const extraTemplates = dbTemplates.filter(
  (t) => t.slug && !catalogSlugs.has(t.slug),
);

const dynamicFamilyRoutes = [];
const dynamicFamilyContent = {};

// Paint colour pages carried a swatch and three values, which left 773 colour
// URLs under 140 words. The stored numbers are turned here into the questions
// a decorator or a homeowner actually asks: the undertone, how the shade reads
// in daylight, the trim and accent colours that sit beside it, the rooms it
// suits and how far a 20 litre bucket goes. Every figure is derived from the
// row itself, and the approximations are labelled as approximations.
const rgbFromRow = (c) => {
  const raw = (c.hex_code || "").replace("#", "");
  if (/^[0-9a-fA-F]{6}$/.test(raw)) {
    return [0, 2, 4].map((i) => parseInt(raw.slice(i, i + 2), 16));
  }
  const nums = [c.rgb_r, c.rgb_g, c.rgb_b].map((n) =>
    n === null || n === undefined ? NaN : Number(n),
  );
  return nums.every((n) => Number.isFinite(n)) ? nums : null;
};

const hslToHex = (h, s, l) => {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lig = Math.max(0, Math.min(100, l)) / 100;
  const k = (n) => (n + hue / 30) % 12;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n) =>
    lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return (
    "#" +
    [f(0), f(8), f(4)]
      .map((v) =>
        Math.round(v * 255)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
      .toUpperCase()
  );
};

const hueFamilyOf = (h) => {
  if (h === null || h === undefined || Number.isNaN(Number(h))) return null;
  const hue = ((Number(h) % 360) + 360) % 360;
  if (hue < 15 || hue >= 330) return "red";
  if (hue < 45) return "terracotta and orange";
  if (hue < 70) return "ochre and yellow";
  if (hue < 100) return "yellow green";
  if (hue < 160) return "green";
  if (hue < 200) return "teal";
  if (hue < 250) return "blue";
  if (hue < 285) return "violet";
  return "magenta and plum";
};

const lrvPercent = (rgb) => (rgb ? lrvFromHex(rgbToHex(rgb)) : null);

const toneWord = toneWordForLrv;

const roomAdvice = (lrv, warm) => {
  if (lrv === null)
    return "Walls take this colour in most rooms; test a patch first, because sheen changes how it reads.";
  if (lrv >= 78)
    return "At this lightness it carries a whole room, including a small one, and it is the safer choice for a north facing space that never gets direct sun. It also works on ceilings, where a light tone keeps the ceiling feeling higher.";
  if (lrv >= 62)
    return "It suits a full room in good light and a single feature wall in a darker one. Paired with a whiter trim it stays calm; paired with a deeper tone from the same family it lifts the scheme.";
  if (lrv >= 40)
    return `It reads as a considered mid tone rather than a neutral, so it suits a living room, a dining room or a bedroom used in the evening. In a ${warm ? "south or west facing" : "north facing"} room expect it to ${warm ? "warm further as the afternoon light comes in" : "cool down noticeably after midday"}.`;
  if (lrv >= 24)
    return "Use it on one or two walls, an alcove or the wall behind a bed or a fireplace. All four walls in this depth shrink a room, and the effect is strongest in a space with low ceilings.";
  return "At this depth it is a feature colour, not a wall colour for a whole room. It works on joinery, a chimney breast, a door or a single panel, and it needs plenty of light around it to show its true hue.";
};

const sheenAdvice = (usageText) => {
  const u = (usageText || "").toLowerCase();
  if (u.includes("exterior") && u.includes("interior"))
    return "Because it is listed for both inside and out, check the data sheet for the exterior variant before you use it on masonry: exterior grades carry more binder and a different preservative package.";
  if (u.includes("exterior"))
    return "On exterior work use the exterior grade of the same colour, with a primer matched to the substrate, and expect the finish to chalk slowly rather than fail suddenly.";
  return "Inside, a mid sheen on walls is the practical compromise: it wipes clean in a hallway or a kitchen, and it shows fewer marks than matt without the glare of gloss. Ceilings in the same colour want a flat finish, which hides the slight undulation every ceiling has.";
};

const coverageText = (lrv) => {
  const bucket = 20;
  const perLitre = 10;
  const oneCoat = bucket * perLitre;
  const twoCoat = oneCoat / 2;
  const room = 4 * 2.4 * 4 - 4; // 4 x 4 m room, 2.4 m walls, one door deducted
  return `A 20 litre bucket of emulsion at about ${perLitre} square metres per litre covers roughly ${oneCoat} square metres in one coat, which is about ${twoCoat} square metres at the two coats FRELUX treats as standard. A 4 by 4 metre room with 2.4 metre walls and one door takes about ${room} square metres of wall, so one bucket does that room more than once.${
    lrv !== null && lrv < 46
      ? " Deeper colours usually need the extra coat that a lighter tone gets away without, so plan on three coats over a light existing colour."
      : " Over an existing dark colour, expect an extra coat regardless of how light this shade is."
  }`;
};

const colorIndex = paintColors
  .filter((c) => c.slug && c.name)
  .map((c) => ({
    slug: c.slug,
    name: c.name,
    hue: Number(c.hsl_h),
    hex: (c.hex_code || "").toUpperCase(),
  }))
  .filter((c) => Number.isFinite(c.hue));

// The tint build and the questions are computed from the stored HEX value by
// scripts/lib/color-mixing.mjs, the same module the React page uses, so the
// static copy and the live page cannot disagree. The build is labelled as a
// tint proportion for a machine or a test pot, never as a factory formula.
const mixContent = (c) => {
  const recipe = mixRecipe(c.hex_code);
  if (!recipe) return "";
  const rows = recipe.components
    .map(
      (component) =>
        `<li>${swatch(component.hex, component.name)}: ${component.millilitresPerLitre} ml per litre of mixed paint</li>`,
    )
    .join("");
  return (
    `<h2>What to mix to get ${escapeHtml(c.name)}</h2>` +
    `<p>${escapeHtml(recipeSentence(c.name, recipe))}</p>` +
    `<ul>${rows}</ul>` +
    `<p>${escapeHtml(recipeCaveat(recipe))}</p>`
  );
};

const faqContent = (c) => {
  const faq = colourFaq(c.name, c.hex_code);
  if (!faq.length) return "";
  const schema = colourFaqJsonLd(faq);
  return (
    `<h2>Questions about ${escapeHtml(c.name)}</h2>` +
    faq
      .map(
        (entry) =>
          `<h3>${escapeHtml(entry.question)}</h3><p>${escapeHtml(entry.answer)}</p>`,
      )
      .join("") +
    (schema
      ? `<script type="application/ld+json">${JSON.stringify(schema)}</script>`
      : "")
  );
};

for (const c of paintColors) {
  if (!c.slug || !c.name) continue;
  const path = `/colors/paint/${c.slug}`;
  if (routes.some((r) => r.path === path)) continue;
  const hex = (c.hex_code || "").toUpperCase();
  const usage = asText(c.recommended_usage).trim();
  const placement = [
    c.is_interior ? "interior walls and ceilings" : "",
    c.is_exterior ? "exterior surfaces" : "",
  ]
    .filter(Boolean)
    .join(" and");
  const rgb = rgbFromRow(c);
  const hue =
    c.hsl_h === null || c.hsl_h === undefined ? null : Number(c.hsl_h);
  const sat =
    c.hsl_s === null || c.hsl_s === undefined ? null : Number(c.hsl_s);
  const lig =
    c.hsl_l === null || c.hsl_l === undefined ? null : Number(c.hsl_l);
  const lrv = lrvPercent(rgb);
  const family = hueFamilyOf(hue);
  const warm = hue === null ? true : hue < 90 || hue >= 300;
  const tone = toneWord(lrv);
  const greyed = sat !== null && sat < 12;
  const neutralNote =
    sat === null
      ? ""
      : greyed
        ? "Saturation sits low, so it behaves as a neutral that borrows the cast of the light in the room rather than holding a colour of its own."
        : sat >= 45
          ? "Saturation is high, so the colour stays itself even in a poorly lit room, which is why it is often used on joinery and doors rather than on a large wall."
          : "Saturation is moderate, so it reads as a colour without shouting, and it shifts gently with the light through the day.";
  const undertone = family
    ? `${escapeHtml(c.name)} sits in the ${escapeHtml(family)} family${warm ? ", on the warm side of the wheel" : ", on the cool side of the wheel"}${
        greyed ? " with its chroma knocked back toward grey" : ""
      }.`
    : "";
  const complementHex =
    hue === null ? null : hslToHex(hue + 180, sat ?? 20, lig ?? 50);
  const accentHex =
    hue === null
      ? null
      : hslToHex(
          hue + 30,
          Math.min(100, (sat ?? 20) + 10),
          Math.max(18, (lig ?? 50) - 22),
        );
  const trimHex =
    hue === null
      ? null
      : hslToHex(hue, Math.max(4, Math.min(20, sat ?? 8)), 94);
  const neighbours = colorIndex
    .map((o) => ({
      ...o,
      d: Math.abs(((o.hue - (hue ?? 0) + 540) % 360) - 180),
    }))
    .filter((o) => o.slug !== c.slug)
    .sort((a, b) => a.d - b.d)
    .slice(0, 4);
  dynamicFamilyRoutes.push({
    path,
    title: colourSeo(c.name, c.hex_code).title,
    description: colourSeo(c.name, c.hex_code).description,
    priority: "0.5",
    changefreq: "monthly",
  });
  dynamicFamilyContent[path] =
    `<main><h1>${escapeHtml(c.name)}${hex ? ` <span style="font-weight:400">(${escapeHtml(hex)})</span>` : ""}</h1>` +
    `<nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; <a href="/colors/">Colour library</a> &rsaquo; ${escapeHtml(c.name)}</nav>` +
    `<p style="max-width:520px"><span style="display:block;height:140px;border-radius:10px;border:1px solid rgba(0,0,0,.2);background:${escapeHtml(c.hex_code || "#ffffff")}"></span></p>` +
    (undertone || tone
      ? `<h2>How ${escapeHtml(c.name)} reads on a wall</h2><p>${undertone}${
          tone
            ? ` With an estimated light reflectance value of about ${lrv}, it is ${articleFor(tone)} ${escapeHtml(tone)} colour.`
            : ""
        } ${neutralNote}</p><p>Light reflectance matters more than the swatch for a wall colour: it decides how bright the room feels and how much of the ceiling bounce comes back into the space. The figure above is worked out from the stored RGB values, so treat it as a close estimate rather than a lab measurement.</p>`
      : "") +
    `<h2>The colour values in plain terms</h2><ul>` +
    (hex ? `<li>HEX: ${escapeHtml(hex)}</li>` : "") +
    (rgb ? `<li>RGB: ${rgb[0]}, ${rgb[1]}, ${rgb[2]}</li>` : "") +
    (hue !== null
      ? `<li>HSL: ${Math.round(hue)}&deg;, ${Math.round(sat ?? 0)}%, ${Math.round(lig ?? 0)}%</li>`
      : "") +
    (lrv !== null ? `<li>Estimated LRV: ${lrv} of 100</li>` : "") +
    `</ul><p>The hue sets the family, the saturation sets how much colour survives the grey, and the lightness sets how much daylight the finished wall throws back. Two colours can share a name and a hue and still behave differently on site if their lightness is a few points apart.</p>` +
    `<h2>Trim, ceiling and accent pairings</h2><ul>` +
    (trimHex ? `<li>Trim and woodwork: ${swatch(trimHex, trimHex)}</li>` : "") +
    (complementHex
      ? `<li>Complementary accent: ${swatch(complementHex, complementHex)}</li>`
      : "") +
    (accentHex
      ? `<li>Warmer accent from the same family: ${swatch(accentHex, accentHex)}</li>`
      : "") +
    `</ul><p>A near white trim keeps the room calm and lets the wall colour do the talking. The complementary accent is the colour opposite ${escapeHtml(c.name)} on the wheel, which is why it works in small amounts: a door edge, a shelf, a single chair. The warmer accent sits a step around the wheel and holds the scheme together without a contrast.</p>` +
    `<h2>Where it belongs</h2><p>${roomAdvice(lrv, warm)}</p>` +
    (usage || placement || c.finish_compatibility
      ? `<h2>Finish and surface</h2><p>${[
          usage,
          placement ? `Listed for ${placement}.` : "",
          asText(c.finish_compatibility)
            ? `Compatible finishes: ${asText(c.finish_compatibility)}.`
            : "",
        ]
          .filter(Boolean)
          .join(" ")}</p><p>${sheenAdvice(usage)}</p>`
      : "") +
    `<h2>How much paint a room needs</h2><p>${coverageText(lrv)}</p>` +
    `<p>The FRELUX wall finishing estimator does that arithmetic room by room: enter the length, width and height, deduct the doors and windows, choose the quality and the coats, and it returns the 20 litre buckets to buy with the theoretical and practical figure side by side.</p>` +
    (neighbours.length
      ? `<h2>Colours close to ${escapeHtml(c.name)}</h2><ul>` +
        neighbours
          .map(
            (n) =>
              `<li><a href="/colors/paint/${n.slug}/">${escapeHtml(n.name)}</a>${n.hex ? ` ${swatch(n.hex, n.hex)}` : ""}</li>`,
          )
          .join("") +
        `</ul><p>These sit nearest on the hue wheel, so they are the shades to compare against ${escapeHtml(c.name)} when a client wants the same feel a shade lighter or deeper.</p>`
      : "") +
    (mixContent(c) || "") +
    (faqContent(c) || "") +
    `<h2>Price the job</h2><ul><li><a href="/paint-calculator/">Paint calculator</a></li><li><a href="/colors/">Browse the colour library</a></li><li><a href="/colors/compare/">Compare colours</a></li><li><a href="/wall-finish-estimator/">Wall finishing estimator</a></li></ul></main>`;
}
// Palette pages list their colours by name and hex only, which left them as
// near-empty swatch lists. Each colour in a palette usually exists in the colour
// library, so the page can state its RGB, HSL, where it may be used and how it
// should be finished, and link to the colour page itself.
const normaliseHex = (value) =>
  value ? String(value).trim().toUpperCase().replace(/^#/, "") : "";

const colourByHex = new Map();
const colourByName = new Map();
for (const c of paintColors) {
  if (!c.slug) continue;
  const hex = normaliseHex(c.hex_code);
  if (hex) colourByHex.set(hex, c);
  if (c.name) colourByName.set(String(c.name).trim().toLowerCase(), c);
}

// A palette row is matched by its own hex. A name is only accepted when that
// colour's stored hex is the same, so a palette cannot borrow another shade's
// RGB just because the names overlap.
const findPaletteColour = (name, code) => {
  const hex = normaliseHex(code);
  if (hex) return colourByHex.get(hex) ?? null;
  const byName = name
    ? colourByName.get(String(name).trim().toLowerCase())
    : null;
  return byName && normaliseHex(byName.hex_code) === hex ? byName : null;
};

const paletteColourFacts = (colour) => {
  if (!colour) return "";
  const facts = [];
  const rgb = rgbFromRow(colour);
  if (rgb) facts.push(`RGB ${rgb}`);
  if (
    colour.hsl_h !== null &&
    colour.hsl_h !== undefined &&
    colour.hsl_s !== null &&
    colour.hsl_s !== undefined &&
    colour.hsl_l !== null &&
    colour.hsl_l !== undefined
  ) {
    const round1 = (v) => Math.round(Number(v) * 10) / 10;
    facts.push(
      `HSL ${round1(colour.hsl_h)}, ${round1(colour.hsl_s)}%, ${round1(colour.hsl_l)}%`,
    );
  }
  const placement = [
    colour.is_interior ? "interior walls and ceilings" : "",
    colour.is_exterior ? "exterior surfaces" : "",
  ]
    .filter(Boolean)
    .join(" and ");
  if (placement) facts.push(`for ${placement}`);
  const usage = asText(colour.recommended_usage).trim();
  if (usage) facts.push(usage);
  const finishes = asText(colour.finish_compatibility).trim();
  if (finishes) facts.push(`finishes ${finishes}`);
  return facts.join("; ");
};

for (const p of colorPalettes) {
  if (!p.slug || !p.title) continue;
  const path = `/colors/${p.slug}`;
  if (routes.some((r) => r.path === path)) continue;
  const rows = [
    ["Main", p.main_color_name, p.main_color_code],
    ["Secondary", p.secondary_color_name, p.secondary_color_code],
    ["Accent", p.accent_color_name, p.accent_color_code],
    ["Trim", p.trim_color_name, p.trim_color_code],
    ["Ceiling", p.ceiling_color_name, p.ceiling_color_code],
    ["Door", p.door_color_name, p.door_color_code],
  ].filter(([, name]) => name);
  dynamicFamilyRoutes.push({
    path,
    title: `${p.title} Paint Colour Palette | FRELUX`,
    description: `${p.title} colour palette${p.style ? ` in ${p.style}` : ""}${p.property_type ? ` for ${p.property_type}` : ""}: the full colour set with HEX codes.`,
    priority: "0.5",
    changefreq: "monthly",
  });
  dynamicFamilyContent[path] =
    `<main><h1>${escapeHtml(p.title)} paint colour palette</h1>` +
    `<nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; <a href="/colors/">Colour library</a> &rsaquo; ${escapeHtml(p.title)}</nav>` +
    (p.description ? `<p>${escapeHtml(p.description)}</p>` : "") +
    (asText(p.recommended_rooms)
      ? `<p>Recommended rooms: ${escapeHtml(asText(p.recommended_rooms))}.</p>`
      : "") +
    `<h2>Colours in this palette</h2><table><caption>${escapeHtml(p.title)} colour set</caption>` +
    `<thead><tr><th scope="col">Role</th><th scope="col">Colour</th><th scope="col">Hex</th><th scope="col">Details</th></tr></thead><tbody>` +
    rows
      .map(([role, name, code]) => {
        const colour = findPaletteColour(name, code);
        // swatch() escapes its label, so the link is added outside it.
        const cell =
          swatch(code, name) +
          (colour
            ? ` <a href="/colors/paint/${colour.slug}">Colour page</a>`
            : "");
        const facts = paletteColourFacts(colour);
        return (
          `<tr><th scope="row">${escapeHtml(role)}</th>` +
          `<td>${cell}</td>` +
          `<td>${code ? escapeHtml(String(code).toUpperCase()) : "&mdash;"}</td>` +
          `<td>${facts || "Not in the colour library yet"}</td></tr>`
        );
      })
      .join("") +
    `</tbody></table>` +
    (p.style || p.property_type
      ? `<p>This set is filed as ${escapeHtml([p.style, p.property_type].filter(Boolean).join(" for "))}, so it is chosen for the way that room type is usually lit rather than for a single feature wall.</p>`
      : "") +
    `<h2>Plan the paint</h2><p>The FRELUX paint estimator works the same way for every colour in the palette: room dimensions, height, openings, paint quality and coats, priced in 20-litre buckets.</p>` +
    `<ul><li><a href="/paint-calculator/">Paint calculator</a></li><li><a href="/colors/">Colour library</a></li><li><a href="/colors/compare/">Compare colours</a></li></ul></main>`;
}

for (const t of extraTemplates) {
  const path = `/templates/${t.slug}`;
  if (routes.some((r) => r.path === path)) continue;
  const name = t.name || t.slug.replace(/-/g, " ");
  dynamicFamilyRoutes.push({
    path,
    title: `${name} | FRELUX template`,
    description: `${name} template for FRELUX estimators: pre-set measurements and finishing scope you can adjust before pricing.`,
    priority: "0.6",
    changefreq: "monthly",
  });
  dynamicFamilyContent[path] =
    `<main><h1>${escapeHtml(name)}</h1>` +
    `<nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; <a href="/templates/">Templates</a> &rsaquo; ${escapeHtml(name)}</nav>` +
    (t.description ? `<p>${escapeHtml(t.description)}</p>` : "") +
    `<h2>How this template works</h2><p>${escapeHtml(name)} pre-fills the scope for this kind of job so you can go straight to measuring. You still enter the room dimensions and openings, and material rates come from the market you select, so the output reflects local pricing rather than a generic table.</p>` +
    renderTemplateInputs(
      {
        type: t.calculator_type ?? "",
        inputs:
          t.input_data && typeof t.input_data === "object" ? t.input_data : {},
      },
      "meters",
    ) +
    (() => {
      const siblings = dbTemplates
        .filter(
          (o) =>
            o.slug &&
            o.slug !== t.slug &&
            o.calculator_type &&
            o.calculator_type === t.calculator_type,
        )
        .slice(0, 8);
      if (siblings.length === 0) return "";
      return (
        `<h2>Other ${escapeHtml(String(t.calculator_type).toLowerCase())} templates</h2><ul>` +
        siblings
          .map(
            (o) =>
              `<li><a href="/templates/${o.slug}">${escapeHtml(o.name || o.slug)}</a></li>`,
          )
          .join("") +
        `</ul>`
      );
    })() +
    `<ul><li><a href="/templates/">All templates</a></li><li><a href="/construction-tools/">All calculators</a></li><li><a href="/market/">Markets</a></li></ul></main>`;
}

// Case study detail pages: the hub links to them, and without a prerendered
// file every one of those links lands on the 404 catch-all. Each page is built
// from its own published row, so nothing here is invented.
for (const c of caseStudies) {
  const path = `/case-studies/${c.id}`;
  if (routes.some((r) => r.path === path)) continue;
  const headline = (c.headline || "Case study").trim();
  const title =
    headline.length <= 50
      ? `${headline} | FRELUX`
      : headline.slice(0, 50).replace(/[\s,;:.-]+$/, "");
  const summary = (c.summary || "").trim();
  const description = (
    summary || `${headline}: scope, challenges, materials and outcome.`
  ).slice(0, 158);
  const section = (heading, body) =>
    body ? `<h2>${heading}</h2><p>${escapeHtml(String(body))}</p>` : "";
  const budgetLine = c.budget
    ? `<li>Budget: ${escapeHtml(String(c.currency || ""))} ${escapeHtml(String(c.budget))}</li>`
    : "";
  const durationLine = c.project_duration
    ? `<li>Duration: ${escapeHtml(String(c.project_duration))}</li>`
    : "";
  const materialsLine = c.materials_used
    ? `<li>Materials: ${escapeHtml(String(c.materials_used))}</li>`
    : "";
  routes.push({
    path,
    title,
    description,
    priority: "0.5",
    changefreq: "monthly",
    content:
      `<main><h1>${escapeHtml(headline)}</h1>` +
      `<nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; <a href="/case-studies/">Case studies</a> &rsaquo; ${escapeHtml(headline)}</nav>` +
      (summary ? `<p>${escapeHtml(summary)}</p>` : "") +
      section("Project scope", c.project_scope) +
      section("What made it difficult", c.challenges) +
      section("Outcome", c.outcome) +
      (budgetLine || durationLine || materialsLine
        ? `<h2>Project facts</h2><ul>${materialsLine}${durationLine}${budgetLine}</ul>`
        : "") +
      `<h2>Estimate a similar project</h2><p>The quantities in this project came from the free FRELUX calculators. Start with the tool that matches your scope.</p>` +
      `<ul><li><a href="/paint-calculator/">Paint calculator</a></li><li><a href="/screeding-calculator/">Screeding calculator</a></li><li><a href="/tile-calculator/">Tile calculator</a></li><li><a href="/pop-ceiling-calculator/">POP ceiling calculator</a></li><li><a href="/case-studies/">All case studies</a></li></ul></main>`,
  });
}

// /case-studies hub body
if (caseStudies.length) {
  const hub = routes.find((r) => r.path === "/case-studies");
  if (hub && !contentMap["/case-studies"]) {
    contentMap["/case-studies"] =
      `<main><h1>Before and after construction case studies</h1>` +
      `<nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; Case studies</nav>` +
      `<p>Walkthroughs of finished projects: what the job started as, what had to be repaired first, the quantities the FRELUX calculators produced and what it cost. Each one shows the scope in real measurements so you can compare it with your own job.</p>` +
      `<h2>Published case studies</h2><ul>` +
      caseStudies
        .map((c) => {
          const budget = c.budget
            ? ` Budget: ${escapeHtml(c.currency || "")} ${escapeHtml(String(c.budget))}.`
            : "";
          return `<li><a href="/case-studies/${c.id}/">${escapeHtml(c.headline || "Case study")}</a>${
            c.summary ? `: ${escapeHtml(c.summary)}` : ""
          }${budget}</li>`;
        })
        .join("") +
      `</ul><h2>Estimate your own project</h2><p>The same calculators used in these projects are free and need no account: paint and wall finishes, screeding, POP ceilings, tiling and full build-to-roof costing.</p>` +
      `<ul><li><a href="/paint-calculator/">Paint calculator</a></li><li><a href="/screeding-calculator/">Screeding calculator</a></li><li><a href="/tile-calculator/">Tile calculator</a></li><li><a href="/build-to-roof-estimator/">Build-to-roof estimator</a></li></ul></main>`;
  }
}

// /planning-approvals body, generated from src/lib/codes/planning-approvals.ts
if (planningApprovalsHtml && !contentMap["/planning-approvals"]) {
  contentMap["/planning-approvals/"] = contentMap["/planning-approvals"] =
    planningApprovalsHtml;
}

// /glossary body
if (glossaryTerms.length && !contentMap["/glossary"]) {
  const label = (c) =>
    ({
      materials: "Materials",
      finishes: "Finishes",
      techniques: "Techniques",
      tools: "Tools",
      measurement: "Measurement",
      structure: "Structure",
      planning: "Planning",
    })[c] ||
    String(c || "General")
      .replace(/-/g, " ")
      .replace(/^./, (m) => m.toUpperCase());
  const byCategory = new Map();
  for (const t of glossaryTerms) {
    if (!byCategory.has(t.category)) byCategory.set(t.category, []);
    byCategory.get(t.category).push(t);
  }
  contentMap["/glossary/"] = contentMap["/glossary"] =
    `<main><h1>Construction glossary: ${glossaryTerms.length} terms explained</h1>` +
    `<nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; Glossary</nav>` +
    `<p>The words used on site and in an estimate, defined plainly. Each entry explains what the term means in practice, so a quotation or a specification stops being ambiguous.</p>` +
    [...byCategory.entries()]
      .map(
        ([cat, terms]) =>
          `<h2>${label(cat)}</h2><dl>` +
          terms
            .map(
              (t) =>
                `<dt id="${escapeHtml(t.slug || "")}">${escapeHtml(t.term || "")}</dt><dd>${escapeHtml(t.definition || "")}</dd>`,
            )
            .join("") +
          `</dl>`,
      )
      .join("") +
    `<h2>Put the terms to work</h2><p>Once the vocabulary is clear, run the numbers: the same definitions are used by the FRELUX calculators when they describe coverage, wastage and coats.</p>` +
    `<ul><li><a href="/construction-tools/">All construction tools</a></li><li><a href="/construction-tools/">Calculator library</a></li><li><a href="/prices/">Material price intelligence</a></li><li><a href="/learn/">Guides</a></li></ul></main>`;
}

// /prices body
if (priceMaterials.length && !contentMap["/prices"]) {
  const label = (c) =>
    String(c || "other")
      .replace(/[_-]+/g, " ")
      .replace(/^./, (m) => m.toUpperCase());
  const counts = new Map();
  for (const m of priceMaterials) {
    const k = m.category || "other";
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  contentMap["/prices/"] = contentMap["/prices"] =
    `<main><h1>Material price book</h1>` +
    `<nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; Material prices</nav>` +
    `<p>The FRELUX price book holds ${priceMaterials.length} priced materials across ${counts.size} categories, in the currency of the market you select. Every calculator reads from it, so a quantity and its cost come from the same source.</p>` +
    `<h2>What is covered</h2><ul>` +
    top.map(([k, n]) => `<li>${label(k)}: ${n} priced items</li>`).join("") +
    `</ul>` +
    `<h2>How a price gets into the book</h2>` +
    `<p>A price enters only from a configured source for that market and is dated. Where a verified local supplier price exists it is used directly; where it does not, the line is shown as a reference rate rather than presented as a quote. Nothing on this page is an average of unrelated markets.</p>` +
    `<h2>Using it in an estimate</h2><p>Pick your market in any calculator and the quantities are priced from this book, not from a generic table. Change the market and both the units and the prices change with it.</p>` +
    `<ul><li><a href="/material-price-index/">Material price index: every material, unit and date</a></li><li><a href="/construction-tools/">All construction tools</a></li><li><a href="/global-markets/">Markets and currencies</a></li><li><a href="/glossary/">Glossary of terms</a></li></ul></main>`;
}

/**
 * The two price pages are shells: the price book arrives after hydration, so a
 * crawler reads a description and nothing else. The page that does carry a
 * table per market is /material-price-index, and neither shell linked to it, so
 * the one page with the figures had no link from the pages asking for them.
 *
 * Applied where the body is chosen, not where the body is built: the /prices
 * body only exists when the price book loaded, and a build without a database
 * still has to link the index.
 */
const PRICE_INDEX_BLOCK =
  `<h2>Material price index</h2>` +
  `<p>Every material in the price book is listed with its unit, its price, its currency and the date it was verified, one page per market.</p>` +
  `<ul><li><a href="/material-price-index/">Open the material price index</a></li><li><a href="/prices/">Prices by market</a></li><li><a href="/material-prices/">Track a price change</a></li></ul>`;
const PRICE_PAGES = new Set(["/prices", "/material-prices"]);
function withPriceIndexLinks(path, content) {
  if (!PRICE_PAGES.has(String(path ?? "").replace(/\/+$/, ""))) return content;
  const body = content ?? "";
  if (body.includes("/material-price-index/")) return body;
  return body.includes("</main>")
    ? body.replace("</main>", `${PRICE_INDEX_BLOCK}</main>`)
    : `${body}${PRICE_INDEX_BLOCK}`;
}

// ── Marketplace product listings (2026-12-03) ─────────────────────────
// Every active, indexable listing gets its own static page built from the
// same public row the React page reads (products_public_read RLS: active and
// not admin-removed). The sitemap already advertised these URLs; without a
// prerendered file a crawler received the SPA shell. Only stored fields are
// published: no badge is printed unless an admin recorded a document review,
// and no phone number is printed into static HTML.
// Shops, goods and job listings are described by scripts/lib/marketplace-seo-page.mjs,
// the same builder netlify/functions/marketplace-page.js uses for listings
// published after this build, so both paths say the same thing. A shop is a
// HardwareStore (never a zero-price Product) and unpriced goods carry no Offer.
const marketplaceProducts = await dbRows(
  "marketplace_products",
  `select=${MARKETPLACE_PRODUCT_SELECT}&status=eq.active&admin_removed=eq.false&seo_indexable=eq.true&order=updated_at.desc&limit=1000`,
);
const marketplaceJobs = await dbRows(
  "marketplace_listings",
  `select=${MARKETPLACE_JOB_SELECT}&is_active=eq.true&admin_removed=eq.false&seo_indexable=eq.true&status=in.(open,awarded,in_progress)&order=updated_at.desc&limit=1000`,
);

for (const page of [
  ...marketplaceProducts.map((row) => buildMarketplaceProductPage(row, { siteUrl: SITE_URL })),
  ...marketplaceJobs.map((row) => buildMarketplaceJobPage(row, { siteUrl: SITE_URL })),
]) {
  if (!page) continue;
  if (routes.some((r) => r.path === page.path)) continue;
  dynamicFamilyRoutes.push({
    path: page.path,
    title: page.title,
    description: page.description,
    priority: page.kind === "shop" ? "0.8" : "0.7",
    changefreq: "daily",
    ...(page.ogImage ? { ogImage: page.ogImage } : {}),
    structuredData: page.structuredData,
  });
  dynamicFamilyContent[page.path] = page.contentHtml;
}

routes.push(...dynamicFamilyRoutes);

// ── Template page metadata ─────────────────────────────────────────
// A template page is a real page with real dimensions, so its metadata says
// what the template sets up and what it produces. The hand-written one-liners
// ("Calculate paint needed for a standard living room") told a search engine
// nothing it could not read from the title.
const TEMPLATE_TYPE_LABEL = {
  paint: "Paint",
  tile: "Tile",
  screeding: "Screeding",
  pop: "POP Ceiling",
};

const fitDescription = (sentences, limit = 158) => {
  const clean = sentences
    .map((sentence) =>
      String(sentence || "")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter(Boolean)
    .map((sentence) => (/[.!?]$/.test(sentence) ? sentence : `${sentence}.`));
  let out = "";
  for (const sentence of clean) {
    const next = out ? `${out} ${sentence}` : sentence;
    if (next.length > limit && out) break;
    out = next;
  }
  return out;
};

for (const route of routes) {
  const match = /^\/templates\/([^/]+)$/.exec(route.path);
  if (!match) continue;
  const template = TEMPLATE_CATALOG.find((t) => t.slug === match[1]);
  if (!template) continue;
  const typeLabel = TEMPLATE_TYPE_LABEL[template.type] ?? template.type;
  route.title =
    route.title && route.title.includes(template.name)
      ? route.title
      : `${template.name} ${typeLabel} Calculator Template | FRELUX`;
  route.description = fitDescription([
    template.description || template.seoDescription,
    `Open the ${typeLabel.toLowerCase()} template to set rooms and openings`,
    `Prices come from the current market book`,
  ]);
}
Object.assign(contentMap, dynamicFamilyContent);

// Legal, company and account pages: their real text lives in React components, so
// the served HTML carried a one-line stub. These bodies summarise the same
// document and list its real section headings; the full text still renders.
Object.assign(contentMap, legalPageContent);

// Below this many words of real body copy, a tool page is rebuilt from its
// registry entry. The theoretical shell text (market hubs, breadcrumb) is not
// counted, so this measures content rather than chrome.
// The content audit treats 300 words as the floor for an indexable page. A
// template body rebuilt from its stored inputs clears that comfortably, so the
// threshold sits above the floor: a page that would land just under it is
// rebuilt rather than shipped thin.
const TOOL_BODY_MIN_WORDS = 320;

// Every catalog template needs a global page: the market pages canonicalise to
// it, link to it as the global version, and a catalog entry that exists only in
// the market layer leaves both of those pointing at a 404.
for (const t of TEMPLATE_CATALOG) {
  const path = `/templates/${t.slug}`;
  if (routes.some((r) => r.path === path)) continue;
  routes.push({
    path,
    title: `${t.name} | FRELUX template`,
    description: fitDescription([
      t.description || t.seoDescription,
      "Pre-set scope you can adjust before pricing",
    ]),
    priority: "0.6",
    changefreq: "monthly",
  });
}

// Global template pages carried the generated family blurb only: a name and one
// sentence, so all 40 read alike. Anything under the tool threshold is rebuilt
// with the template's real stored configuration and links to its type's
// siblings and to the market versions of itself.
{
  const wordCount = (html) =>
    String(html ?? "")
      .replace(/<[^>]+>/g, " ")
      .split(/\s+/)
      .filter(Boolean).length;
  let rebuilt = 0;
  for (const t of TEMPLATE_CATALOG) {
    const path = `/templates/${t.slug}`;
    if (wordCount(contentMap[path]) >= TOOL_BODY_MIN_WORDS) continue;
    const siblings = TEMPLATE_CATALOG.filter(
      (o) => o.type === t.type && o.slug !== t.slug,
    );
    contentMap[path] =
      `<h1>${t.name} template</h1>` +
      `<nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; <a href="/templates">Templates</a> &rsaquo; ${t.name}</nav>` +
      (t.description ? `<p>${t.description}</p>` : "") +
      renderTemplateInputs(t, "meters") +
      (t.inputs?.system === "polystyrene"
        ? renderPolystyreneTakeoff(t) + renderPolystyreneMaterials()
        : `<h2>What the estimate gives you</h2><p>The ${TEMPLATE_TYPE_LABEL[t.type] ?? t.type} calculator runs these settings through the deterministic engine for that discipline: measured quantities first, then the material and labour lines the quantities imply, priced from the market book for your currency. Nothing in the estimate is guessed by an AI.</p>` +
          `<h2>How the quantities are worked out</h2>` +
          `<p>Every figure on the priced run comes from the deterministic takeoff for this calculator, working from the dimensions above and the coverage rates the product states. Nothing in the arithmetic is generated text: the model reads a supplier document or a drawing when you upload one, and the engine does the measuring. Change a dimension and the material lines, the waste allowance and the labour hours all move with it.</p>` +
          `<h2>Materials this scope consumes</h2>` +
          `<p>The estimate prices these material roles for the scope above, each from the market's own price book:</p>` +
          `<ul>${(ROLES_BY_TYPE[t.type] ?? [])
            .map((role) => `<li>${ROLE_LABELS[role] ?? role}</li>`)
            .join("")}</ul>`) +
      `<h2>What it does not do</h2>` +
      `<p>It does not decide structural adequacy, choose products for you, or substitute another country's prices. Where a material has no verified local price, the line asks for your own figure and is labelled as entered. Confirm quantities and products with your supplier before buying.</p>` +
      `<h2>Units and currency</h2>` +
      `<p>Dimensions can be entered in metres, feet or inches; areas in square metres or square feet. Totals are shown in the currency of the market you run the estimate in, converted once at a stored rate so the figure you see is the figure you were quoted.</p>` +
      (siblings.length
        ? `<h2>Other ${(TEMPLATE_TYPE_LABEL[t.type] ?? t.type).toLowerCase()} templates</h2><ul>${siblings
            .slice(0, 8)
            .map(
              (o) =>
                `<li><a href="/templates/${o.slug}">${o.name}</a>${o.description ? `: ${o.description}` : ""}</li>`,
            )
            .join("")}</ul>`
        : "") +
      `<p><a href="/global-markets">Run this template in your market</a> &middot; <a href="/templates">All templates</a></p>`;
    rebuilt += 1;
  }
  console.log(
    `[prerender] template bodies rebuilt from stored inputs: ${rebuilt} pages`,
  );
}

console.log(
  `[prerender] dynamic families: ${paintColors.length} colours, ${colorPalettes.length} palettes, ${extraTemplates.length} extra templates`,
);

// Route content goes into #root for crawlers. React replaces it on mount, but
// until then it renders as bare HTML (no utility classes), which showed up as a
// flash of raw text on every reload. The shield is a plain-CSS branded cover
// that keeps that markup out of sight while the app boots, and lifts by itself
// after a few seconds so non-JavaScript visitors still reach the content.
// Alphabetical by country, matching the footer. The block appears on every
// page, so whichever market leads it reads as the site's home market; data
// order (Nigeria first in the registry) must not decide that.
const marketHubNav =
  `<nav aria-label="Market template hubs"><h2>Estimate templates by market</h2><ul>` +
  [...marketLandingRoutes]
    .sort((a, b) => a.countryName.localeCompare(b.countryName, "en"))
    .map(
      (m) =>
        `<li><a href="/market/${m.code.toLowerCase()}/templates">${escapeHtml(m.countryName)} estimates</a></li>`,
    )
    .join("") +
  `</ul></nav>`;

/**
 * Every indexable URL ships at least one heading.
 *
 * Families whose body is built from database rows (case studies, glossary,
 * prices, the Learn library) add their own copy only when rows exist. If a
 * table is empty at build time the page would otherwise go out as a shell with
 * no H1 at all, while still being advertised in the sitemap. This pass fills
 * that gap from the route's own title and nothing else.
 */
function withHeading(route, content) {
  if (typeof content === "string" && /<h1[\s>]/i.test(content)) return content;
  const heading = String(route.title || "")
    .split("|")[0]
    .replace(/\s*[–—-]\s*/g, ": ")
    .trim();
  if (!heading) return content;
  return `<h1>${escapeHtml(heading)}</h1>${content || ""}`;
}

const prerenderShell = (inner) =>
  `<div class="frelux-prerender"><div class="frelux-prerender__shield" aria-hidden="true">` +
  `<span class="frelux-prerender__mark">FRELUX SMART CALC</span>` +
  `<span class="frelux-prerender__bar"></span></div>${prerenderNoticeHtml}${inner}${marketHubNav}</div>`;

// ── Prerender ──────────────────────────────────────────────────────
const templatePath = join(distDir, "index.html");
if (!existsSync(templatePath)) {
  console.error("❌ dist/index.html not found. Run `vite build` first.");
  process.exit(1);
}

let templateHtml = readFileSync(templatePath, "utf-8");

// One read for the whole build: the same strip goes on every page.
const prerenderNotice = await fetchPrerenderNotice();
prerenderNoticeHtml = noticeStripHtml(prerenderNotice);
if (prerenderNoticeHtml) {
  console.log("  ✅ notice strip baked into the prerendered pages");
  // The machine-readable half: the strip's own meta tags. No
  // SpecialAnnouncement is emitted (see scripts/lib/notice-strip.mjs). It goes
  // into the shared template once, so every route carries the same notice head
  // as the same notice body.
  templateHtml = templateHtml.replace(
    "</head>",
    `${noticeHeadTags(prerenderNotice)}\n</head>`,
  );
}

// The Supabase client is reached only through a dynamic import, but the bundler
// still lists it in the entry's preload graph. Every visitor was therefore
// downloading 200 KB of client code before the first screen, and most visitors
// never sign in. Drop the hint: the module still loads the moment auth asks for
// it, just not before the page can be read. Same edit reaches the home page
// because every route is written from this template.
templateHtml = templateHtml.replace(
  /\s*<link[^>]*rel="modulepreload"[^>]*href="[^"]*supabase-vendor[^"]*"[^>]*>/g,
  "",
);
// Remove the old generic no-JavaScript fallback; route content is injected into #root.
templateHtml = templateHtml.replace(/<noscript>[\s\S]*?<\/noscript>/, "");
// Normalize URLs inside the template's own static JSON-LD blocks (index.html
// carries a hand-written structured-data block whose URLs must follow the
// same trailing-slash + non-redirect rules as the per-route data above).
templateHtml = templateHtml.replace(
  /(<script type="application\/ld\+json"[^>]*>)([\s\S]*?)(<\/script>)/g,
  (m, open, body, close) => open + normalizeSdUrls(body) + close,
);
let count = 0;

// Real per-market material prices for the template pages. Loaded once: the
// market template loop below writes 1,280 pages from the same three tables.
const marketPriceFacts = await loadMarketPriceFacts();
const marketBookDepth = await loadMarketBookDepth(fetchAll);
const tileMaterialFacts = loadTileMaterialFacts();
let priceFactPages = 0;
let unindexedMarketTemplatePages = 0;
let priceFactPagesForFamily = 0;
let indexedMarketHubs = 0;
let indexedMarketTemplatePages = 0;

const templatePriceSection = (market, template) => {
  const html =
    template.type === "tile"
      ? renderTilePriceFacts(tileMaterialFacts, market.code, market.countryName)
      : renderPriceFacts(
          marketPriceFacts,
          market.code,
          template.type,
          market.countryName,
          market.currency,
        );
  if (html) priceFactPages += 1;
  return html;
};

// ── Market × template pages (32 markets × curated templates) ────────
// Mirrors src/lib/templates-market.ts: every market gets a template hub and
// one page per curated template, each with its own canonical and hreflang
// family. These are prerendered so Google receives real HTML, not an SPA shell.
for (const m of marketLandingRoutes) {
  const hubPath = `/market/${m.code.toLowerCase()}/templates`;
  const marketPublished = hasFullBook(marketBookDepth, m.code);
  // A hub is only worth indexing when its children are: a list of withheld
  // pages is not a page a searcher wants to land on.
  const pageHasLocalPrices = (t) =>
    t.type === "tile"
      ? hasTilePrices(tileMaterialFacts, m.code)
      : hasVerifiedPrices(marketPriceFacts, m.code, t.type) ||
        hasCategoryPrices(marketPriceFacts, m.code, t.type);
  const indexableChildren = TEMPLATE_CATALOG.filter((t) =>
    isTemplatePageIndexable({ hasLocalPrices: pageHasLocalPrices(t) }),
  ).length;
  const hubIndexable = isHubIndexable(indexableChildren);
  if (hubIndexable) indexedMarketHubs += 1;
  routes.push({
    path: hubPath,
    ...(hubIndexable
      ? {}
      : {
          robots: "noindex, follow",
          canonical: `${SITE_URL}/templates/`,
        }),
    alternates: [
      { hreflang: "x-default", href: `${SITE_URL}/templates/` },
      ...marketLandingRoutes.map((mm) => ({
        hreflang: marketHreflang(mm.code),
        href: `${SITE_URL}/market/${mm.code.toLowerCase()}/templates/`,
      })),
    ],
    title: `Estimate Templates – ${m.countryName} | FRELUX`,
    description:
      `Paint, screeding, POP ceiling and tile estimate templates for ${m.countryName}, with dimensions in local units and costs in ${m.currency} (${m.currencySymbol}).`.slice(
        0,
        158,
      ),
    priority: "0.7",
    changefreq: "weekly",
    content:
      `<main><h1>Construction estimate templates for ${m.countryName}</h1>` +
      `<nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; <a href="/market/${m.code.toLowerCase()}/">${m.countryName}</a> &rsaquo; Templates</nav>` +
      `<p>These templates pre-fill a whole job: room sizes, ceiling heights, openings and coats for the common ${m.countryName} painting, screeding, POP ceiling and tiling scopes. Pick one, adjust what differs on site, and the estimate runs in ${m.currency} (${m.currencySymbol}) with ${m.countryName} material prices.</p>` +
      `<h2>What is priced in ${m.countryName} today</h2>` +
      `<p>${indexableChildren} of the ${TEMPLATE_CATALOG.length} templates below carry verified ${m.countryName} material prices right now: ${TEMPLATE_CATALOG.filter(
        (t) =>
          isTemplatePageIndexable({ hasLocalPrices: pageHasLocalPrices(t) }),
      )
        .map((t) => t.name)
        .join(
          ", ",
        )}. The rest run with your own entered prices, clearly marked, rather than borrowing another country's rate.</p>` +
      `<p>Local practice sets the quantities: ${m.blockName.toLowerCase()} wall units, ${m.cementBagKg} kg cement bags, ${m.electricalStandard} wiring at ${m.electricalVoltage}, and ${m.plumbingStandard} plumbing. A template from another market would measure a different wall.</p>` +
      `<h2>Local practice behind these estimates</h2>` +
      `<table><tbody>` +
      `<tr><th scope="row">Wall unit</th><td>${m.blockName} (${m.blockLengthMm} x ${m.blockHeightMm} x ${m.blockWidthMm} mm)</td></tr>` +
      `<tr><th scope="row">Cement bag</th><td>${m.cementBagKg} kg</td></tr>` +
      `<tr><th scope="row">Electrical</th><td>${m.electricalStandard} at ${m.electricalVoltage}, ${m.electricalWiring}</td></tr>` +
      `<tr><th scope="row">Plumbing</th><td>${m.plumbingStandard}, ${m.plumbingSupply}</td></tr>` +
      `<tr><th scope="row">Price book</th><td>${marketBookDepth.get(m.code) ?? 0} stored ${m.currency} rows</td></tr>` +
      `</tbody></table>` +
      `<h2>The full template list</h2>` +
      `<ul>` +
      TEMPLATE_CATALOG.map(
        (t) => `<li><a href="${hubPath}/${t.slug}/">${t.name}</a></li>`,
      ).join("") +
      `</ul><h2>Before you start</h2><p>Check the room measurements and the number of coats. FRELUX applies two coats as standard, and quantities are shown in the units used on ${m.countryName} sites rather than in a generic metric table.</p>` +
      `<ul><li><a href="/market/${m.code.toLowerCase()}/">${m.countryName} market overview</a></li><li><a href="/construction-tools/">All FRELUX calculators</a></li><li><a href="/prices/">Material price intelligence</a></li></ul></main>`,
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: `Estimate templates for ${m.countryName}`,
        url: `${SITE_URL}${hubPath}`,
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: m.countryName,
            item: `${SITE_URL}/market/${m.code.toLowerCase()}`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: "Templates",
            item: `${SITE_URL}${hubPath}`,
          },
        ],
      },
    ],
  });
  for (const t of TEMPLATE_CATALOG) {
    const path = `${hubPath}/${t.slug}`;
    // A board ceiling consumes joint filler, paint, abrasive and sand, not
    // cement and aggregate, so it prices from its own role family.
    const isPs = t.inputs?.system === "polystyrene";
    const priceFamily = isPs ? PS_ROLE_FAMILY : t.type;
    const priced = { ...t, type: priceFamily };
    const priceSection = templatePriceSection(m, priced);
    const hasLocalPrices = pageHasLocalPrices(priced);
    const categorySection =
      t.type === "tile"
        ? ""
        : renderCategoryPrices(
            marketPriceFacts,
            m.code,
            priceFamily,
            m.countryName,
          );
    // The page's own evidence decides: a verified local price for a material
    // this template consumes makes the page local, and it is indexed with its
    // own price table. Without one it is the canonical template wearing a
    // country name, so it points there instead.
    const indexable = isTemplatePageIndexable({ hasLocalPrices });
    if (!indexable) unindexedMarketTemplatePages += 1;
    if (hasLocalPrices) priceFactPagesForFamily += 1;
    if (indexable) indexedMarketTemplatePages += 1;
    routes.push({
      path,
      ...(indexable
        ? {}
        : {
            robots: "noindex, follow",
            canonical: `${SITE_URL}/templates/${t.slug}/`,
          }),
      alternates: [
        { hreflang: "x-default", href: `${SITE_URL}/templates/${t.slug}/` },
        ...marketLandingRoutes.map((mm) => ({
          hreflang: marketHreflang(mm.code),
          href: `${SITE_URL}/market/${mm.code.toLowerCase()}/templates/${t.slug}/`,
        })),
      ],
      title: `${t.name} Template – ${m.countryName} | FRELUX`,
      description:
        `${t.description || t.seoDescription || t.name}. Run it in ${m.countryName} with ${m.currency} (${m.currencySymbol}) prices from the local material price book.`.slice(
          0,
          158,
        ),
      priority: "0.6",
      changefreq: "monthly",
      content:
        `<main><h1>${t.name} template for ${m.countryName}</h1>` +
        `<nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; <a href="/market/${m.code.toLowerCase()}/">${m.countryName}</a> &rsaquo; <a href="${hubPath}/">Templates</a> &rsaquo; ${t.name}</nav>` +
        (t.description ? `<p>${t.description}</p>` : "") +
        `<h2>What this template sets up</h2><p>` +
        (isPs
          ? `${t.name} pre-fills a board ceiling rather than a plaster one: a stocked board size, a thickness, a fixing method and a design, which is everything the take-off needs. You adjust the room, the board and the method, and the quantities follow from those choices.`
          : `${t.name} pre-fills the scope for this kind of ${t.type} job so you start from realistic dimensions instead of a blank form. You still adjust every measurement, opening and coat before the estimate runs.`) +
        `</p>` +
        renderTemplateInputs(t, m.code === "US" ? "feet" : "meters") +
        (isPs ? renderPolystyreneTakeoff(t) : "") +
        `<h2>${m.countryName} units and pricing</h2><p>Quantities follow ${m.countryName} practice - ${m.blockName.toLowerCase()}, ${m.cementBagKg} kg cement bags, ${m.electricalStandard} wiring at ${m.electricalVoltage} - and costs are shown in ${m.currency} (${m.currencySymbol}). Where the price book holds a verified local material price it is used directly; otherwise the line is marked as a reference rate.</p>` +
        `<p>On site, that means measuring in the units ${m.countryName} trades use and checking the material specification against what your supplier actually stocks, because a block or a bag that matches the label but not the size changes the quantity.</p>` +
        priceSection +
        categorySection +
        `<h2>What moves the number in ${m.countryName}</h2>` +
        (isPs
          ? `<p>Four things decide a board ceiling: the measured surface including any drop faces, the wastage the design produces, the board size and thickness your ${m.countryName} supplier actually stocks, and the unit price you enter. A price change moves the cost only; the quantity of board, tape, adhesive and putty is fixed by the geometry.</p>`
          : `<p>Three things decide this estimate: how much surface the ${t.type} scope actually covers once openings are deducted, how many coats the spec calls for, and whether your supplier's ${m.currency} price is the one stored in the book today. Waste allowance is added from the template, not guessed at the till.</p>`) +
        `<p>Costs stay in ${m.currency} (${m.currencySymbol}) end to end, so the figure you read here is the figure the estimate uses, with no conversion step between the page and the total.</p>` +
        `<h2>Run it</h2><ul><li><a href="${hubPath}/">All templates for ${m.countryName}</a></li><li><a href="/templates/${t.slug}/">${t.name} (global version)</a></li><li><a href="/market/${m.code.toLowerCase()}/">${m.countryName} market page</a></li><li><a href="/construction-tools/">All FRELUX calculators</a></li></ul></main>`,
      structuredData: [
        {
          "@context": "https://schema.org",
          "@type": "TechArticle",
          headline: `${t.name} (${m.countryName})`,
          author: { "@type": "Organization", name: "FRELUX" },
          publisher: { "@type": "Organization", name: "FRELUX" },
          url: `${SITE_URL}${path}`,
        },
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
            {
              "@type": "ListItem",
              position: 2,
              name: m.countryName,
              item: `${SITE_URL}/market/${m.code.toLowerCase()}`,
            },
            {
              "@type": "ListItem",
              position: 3,
              name: "Templates",
              item: `${SITE_URL}${hubPath}`,
            },
            {
              "@type": "ListItem",
              position: 4,
              name: t.name,
              item: `${SITE_URL}${path}`,
            },
          ],
        },
      ],
    });
  }
}

console.log(
  `[prerender] market template pages carrying stored local prices: ${priceFactPages}` +
    `, withheld as a duplicate layer: ${unindexedMarketTemplatePages}` +
    ` (of which ${priceFactPagesForFamily} carry verified local prices)` +
    `, indexed: ${indexedMarketTemplatePages} template page(s), ${indexedMarketHubs} hub(s)`,
);

// ── Market landing pages (Phase 3 globalization, 2026-10-27) ────────
// One data-addressable SEO lander per market, built from the same
// bundle data the calculators use. Canonical English URLs; locale
// variants serve translated UI through the /<lang>/ prefix routing.
for (const m of marketLandingRoutes) {
  const path = `/market/${m.code.toLowerCase()}`;
  routes.push({
    path,
    title: marketLandingTitle(m.countryName),
    description: marketLandingDescription(m),
    priority: "0.8",
    changefreq: "monthly",
    structuredData: [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: `FRELUX Construction Calculator (${m.countryName})`,
        applicationCategory: "CalculatorApplication",
        operatingSystem: "Web",
        offers: { "@type": "Offer", price: "0", priceCurrency: m.currency },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: m.countryName,
            item: `${SITE_URL}${path}`,
          },
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: `What is the standard wall block size in ${m.countryName}?`,
            acceptedAnswer: {
              "@type": "Answer",
              text: `The default wall unit in the FRELUX ${m.countryName} market profile is the ${m.blockName}, ${m.blockLengthMm} x ${m.blockHeightMm} x ${m.blockWidthMm} mm. The calculators use this size for block and mortar quantities; always confirm the actual unit with your supplier.`,
            },
          },
          {
            "@type": "Question",
            name: `What electrical standards does FRELUX use for ${m.countryName}?`,
            acceptedAnswer: {
              "@type": "Answer",
              text: `Electrical quantity takeoffs for ${m.countryName} follow ${m.electricalStandard} at ${m.electricalVoltage}. FRELUX produces material takeoffs, not certified electrical designs - consult a licensed local electrician.`,
            },
          },
        ],
      },
    ],
  });
}

// The Learn library is a database index. When the articles could not be read
// the page still exists (so internal links do not break) but it holds no list,
// so it is withheld from the index rather than published as an empty index.
{
  const libRoute = routes.find((r) => r.path === "/learn/library");
  const libWords = String(contentMap["/learn/library"] ?? "")
    .replace(/<[^>]+>/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  if (libRoute && libWords < 150) {
    libRoute.robots = "noindex, follow";
    libRoute.canonical = `${SITE_URL}/learn/`;
    console.log(
      `[prerender] /learn/library withheld: ${libWords} words, article rows unavailable at build time`,
    );
  }
}

// Market landers: the curated copy is shared scaffolding, so each page gains
// the two things that are genuinely local and verifiable - the block count its
// own wall unit produces per square metre, and the material prices stored for
// that market. Both differ per country, which is what keeps thirty-two pages
// from being one page with thirty-two names.
for (const route of routes) {
  const hit = /^\/market\/([a-z]{2})$/.exec(route.path);
  if (!hit) continue;
  const m = marketLandingRoutes.find(
    (row) => row.code.toLowerCase() === hit[1],
  );
  if (!m) continue;
  const lengthM = m.blockLengthMm / 1000;
  const heightM = m.blockHeightMm / 1000;
  const joint = 0.01;
  const blocksPerSqm = 1 / ((lengthM + joint) * (heightM + joint));
  const per100 = Math.ceil(blocksPerSqm * 100 * 1.05);
  const extra =
    `<h2>Blockwork in ${m.countryName}</h2>` +
    `<p>With the ${m.blockName} used in this market and a 10 mm joint, one square metre of wall takes about ` +
    `${blocksPerSqm.toFixed(2)} blocks. A 100 m2 wall therefore needs roughly ${per100} blocks once 5% cutting and breakage is allowed, before any openings are deducted.</p>` +
    templatePriceSection(m, { type: "paint" });
  contentMap[route.path] =
    `${contentMap[route.path] ?? route.content ?? ""}${extra}`;
}

// Reciprocal hreflang: the global template page declares its 32 market
// variants so the family is discoverable from either direction.
for (const route of routes) {
  // The hub (/templates) takes part too: market hubs name it as x-default,
  // so without its own list the return link was missing.
  const m = /^\/templates(?:\/([^/]+))?$/.exec(route.path);
  if (!m || route.alternates) continue;
  const tail = m[1] ? `${m[1]}/` : "";
  route.alternates = [
    { hreflang: "x-default", href: `${SITE_URL}${route.path}/` },
    ...marketLandingRoutes.map((mm) => ({
      hreflang: marketHreflang(mm.code),
      href: `${SITE_URL}/market/${mm.code.toLowerCase()}/templates/${tail}`,
    })),
  ];
}

// Four calculators shipped in the catalogue but never prerendered: the build
// sitemap listed them at priority 0.9 while the served page was the bare SPA
// shell, so a crawler was handed a URL with no title, no body and no schema.
{
  const late = [
    { path: "/fence-block-calculator", name: "Fence Block Calculator" },
    { path: "/german-floor-calculator", name: "German Floor Calculator" },
    { path: "/renovation-estimator", name: "Renovation Estimator" },
    { path: "/window-blind-calculator", name: "Window Blind Calculator" },
  ];
  for (const t of late) {
    if (routes.some((r) => r.path === t.path)) continue;
    routes.push({
      path: t.path,
      title: t.name,
      description: `${t.name}: quantities from your own measurements, free and no account needed.`,
      priority: "0.9",
      changefreq: "monthly",
      structuredData: [
        {
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: t.name,
          url: `${SITE_URL}${t.path}/`,
          applicationCategory: "CalculatorApplication",
          operatingSystem: "Web",
          inLanguage: "en",
          offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
            description: "Free to use, no account required.",
          },
        },
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              name: "Home",
              item: `${SITE_URL}/`,
            },
            {
              "@type": "ListItem",
              position: 2,
              name: "Construction Tools",
              item: `${SITE_URL}/construction-tools/`,
            },
            {
              "@type": "ListItem",
              position: 3,
              name: t.name,
              item: `${SITE_URL}${t.path}/`,
            },
          ],
        },
      ],
    });
  }
}

// FAQ surfaces (2026-11-01): the hub and all 62 answer pages ship as static
// HTML carrying the article body and FAQPage data, because most AI crawlers and
// several search crawlers do not run JavaScript. The payload is generated from
// the same registries the pages render from, so the static copy cannot drift.
const faqContentByPath = {};
for (const faqRoute of faqPrerenderRoutes) {
  faqContentByPath[faqRoute.path] = faqRoute.content;
  const existing = routes.find((route) => route.path === faqRoute.path);
  if (existing) {
    existing.structuredData = [
      ...(existing.structuredData ?? []),
      ...faqRoute.structuredData,
    ];
    continue;
  }
  routes.push({
    path: faqRoute.path,
    title: faqRoute.title,
    description: faqRoute.description,
    priority: "0.7",
    changefreq: "monthly",
    structuredData: faqRoute.structuredData,
  });
}

// The tool registry is the single source for a calculator's listing copy: the
// hydrated page reads toolSeoTitle()/toolSeoDescription() from it, so the
// prerendered <title> must come from the same place or the two disagree about
// what the page is. Hand-written catalogue copy only survives where no registry
// entry exists.
{
  const byPath = new Map(loadToolRegistry().map((t) => [t.path, t]));
  // Both slugs that used to be listed twice are 301s now, so every route in
  // this array is a page that is actually served.
  const aliases = new Set();
  let aligned = 0;
  for (const route of routes) {
    if (aliases.has(route.path)) continue;
    const tool = byPath.get(route.path);
    if (!tool) continue;
    const title = toolSeoTitle(tool);
    const description = toolSeoDescription(tool);
    if (route.title === title && route.description === description) continue;
    route.title = title;
    route.description = description;
    aligned += 1;
  }
  console.log(
    `[prerender] listing copy aligned to the tool registry: ${aligned} routes`,
  );
}

// Apply shared listing copy so static HTML and hydrated useSeo() agree on
// titles and descriptions for hubs, guides, legal pages and room templates.
{
  let sharedApplied = 0;
  for (const route of routes) {
    const shared = listingCopyFor(route.path);
    if (!shared) continue;
    if (
      route.title === shared.title &&
      route.description === shared.description
    )
      continue;
    route.title = shared.title;
    route.description = shared.description;
    sharedApplied += 1;
  }
  console.log(
    `[prerender] shared listing copy aligned: ${sharedApplied} routes`,
  );
}

// Keep every route title free of the retired long suffix and within the
// display width where possible without cutting the subject.
const TITLE_LIMIT = 60;
for (const route of routes) {
  let t = (route.title ?? "")
    .replace(/\s*\|\s*FRELUX SMART CALC$/i, "")
    .replace(/:\s*FRELUX SMART CALC$/i, "")
    .trim();
  const shortBrand = " | FRELUX";
  if (
    t.length > TITLE_LIMIT &&
    t.endsWith(shortBrand) &&
    t.length - shortBrand.length > 20
  ) {
    t = t.slice(0, -shortBrand.length).trim();
  }
  route.title = t;
}

// Tool pages whose static body is a sentence and no links. Anything under the
// threshold is rebuilt from the registry (the same strings the page renders)
// plus real internal links: its guide, its sibling tools and the directory.
// A page that already carries a real body is left alone.
{
  const faqSlugs = Object.keys(contentMap)
    .filter((key) => key.startsWith("/faq/"))
    .map((key) => key.slice("/faq/".length).replace(/\/$/, ""));
  const detailPages = buildToolPageContent(loadToolRegistry(), { faqSlugs });
  const wordCount = (html) =>
    String(html)
      .replace(/<[^>]+>/g, " ")
      .split(/\s+/)
      .filter(Boolean).length;
  let rebuilt = 0;
  for (const [path, entry] of Object.entries(detailPages)) {
    const existing = contentMap[path];
    if (wordCount(existing ?? "") >= TOOL_BODY_MIN_WORDS) continue;
    contentMap[path] = entry.html;
    rebuilt += 1;
  }
  console.log(
    `[prerender] tool bodies rebuilt from registry: ${rebuilt} pages under ${TOOL_BODY_MIN_WORDS} words`,
  );
}

// ── Calculator guides and article → calculator links (2026-12-04) ──────
// Search Console showed the Learn and FAQ pages taking every click while the
// calculators drew almost no impressions. Two causes in the served HTML:
//  1. A calculator's own guide (method, worked example, coverage table, FAQ)
//     rendered only in React, so the static page was a ~300-word template
//     shared by every tool. The guide now ships in the HTML of its route.
//  2. No Learn article linked to the calculator that does its arithmetic, so
//     the pages Google already ranks passed nothing to the tools. Every English
//     article now names its calculators near the top of the body.
{
  let guided = 0;
  for (const [path, html] of Object.entries(calculatorGuideHtml)) {
    const existing = contentMap[path];
    if (!existing || existing.includes(html.slice(0, 80))) continue;
    contentMap[path] =
      existing.replace(/<\/main>\s*$/, "") +
      html +
      (/<\/main>\s*$/.test(existing) ? "</main>" : "");
    guided += 1;
    // The guide's questions join the route's single FAQPage (emitted as
    // id="faq-structured-data" when the page is written), never a second one.
    const faqs = calculatorGuideFaqs[path] ?? [];
    if (faqs.length === 0) continue;
    const existingQs = faqSchemaByPath[path] ?? [];
    const asked = new Set(
      existingQs.map((q) => String(q.q).trim().toLowerCase()),
    );
    const merged = [...existingQs];
    for (const f of faqs) {
      const key = f.question.trim().toLowerCase();
      if (asked.has(key)) continue;
      asked.add(key);
      merged.push({ q: f.question, a: f.answer });
    }
    faqSchemaByPath[path] = merged;
    // A route that also declares its own FAQPage would now publish two;
    // fold that one into the merged list as well and drop it.
    const route = routes.find((r) => r.path === path);
    if (route?.structuredData) {
      route.structuredData = route.structuredData.filter((d) => {
        if (!d || d["@type"] !== "FAQPage") return true;
        for (const q of d.mainEntity ?? []) {
          const key = String(q.name).trim().toLowerCase();
          if (asked.has(key)) continue;
          asked.add(key);
          merged.push({ q: q.name, a: q.acceptedAnswer?.text ?? "" });
        }
        return false;
      });
    }
  }
  console.log(
    `[prerender] calculator guides added to static HTML: ${guided} pages`,
  );

  const registryByPath = new Map(loadToolRegistry().map((t) => [t.path, t]));
  const isArticle = (p) =>
    /^\/learn\/(?!category\/|library$)[^/]+$/.test(p) ||
    /^\/learn\/wall-finishing\/[a-z]{2}\/[^/]+$/.test(p);
  let linked = 0;
  for (const [path, html] of Object.entries(contentMap)) {
    if (!isArticle(path) || typeof html !== "string") continue;
    if (html.includes('aria-label="Calculators for this topic"')) continue;
    const slug = path.split("/").pop();
    const title = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? "").replace(
      /<[^>]+>/g,
      "",
    );
    const tools = toolPathsForArticle({ slug, title })
      .map((p) => registryByPath.get(p))
      .filter(Boolean);
    if (tools.length === 0) continue;
    const aside =
      `<aside aria-label="Calculators for this topic"><h2>Work out the quantities</h2><ul>` +
      tools
        .map(
          (t) =>
            `<li><a href="${t.path}/">${escapeHtml(toolAnchorText(t))}</a>: ${escapeHtml(t.does)}</li>`,
        )
        .join("") +
      `</ul></aside>`;
    // After the first paragraph of the body, so the link sits in the opening
    // screen of the article rather than below the fold.
    const navEnd = html.indexOf("</nav>");
    const firstP = html.indexOf("</p>", navEnd < 0 ? 0 : navEnd);
    contentMap[path] =
      firstP >= 0
        ? html.slice(0, firstP + 4) + aside + html.slice(firstP + 4)
        : html + aside;
    linked += 1;
  }
  console.log(
    `[prerender] learn articles linked to their calculators: ${linked} pages`,
  );
}

// Tool directory pages: the registry is the only honest source for what each
// tool does, so the category and directory bodies are generated from it rather
// than from a hand-written blurb that can drift from the calculators.
{
  const toolPages = buildToolsDirectoryContent(loadToolRegistry());
  for (const route of routes) {
    const entry = toolPages[route.path];
    if (entry) {
      route.content = entry.html;
      // The generated directory body replaces the generic one-sentence blurb:
      // it lists the real tools with their real inputs and outputs.
      contentMap[route.path] = entry.html;
      console.log(
        `[prerender] tool directory body for ${route.path}: ${
          entry.html
            .replace(/<[^>]+>/g, " ")
            .split(/\s+/)
            .filter(Boolean).length
        } words`,
      );
    }
  }
}

// ── Pre-write SEO pass (2026-12-03) ───────────────────────────────────
// 1. Alias URLs (a router <Navigate> or an edge 301) were prerendered as
//    indexable, self-canonical copies of their target, so Google saw dozens of
//    duplicates and the sitemap listed URLs that redirect. Each alias now points
//    its canonical at the target and is noindex, follow, which also keeps it out
//    of the sitemap (generate-sitemap.mjs drops noindex manifest entries).
// 2. Descriptions past the display width are cut on a sentence or word boundary.
// 3. Every indexable page gets a BreadcrumbList and a WebPage/CollectionPage
//    entry when it does not already carry one, describing that page only.
{
  const aliasTargets = loadRouteAliases();
  const byPath = new Map(routes.map((r) => [normalizePath(r.path), r]));
  const canonicalFor = (p) => `${SITE_URL}${p}${p === "/" ? "" : "/"}`;
  const shortName = (route, segment) => {
    const raw = String(route?.title || "")
      .split(/\s+[|–—]\s+/)[0]
      .trim();
    if (raw) return raw;
    return segment
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
  };
  const COLLECTION =
    /^\/(construction-tools|tools|templates|marketplace|marketplace\/category\/[^/]+|guides|blog|articles|prices|colours|colors|palettes)$/;
  const typesOf = (sd) =>
    new Set(
      (sd || []).flatMap((x) => [
        ...[x?.["@type"]].flat(),
        ...(x?.["@graph"] || []).flatMap((g) => [g?.["@type"]].flat()),
      ]),
    );
  let aliasCount = 0;
  let clamped = 0;
  let crumbs = 0;
  let pages = 0;
  for (const route of routes) {
    // Sparse arrays (a skipped conditional schema) leave holes that the writer
    // would hand to JSON.stringify as undefined.
    if (Array.isArray(route.structuredData)) {
      route.structuredData = route.structuredData.filter(Boolean);
    }
    const p = normalizePath(route.path);
    const target = p && p !== "/" ? aliasTargets.get(p) : undefined;
    if (target) {
      const targetRoute = byPath.get(target);
      route.canonical = canonicalFor(target);
      route.robots = "noindex, follow";
      if (targetRoute?.title) route.title = targetRoute.title;
      if (targetRoute?.description) route.description = targetRoute.description;
      route.structuredData = [];
      const label = shortName(targetRoute, target.split("/").pop() || "page");
      const notice = `<main><h1>${label}</h1><p>This address has moved. Open <a href="${target}${target === "/" ? "" : "/"}">${label}</a>.</p></main>`;
      route.content = notice;
      contentMap[route.path] = notice;
      aliasCount += 1;
    }
    if (route.description && route.description.length > 160) {
      route.description = clampDescription(route.description, 160);
      clamped += 1;
    }
    if (
      target ||
      String(route.robots ?? "").startsWith("noindex") ||
      !p ||
      p === "/" ||
      p.includes(":")
    )
      continue;

    const sd = route.structuredData ? [...route.structuredData] : [];
    const types = typesOf(sd);
    if (!types.has("BreadcrumbList")) {
      const segments = p.split("/").filter(Boolean);
      const itemListElement = [
        {
          "@type": "ListItem",
          position: 1,
          name: "Home",
          item: `${SITE_URL}/`,
        },
      ];
      let acc = "";
      for (const seg of segments) {
        acc += `/${seg}`;
        const r = byPath.get(acc);
        // Skip intermediate segments that are not pages of their own.
        if (!r && acc !== p) continue;
        itemListElement.push({
          "@type": "ListItem",
          position: itemListElement.length + 1,
          name: acc === p ? shortName(route, seg) : shortName(r, seg),
          item: canonicalFor(acc),
        });
      }
      sd.push({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement,
      });
      crumbs += 1;
    }
    const pageTypes = [
      "WebPage",
      "CollectionPage",
      "Article",
      "BlogPosting",
      "FAQPage",
      "AboutPage",
      "ContactPage",
      "ItemPage",
      "ProfilePage",
    ];
    if (!pageTypes.some((t) => types.has(t))) {
      sd.push({
        "@context": "https://schema.org",
        "@type": COLLECTION.test(p) ? "CollectionPage" : "WebPage",
        name: route.title,
        description: route.description,
        url: canonicalFor(p),
        isPartOf: { "@type": "WebSite", name: "FRELUX", url: `${SITE_URL}/` },
      });
      pages += 1;
    }
    route.structuredData = sd;
  }
  // Pages with nothing to say yet are not offered to search engines. They stay
  // reachable and followable, and public/_headers carries the same rule as an
  // X-Robots-Tag so a hydrated page cannot talk its way back into the index.
  let thinCount = 0;
  for (const route of routes) {
    if (!isThinPage(route.path)) continue;
    if (String(route.robots ?? "").startsWith("noindex")) continue;
    route.robots = "noindex, follow";
    thinCount += 1;
  }
  console.log(
    `[prerender] SEO pass: ${aliasCount} aliases canonicalised to their target (noindex, follow), ${thinCount} thin page(s) noindexed, ${clamped} descriptions shortened, ${crumbs} breadcrumbs added, ${pages} page schemas added`,
  );
}

// ── The drywall page states the trade it actually covers (2026-12-05) ──
// The registry blurb described "partitions" only, so the prerendered copy never
// mentioned the ceiling, the channels or the packs. One engine answers all of
// it, and the page now says so, with the packs by market and the rule for a
// missing rate.
{
  const path = "/drywall-calculator";
  contentMap[path] = renderDrywallPage();
  const existing = routes.find((route) => route.path === path);
  const entry = {
    path,
    title: "Drywall and Ceiling Calculator: Boards, Studs, Channels | FRELUX",
    description:
      "Drywall and ceiling calculator: boards, metal studs, track, furring channel, screws, tape and joint compound in your market's own packs.",
    priority: "0.9",
    changefreq: "monthly",
    keywords:
      "drywall calculator, gypsum partition calculator, ceiling furring channel calculator, metal stud calculator, joint compound calculator",
  };
  if (existing) Object.assign(existing, entry);
  else routes.push(entry);
  console.log(`  ✅ Drywall page copy: ${PACK_ROWS.length} market pack rows`);
}

// ── Material price index: one static page per page of figures (2026-12-05) ──
// The index is a React page, so a crawler saw a shell. Each page is now written
// as a real file with the published medians in plain HTML, and each carries its
// own title and canonical so the pages never compete with one another.
{
  const MARKET = "NG";
  const rows = await loadIndexRows({
    supabaseUrl: SUPABASE_URL,
    apiKey: SUPABASE_ANON_KEY,
    market: MARKET,
  });
  const published = rows.filter((row) => row.published);
  const paged = paginateRows(published, 1, PRICE_INDEX_PAGE_SIZE);
  const marketFigures = published.filter((row) => row.marketFigure).length;
  const updatedAt = new Date().toISOString().slice(0, 10);

  for (let page = 1; page <= paged.pageCount; page += 1) {
    const slice = paginateRows(published, page, PRICE_INDEX_PAGE_SIZE);
    const path = pagePath(page);
    contentMap[path] = renderIndexPage({
      rows: slice.rows,
      page,
      pageCount: paged.pageCount,
      market: MARKET,
      updatedAt,
    });

    const existing = routes.find((route) => route.path === path);
    const entry = {
      path,
      title:
        page === 1
          ? "Material Price Index: Nigeria"
          : `Material Price Index: Nigeria, page ${page} of ${paged.pageCount}`,
      description:
        page === 1
          ? "Construction material prices recorded in Nigeria: median, sale unit, source count and last observed date. Published only when three independent prices agree."
          : `Page ${page} of ${paged.pageCount} of recorded Nigerian construction material prices, each with its median, sale unit, independent source count and last observed date.`,
      priority: page === 1 ? "0.7" : "0.4",
      changefreq: "daily",
    };
    if (existing) Object.assign(existing, entry);
    else routes.push(entry);
  }
  console.log(
    `  ✅ Price index: ${published.length} prices (${marketFigures} market figures) across ${paged.pageCount} static page(s)`,
  );
}

// ── Discussions (2027-01-03) ──
// Reading is public, so every answered thread is served to crawlers as plain
// HTML with its replies, DiscussionForumPosting markup and breadcrumbs. A
// thread with no reply is never prerendered or listed: the database keeps it
// out of discussion_indexable_threads until someone answers it.
{
  const rpc = async (fn, args) => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return [];
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
        method: "POST",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(args),
      });
      if (!res.ok) {
        console.warn(`[prerender] ${fn} skipped: HTTP ${res.status}`);
        return [];
      }
      return await res.json();
    } catch (err) {
      console.warn(`[prerender] ${fn} skipped:`, err.message);
      return [];
    }
  };
  const upsertRoute = (entry) => {
    const existing = routes.find((route) => route.path === entry.path);
    if (existing) Object.assign(existing, entry);
    else routes.push(entry);
  };
  const countries = await dbRows(
    "discussion_countries",
    "select=code,name,slug,status&status=eq.live&order=sort_order",
  );
  let threadPages = 0;
  for (const country of countries) {
    const boards = await rpc("discussion_board_overview", { p_country: country.code });
    const indexable = await rpc("discussion_indexable_threads", {
      p_country: country.code,
      p_limit: 2000,
    });
    if (country.code === "NG" && contentMap["/"]) {
      // Newest answered first, as the live homepage section orders them.
      const newest = [...indexable].sort((a, b) =>
        String(b.last_activity_at).localeCompare(String(a.last_activity_at)),
      );
      contentMap["/"] += renderHomeDiscussionsHtml({
        countrySlug: country.slug,
        countryName: country.name,
        threads: newest,
      });
    }
    const hubPath = `/discussions/${country.slug}`;
    contentMap[hubPath] = renderHubHtml({ countrySlug: country.slug, countryName: country.name, boards });
    upsertRoute({
      path: hubPath,
      title: `${country.name} Building Forum: Material Prices, Costs, Contractors | FRELUX`,
      description: `Ask builders in ${country.name}: cement, rod and sand prices by state, the cost of building a house, building problems, contractor reviews, finishing and land documents.`,
      priority: "0.8",
      changefreq: "daily",
      structuredData: [
        discussionBreadcrumbs(SITE_URL, [
          { name: "Home", path: "/" },
          { name: "Discussions", path: "/discussions" },
          { name: country.name, path: hubPath },
        ]),
      ],
    });
    for (const board of boards) {
      const inBoard = indexable.filter((t) => t.board_slug === board.slug);
      const path = discussionBoardPath(country.slug, board.slug);
      contentMap[path] = renderBoardHtml({
        countrySlug: country.slug,
        board,
        threads: inBoard.map((t) => ({ slug: t.thread_slug, title: t.title, reply_count: 1 })),
      });
      upsertRoute({
        path,
        title: boardSeoTitle(board.name),
        description: board.description,
        priority: "0.7",
        changefreq: "daily",
        ...(inBoard.length === 0 ? { robots: "noindex, follow" } : {}),
        structuredData: boardStructuredData({
          siteUrl: SITE_URL,
          countrySlug: country.slug,
          countryName: country.name,
          board,
          threads: inBoard.map((t) => ({ slug: t.thread_slug, title: t.title })),
        }),
      });
    }
    for (const row of indexable) {
      const [thread] = await rpc("discussion_thread_by_slug", {
        p_country: country.code,
        p_board: row.board_slug,
        p_slug: row.thread_slug,
      });
      if (!thread || !thread.indexable || thread.is_deleted) continue;
      const replies = await rpc("discussion_thread_replies", { p_thread: thread.id });
      const path = discussionThreadPath(country.slug, row.board_slug, thread.slug);
      contentMap[path] = renderThreadHtml({
        countrySlug: country.slug,
        boardSlug: row.board_slug,
        boardName: thread.board_name,
        thread,
        replies,
        toolHref: thread.board_tool_slug,
        toolLabel: thread.board_tool_label,
      });
      upsertRoute({
        path,
        title: threadSeoTitle(thread.title, country.name),
        description: threadSeoDescription(thread, thread.location_name),
        priority: "0.6",
        changefreq: "weekly",
        structuredData: threadStructuredData({
          siteUrl: SITE_URL,
          countrySlug: country.slug,
          countryName: country.name,
          boardSlug: row.board_slug,
          boardName: thread.board_name,
          thread,
          replies,
        }),
      });
      threadPages += 1;
    }
  }
  console.log(`  ✅ Discussions: ${threadPages} answered thread page(s) prerendered`);
}

// ── Nigeria building material prices guide (2027-01-01) ──
// Same price-book rows the React page reads, baked into plain HTML so search
// engines and people quoting the figures see them without JavaScript.
{
  const materials = await dbRows(
    "estimation_materials",
    `select=id,slug,name&is_active=eq.true&slug=in.(${NG_PRICE_GUIDE_SLUGS.join(",")})`,
  );
  const ids = materials.map((m) => m.id);
  const prices = ids.length
    ? await dbRows(
        "estimation_prices",
        `select=ref_id,price,currency,market,effective_date,is_active,price_type,verification_status,origin,price_source&market=eq.NG&is_active=eq.true&price_type=eq.material&ref_id=in.(${ids.join(",")})`,
      )
    : [];
  const rows = buildGuideRows(materials, prices);
  const updated = guideUpdatedOn(rows);
  const cement = rows.find((r) => r.slug === "cement-per-bag");
  contentMap[NG_PRICE_GUIDE_PATH] = renderGuideHtml({ rows, siteUrl: SITE_URL });
  const entry = {
    path: NG_PRICE_GUIDE_PATH,
    title: `Building Material Prices in Nigeria${updated ? `, ${monthYear(updated)}` : ""}: Cement, Blocks, Iron Rods`,
    description: `Current Nigerian prices for cement${cement ? ` (${formatNaira(cement.price)} a 50 kg bag)` : ""}, sandcrete blocks, iron rods, sand, granite and roofing sheets, from the FRELUX price book, each with its unit and date.`,
    priority: "0.9",
    changefreq: "weekly",
  };
  const existing = routes.find((route) => route.path === NG_PRICE_GUIDE_PATH);
  if (existing) Object.assign(existing, entry);
  else routes.push(entry);
  console.log(`  ✅ Nigeria price guide: ${rows.length} priced material(s)`);
}

{
  const removed = pruneHreflang(routes, SITE_URL);
  console.log(
    `  ✅ hreflang: ${removed} alternate link(s) to noindex, non-canonical or unbuilt pages removed`,
  );
}

const schemaReport = {
  repairedOffers: 0,
  unpricedOffers: 0,
  dropped: 0,
  webPages: 0,
};
for (const route of routes) {
  let html = templateHtml;

  // Title
  html = html.replace(/<title>.*?<\/title>/, `<title>${route.title}</title>`);

  // Meta description
  if (html.includes('name="description"')) {
    html = html.replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
      `<meta name="description" content="${route.description}" />`,
    );
  } else {
    html = html.replace(
      "</head>",
      `  <meta name="description" content="${route.description}" />\n</head>`,
    );
  }

  // Keywords — a route that names its own search terms carries them into the
  // head. The site default is broad, and a page about one building type should
  // not compete with it on the same list.
  if (route.keywords) {
    if (html.includes('name="keywords"')) {
      html = html.replace(
        /<meta\s+name="keywords"\s+content="[^"]*"\s*\/?>/,
        `<meta name="keywords" content="${route.keywords}" />`,
      );
    } else {
      html = html.replace(
        "</head>",
        `  <meta name="keywords" content="${route.keywords}" />\n</head>`,
      );
    }
  }

  // Canonical — must match the URL Netlify actually serves. Prerendered
  // files land at dist/<path>/index.html, so the served URL carries a
  // trailing slash; the extensionless form 301s back to it. A non-slash
  // canonical is a redirect loop for Googlebot (GSC: "Page with redirect").
  const canonicalUrl =
    route.canonical ||
    `${SITE_URL}${route.path.endsWith("/") ? route.path : `${route.path}/`}`;
  if (html.includes('rel="canonical"')) {
    html = html.replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/,
      `<link rel="canonical" href="${canonicalUrl}" />`,
    );
  } else {
    html = html.replace(
      "</head>",
      `  <link rel="canonical" href="${canonicalUrl}" />\n</head>`,
    );
  }

  const escAttr = (v) => String(v ?? "").replace(/"/g, "&quot;");
  const hubOgMap = {
    "/plan-studio": {
      image: `${SITE_URL}/og/plan-studio.png`,
      alt: "FRELUX Plan Studio: free 2D and 3D floor plan editor with angled rooms and curved walls",
    },
    "/floor-plan-ocr": {
      image: `${SITE_URL}/og/floor-plan-ocr.png`,
      alt: "FRELUX Floor Plan OCR: convert a floor plan photo into an editable drawing in your browser",
    },
    "/boq-generator": {
      image: `${SITE_URL}/og/boq-generator.png`,
      alt: "FRELUX BOQ Generator: measured bills of quantities priced in your local currency",
    },
    "/build-to-roof-estimator": {
      image: `${SITE_URL}/og/build-to-roof-estimator.png`,
      alt: "FRELUX Build-to-Roof Estimator: foundation to roof material quantities and costs",
    },
    "/material-price-index": {
      image: `${SITE_URL}/og/material-price-index.png`,
      alt: "FRELUX Material Price Index: verified construction material prices by market",
    },
    "/colors": {
      image: `${SITE_URL}/og/colors.png`,
      alt: "FRELUX Paint Color Library: browse shades and calculate room paint quantities",
    },
  };
  const routeKey = route.path.replace(/\/$/, "") || "/";
  const routeOg = hubOgMap[routeKey];
  const routeOgImage = route.ogImage || routeOg?.image || ogImage;
  const routeOgAlt = route.ogImageAlt || routeOg?.alt || route.title;

  // OG tags
  const ogReplacements = [
    ["og:title", escAttr(route.title)],
    ["og:description", escAttr(route.ogDescription || route.description)],
    ["og:url", canonicalUrl],
    ["og:image", routeOgImage],
    ["og:image:alt", escAttr(routeOgAlt)],
  ];
  for (const [prop, val] of ogReplacements) {
    const regex = new RegExp(
      `<meta\\s+property="${prop}"\\s+content="[^"]*"\\s*/?>`,
    );
    if (html.match(regex)) {
      html = html.replace(
        regex,
        `<meta property="${prop}" content="${val}" />`,
      );
    } else {
      html = html.replace(
        "</head>",
        `  <meta property="${prop}" content="${val}" />\n</head>`,
      );
    }
  }
  // Twitter
  const twReplacements = [
    ["twitter:title", escAttr(route.title)],
    ["twitter:description", escAttr(route.ogDescription || route.description)],
    ["twitter:image", routeOgImage],
    ["twitter:image:alt", escAttr(routeOgAlt)],
  ];
  for (const [prop, val] of twReplacements) {
    const regex = new RegExp(
      `<meta\\s+name="${prop}"\\s+content="[^"]*"\\s*/?>`,
    );
    if (html.match(regex)) {
      html = html.replace(regex, `<meta name="${prop}" content="${val}" />`);
    }
  }
  // Robots
  const robotsContent =
    route.robots ||
    "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";
  if (html.includes('name="robots"')) {
    html = html.replace(
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/,
      `<meta name="robots" content="${robotsContent}" />`,
    );
  } else {
    html = html.replace(
      "</head>",
      `  <meta name="robots" content="${robotsContent}" />\n</head>`,
    );
  }

  // html lang for localized pages (default template ships lang="en")
  if (route.lang) {
    html = html.replace(
      /<html([^>]*)\slang="[^"]*"/,
      `<html$1 lang="${route.lang}"`,
    );
    if (!/<html[^>]*\slang="/.test(html)) {
      html = html.replace(/<html([^>]*)>/, `<html$1 lang="${route.lang}">`);
    }
  }

  // Reciprocal hreflang. Only emitted where published translations exist, so
  // the alternate set never points at machine-translated duplicates.
  if (route.alternates && route.alternates.length) {
    const altLinks = route.alternates
      .map(
        (a) =>
          `  <link rel="alternate" hreflang="${a.hreflang}" href="${a.href}" />`,
      )
      .join("\n");
    html = html.replace("</head>", `${altLinks}\n</head>`);
  }

  // The template also carried a paint-calculator FAQPage, so all 1635 routes
  // claimed to answer paint questions. Removed here; each route emits its own.
  html = html.replace(
    /\n?\s*<script type="application\/ld\+json" id="faq-structured-data">[\s\S]*?<\/script>/,
    "",
  );

  const howMany = howManyFaq(route.path);
  const routeQuestions = [...(faqSchemaByPath[route.path] ?? [])];
  if (howMany && !routeQuestions.some((q) => q.q === howMany.name)) {
    // The quantity question is the one most searches actually ask, so it leads
    // the page's FAQ rather than sitting at the bottom of it.
    routeQuestions.unshift({ q: howMany.name, a: howMany.acceptedAnswer.text });
  }
  // The build template carried a paint-calculator BreadcrumbList, so every
  // prerendered page inherited a breadcrumb that pointed at another route.
  // It is removed here unconditionally: a page keeps only breadcrumbs that
  // describe that page, and a page with none is better than a false one.
  html = html.replace(
    /\n?\s*<script type="application\/ld\+json" id="breadcrumb-structured-data">[\s\S]*?<\/script>/,
    "",
  );

  // Structured data. The FAQ and the route's own blocks pass through one
  // normaliser (scripts/lib/site-schema.mjs, shared with useSeo) so the static
  // HTML never carries a second site Organization or app, a retired HowTo or
  // SpecialAnnouncement, two FAQPages, or a zero-price Offer with no currency.
  // The site graph itself stays in the template, once per page.
  {
    const blocks = [];
    if (routeQuestions.length) {
      blocks.push({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: routeQuestions.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      });
    }
    blocks.push(...(route.structuredData ?? []));
    const { list, report } = normalizeSchemaList(blocks);
    schemaReport.repairedOffers += report.repairedOffers;
    schemaReport.unpricedOffers += report.unpricedOffers;
    schemaReport.dropped += report.dropped.length;
    const indexable = !String(route.robots ?? "").startsWith("noindex");
    if (indexable && !hasPageNode(list)) {
      list.push(
        webPageNode({
          url: canonicalUrl,
          name: String(route.title ?? "").replace(/&amp;/g, "&"),
          description: String(route.description ?? "").replace(/&amp;/g, "&"),
        }),
      );
      schemaReport.webPages += 1;
    }
    let sdIndex = 0;
    const sdScripts = list
      .map((sd) => {
        const id =
          sd["@type"] === "FAQPage"
            ? "faq-structured-data"
            : `prerender-sd-${sdIndex++}`;
        return `  <script type="application/ld+json" id="${id}">${normalizeSdUrls(JSON.stringify(sd))}</script>`;
      })
      .join("\n");
    if (sdScripts) html = html.replace("</head>", `${sdScripts}\n</head>`);
  }

  // Put useful route content directly in the initial DOM so crawlers and users
  // without JavaScript receive the same page content as the prerendered metadata.
  // route.content covers families whose copy is built inline (market
  // templates); contentMap covers the curated pages; FAQ bodies are generated
  // from the article registries.
  const howManyBlock = howManyHtml(route.path);
  const baseContent = withPriceIndexLinks(
    route.path,
    contentMap[route.path] ?? route.content ?? faqContentByPath[route.path],
  );
  // The answer sits right after the opening description, so a reader (and a
  // featured snippet) meets it without scrolling past a column of inputs.
  // A page with no body of its own still gets the answer rather than shipping a
  // bare shell: the answer is the most useful thing it can say.
  const withAnswer = !howManyBlock
    ? baseContent
    : !baseContent
      ? howManyBlock
      : baseContent.includes("</main>")
        ? baseContent.replace("</main>", `${howManyBlock}</main>`)
        : `${baseContent}${howManyBlock}`;
  // Pages where a visitor has just priced a build point on to Track My Build,
  // with the same sentence the live page shows.
  const trackBlock = trackMyBuildHtml(route.path);
  const withTrack =
    !trackBlock || !withAnswer
      ? withAnswer
      : withAnswer.includes("</main>")
        ? withAnswer.replace("</main>", `${trackBlock}</main>`)
        : `${withAnswer}${trackBlock}`;
  const pageContent = withHeading(route, withTrack);
  if (pageContent) {
    html = html.replace(
      /(<div id="root">)[\s\S]*(\n\s*<\/div>\s*<\/body>)/,
      (_match, opening, closing) =>
        `${opening}\n      ${prerenderShell(pageContent)}${closing}`,
    );
  }

  // Write file
  const outPath =
    route.path === "/"
      ? join(distDir, "index.html")
      : join(distDir, route.path, "index.html");
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, html);
  count++;
  console.log(`  ✅ ${route.path}`);
}

// ── 404 page ────────────────────────────────────────────────────────
// Generate a proper 404.html that returns real content, not the homepage shell.
{
  let html404 = templateHtml;
  html404 = html404.replace(
    /<title>.*?<\/title>/,
    "<title>Page Not Found</title>",
  );
  html404 = html404.replace(
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/,
    '<meta name="robots" content="noindex, nofollow" />',
  );
  html404 = html404.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/,
    "",
  );
  const notFoundContent =
    '<main><h1>Page Not Found</h1><nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; 404</nav><p>The page you are looking for does not exist. Browse our calculators and tools:</p><ul><li><a href="/paint-calculator/">Paint Calculator</a></li><li><a href="/tile-calculator/">Tile Calculator</a></li><li><a href="/screeding-calculator/">Screeding Calculator</a></li><li><a href="/pop-ceiling-calculator/">POP Ceiling Calculator</a></li><li><a href="/construction-tools/">All Calculators</a></li></ul><p><a href="/">Back to home</a></p></main>';
  html404 = html404.replace(
    /(<div id="root">)[\s\S]*(\n\s*<\/div>\s*<\/body>)/,
    (_match, opening, closing) =>
      `${opening}\n      ${prerenderShell(notFoundContent)}${closing}`,
  );
  html404 = html404.replace(
    /\s*<script type="module"[^>]*src="[^"]+"><\/script>/,
    "",
  );
  writeFileSync(join(distDir, "404.html"), html404);
  console.log("  ✅ /404.html");
}

// Ground-truth manifest of every static page this build can serve. The sitemap
// generator reads it so it can never advertise a URL that has no file (the
// 2026-11-01 audit found 1,216 such URLs live), and never silently omit a page
// that does have one.
function collectPrerenderedPaths(dir, prefix = "") {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith("_") || entry.name === "assets") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectPrerenderedPaths(full, `${prefix}/${entry.name}`));
    } else if (entry.name === "index.html") {
      out.push(prefix === "" ? "/" : prefix);
    }
  }
  return out;
}
const manifestPaths = collectPrerenderedPaths(distDir).sort();
// Pages the route table deliberately marked noindex (a locale page with no
// reviewed translation, for example). The sitemap generator and the inventory
// guards both need this list: a noindex page must never be advertised, and it
// must not be counted as a page the sitemap forgot.
console.log(
  `  ✅ structured data: ${schemaReport.webPages} WebPage nodes added, ${schemaReport.dropped} blocks dropped or merged, ${schemaReport.repairedOffers} zero-price offers given a currency, ${schemaReport.unpricedOffers} priced offers without a currency`,
);
const noindexPaths = routes
  .filter((route) => String(route.robots ?? "").startsWith("noindex"))
  .map((route) => route.path)
  .sort();
writeFileSync(
  join(distDir, "_prerender-manifest.json"),
  JSON.stringify(
    {
      generated_at: new Date().toISOString(),
      paths: manifestPaths,
      noindex: noindexPaths,
      // Pages whose canonical names another URL (route aliases, market
      // variants that point at the global page). They are not the indexed
      // version, so the sitemap leaves them out.
      canonicalElsewhere: routes
        .filter(
          (route) =>
            route.canonical &&
            String(route.canonical).replace(/\/+$/, "") !==
              `${SITE_URL}${route.path}`.replace(/\/+$/, ""),
        )
        .map((route) => route.path)
        .sort(),
      // What the build had data for. A build with no reachable database emits
      // only the static routes, so the guards can tell an empty data source
      // apart from a family that was advertised but never written.
      families: {
        colours: paintColors.length,
        palettes: colorPalettes.length,
        templates: extraTemplates.length,
        // Learn articles come from the database. Zero here means the build had
        // no reachable Learn tables, not that the family was dropped.
        learnArticles: learnDynamicRoutes.filter(
          (route) => !/^\/[a-z]{2}\//.test(route.path),
        ).length,
      },
    },
    null,
    0,
  ),
);
console.log(`\n prerendered ${count} routes`);
console.log(` manifest: ${manifestPaths.length} static pages`);

// ── Internal link repair ──────────────────────────────────────────────────────
// Spanish articles were machine-translated, and the translator translated their
// link targets as well: a body points at /aprender/como-calcular-las-cantidades
// when the real page is /es/learn/<english-slug>. The served pages therefore
// linked at 404s.
//
// This pass runs last, over what was actually written. For every internal link
// whose target does not exist it tries, in order:
//   1. the anchor text against the real article titles (the translator kept the
//      titles intact, so "cómo planificar su proyecto de construcción hasta el
//      techo" resolves to the article that carries that heading);
//   2. a small alias table for translated calculator names;
//   3. the nearest existing ancestor of the path (…/learn/x -> …/learn).
// Anything still unresolved is left alone and reported, never silently pointed
// at the home page.

repairInternalLinks(distDir);
