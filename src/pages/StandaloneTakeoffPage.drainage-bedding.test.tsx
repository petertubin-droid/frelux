// The plastering summary printed raw JSON where a number belonged
// (`{"plastererHours":16.8,"tenderHours":11.8}`), because the page stringified
// any non-primitive result value. Unreadable on its own, and the unbreakable
// token dragged the results card past a phone screen. These tests assert the
// rendered page, so a regression in the row builder shows up here.

import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/international/market-context", () => ({
  useSeoOfferCurrency: () => "NGN",
  useMarket: () => ({
    market: { marketCode: "NG", country_name: "Nigeria" },
    availableMarkets: [{ country_code: "NG", country_name: "Nigeria" }],
  }),
}));
vi.mock("@/lib/i18n", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/i18n")>();
  return {
    ...actual,
    useLanguage: () =>
      ({ t: (key: string) => key }) as unknown as ReturnType<
        typeof actual.useLanguage
      >,
  };
});
vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: () => {},
  useBreadcrumbJsonLd: () => {},
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import StandaloneTakeoffPage from "./StandaloneTakeoffPage";

// Regression: the drainage page held a 30 mm bedding depth (the paving page's
// sand bed, from shared form state) but never passed it, so the engine sized
// bedding at its own 100 mm. The page now shows its own bedding depth and
// waste, and passes both; the result must move with them.

function renderPage() {
  return render(
    <MemoryRouter>
      <StandaloneTakeoffPage initialEngine="drainage" />
    </MemoryRouter>,
  );
}

function beddingM3(container: HTMLElement) {
  const text = container.textContent ?? "";
  const m = text.match(/Bedding Volume M3\s*([\d.,]+)/i);
  if (!m) throw new Error(`no bedding row in: ${text.slice(0, 400)}`);
  return Number(m[1].replace(/,/g, ""));
}

function calculate() {
  fireEvent.click(screen.getByRole("button", { name: /Calculate/i }));
}

describe("drainage bedding depth reaches the engine", () => {
  beforeEach(() => localStorage.clear());

  it("shows a 100 mm bed and 10% waste by default, matching the engine", () => {
    const { container } = renderPage();
    const depth = screen.getByLabelText(/Bedding depth under pipe/i) as HTMLInputElement;
    const waste = screen.getByLabelText(/Bedding waste/i) as HTMLInputElement;
    expect(depth.value).toBe("100");
    expect(waste.value).toBe("10");
    calculate();
    // 20 m x (0.11 + 0.30) m x 0.10 m x 1.10, as the guide's worked example.
    expect(beddingM3(container)).toBeCloseTo(0.902, 3);
    // The engine's checks are shown: the opening 10 mm/m fall and 0.75 m
    // trench both fall short, as the guide says.
    const cautions = screen.getByRole("list", { name: /Design cautions/i });
    expect(cautions.textContent).toMatch(/below the 12.5 mm\/m/);
    expect(cautions.textContent).toMatch(/0.75 m trench depth/);
    expect(cautions.textContent).not.toMatch(/thinner than the 100 mm/);
  });

  it("a 30 mm bed orders 30% of the stone, not 100 mm's worth", () => {
    const { container } = renderPage();
    fireEvent.change(screen.getByLabelText(/Bedding depth under pipe/i), {
      target: { value: "30" },
    });
    calculate();
    expect(beddingM3(container)).toBeCloseTo(0.271, 3);
    expect(container.textContent).toMatch(/30 mm bed is thinner than the 100 mm/);
  });

  it("bedding waste typed on the page is used", () => {
    const { container } = renderPage();
    fireEvent.change(screen.getByLabelText(/Bedding waste/i), {
      target: { value: "0" },
    });
    calculate();
    expect(beddingM3(container)).toBeCloseTo(0.82, 3);
  });
});
