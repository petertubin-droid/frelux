import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PremiumListingCard from "./PremiumListingCard";
import QuickContactModal from "./QuickContactModal";
import { extractSupplierSpecs } from "@/types/marketplace-products";
import type { DbMarketplaceProduct } from "@/types/marketplace-products";

const mockProduct: DbMarketplaceProduct = {
  id: "prod-12345",
  seller_id: "seller-67890",
  category_id: "cat-cement",
  listing_kind: "material",
  business_name: null,
  opening_hours: null,
  contact_phone: null,
  address: null,
  title: "Dangote 42.5R Portland Limestone Cement 50kg",
  description:
    "High performance Portland limestone cement suitable for structural reinforced concrete work.",
  price: 9200,
  compare_at_price: 9500,
  currency: "NGN",
  negotiable: false,
  condition: "new",
  quantity: 1200,
  unit: "bag",
  images: [],
  primary_image_idx: 0,
  location_state: "Lagos",
  location_city: "Ikeja",
  location_country: "NG",
  location_area: null,
  latitude: null,
  longitude: null,
  delivery_available: true,
  delivery_fee: null,
  pickup_available: true,
  status: "active",
  is_featured: true,
  admin_removed: false,
  admin_notes: null,
  seo_title: null,
  seo_description: null,
  seo_indexable: true,
  view_count: 350,
  inquiry_count: 24,
  tags: ["cement", "building materials"],
  brand: "Dangote Cement",
  specs: {
    supplier_name: "Apex Cement & Steel Direct Depot",
    contact_phone: "+2348012345678",
    contact_whatsapp: "+2348012345678",
    supplier_address: "Plot 12 Commercial Avenue, Ikeja Industrial Estate",
    supplier_operating_hours: "Mon-Sat: 7:30 AM - 6:00 PM",
    delivery_zones: "Lagos Mainland, Island, Ikorodu",
    lead_time: "Same day dispatch for orders confirmed before 12 PM",
    brand_name: "Dangote Cement",
    min_order_qty: "50",
  },
  created_at: "2026-11-20T10:00:00Z",
  updated_at: "2026-11-25T14:30:00Z",
  category: {
    id: "cat-cement",
    slug: "cement-aggregates",
    name: "Cement, Sand & Aggregates",
  },
  seller: {
    id: "seller-67890",
    full_name: "Apex Industrial Supplies Ltd",
    avatar_url: null,
    marketplace_id: null,
  },
};

describe("Marketplace Premium Listing Features", () => {
  it("extracts supplier contact specs cleanly from product specs dictionary", () => {
    const specs = extractSupplierSpecs(mockProduct.specs);
    expect(specs.supplier_name).toBe("Apex Cement & Steel Direct Depot");
    expect(specs.contact_phone).toBe("+2348012345678");
    expect(specs.contact_whatsapp).toBe("+2348012345678");
    expect(specs.supplier_address).toContain("Ikeja Industrial Estate");
  });

  it("renders PremiumListingCard with price, unit and MOQ, and no badge without a document review", () => {
    const handleQuickContact = vi.fn();
    render(
      <MemoryRouter>
        <PremiumListingCard
          product={mockProduct}
          onQuickContact={handleQuickContact}
        />
      </MemoryRouter>,
    );

    expect(
      screen.getByText("Dangote 42.5R Portland Limestone Cement 50kg"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Apex Cement & Steel Direct Depot"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Documents reviewed")).not.toBeInTheDocument();
    expect(screen.queryByText(/verified/i)).not.toBeInTheDocument();
    expect(screen.getAllByText(/bag/i).length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByText((c) => c.includes("MOQ: 50")).length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByText((c) => c.includes("Ikeja") && c.includes("Lagos")),
    ).toBeInTheDocument();

    const contactBtn = screen.getByRole("button", { name: /Call Depot/i });
    expect(contactBtn).toBeInTheDocument();
    fireEvent.click(contactBtn);
    expect(handleQuickContact).toHaveBeenCalledWith(mockProduct);
  });

  it("renders QuickContactModal with direct WhatsApp link and phone call trigger", () => {
    const handleClose = vi.fn();
    render(
      <MemoryRouter>
        <QuickContactModal
          isOpen={true}
          onClose={handleClose}
          product={mockProduct}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText("Supplier contact")).toBeInTheDocument();
    expect(
      screen.getByText("Apex Cement & Steel Direct Depot"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Dangote 42.5R Portland Limestone Cement 50kg"),
    ).toBeInTheDocument();
    expect(screen.getByText("+2348012345678")).toBeInTheDocument();

    const whatsappLink = screen.getByRole("link", { name: /WhatsApp/i });
    expect(whatsappLink).toHaveAttribute("href");
    expect(whatsappLink.getAttribute("href")).toContain(
      "https://wa.me/2348012345678",
    );
    expect(whatsappLink.getAttribute("href")).toContain("Dangote");

    const callLink = screen.getByRole("link", { name: /Call Supplier/i });
    expect(callLink).toHaveAttribute("href", "tel:+2348012345678");
  });

  it("shows the document-review badge only when an admin recorded one", () => {
    const reviewed = {
      ...mockProduct,
      specs: { ...mockProduct.specs, verification_level: "documents_reviewed" },
    };
    render(
      <MemoryRouter>
        <PremiumListingCard product={reviewed} />
      </MemoryRouter>,
    );
    expect(screen.getByText("Documents reviewed")).toBeInTheDocument();
  });

  it("never invents a phone number when the supplier published none", () => {
    const noPhone = {
      ...mockProduct,
      specs: { supplier_name: "Quiet Supplier" },
    };
    const { unmount } = render(
      <MemoryRouter>
        <PremiumListingCard product={noPhone} />
      </MemoryRouter>,
    );
    expect(screen.queryByRole("link", { name: /WhatsApp/i })).toBeNull();
    expect(
      screen.getByRole("link", { name: /Send an inquiry/i }),
    ).toHaveAttribute("href", "/marketplace/products/prod-12345");
    unmount();

    render(
      <MemoryRouter>
        <QuickContactModal isOpen onClose={vi.fn()} product={noPhone} />
      </MemoryRouter>,
    );
    expect(
      screen.getByText(/has not published a phone number/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/\+234 800/)).toBeNull();
  });
});
