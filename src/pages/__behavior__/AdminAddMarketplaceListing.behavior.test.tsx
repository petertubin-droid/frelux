import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

/**
 * The admin "add listing" window, for a shop and for a material.
 *
 * Admins reported being told to add opening hours on a form that did not
 * appear to have that field: it sat in a small box above the category, the
 * price was still demanded for a shop, and the message was a toast far from
 * any field. These tests drive the window as an admin would.
 */

const adminCreateSupplierListing = vi.fn();
const toastError = vi.fn();
const toastSuccess = vi.fn();

vi.mock("@/lib/marketplace-products", () => ({
  adminCreateSupplierListing: (...args: unknown[]) =>
    adminCreateSupplierListing(...args),
  fetchProductCategories: vi.fn(async () => []),
}));

vi.mock("@/components/ui/Toast", () => ({
  useToast: () => ({ success: toastSuccess, error: toastError }),
}));

vi.mock("@/components/marketplace/ImageUploadField", () => ({
  default: ({ label }: { label?: string }) => <div>{label}</div>,
}));

async function renderModal() {
  const { default: Modal } = await import(
    "@/components/admin/AdminAddMarketplaceListingModal"
  );
  const onClose = vi.fn();
  const onSuccess = vi.fn();
  render(<Modal isOpen onClose={onClose} onSuccess={onSuccess} />);
  return { onClose, onSuccess };
}

function type(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function chooseShop() {
  fireEvent.click(screen.getByRole("button", { name: /a shop/i }));
}

function publish() {
  fireEvent.click(
    screen.getByRole("button", { name: /publish (shop|listing) to marketplace/i }),
  );
}

beforeEach(() => {
  adminCreateSupplierListing.mockReset();
  adminCreateSupplierListing.mockResolvedValue({ id: "p1" });
  toastError.mockReset();
  toastSuccess.mockReset();
});

describe("Admin add listing: shop", () => {
  it("turns the whole form into a shop form", async () => {
    await renderModal();
    chooseShop();
    expect(
      screen.getByRole("heading", { name: /add a shop to the marketplace/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Shop name *")).toBeInTheDocument();
    expect(screen.getByLabelText("Opening hours *")).toBeInTheDocument();
    expect(screen.getByLabelText("Shop phone number *")).toBeInTheDocument();
    expect(screen.getByLabelText("Shop address")).toBeInTheDocument();
    // Material-only fields leave the form entirely.
    expect(screen.queryByLabelText("Price *")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("In-Stock Quantity")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Brand / Manufacturer")).not.toBeInTheDocument();
    expect(screen.getByText(/price on request/i)).toBeInTheDocument();
  });

  it("shows the missing opening hours under the field itself and focuses it", async () => {
    await renderModal();
    chooseShop();
    type("Shop name *", "Eze Building Materials");
    publish();
    const field = screen.getByLabelText("Opening hours *");
    await waitFor(() => expect(field).toHaveAttribute("aria-invalid", "true"));
    expect(
      screen.getByText(/say when the shop is open/i, { selector: "p" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(document.activeElement).toBe(field));
    expect(adminCreateSupplierListing).not.toHaveBeenCalled();
  });

  it("fills opening hours from a one-tap preset", async () => {
    await renderModal();
    chooseShop();
    fireEvent.click(screen.getByRole("button", { name: "Mon to Sat, 8am to 6pm" }));
    expect(screen.getByLabelText("Opening hours *")).toHaveValue(
      "Mon to Sat, 8am to 6pm",
    );
  });

  it("publishes a shop with no price, sending its hours and address", async () => {
    const { onSuccess, onClose } = await renderModal();
    chooseShop();
    type("Shop name *", "Eze Building Materials");
    fireEvent.click(screen.getByRole("button", { name: "Open 24 hours" }));
    type("Shop phone number *", "+234 803 123 4567");
    type("Shop address", "12 Aba Road, Port Harcourt");
    type("Listing headline *", "Eze Building Materials, Port Harcourt");
    fireEvent.change(screen.getByLabelText("Country"), {
      target: { value: "NG" },
    });
    publish();

    await waitFor(() => expect(adminCreateSupplierListing).toHaveBeenCalledTimes(1));
    const sent = adminCreateSupplierListing.mock.calls[0][0];
    expect(sent).toMatchObject({
      listing_kind: "shop",
      business_name: "Eze Building Materials",
      supplier_name: "Eze Building Materials",
      opening_hours: "Open 24 hours",
      address: "12 Aba Road, Port Harcourt",
      contact_phone: "+234 803 123 4567",
      location_country: "NG",
      currency: "NGN",
    });
    expect(sent.price).toBeUndefined();
    expect(sent.quantity).toBeUndefined();
    expect(sent.brand).toBeUndefined();
    expect(toastSuccess).toHaveBeenCalledWith("Shop published to the marketplace");
    expect(onSuccess).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});

describe("Admin add listing: material", () => {
  it("starts as a material form with price and no opening hours", async () => {
    await renderModal();
    expect(
      screen.getByRole("heading", { name: /add a material listing/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Price *")).toBeInTheDocument();
    expect(screen.queryByLabelText("Opening hours *")).not.toBeInTheDocument();
  });

  it("never asks a material for opening hours", async () => {
    await renderModal();
    type("Supplier / Company Name *", "Dangote Depot");
    type("Contact Phone Number *", "+234 803 000 0000");
    type("Listing Title / Headline *", "Dangote cement 50kg");
    type("Price *", "10500");
    fireEvent.change(screen.getByLabelText("Country"), {
      target: { value: "NG" },
    });
    publish();
    await waitFor(() => expect(adminCreateSupplierListing).toHaveBeenCalledTimes(1));
    expect(toastError).not.toHaveBeenCalled();
    const sent = adminCreateSupplierListing.mock.calls[0][0];
    expect(sent).toMatchObject({ listing_kind: "material", price: 10500 });
    expect(sent.opening_hours).toBeUndefined();
    expect(sent.business_name).toBeUndefined();
  });

  it("points at the price when a material has none", async () => {
    await renderModal();
    type("Supplier / Company Name *", "Dangote Depot");
    type("Contact Phone Number *", "+234 803 000 0000");
    type("Listing Title / Headline *", "Dangote cement 50kg");
    publish();
    const price = screen.getByLabelText("Price *");
    await waitFor(() => expect(price).toHaveAttribute("aria-invalid", "true"));
    expect(adminCreateSupplierListing).not.toHaveBeenCalled();
  });

  it("clears a shop error when the admin switches back to a material", async () => {
    await renderModal();
    chooseShop();
    type("Shop name *", "Eze");
    publish();
    await waitFor(() => expect(screen.getAllByRole("alert").length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole("button", { name: /a material/i }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("renders each section once (no duplicated delivery boxes or uploaders)", async () => {
    await renderModal();
    expect(screen.getAllByText("Site Delivery Available")).toHaveLength(1);
    expect(screen.getAllByText("Listing photographs")).toHaveLength(1);
  });

  it("keeps the top of a tall window reachable by scrolling", async () => {
    await renderModal();
    // A flex container that centres an overflowing child pushes its top above
    // the scroll origin, out of reach. The window must align to the top and
    // centre itself with auto margins instead.
    const backdrop = screen.getByTestId("admin-add-listing-backdrop");
    expect(backdrop.className).toContain("items-start");
    expect(backdrop.className).not.toContain("items-center");
    expect(backdrop.className).toContain("overflow-y-auto");
    expect(backdrop.firstElementChild?.className).toContain("my-auto");
  });
});
