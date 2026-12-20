/**
 * Behavioural tests for the Pro Connect directory (/pro-connect): a visitor
 * reads the results, narrows them with the filter panel, clears filters and
 * loads more. The data layer is mocked; each test checks what the visitor
 * sees and which search the page runs.
 */
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

const CATEGORIES = [
  { id: "c1", name: "Painters", slug: "painters" },
  { id: "c2", name: "Plumbers", slug: "plumbers" },
];
const pro = (id: string, name: string) => ({
  id,
  user_id: `u-${id}`,
  category_id: "c1",
  business_name: null,
  display_name: name,
  slug: id,
  bio: null,
  profile_image_url: null,
  cover_image_url: null,
  years_experience: 4,
  availability: "available",
  verification_status: "verified",
});

const searchProfessionals = vi.fn();
vi.mock("@/lib/pro-connect", () => ({
  fetchCategories: vi.fn(async () => CATEGORIES),
  fetchServices: vi.fn(async () => []),
  fetchLocations: vi.fn(async () => []),
  getProProfileServices: vi.fn(async () => []),
  searchProfessionals: (...a: unknown[]) => searchProfessionals(...a),
}));
vi.mock("@/components/pro-connect/ProfessionalCard", () => ({
  default: ({ profile }: { profile: { display_name: string } }) => (
    <article data-testid="pro-card">{profile.display_name}</article>
  ),
}));
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/map/MapPanel", () => ({
  MapPanel: () => <div data-testid="map-panel" />,
}));

import ProConnectDirectory from "@/pages/pro-connect/ProConnectDirectory";

const lastSearch = () =>
  searchProfessionals.mock.calls[searchProfessionals.mock.calls.length - 1][0];

async function renderPage() {
  render(
    <MemoryRouter>
      <ToastProvider>
        <ProConnectDirectory />
      </ToastProvider>
    </MemoryRouter>,
  );
  await waitFor(() => expect(searchProfessionals).toHaveBeenCalled());
}

function openFilters() {
  fireEvent.click(screen.getByRole("button", { name: /Filters/ }));
}

beforeEach(() => {
  searchProfessionals.mockReset();
  searchProfessionals.mockResolvedValue({
    profiles: [pro("p1", "Ada Paints"), pro("p2", "Bayo Coats")],
    total: 2,
    hasMore: false,
  });
});

describe("Pro Connect directory: results", () => {
  it("lists the professionals found and how many there are", async () => {
    await renderPage();
    expect(await screen.findByText("2 professionals found")).toBeTruthy();
    expect(screen.getAllByTestId("pro-card").map((c) => c.textContent)).toEqual([
      "Ada Paints",
      "Bayo Coats",
    ]);
    expect(lastSearch()).toMatchObject({ page: 1, pageSize: 12 });
  });

  it("uses the singular for one professional", async () => {
    searchProfessionals.mockResolvedValue({
      profiles: [pro("p1", "Ada Paints")],
      total: 1,
      hasMore: false,
    });
    await renderPage();
    expect(await screen.findByText("1 professional found")).toBeTruthy();
  });

  it("appends the next page when the visitor loads more", async () => {
    searchProfessionals
      .mockResolvedValueOnce({
        profiles: [pro("p1", "Ada Paints")],
        total: 2,
        hasMore: true,
      })
      .mockResolvedValue({
        profiles: [pro("p2", "Bayo Coats")],
        total: 2,
        hasMore: false,
      });
    await renderPage();
    fireEvent.click(
      await screen.findByRole("button", { name: /Load more professionals/ }),
    );
    await waitFor(() => expect(screen.getAllByTestId("pro-card")).toHaveLength(2));
    expect(lastSearch().page).toBe(2);
    expect(
      screen.queryByRole("button", { name: /Load more professionals/ }),
    ).toBeNull();
  });

  it("offers a way in when nobody is listed", async () => {
    searchProfessionals.mockResolvedValue({ profiles: [], total: 0, hasMore: false });
    await renderPage();
    expect(
      await screen.findByText("No professionals listed here yet"),
    ).toBeTruthy();
    expect(screen.getByText(/List your business/)).toBeTruthy();
  });
});

describe("Pro Connect directory: filtering", () => {
  it("searches by the category the visitor picks", async () => {
    await renderPage();
    openFilters();
    fireEvent.change(await screen.findByRole("combobox", { name: "Category" }), {
      target: { value: "c2" },
    });
    await waitFor(() => expect(lastSearch().categoryId).toBe("c2"));
    expect(lastSearch().page).toBe(1);
  });

  it("narrows to verified, available, highly rated professionals", async () => {
    await renderPage();
    openFilters();
    fireEvent.click(screen.getByLabelText(/Verified professionals only/));
    await waitFor(() => expect(lastSearch().verifiedOnly).toBe(true));
    fireEvent.change(screen.getByRole("combobox", { name: "Availability" }), {
      target: { value: "available" },
    });
    await waitFor(() => expect(lastSearch().availability).toBe("available"));
    const rating = screen.getByRole("combobox", {
      name: "Minimum Rating",
    }) as HTMLSelectElement;
    const option = Array.from(rating.options).find((o) => o.value)!;
    fireEvent.change(rating, { target: { value: option.value } });
    await waitFor(() =>
      expect(lastSearch().minRating).toBe(Number(option.value)),
    );
    expect(lastSearch()).toMatchObject({
      verifiedOnly: true,
      availability: "available",
    });
  });

  it("tells the visitor when filters hide everyone, and clears them", async () => {
    await renderPage();
    searchProfessionals.mockResolvedValue({ profiles: [], total: 0, hasMore: false });
    openFilters();
    fireEvent.click(screen.getByLabelText(/Verified professionals only/));
    expect(
      await screen.findByText("No professionals match these filters"),
    ).toBeTruthy();
    searchProfessionals.mockResolvedValue({
      profiles: [pro("p1", "Ada Paints")],
      total: 1,
      hasMore: false,
    });
    fireEvent.click(screen.getAllByRole("button", { name: /Clear filters/ })[0]);
    expect(await screen.findByText("1 professional found")).toBeTruthy();
    expect(lastSearch().verifiedOnly).toBeUndefined();
  });

  it("sends the typed search with the query and restarts at page one", async () => {
    await renderPage();
    fireEvent.change(
      screen.getByRole("textbox", {
        name: /Search by name, business, bio, or service area/,
      }),
      { target: { value: "Ada" } },
    );
    await waitFor(() => expect(lastSearch().searchQuery).toBeTruthy());
    expect(String(lastSearch().searchQuery).toLowerCase()).toContain("ada");
    expect(lastSearch().page).toBe(1);
  });
});
