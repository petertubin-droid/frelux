import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import React from "react";

// Behavioural tests for /tv-console-calculator. The estimate updates as the
// visitor types (no Calculate button). Hand-worked figures:
//   "Marble & Gold Feature Wall" preset: 2,600 mm wide, panelled 1,600 mm
//   high → 2.6 × 1.6 = 4.16 m² of panelling × 50,000 = 208,000; LED profile
//   2.6 m × 10,000 = 26,000.
//   Carcass board line = boards bought (with the waste allowance) × price.

vi.mock("@/lib/seo", () => ({
  useSeo: () => undefined,
  useFaqJsonLd: () => undefined,
  useBreadcrumbJsonLd: () => undefined,
}));
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: null, loading: false, signOut: vi.fn() }),
}));
vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
    },
    from: vi.fn(() => ({
      select: vi.fn().mockResolvedValue({ data: [], error: null }),
    })),
  },
}));
vi.mock("@/lib/international/market-context", () => ({
  useSeoOfferCurrency: () => "NGN",
  useCurrencyCode: () => "NGN",
  useMarket: () => ({
    market: { countryName: "Nigeria", currencyCode: "NGN" },
    marketCode: "NG",
    isLoading: false,
  }),
}));
vi.mock("@/components/ui/Toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));
vi.mock("@/components/subscription/SubscriptionGate", () => ({
  SubscriptionGate: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import TvConsoleCalculator from "@/pages/TvConsoleCalculator";

const renderPage = () =>
  render(
    <MemoryRouter>
      <TvConsoleCalculator />
    </MemoryRouter>,
  );

const rate = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

function costRow(label: RegExp) {
  const table = screen
    .getByRole("columnheader", { name: "Cost line" })
    .closest("table") as HTMLTableElement;
  const row = within(table)
    .getAllByRole("row")
    .find((r) => label.test(r.textContent ?? ""));
  if (!row) throw new Error(`no cost row ${label}`);
  return row.textContent ?? "";
}

function choosePreset(name: string) {
  for (let i = 0; i < 4; i += 1) {
    const btn = screen.queryByText(name);
    if (btn) {
      fireEvent.click(btn.closest("button") as HTMLButtonElement);
      return;
    }
    fireEvent.click(screen.getByRole("button", { name: /^Next/ }));
  }
  throw new Error(`preset ${name} not found`);
}

const boardsNeeded = () => {
  const m = document.body.textContent?.match(/needs (\d+) boards? of 18 mm/);
  if (!m) throw new Error("no board sentence");
  return Number(m[1]);
};

describe("TvConsoleCalculator: a visitor prices a media wall", () => {
  it("prices the panelling of a feature-wall preset when the rate is typed after choosing it", () => {
    renderPage();
    choosePreset("Marble & Gold Feature Wall");
    expect(costRow(/Wall panelling/)).toMatch(/4\.16 m2/);
    expect(costRow(/Wall panelling/)).toMatch(/unpriced/);

    rate("Wall panelling per m²", "50000");
    expect(costRow(/Wall panelling/)).toMatch(/208,000/);
  });

  it("prices the LED profile when its rate is typed after choosing the preset", () => {
    renderPage();
    choosePreset("Marble & Gold Feature Wall");
    rate("LED profile per metre", "10000");
    expect(costRow(/LED profile/)).toMatch(/2\.6 m/);
    expect(costRow(/LED profile/)).toMatch(/26,000/);
  });

  it("bills carcass boards as boards bought × the board price", () => {
    renderPage();
    const boards = boardsNeeded();
    expect(boards).toBeGreaterThan(0);
    rate("Carcass board per sheet", "30000");
    expect(costRow(/Carcass board/)).toMatch(
      new RegExp((boards * 30000).toLocaleString("en-US")),
    );
  });

  it("lists a line with no rate as unpriced instead of adding it as zero", () => {
    renderPage();
    const row = costRow(/Hinge|hinges/i);
    expect(row).toMatch(/unpriced/);
    expect(row).toMatch(/—/);
  });

  it("Start over clears every rate and returns to the opening console", () => {
    renderPage();
    choosePreset("Marble & Gold Feature Wall");
    rate("Carcass board per sheet", "30000");
    rate("Transport per job", "15000");
    rate("Wall panelling per m²", "50000");
    fireEvent.click(screen.getByRole("button", { name: "Start over" }));

    expect(
      (screen.getByLabelText("Carcass board per sheet") as HTMLInputElement)
        .value,
    ).toBe("");
    expect(
      (screen.getByLabelText("Transport per job") as HTMLInputElement).value,
    ).toBe("");
    expect(
      (screen.getByLabelText("Wall panelling per m²") as HTMLInputElement)
        .value,
    ).toBe("");
    expect(
      (screen.getByLabelText(/^Width$/i) as HTMLInputElement).value,
    ).toMatch(/^1,?800$/);
  });
});
