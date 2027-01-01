import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

const fetchMock = vi.fn();
vi.mock("@/lib/pricing/ng-price-guide", () => ({
  fetchNgPriceGuide: () => fetchMock(),
}));
vi.mock("@/lib/seo", () => ({ useSeo: vi.fn() }));

import NigeriaMaterialPrices from "@/pages/NigeriaMaterialPrices";
import { useSeo } from "@/lib/seo";

const rows = [
  { slug: "cement-per-bag", name: "Cement (general)", unit: "50 kg bag", group: "Cement", price: 13000, date: "2026-12-17", status: "Reported" },
  { slug: "block-per-piece", name: "9-inch sandcrete block", unit: "per block", group: "Blocks", price: 800, date: "2026-10-10", status: "Reported" },
];

const page = () =>
  render(
    <MemoryRouter>
      <NigeriaMaterialPrices />
    </MemoryRouter>,
  );

describe("Nigeria building material prices page", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.mocked(useSeo).mockClear();
  });

  it("shows each price-book price with its unit and date", async () => {
    fetchMock.mockResolvedValue(rows);
    page();
    const cementTable = (await screen.findByRole("heading", { name: "Cement" })).parentElement!;
    const row = within(cementTable).getByRole("row", { name: /Cement \(general\)/ });
    expect(row).toHaveTextContent("50 kg bag");
    expect(row).toHaveTextContent("₦13,000");
    expect(row).toHaveTextContent("2026-12-17");
    expect(screen.getByRole("heading", { name: "Blocks" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Roofing and timber" })).not.toBeInTheDocument();
  });

  it("puts the cement price and month in the search title and description", async () => {
    fetchMock.mockResolvedValue(rows);
    page();
    await screen.findByText("₦13,000");
    const calls = vi.mocked(useSeo).mock.calls;
    const last = calls[calls.length - 1][0] as unknown as { title: string; description: string; canonicalPath: string };
    expect(last.title).toBe("Building Material Prices in Nigeria, December 2026: Cement, Blocks, Iron Rods");
    expect(last.description).toContain("₦13,000 a 50 kg bag");
    expect(last.canonicalPath).toBe("/nigeria-building-material-prices");
  });

  it("lets a writer copy a dated citation", async () => {
    fetchMock.mockResolvedValue(rows);
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    page();
    await screen.findByText("₦13,000");
    await user.click(screen.getByRole("button", { name: "Copy citation" }));
    expect(writeText).toHaveBeenCalledWith(
      expect.stringMatching(/^FRELUX \(December 2026\)\. Building material prices in Nigeria\. https?:\/\/.+\/nigeria-building-material-prices$/),
    );
    expect(await screen.findByText("Copied")).toBeInTheDocument();
  });

  it("recovers from a failed load", async () => {
    fetchMock.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(rows);
    const user = userEvent.setup();
    page();
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be loaded");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("₦13,000")).toBeInTheDocument();
  });

  it("says so when the book has no prices, rather than inventing them", async () => {
    fetchMock.mockResolvedValue([]);
    page();
    expect(await screen.findByText(/No current Nigerian prices are published/)).toBeInTheDocument();
  });
});
