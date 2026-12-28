/**
 * The homepage title and description, stated once.
 *
 * The browser sets them from src/pages/Home.tsx and the prerender writes them
 * into the static HTML that search engines read. They had drifted: the app said
 * "FRELUX: Construction Calculators, Cost Estimators & AI Building Tools" while
 * crawlers were served "FRELUX SMART CALC: Calculate Materials & Estimate
 * Construction Costs", so one URL carried two titles.
 *
 * src/lib/__tests__/home-seo-parity.test.ts fails if the two ever differ again.
 *
 * Wording follows the search report on this page: lead with what the visitor
 * types (construction materials calculator, BOQ), then the proof, then a call
 * to action. No dashes in the copy. Title is held to 62 characters, the limit the prerender enforces and the
 * description to 160 so neither is cut off in a result.
 */
export const HOME_SEO_TITLE =
  "115+ Free Construction Calculators & BOQ Engine | FRELUX";

export const HOME_SEO_DESCRIPTION =
  "115+ construction material calculators calibrated to real market sizes in 30+ countries. Free construction estimation software with BOQs and AI photo counting.";
