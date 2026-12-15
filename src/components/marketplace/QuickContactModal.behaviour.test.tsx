import { useState } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import QuickContactModal from "./QuickContactModal";
import type { DbMarketplaceProduct } from "@/types/marketplace-products";

/**
 * Behaviour of the buyer's contact sheet.
 *
 * These are the guarantees a buyer feels rather than reads: the sheet takes
 * focus, closes on Escape, gives focus back, and copies the number it says it
 * copied. They are asserted through the rendered dialog, not by inspecting
 * props, so a regression in the overlay or the focus wiring fails here.
 */

const product = {
  id: "prod-12345",
  seller_id: "seller-67890",
  category_id: "cat-cement",
  listing_kind: "material",
  business_name: null,
  opening_hours: null,
  contact_phone: null,
  address: null,
  title: "Dangote 42.5R Portland Limestone Cement 50kg",
  description: "High performance Portland limestone cement.",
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
  tags: ["cement"],
  brand: "Dangote Cement",
  specs: {
    supplier_name: "Apex Cement & Steel Direct Depot",
    contact_phone: "+2348012345678",
    contact_whatsapp: "+2348012345678",
    supplier_address: "Plot 12 Commercial Avenue, Ikeja Industrial Estate",
    lead_time: "Same day dispatch",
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
} as unknown as DbMarketplaceProduct;

function Harness({ onClose = vi.fn() }: { onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <MemoryRouter>
      <button type="button" onClick={() => setOpen(true)}>
        Contact depot
      </button>
      <QuickContactModal
        isOpen={open}
        onClose={() => {
          setOpen(false);
          onClose();
        }}
        product={product}
      />
    </MemoryRouter>
  );
}

beforeEach(() => {
  // navigator.clipboard is a getter in this environment, so it has to be
  // defined rather than assigned.
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("QuickContactModal behaviour", () => {
  it("opens as a modal dialog named after the supplier", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: /contact depot/i }));

    const dialog = screen.getByRole("dialog");
    // The dialog is modal to assistive tech through its role and its name; the
    // primitive is what decides how it hides the page behind it.
    expect(dialog).toHaveAccessibleName("Apex Cement & Steel Direct Depot");
    expect(dialog).toHaveAttribute("aria-labelledby", "quick-contact-title");
  });

  it("takes focus when it opens and gives it back to the trigger when it closes", async () => {
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: /contact depot/i });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog");
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

    fireEvent.keyDown(document.activeElement ?? document, { key: "Escape" });

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it("closes on Escape", async () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: /contact depot/i }));

    fireEvent.keyDown(document.activeElement ?? document, { key: "Escape" });

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("copies the supplier's number and says so", async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: /contact depot/i }));

    fireEvent.click(screen.getByRole("button", { name: /^copy$/i }));

    await waitFor(() =>
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        "+2348012345678",
      ),
    );
    expect(await screen.findByText(/copied/i)).toBeInTheDocument();
  });

  it("dials and messages the supplier on the number they published", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: /contact depot/i }));

    expect(screen.getByRole("link", { name: /call supplier/i })).toHaveAttribute(
      "href",
      "tel:+2348012345678",
    );
    const whatsapp = screen.getByRole("link", { name: /whatsapp/i });
    expect(whatsapp.getAttribute("href")).toContain("wa.me/2348012345678");
    // The buyer's first message names the listing, so the supplier knows what
    // the enquiry is about before answering.
    expect(whatsapp.getAttribute("href")).toContain("Dangote");
  });
});
