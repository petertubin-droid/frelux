// Central site configuration. Update values here to change brand-wide behavior.
// Construction Tools nav is generated from the tool registry.
import { NAV_TOOL_GROUPS } from "./tool-index";

export const siteConfig = {
  name: "FRELUX SMART CALC",
  shortName: "FRELUX",
  tagline: "Construction intelligence for projects across markets.",
  description:
    "FRELUX turns measurements into material quantities and estimates, with market-specific data where available. Save calculations as reusable templates, explore project information, and review the assumptions behind each estimate. Built for construction professionals working across different regions.",
  email: "freluxtools@gmail.com",
  // Verified support contact options and operating response standards
  supportContact: {
    email: "freluxtools@gmail.com",
    whatsappPhone: "+2349063612439",
    whatsappDisplay: "+234 906 361 2439",
    whatsappUrl: "https://wa.me/2349063612439",
    operatingHours: "Monday – Friday: 8:00 AM – 6:00 PM (WAT / UTC+1)",
    responseExpectation:
      "WhatsApp: typically within hours during business days. Email: within 1 business day.",
  },
  // AdSense, leave empty until approved; ads component renders nothing when unset.
  adsense: {
    // Primary account: the loader in index.html, the site-ownership meta tag and
    // the runtime slots use this one. It is the account being verified, so it has
    // to be the ID the AdSense crawler finds first on the page.
    publisherId: "ca-pub-4906239537212380",
    // No second account. Google treats two publisher tags on one site as a
    // duplicate-account signal and warns that the extra tag breaks tag
    // evaluation during review, which is a known cause of "site couldn't be
    // verified". One site, one publisher: the field stays so ads.txt and the
    // tag tests keep a single source of truth, and it must stay empty while
    // this account is under review.
    additionalPublisherIds: [] as string[],
    adSlots: {} as Record<string, string>,
  },
  // Third-party ad networks (Adsterra, Monetag/PropellerAds).
  //
  // Google's review looks at the whole page, not just its own tag: a site that
  // also runs pop-unders or push notifications from another network can be
  // rejected for the other network's behaviour. While the AdSense account is
  // under review this could be set to false, which makes canServeProviderAds()
  // refuse every non-Google provider. The owner chose (2026-12-14) to run all
  // three networks during review and accept that risk. Set false to pause
  // Adsterra and Monetag without touching anything else.
  ads: {
    thirdPartyNetworksEnabled: true,
  },
  // Meta Pixel, leave empty until real ID is provided.
  metaPixel: {
    pixelId: "", // numeric string
  },
  // Google Analytics & Google Tag Manager configuration.
  analytics: {
    gaMeasurementId: "G-MPHE53M93W", // Google Analytics 4 / Google Tag Measurement ID
    // Google Tag Manager container. The container loads through
    // AnalyticsScripts (never hardcoded in index.html) so admin surfaces stay
    // untagged and the consent default is always pushed first.
    gtmContainerId: "GTM-NLVBFFH7",
  },
} as const;

// =========================================================
// Premium navigation structure.
// Top-level items are kept to 5 for a clean, uncluttered bar.
// Dropdowns use grouped sections with optional headers + icons.
// No admin links appear anywhere in the public navigation.

export interface NavChild {
  label: string;
  path: string;
  description?: string;
  section?: string;
}

export interface NavWorkspace {
  label: string;
  path: string;
  children?: NavChild[];
  external?: boolean;
}

export const navWorkspaces: NavWorkspace[] = [
  {
    label: "Home",
    path: "/",
  },
  // Construction Tools is the single tool library. The dropdown is generated
  // from the CONSTRUCTION_TOOLS registry so a tool is categorised in exactly
  // one place (src/config/construction-tools.ts). The old calculator/estimator
  // nav duplicates (e.g. "Paint Cost Estimator" = /paint-calculator?mode=cost)
  // collapse into their authoritative tool.
  // The two pages people reach for between calculators: a converter for
  // whatever unit a drawing or data sheet arrives in, and the map of who and
  // what is where. Both sat several clicks deep before, which on a phone meant
  // they were never found, so they get their own workspace near the top.
  {
    label: "Convert & Explore",
    path: "/unit-converter",
    children: [
      {
        label: "Unit Converter",
        path: "/unit-converter",
        description:
          "Feet, plots, tonnes, bags, MPa, psi, kN, kWh, kW, gpm, °C and °F",
      },
      {
        label: "Explore Map",
        path: "/map",
        description: "Professionals, projects and material stock on a 3D globe",
      },
    ],
  },
  // Plans sit next to the tools rather than inside them: a visitor without
  // drawings draws or picks a plan first, then runs the calculators on it. Plan
  // Studio leads the workspace because it is where a plan is made, and the
  // photo reader beside it is the other way in.
  {
    label: "Plans & Studio",
    path: "/design-plans",
    children: [
      {
        label: "Plan Studio",
        path: "/plan-studio",
        description:
          "Draw a plan room by room, place doors and windows, fit it to your plot, and read the areas, blocks and cost as you draw",
      },
      {
        label: "Read a plan from a photo",
        path: "/floor-plan-ocr",
        description:
          "Photograph a printed or hand-drawn plan and open its rooms in Plan Studio",
      },
      {
        label: "All design plans",
        path: "/design-plans",
        description:
          "Six layouts for every building type, economy, standard and luxury, with room and opening schedules",
      },
      {
        label: "Building types",
        path: "/building-types",
        description:
          "Every building the calculators understand, with its room schedule and areas",
      },
    ],
  },
  {
    label: "Construction Tools",
    path: "/construction-tools",
    children: NAV_TOOL_GROUPS.flatMap(({ label, tools }) =>
      tools.map((t) => ({
        label: t.label,
        path: t.to,
        section: label,
        description: t.benefit,
      })),
    ),
  },
  // Market Intelligence workspace: the public market data platform. Kept as
  // its own workspace because it answers a different question from the
  // calculators (what the market is doing, not what your wall needs).
  {
    label: "Market Intelligence",
    path: "/market-intelligence",
    children: [
      {
        label: "Market Overview",
        path: "/market-intelligence",
        description: "Construction markets, materials and listed companies",
      },
      {
        label: "Stock Market",
        path: "/market-intelligence/stocks",
        description: "Listed construction and infrastructure companies",
      },
      {
        label: "Materials Market",
        path: "/market-intelligence/materials",
        description: "Material prices and official price indices by market",
      },
      {
        label: "Industry Trends",
        path: "/market-intelligence/trends",
        description: "Index movements, rankings and sector direction",
      },
      {
        label: "Investment Insights",
        path: "/market-intelligence/investment",
        description: "Capital markets context for construction",
      },
      {
        label: "Market News",
        path: "/market-intelligence/news",
        description: "Sourced industry headlines",
      },
      {
        label: "Company Profiles",
        path: "/market-intelligence/companies",
        description: "Who the listed players are",
      },
    ],
  },
  // Colors & Design workspace (restored 2026-10-04 - these pages were
  // accidentally dropped from the menu during the Construction Tools merge).
  {
    label: "Colors & Design",
    path: "/colors",
    children: [
      {
        label: "Color Library",
        path: "/colors",
        description: "Browse and pick paint colors",
      },
      {
        label: "Compare Colors",
        path: "/colors/compare",
        description: "Side-by-side color comparison",
      },
      {
        label: "Smart Color Assistant",
        path: "/ai-color-assistant",
        description: "AI-guided color selection",
      },
      {
        label: "AI Color Preview",
        path: "/color-preview",
        description: "Preview colors on your walls",
      },
    ],
  },
  // Services workspace: the commercial layer beyond calculators -
  // surfaced top-level so first-time visitors see the full platform.
  {
    label: "Services",
    path: "/marketplace",
    children: [
      {
        label: "Marketplace",
        path: "/marketplace",
        description: "Materials, jobs & verified sellers",
      },
      {
        label: "Pro Connect",
        path: "/pro-connect",
        description: "Hire verified construction professionals",
      },
      {
        label: "Developer API",
        path: "/developers",
        description: "Estimation APIs for developers",
      },
      {
        label: "Pricing",
        path: "/pricing",
        description: "Premium plans & credits",
      },
    ],
  },
  {
    label: "Projects",
    path: "/my-projects",
    children: [
      {
        label: "My Projects",
        path: "/my-projects",
        section: "Project Management",
        description: "View and manage your saved projects",
      },
      {
        label: "Project Workspace",
        path: "/project-workspace",
        section: "Project Management",
        description: "Full project planning workspace",
      },
      {
        label: "Estimate Analytics",
        path: "/dashboard",
        section: "Project Management",
        description: "Insights across your estimates",
      },
      {
        label: "Templates",
        path: "/templates",
        section: "Project Management",
        description: "Reusable calculation templates",
      },
      {
        label: "Brand Studio",
        path: "/brand-studio",
        section: "Tools",
        description: "Custom PDF branding & AI logo generation",
      },
    ],
  },
  // Learn workspace (restored 2026-10-04 - Learn Hub, guides and friends were
  // accidentally dropped from the menu during the Construction Tools merge).
  {
    label: "Learn",
    path: "/learn",
    children: [
      {
        label: "Learn Hub",
        path: "/learn",
        description: "Guides, tutorials & building knowledge",
      },
      {
        label: "FAQ Articles",
        path: "/faq",
        description: "Every question FRELUX answers, by trade",
      },
      {
        label: "Building from Abroad",
        path: "/learn/build-in-nigeria-from-abroad",
        description: "Budget a Nigerian construction project from abroad",
      },
      {
        label: "User Guide",
        path: "/user-guide",
        description: "How to use every FRELUX feature",
      },
      {
        label: "About FRELUX",
        path: "/about",
        description: "Our story & mission",
      },
      {
        label: "Contact",
        path: "/contact",
        description: "Get in touch with our team",
      },
      {
        label: "Feedback",
        path: "/feedback",
        description: "Tell us what to build next",
      },
      // Legal pages surfaced in the hamburger/dropdown menus (also kept in
      // the footer for SEO sitewide linking). Grouped under a "Legal" header
      // by the section-aware dropdown renderer.
      {
        label: "Privacy Policy",
        path: "/privacy-policy",
        section: "Legal",
        description: "How we handle your data",
      },
      {
        label: "Terms of Service",
        path: "/terms",
        section: "Legal",
        description: "Rules for using FRELUX",
      },
      {
        label: "Cookie Policy",
        path: "/cookie-policy",
        section: "Legal",
        description: "Cookies & tracking",
      },
      {
        label: "Disclaimer",
        path: "/disclaimer",
        section: "Legal",
        description: "Estimates & professional advice",
      },
      {
        label: "AI Disclaimer",
        path: "/ai-disclaimer",
        section: "Legal",
        description: "How our AI features work",
      },
    ],
  },
];

// Legacy export kept for backward compatibility (footer uses similar structure)
export const navLinks = navWorkspaces.map((w) => ({
  label: w.label,
  path: w.path,
}));
