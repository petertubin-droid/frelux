import { describe, it, expect } from "vitest";
import { createLatestRequest } from "./latest-request";

/**
 * The guard behind search-as-you-type: a read that resolves after a newer one
 * must not be allowed to write.
 */
describe("createLatestRequest", () => {
  it("treats the newest claim as current and older ones as stale", () => {
    const requests = createLatestRequest();
    const first = requests.claim();
    const second = requests.claim();

    expect(requests.isCurrent(first)).toBe(false);
    expect(requests.isCurrent(second)).toBe(true);
  });

  it("keeps a lone read current", () => {
    const requests = createLatestRequest();
    const only = requests.claim();
    expect(requests.isCurrent(only)).toBe(true);
  });

  it("makes every earlier read stale once a newer one is claimed", () => {
    const requests = createLatestRequest();
    const claims = [requests.claim(), requests.claim(), requests.claim()];
    expect(claims.map((token) => requests.isCurrent(token))).toEqual([
      false,
      false,
      true,
    ]);
  });
});
