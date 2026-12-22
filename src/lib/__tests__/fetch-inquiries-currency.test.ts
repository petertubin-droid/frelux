import { describe, it, expect, vi } from "vitest";

const selects: string[] = [];
vi.mock("@/lib/supabase", () => {
  const b: Record<string, unknown> = {};
  b.select = (cols: string) => {
    selects.push(cols);
    return b;
  };
  b.eq = () => b;
  b.order = () => b;
  b.range = async () => ({ data: [], error: null, count: 0 });
  return { supabase: { from: () => b } };
});

describe("fetchInquiriesForSeller", () => {
  it("reads the product's currency so an offer is printed in it (S16)", async () => {
    const { fetchInquiriesForSeller } = await import("@/lib/marketplace-products");
    await fetchInquiriesForSeller("seller-1");
    expect(selects[0]).toMatch(/marketplace_products!inner\([^)]*\bcurrency\b/);
  });
});
