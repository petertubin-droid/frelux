/**
 * Public hub pages that both the sitemap and the prerenderer must know about.
 *
 * These routes were reachable and crawlable, but absent from sitemap.xml: the
 * sitemap listed thousands of market and locale variants of the tool pages
 * while the hubs that link to them (/calculators, /cost-estimator, /price-index,
 * /building-types) were missing. A crawler that only follows the sitemap never
 * arrived at them, and a hub that is not in the sitemap is a page Google has to
 * discover by luck.
 *
 * One file, imported by both scripts, because the two lists had drifted: the
 * prerenderer already had /engineering-standards and the sitemap did not.
 *
 * Every entry here is public: no auth guard on the route, no entry in the
 * robots.txt disallow list. An entry whose page needs a sign-in carries
 * robots: "noindex, follow"; it is prerendered but never put in the sitemap.
 */
export const publicHubRoutes = [
  {
    path: "/calculators",
    title: "Construction Calculators and Estimators | FRELUX",
    description:
      "Every FRELUX calculator in one place: concrete, blockwork, roofing, finishes, structural and cost estimators. Enter your own figures and see the quantities and the method behind them.",
    priority: "0.9",
    changefreq: "weekly",
  },
  {
    path: "/building-types",
    title: "Building Types and What They Cost to Build | FRELUX",
    description:
      "Compare building types from shop unit to clinic and school block: typical sizes, material schedules and the cost drivers behind each one.",
    priority: "0.9",
    changefreq: "monthly",
  },
  {
    path: "/cost-estimator",
    title: "Construction Cost Estimator | FRELUX",
    description:
      "Estimate what a building will cost before you tender it: measured quantities, current material rates and preliminaries in one priced breakdown.",
    priority: "0.9",
    changefreq: "weekly",
  },
  {
    path: "/engineering-standards",
    title: "Engineering Methodology and Accuracy | FRELUX",
    description:
      "How each FRELUX calculator derives its quantities: disclosed assumptions, code references and the limits of the method. Informational only, not a certification.",
    priority: "0.7",
    changefreq: "monthly",
  },
  {
    // The Organization schema names this page as its publishingPrinciples, and
    // every article byline links to it, yet it was neither prerendered nor in
    // the sitemap, so the netlify catch-all answered 404 for a live route.
    path: "/editorial",
    title: "Editorial Standards: Who Writes and Reviews FRELUX",
    description:
      "Who writes FRELUX guides and calculator methodology, what they are qualified to check, how each page is reviewed, and how corrections are handled.",
    priority: "0.5",
    changefreq: "monthly",
  },
  {
    path: "/price-index",
    title: "Construction Material Price Index | FRELUX",
    description:
      "Track what cement, reinforcement, blocks and finishes actually cost, with movement over time instead of a single undated figure.",
    priority: "0.8",
    changefreq: "weekly",
  },
  {
    path: "/prices/regional-indices",
    title: "Regional Construction Cost Indices | FRELUX",
    description:
      "Compare material and labour cost levels between regions before you price a job, so a rate that works in one city is not carried into another.",
    priority: "0.7",
    changefreq: "weekly",
  },
  {
    path: "/learn/glossary",
    title: "Construction Glossary: Terms, Units and Abbreviations | FRELUX",
    description:
      "Plain definitions of the construction and quantity surveying terms used across the site, including the units and abbreviations that trip people up in a bill.",
    priority: "0.7",
    changefreq: "monthly",
  },
  {
    path: "/intelligence",
    // Signed-in dashboard: the page itself sets noIndex, so the static file
    // must agree and the sitemap must not advertise it. Kept here so the
    // prerendered stub still explains the feature to a visitor who lands on it.
    robots: "noindex, follow",
    title: "Construction Intelligence Dashboard | FRELUX",
    description:
      "Material prices, estimate revisions, spend, site progress, BOQ documents and supplier activity in one signed-in workspace, each read from the source that owns it.",
    priority: "0.8",
    changefreq: "daily",
  },
  {
    path: "/document-studio",
    title: "Document Studio: Quotes, Invoices and BOQs | FRELUX",
    description:
      "Turn saved projects and calculator runs into quotes, invoices and materials schedules, exported as a branded PDF that can carry a verification QR code.",
    priority: "0.8",
    changefreq: "monthly",
  },
  {
    path: "/compliance/data-residency",
    title: "Data Residency Planning Prototype | FRELUX",
    description:
      "Explore illustrative regional data boundaries and cross-border transfer questions. A planning prototype: it does not route production data or establish legal compliance.",
    priority: "0.4",
    changefreq: "yearly",
  },
  {
    path: "/borehole-estimator",
    title: "Borehole Drilling Cost Estimator | FRELUX",
    description:
      "Estimate borehole depth, casing, pump and drilling costs from your target yield and ground conditions, with the assumptions stated.",
    priority: "0.8",
    changefreq: "monthly",
  },
  {
    path: "/eifs-calculator",
    title: "EIFS and External Insulation Calculator | FRELUX",
    description:
      "Work out EIFS board, adhesive, mesh and finish quantities from wall area, including openings and the waste allowance you actually use.",
    priority: "0.8",
    changefreq: "monthly",
  },
  {
    path: "/etics-calculator",
    title: "ETICS External Wall Insulation Calculator | FRELUX",
    description:
      "Calculate ETICS insulation thickness, fixings and render quantities by wall area, with thermal and waste assumptions shown.",
    priority: "0.8",
    changefreq: "monthly",
  },
  {
    path: "/icf-calculator",
    title: "ICF Insulating Concrete Formwork Calculator | FRELUX",
    description:
      "Estimate ICF blocks, concrete volume and reinforcement for walls built in insulating concrete formwork, from your own wall dimensions.",
    priority: "0.8",
    changefreq: "monthly",
  },
  {
    path: "/painting-estimator",
    title: "Painting Cost Estimator: Paint, Primer and Labour | FRELUX",
    description:
      "Estimate litres of paint, primer and labour from wall and ceiling area, with coats, coverage rates and openings accounted for.",
    priority: "0.8",
    changefreq: "monthly",
  },
  {
    path: "/pop-ceiling-cost-estimator",
    title: "POP Ceiling Cost Estimator | FRELUX",
    description:
      "Price a POP ceiling from the area and design: plaster of Paris, framing, cornice and labour, with waste included rather than guessed.",
    priority: "0.8",
    changefreq: "monthly",
  },
];
