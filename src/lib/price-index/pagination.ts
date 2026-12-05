/**
 * Pagination for the material price index.
 *
 * The index lists every priced material in the visitor's market. On a market
 * with a full book that is a long page, so it is split into pages that are
 * links rather than a JavaScript-only "load more": a crawler follows
 * `/material-price-index?page=3` the same way a visitor does, and each page
 * carries its own title and canonical so the three pages never compete.
 */
export const PRICE_INDEX_PAGE_SIZE = 12;

export interface PriceIndexPage<T> {
  page: number;
  pageCount: number;
  items: T[];
  hasPrev: boolean;
  hasNext: boolean;
  /** 1-based index of the first item on this page, for the "1 to 12 of 30" line. */
  firstItem: number;
  lastItem: number;
  total: number;
}

/** Read a `?page=` value, falling back to the first page on anything unusable. */
export function parsePriceIndexPage(raw: string | null | undefined): number {
  const parsed = Number.parseInt(String(raw ?? ""), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return parsed;
}

export function paginatePriceIndex<T>(
  items: T[],
  requestedPage: number,
  pageSize = PRICE_INDEX_PAGE_SIZE,
): PriceIndexPage<T> {
  const size = Math.max(1, Math.floor(pageSize));
  const pageCount = Math.max(1, Math.ceil(items.length / size));
  const page = Math.min(Math.max(1, Math.floor(requestedPage) || 1), pageCount);
  const start = (page - 1) * size;
  const slice = items.slice(start, start + size);
  return {
    page,
    pageCount,
    items: slice,
    hasPrev: page > 1,
    hasNext: page < pageCount,
    firstItem: slice.length === 0 ? 0 : start + 1,
    lastItem: start + slice.length,
    total: items.length,
  };
}

/**
 * The canonical path for a page. Page one is the bare path.
 *
 * Pages are real paths, not `?page=`, so each one is a URL a crawler can fetch
 * and a prerendered file the build can write with its own title.
 */
export function priceIndexPath(page: number): string {
  return page <= 1
    ? "/material-price-index"
    : `/material-price-index/page/${page}`;
}
