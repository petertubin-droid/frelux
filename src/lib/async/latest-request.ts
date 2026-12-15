/**
 * One answer to "is this still the request that matters?".
 *
 * Pages that load data as the visitor types fire several reads at once, and
 * they do not finish in the order they started. Without a token, a slow first
 * read lands last and paints stale results over the newer ones: the search box
 * says "cement" while the list shows the results for "c". Each read claims the
 * latest token and only the holder may write.
 */

export interface LatestRequest {
  /** Claim the newest token. The returned value identifies this read. */
  claim: () => number;
  /** Whether the given read is still the newest one. */
  isCurrent: (token: number) => boolean;
}

export function createLatestRequest(): LatestRequest {
  let current = 0;
  return {
    claim: () => ++current,
    isCurrent: (token: number) => token === current,
  };
}
