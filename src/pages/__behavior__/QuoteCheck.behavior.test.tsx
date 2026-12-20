/**
 * Behavioural tests for Quote Check.
 *
 * Price book (mocked): cement 8,500 per bag, sharp sand 20,000 per m3.
 * Fair band 10% either side.
 *   Cement 100 bags at 9,000: (9,000 - 8,500) / 8,500 = 5.9% -> fair.
 *     Quoted 900,000 against 850,000.
 *   Sand 10 m3 at 25,000: +25% -> above market. Quoted 250,000 against
 *     200,000; 50,000 above market.
 *   Together: quoted 1,150,000; comparable at market 1,050,000;
 *     difference 100,000; above market 50,000 (the fair cement line adds 0).
 *   Sand quoted per tonne: unit differs, so it joins the quoted total but
 *     not the comparison.
 *   Custom line 2 x 5,000 = 10,000: no reference, quoted total only.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import QuoteCheck from "@/pages/QuoteCheck";

const h = vi.hoisted(() => ({
  market: {
    marketCode: "NG",
    market: { countryName: "Nigeria", currencyCode: "NGN" },
  },
  resolve: null as null | ((role: string) => Promise<unknown>),
}));

const mappings = [
  {
    market: "NG",
    role: "cement",
    material_slug: "cement-50kg",
    display_name: "Cement 50kg",
    unit_label: "bag",
    notes: null,
  },
  {
    market: "NG",
    role: "sand",
    material_slug: "sharp-sand",
    display_name: "Sharp sand",
    unit_label: "m3",
    notes: null,
  },
];

const price = (role: string) =>
  Promise.resolve({
    role,
    resolved_market: h.market.marketCode,
    material: { name: role === "cement" ? "Cement 50kg" : "Sharp sand" },
    price: { price: role === "cement" ? 8500 : 20000 },
    evidence: "supplier_verified",
  });

vi.mock("@/lib/estimation/market-materials", () => ({
  fetchMarketRoleMappings: vi.fn(() => Promise.resolve(mappings)),
  resolveMaterialPriceByRole: vi.fn((role: string) =>
    h.resolve ? h.resolve(role) : price(role),
  ),
  evidenceSentence: vi.fn(() => "Verified supplier price."),
}));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => h.market,
  useSeoOfferCurrency: () => h.market.market.currencyCode,
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

function renderPage() {
  return render(
    <MemoryRouter>
      <QuoteCheck />
    </MemoryRouter>,
  );
}

function lineCard(n: number): HTMLElement {
  return screen.getByText(`Line ${n}`).closest("article") as HTMLElement;
}

function fill(
  n: number,
  { role, quantity, unit, rate, description }: {
    role?: string;
    quantity?: string;
    unit?: string;
    rate?: string;
    description?: string;
  },
) {
  const card = within(lineCard(n));
  if (role !== undefined)
    fireEvent.change(card.getByLabelText(/item from the price book/i), {
      target: { value: role },
    });
  if (description !== undefined)
    fireEvent.change(card.getByLabelText(/description/i), {
      target: { value: description },
    });
  if (quantity !== undefined)
    fireEvent.change(card.getByLabelText(/quantity/i), {
      target: { value: quantity },
    });
  if (unit !== undefined)
    fireEvent.change(card.getByLabelText(/^unit$/i), {
      target: { value: unit },
    });
  if (rate !== undefined)
    fireEvent.change(card.getByLabelText(/quoted rate per unit/i), {
      target: { value: rate },
    });
}

function summary(label: string): string {
  return screen.getByText(label, { selector: "dt" }).nextElementSibling!
    .textContent!;
}

async function ready() {
  await waitFor(() =>
    expect(screen.getAllByRole("option", { name: "Cement 50kg" }).length).toBe(1),
  );
}

beforeEach(() => {
  h.market = {
    marketCode: "NG",
    market: { countryName: "Nigeria", currencyCode: "NGN" },
  };
  h.resolve = null;
});

describe("QuoteCheck behaviour", () => {
  it("a fair cement line and an over-priced sand line give the hand-worked totals", async () => {
    renderPage();
    await ready();
    fill(1, { role: "cement", quantity: "100", rate: "9000" });
    fireEvent.click(screen.getByRole("button", { name: /add another line/i }));
    fill(2, { role: "sand", quantity: "10", rate: "25000" });

    await waitFor(() =>
      expect(within(lineCard(2)).getByText("Above market")).toBeInTheDocument(),
    );
    expect(within(lineCard(1)).getByText("Fair")).toBeInTheDocument();
    expect(within(lineCard(1)).getByText(/Market rate ₦8,500 per bag/)).toHaveTextContent(
      "Line total ₦900,000 against ₦850,000 at market",
    );
    expect(summary("Quoted total")).toBe("₦1,150,000");
    expect(summary("Comparable at market")).toBe("₦1,050,000");
    expect(summary("Difference")).toBe("₦100,000");
    expect(summary("Above market")).toBe("₦50,000");
  });

  it("a different unit and a custom line join the quoted total but not the comparison", async () => {
    renderPage();
    await ready();
    fill(1, { role: "sand", quantity: "10", rate: "25000" });
    fill(1, { unit: "tonne" });
    fireEvent.click(screen.getByRole("button", { name: /add another line/i }));
    fill(2, { description: "Labour", quantity: "2", rate: "5000" });

    await waitFor(() =>
      expect(within(lineCard(1)).getByText("Unit differs")).toBeInTheDocument(),
    );
    expect(within(lineCard(2)).getByText("No reference")).toBeInTheDocument();
    expect(summary("Quoted total")).toBe("₦260,000");
    expect(summary("Comparable at market")).toBe("₦0");
    expect(summary("Above market")).toBe("₦0");
  });

  it("a US quote is printed in dollars, not naira", async () => {
    h.market = {
      marketCode: "US",
      market: { countryName: "United States", currencyCode: "USD" },
    };
    renderPage();
    await ready();
    fill(1, { role: "cement", quantity: "100", rate: "9000" });
    await waitFor(() =>
      expect(within(lineCard(1)).getByText("Fair")).toBeInTheDocument(),
    );
    expect(summary("Quoted total")).toBe("$900,000");
    expect(summary("Comparable at market")).toBe("$850,000");
    expect(screen.getByLabelText(/quoted rate per unit/i)).toBeInTheDocument();
    expect(screen.getByText(/quoted rate per unit \(\$\)/i)).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("₦");
  });

  it("while the price book rate is loading the line says so instead of 'No reference'", async () => {
    h.resolve = () => new Promise(() => {});
    renderPage();
    await ready();
    fill(1, { role: "cement", quantity: "100", rate: "9000" });
    expect(within(lineCard(1)).getByText("Checking price book")).toBeInTheDocument();
    expect(within(lineCard(1)).getByRole("status")).toHaveTextContent(
      /looking up the nigeria price book rate/i,
    );
    expect(within(lineCard(1)).queryByText("No reference")).not.toBeInTheDocument();
    expect(screen.queryByText(/no price book rate for this item/i)).not.toBeInTheDocument();
  });

  it("a half-filled line says it is not counted", async () => {
    renderPage();
    await ready();
    fill(1, { role: "cement", quantity: "100" });
    await waitFor(() =>
      expect(within(lineCard(1)).getByRole("status")).toHaveTextContent(
        /enter a quantity and a rate above zero/i,
      ),
    );
    expect(summary("Quoted total")).toBe("₦0");
  });
});
