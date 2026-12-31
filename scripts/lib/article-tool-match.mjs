/**
 * Which calculators an article is about.
 *
 * Learn articles and FAQ pages are where FRELUX earns its search impressions,
 * but until now a reader (and a crawler) arriving on "How to calculate POP
 * ceiling material quantities" found no link to the POP ceiling calculator in
 * the served HTML, and only a category-level card in React for nine of the
 * library's categories. The calculators had no internal links from the pages
 * Google already trusts, which is a large part of why they rank for so little.
 *
 * Matching is explicit and topic-based: each rule names the words that put an
 * article on a topic and the registry paths that do that topic's arithmetic.
 * Rules run in order, the first matches win, and the result is capped, so an
 * article about EIFS links to the EIFS estimator rather than to a generic list.
 * Imported by the prerenderer and by the React promo card so both agree.
 */

/** @type {{ test: RegExp, paths: string[] }[]} */
export const ARTICLE_TOOL_RULES = [
  { test: /\b(eifs|etics|external wall insulation)\b/, paths: ["/eifs-wall-estimator"] },
  { test: /\bdefs\b|direct[- ]applied/, paths: ["/defs-calculator"] },
  { test: /\bicf\b|insulated concrete form/, paths: ["/icf-wall-estimator"] },
  { test: /swimming pool|\bpools?\b/, paths: ["/swimming-pool-calculator"] },
  { test: /\bpop\b|pop[- ]ceiling/, paths: ["/pop-ceiling-calculator"] },
  { test: /ceiling (board|grid|joist)s?|polystyrene|pvc ceiling|suspended ceiling|ceiling-guides/, paths: ["/pop-ceiling-calculator", "/drywall-calculator"] },
  { test: /screed/, paths: ["/screeding-calculator"] },
  { test: /wallpaper/, paths: ["/wallpaper-calculator"] },
  { test: /\btil(e|es|ing)\b|mosaic|porcelain|grout/, paths: ["/tile-calculator"] },
  { test: /mineral[- ]stone|stucco|tyrolene|grafitex|textured? (paint|finish)/, paths: ["/finish-estimator", "/plaster-render-calculator"] },
  { test: /\bpaint|emulsion|colou?rs?\b/, paths: ["/paint-calculator", "/paint-comparison"] },
  { test: /render(s|ing)?\b|scratch coat|stipple/, paths: ["/plaster-render-calculator", "/plastering-calculator"] },
  { test: /plaster(?!board)|skim|gypsum|\blime\b|bonding agent/, paths: ["/plastering-calculator", "/plaster-render-calculator"] },
  { test: /drywall|plasterboard|stud partition|dot[- ]and[- ]dab|steel[- ]stud|partition/, paths: ["/drywall-calculator", "/us-framing-drywall"] },
  { test: /light[- ]steel|\blsf\b/, paths: ["/drywall-calculator", "/us-framing-drywall"] },
  { test: /steel fram|structural steel|steel (beam|connection)/, paths: ["/steel-framing-calculator", "/structural-steel-i-beam-calculator", "/steel-weight"] },
  { test: /timber fram|post[- ]and[- ]beam|heavy timber|carpentry|noggin|wood[- ]frame/, paths: ["/timber-frame", "/roof-framing-calculator"] },
  { test: /insulation/, paths: ["/insulation-calculator"] },
  { test: /waterproof|membrane|\bdp[cm]\b|damp/, paths: ["/waterproofing"] },
  { test: /beam[- ]and[- ]block|suspended (concrete )?(floor|slab)|stair/, paths: ["/suspended-slab-stair-takeoff", "/concrete-takeoff-calculator"] },
  { test: /formwork|falsework|acrow|\bprops?\b|striking time/, paths: ["/slab-prop-formwork-calculator", "/temporary-works-calculator"] },
  { test: /scaffold/, paths: ["/external-scaffolding-calculator", "/scaffolding"] },
  { test: /bearing capacity|\bpil(e|es|ing)\b|soil (test|investigation|report)|geotechnical/, paths: ["/soil-bearing-pile-capacity", "/foundation-calculator"] },
  { test: /underpinning|foundation|footing/, paths: ["/foundation", "/foundation-calculator"] },
  { test: /rebar|reinforc/, paths: ["/reinforcement"] },
  { test: /concrete|\bslab\b/, paths: ["/concrete-takeoff-calculator", "/structural-calculator"] },
  { test: /retaining wall/, paths: ["/retaining-wall-calculator"] },
  { test: /fenc(e|ing)/, paths: ["/fence-block-calculator"] },
  { test: /\bblock|brick|masonry|cavity wall|walling|\balc\b/, paths: ["/masonry-calculator"] },
  { test: /flat roof/, paths: ["/waterproofing", "/roof-covering-calculator"] },
  { test: /roof truss|timber roof|roof fram/, paths: ["/roof-framing-calculator", "/roof-covering-calculator"] },
  { test: /gutter|soffit|fascia/, paths: ["/rainwater-gutter-soffit-cost-estimator"] },
  { test: /\broof/, paths: ["/roof-covering-calculator", "/roof-framing-calculator"] },
  { test: /septic|soakaway/, paths: ["/septic-sizing-calculator"] },
  { test: /storm ?water/, paths: ["/stormwater-soakaway"] },
  { test: /drain/, paths: ["/drainage-calculator"] },
  { test: /borehole/, paths: ["/borehole-water-system-estimator"] },
  { test: /plumbing|pipe/, paths: ["/plumbing"] },
  { test: /solar/, paths: ["/solar-pv-estimator"] },
  { test: /generator|backup power/, paths: ["/generator"] },
  { test: /\belevators?\b|passenger lifts?|lift traffic|lift (shaft|core)s?/, paths: ["/lift-traffic-calculator"] },
  { test: /electric|wiring|cable/, paths: ["/electrical", "/electrical-conduit-wiring-estimator"] },
  { test: /air[- ]condition|hvac/, paths: ["/air-conditioning-load-calculator"] },
  { test: /joinery|doors? and windows?/, paths: ["/doors-windows", "/joinery-metalwork"] },
  { test: /excavat|earthwork|cut and fill/, paths: ["/excavation", "/earthworks-cut-fill"] },
  { test: /external works|landscap|paving|interlock/, paths: ["/paving-calculator"] },
  { test: /demolition/, paths: ["/demolition-calculator"] },
  { test: /preliminar/, paths: ["/preliminaries"] },
  { test: /flooring|laminate|vinyl|parquet/, paths: ["/flooring"] },
  { test: /renovat|extension|remodel/, paths: ["/renovation-estimator"] },
  { test: /bill of quantit|\bboq\b|tender|\bbid\b/, paths: ["/boq-generator", "/quote-check"] },
  { test: /overcharg|cheat|contractor (?:quote|price)|run(?:ning)? out of (?:money|funds)|track(?:ing)? (?:my |your )?(?:build|spend|expens)/, paths: ["/quote-check", "/track-my-build"] },
  { test: /cost (of|to) build|bungalow|duplex|bedroom|build in nigeria|house cost/, paths: ["/build-to-roof-estimator", "/boq-generator"] },
  { test: /labou?r/, paths: ["/labour-estimator"] },
  { test: /margin|profit/, paths: ["/margin-calculator"] },
  { test: /crack|defect|problems|mistakes/, paths: ["/defect-diagnosis"] },
  { test: /safety|\bppe\b/, paths: ["/global-site-safety-estimator"] },
  { test: /carbon/, paths: ["/carbon-footprint"] },
  { test: /timeline|schedul|sequence/, paths: ["/project-timeline", "/construction-sequence"] },
  { test: /finish/, paths: ["/wall-finish-estimator", "/finish-estimator"] },
  { test: /price|cost/, paths: ["/material-price-index", "/boq-generator"] },
];

/** Fallback when no topic matches: the two tools every project uses. */
export const ARTICLE_TOOL_FALLBACK = ["/build-to-roof-estimator", "/boq-generator"];

/**
 * Registry paths for an article, most specific first.
 * @param {{ slug?: string, title?: string, category?: string }} article
 * @param {{ limit?: number, fallback?: boolean }} [options]
 * @returns {string[]}
 */
export function toolPathsForArticle(article, { limit = 3, fallback = true } = {}) {
  const text = [article?.slug, article?.title, article?.category]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .replace(/[-_/]+/g, " ");
  const out = [];
  for (const rule of ARTICLE_TOOL_RULES) {
    if (!rule.test.test(text)) continue;
    for (const p of rule.paths) {
      if (!out.includes(p)) out.push(p);
      if (out.length >= limit) return out;
    }
  }
  if (out.length === 0 && fallback) return ARTICLE_TOOL_FALLBACK.slice(0, limit);
  return out;
}
