import { describe, expect, it } from "vitest";
import {
  isProProfileIndexable,
  proProfileSchema,
} from "../pro-connect-schema";
import type { DbProProfile } from "@/types/pro-connect";

function pro(over: Partial<DbProProfile> = {}): DbProProfile {
  return {
    id: "pro-1",
    user_id: "secret-user-id",
    category_id: "cat-pop",
    business_name: "Kingjoe Interiors",
    display_name: "kingjoe",
    slug: "kingjoe-interiors",
    bio: "Experienced POP ceiling installer and interior painter across Imo State.",
    profile_image_url: "https://cdn.example.com/kingjoe.jpg",
    cover_image_url: null,
    years_experience: 10,
    availability: "available",
    verification_status: "verified",
    is_profile_complete: true,
    is_listed: true,
    allow_search_indexing: true,
    seo_indexable: true,
    contact_email_public: false,
    contact_phone_public: false,
    contact_phone: "+2348165402995",
    phone_number: "+2348165402995",
    mobile_number: "+2348165402995",
    nin_number: "12345678901",
    website_url: null,
    rating_avg: 0,
    rating_count: 0,
    project_count: 0,
    sort_order: 0,
    country: "NG",
    service_area_text: "Owerri, Imo",
    created_at: "2026-11-12T00:00:00Z",
    updated_at: "2027-01-02T00:00:00Z",
    ...over,
  } as DbProProfile;
}

describe("Pro Connect indexability and privacy-safe schema", () => {
  it("emits ProfessionalService schema for an eligible verified profile without leaking PII", () => {
    const out = proProfileSchema(pro(), {
      siteUrl: "https://freluxtools.com",
      services: [{ name: "POP Ceiling" }, { name: "Interior Painting" }],
      locations: [{ city: "Owerri", state: "Imo", country: "NG" }],
    })!;
    expect(out["@type"]).toBe("ProfessionalService");
    expect(out.name).toBe("Kingjoe Interiors");
    expect(out.url).toBe("https://freluxtools.com/pro-connect/kingjoe-interiors/");
    expect(out.serviceType).toEqual(["POP Ceiling", "Interior Painting"]);
    expect(out.areaServed).toEqual([
      {
        "@type": "Place",
        name: "Owerri, Imo, NG",
        address: {
          "@type": "PostalAddress",
          addressLocality: "Owerri",
          addressRegion: "Imo",
          addressCountry: "NG",
        },
      },
    ]);
    expect(out.hasCredential).toEqual({
      "@type": "EducationalOccupationalCredential",
      name: "FRELUX Verified Professional",
    });

    const serialized = JSON.stringify(out);
    expect(serialized).not.toContain("2348165402995");
    expect(serialized).not.toContain("12345678901");
    expect(serialized).not.toContain("secret-user-id");
    expect(serialized).not.toMatch(/telephone|streetAddress|email|nin/i);
    // No reviews yet -> must NOT invent aggregateRating
    expect(out).not.toHaveProperty("aggregateRating");
  });

  it("includes aggregateRating only when real reviews exist", () => {
    const out = proProfileSchema(pro({ rating_avg: 4.8, rating_count: 12 }), {
      siteUrl: "https://freluxtools.com",
    })!;
    expect(out.aggregateRating).toEqual({
      "@type": "AggregateRating",
      ratingValue: "4.80",
      reviewCount: 12,
      bestRating: "5",
      worstRating: "1",
    });
  });

  it("blocks indexing and schema for thin, unverified, unlisted, suspended, or opted-out profiles", () => {
    expect(isProProfileIndexable(pro({ is_listed: false }))).toBe(false);
    expect(isProProfileIndexable(pro({ verification_status: "unverified" }))).toBe(false);
    expect(isProProfileIndexable(pro({ verification_status: "suspended" }))).toBe(false);
    expect(isProProfileIndexable(pro({ allow_search_indexing: false }))).toBe(false);
    expect(isProProfileIndexable(pro({ seo_indexable: false }))).toBe(false);
    expect(isProProfileIndexable(pro({ bio: "Too short" }))).toBe(false);
    expect(isProProfileIndexable(pro({ category_id: null }))).toBe(false);
    expect(isProProfileIndexable(pro({ service_area_text: null }))).toBe(false);
    // A profile photo is part of the minimum.
    expect(isProProfileIndexable(pro({ profile_image_url: null }))).toBe(false);
    expect(isProProfileIndexable(pro({ profile_image_url: "   " }))).toBe(false);
    expect(isProProfileIndexable(pro({ profile_image_url: "http://cdn.example.com/k.jpg" }))).toBe(false);
    expect(isProProfileIndexable(pro({ profile_image_url: "javascript:alert(1)" }))).toBe(false);
    expect(proProfileSchema(pro({ profile_image_url: null }))).toBeUndefined();

    expect(proProfileSchema(pro({ allow_search_indexing: false }))).toBeUndefined();
    expect(proProfileSchema(pro({ bio: "" }))).toBeUndefined();
  });

  it("allows indexing when trade and service area come from joined services/locations", () => {
    const joined = pro({ category_id: null, service_area_text: null });
    expect(isProProfileIndexable(joined)).toBe(false);
    expect(
      isProProfileIndexable(joined, {
        services: [{ name: "Tiling" }],
        locations: [{ city: "Lagos", state: "Lagos", country: "NG" }],
      }),
    ).toBe(true);
  });

  it("treats an unsafe image URL like javascript: as no photo: no schema, nothing leaked", () => {
    const profile = pro({ profile_image_url: "javascript:alert(1)" });
    expect(isProProfileIndexable(profile)).toBe(false);
    expect(proProfileSchema(profile)).toBeUndefined();
  });
});
