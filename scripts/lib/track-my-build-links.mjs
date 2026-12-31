/**
 * Contextual links to Track My Build from the pages where a visitor has just
 * worked out what a build should cost. One table feeds the live page
 * (src/components/build-tracker/TrackMyBuildLink.tsx) and the prerendered
 * HTML (scripts/prerender.mjs), so the sentence a crawler reads is the one a
 * visitor sees.
 */

export const TRACK_MY_BUILD_PATH = "/track-my-build";

/** @type {Record<string, string>} */
export const TRACK_MY_BUILD_LEADS = {
  "/boq-generator":
    "Once the work starts, track what you actually pay against this bill, stage by stage, and catch a contractor paid ahead of the work, in",
  "/foundation":
    "The foundation is the first big payment on site. Record it and every payment after it against your budget, stage by stage, in",
  "/diaspora-budget-tracker":
    "Paying for a build from abroad? Record each payment and receipt against your stage budget, and see when money runs ahead of the work, in",
  "/construction-sequence":
    "Each stage in this sequence is one you pay for. Record what you pay against its budget as the work reaches it, in",
  "/cash-flow-timeline":
    "Scheduled the payments? Record what you actually pay against them, stage by stage, and see how long your funds will last, in",
  "/design-plans":
    "Chosen a plan and started building? Record each site payment against your budget, stage by stage, and see early if the money will not finish the house, in",
};

/**
 * The sentence for one house or building type page.
 * @param {string} label e.g. "3 Bedroom Bungalow"
 */
export function buildingTypeLead(label) {
  const name = String(label).toLowerCase();
  const article = /^[aeiou]/.test(name) ? "an" : "a";
  return `Building ${article} ${name}? Once work starts, record every payment against your budget, stage by stage, and see early if a contractor is paid ahead of the work or the money will not finish the build, in`;
}

/** @param {string} path */
function normalise(path) {
  return path.length > 1 ? path.replace(/\/+$/, "") : path;
}

/**
 * The lead for a path, or null when the page carries no Track My Build link.
 * @param {string} path
 * @param {string} [buildingTypeLabel] label for /building-types/:slug pages
 */
export function trackMyBuildLeadFor(path, buildingTypeLabel) {
  const p = normalise(path);
  if (TRACK_MY_BUILD_LEADS[p]) return TRACK_MY_BUILD_LEADS[p];
  if (/^\/building-types\/[^/]+$/.test(p) && buildingTypeLabel) {
    return buildingTypeLead(buildingTypeLabel);
  }
  return null;
}

/** @param {string} s */
const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * The same link as static HTML for the prerendered page.
 * @param {string} path
 * @param {string} [buildingTypeLabel]
 */
export function trackMyBuildHtml(path, buildingTypeLabel) {
  const lead = trackMyBuildLeadFor(path, buildingTypeLabel);
  if (!lead) return "";
  return `<p>${esc(lead)} <a href="${TRACK_MY_BUILD_PATH}/">Track My Build</a>.</p>`;
}
