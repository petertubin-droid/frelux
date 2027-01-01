/**
 * Which guides belong on a Learn category page.
 *
 * The Learn tree is two levels: a parent category ("painting") holds
 * subcategories ("painting-guides", "surface-preparation"), and every article
 * is filed under the leaf. A category page therefore has to ask for its own
 * slug and its children's, or a parent with 120 published guides renders an
 * empty list.
 *
 * That is not a cosmetic bug. The prerenderer marks an empty category
 * "noindex, follow" and the sitemap generator reads the emitted file, so an
 * empty parent was both advertised to Google and refused by its own HTML, and
 * the page said "No guide has been published in this category yet" directly
 * above a list of the categories that do have guides.
 *
 * Pure functions over plain rows so the rule is testable without a build.
 */

/**
 * Map of parent slug to the slugs filed under it.
 * @param {{slug: string, parent_slug?: string|null}[]} categories
 * @returns {Map<string, string[]>}
 */
export function childSlugsByParent(categories) {
  const byParent = new Map();
  for (const category of categories ?? []) {
    const parent = category?.parent_slug;
    if (!parent) continue;
    const kids = byParent.get(parent) ?? [];
    kids.push(category.slug);
    byParent.set(parent, kids);
  }
  return byParent;
}

/**
 * The articles a category page lists: its own, plus its children's, newest
 * first as the caller ordered them.
 *
 * @param {{slug: string, category_slug?: string|null}[]} articles
 * @param {Map<string, string[]>} childrenByParent
 * @param {string} slug
 * @returns {object[]}
 */
export function articlesInCategory(articles, childrenByParent, slug) {
  const own = (articles ?? []).filter((a) => a.category_slug === slug);
  const kids = childrenByParent?.get(slug) ?? [];
  if (kids.length === 0) return own;
  const childSet = new Set(kids);
  return [
    ...own,
    ...(articles ?? []).filter((a) => childSet.has(a.category_slug)),
  ];
}

/**
 * Whether a category page has anything to show. A parent whose children are
 * all empty is still empty, and stays out of the index.
 *
 * @param {{slug: string, category_slug?: string|null}[]} articles
 * @param {Map<string, string[]>} childrenByParent
 * @param {string} slug
 */
export function categoryHasGuides(articles, childrenByParent, slug) {
  return articlesInCategory(articles, childrenByParent, slug).length > 0;
}
