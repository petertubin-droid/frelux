import { beforeEach, describe, expect, it, vi } from "vitest";

let online = true;
const rowsByType: Record<string, unknown[]> = {
  credit_score: [{ rule_key: "on_time_weight", calculator_type: "credit_score" }],
  paint: [{ rule_key: "coverage", calculator_type: "paint" }],
};
vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: () => {
      let type = "";
      const q = {
        select: () => q,
        eq: (_c: string, v: string) => {
          type = v;
          return q;
        },
        then: (resolve: (v: unknown) => unknown) =>
          resolve(
            online
              ? { data: rowsByType[type], error: null }
              : { data: null, error: new TypeError("Failed to fetch") },
          ),
      };
      return q;
    },
  },
}));

import { fetchCalcRules } from "@/lib/estimation/queries";
import { clearOfflineConfigCache } from "@/lib/estimation/offline-cache";

beforeEach(() => {
  online = true;
  clearOfflineConfigCache();
});

describe("offline config cache: one entry per calculator", () => {
  it("offline, each calculator gets its own cached rules back", async () => {
    await fetchCalcRules("credit_score");
    await fetchCalcRules("paint");
    online = false;
    const credit = await fetchCalcRules("credit_score");
    const paint = await fetchCalcRules("paint");
    expect(credit.data).toEqual(rowsByType.credit_score);
    expect(paint.data).toEqual(rowsByType.paint);
  });
});
