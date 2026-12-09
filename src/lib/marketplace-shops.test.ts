import { describe, it, expect } from "vitest";
import { listingPriceText } from "@/lib/marketplace-products";

/**
 * A shop sells many things at many prices, so its listing has no single price.
 * Every surface that shows a price goes through this, so the marketplace never
 * shows a shop as "₦0" or as a free item.
 */
describe("listingPriceText", () => {
  it("shows a material's price in its own currency", () => {
    expect(
      listingPriceText({
        price: 4500,
        currency: "NGN",
        listing_kind: "material",
      }),
    ).toContain("4,500");
  });

  it("says the price is on request for a shop with none", () => {
    expect(
      listingPriceText({ price: null, currency: "NGN", listing_kind: "shop" }),
    ).toBe("Price on request");
  });

  it("still shows a price when a shop sets one", () => {
    expect(
      listingPriceText({ price: 1200, currency: "NGN", listing_kind: "shop" }),
    ).toContain("1,200");
  });

  it("never renders a zero for a listing with no price", () => {
    const text = listingPriceText({ price: null, currency: "NGN" });
    expect(text).not.toMatch(/0/);
  });
});
