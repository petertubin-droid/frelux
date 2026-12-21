import { describe, it, expect } from "vitest";
import { marketplaceProductSchema } from "../marketplace-product-schema";
import type { DbMarketplaceProduct } from "@/types/marketplace-products";

function listing(
  over: Partial<DbMarketplaceProduct> = {},
): DbMarketplaceProduct {
  return {
    id: "p1",
    seller_id: "s1",
    title: "Dangote cement 50 kg",
    description: "Grade 42.5R",
    category_id: null,
    listing_kind: "material",
    business_name: null,
    opening_hours: null,
    contact_phone: null,
    address: null,
    price: 9500,
    compare_at_price: null,
    currency: "NGN",
    quantity: 40,
    images: ["https://cdn.example.com/cement.jpg"],
    specs: {},
    brand: "Dangote",
    status: "active",
    seller: {
      id: "s1",
      full_name: "Ikeja Building Supplies",
      avatar_url: null,
      marketplace_id: null,
    },
    ...over,
  } as DbMarketplaceProduct;
}

describe("marketplace Product schema", () => {
  it("describes a priced material listing with its real offer", () => {
    const s = marketplaceProductSchema(listing())!;
    expect(s["@type"]).toBe("Product");
    expect(s.brand).toEqual({ "@type": "Brand", name: "Dangote" });
    expect(s.image).toEqual(["https://cdn.example.com/cement.jpg"]);
    expect(s.offers).toMatchObject({
      price: "9500.00",
      priceCurrency: "NGN",
      availability: "https://schema.org/InStock",
      seller: { "@type": "Organization", name: "Ikeja Building Supplies" },
    });
  });

  it("prefers the supplier name the listing states", () => {
    const s = marketplaceProductSchema(
      listing({ specs: { supplier_name: "Lekki Depot" } }),
    )!;
    expect((s.offers as { seller: { name: string } }).seller.name).toBe(
      "Lekki Depot",
    );
  });

  it("leaves the seller out instead of inventing one", () => {
    const s = marketplaceProductSchema(listing({ seller: undefined }))!;
    expect(s.offers).not.toHaveProperty("seller");
    expect(JSON.stringify(s)).not.toContain("FRELUX Marketplace seller");
  });

  it("does not use a category illustration as the product image", () => {
    const s = marketplaceProductSchema(listing({ images: [] }))!;
    expect(s).not.toHaveProperty("image");
  });

  it("omits brand when the seller named none", () => {
    expect(
      marketplaceProductSchema(listing({ brand: null })),
    ).not.toHaveProperty("brand");
  });

  it("reports stock honestly", () => {
    const out = (o: Partial<DbMarketplaceProduct>) =>
      (marketplaceProductSchema(listing(o))!.offers as { availability: string })
        .availability;
    expect(out({ quantity: 0 })).toBe("https://schema.org/OutOfStock");
    expect(out({ status: "sold" })).toBe("https://schema.org/SoldOut");
    expect(out({ status: "paused" })).toBe("https://schema.org/OutOfStock");
  });

  it("emits nothing for a shop, a removed listing, or a listing without a real price", () => {
    expect(
      marketplaceProductSchema(listing({ listing_kind: "shop", price: null })),
    ).toBeUndefined();
    expect(
      marketplaceProductSchema(listing({ status: "removed" })),
    ).toBeUndefined();
    expect(marketplaceProductSchema(listing({ price: 0 }))).toBeUndefined();
    expect(marketplaceProductSchema(listing({ price: null }))).toBeUndefined();
    expect(marketplaceProductSchema(listing({ currency: "" }))).toBeUndefined();
    expect(marketplaceProductSchema(null)).toBeUndefined();
  });

  it("never adds ratings or reviews", () => {
    expect(JSON.stringify(marketplaceProductSchema(listing()))).not.toMatch(
      /rating|review/i,
    );
  });
});
