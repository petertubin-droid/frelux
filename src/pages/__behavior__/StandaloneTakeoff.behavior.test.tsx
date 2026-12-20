// Behaviour tests for the shared takeoff page (paving, drywall, insulation,
// septic): a visitor fills the form, presses Calculate and reads the figures.
// Masonry, plastering, drainage, demolition and temporary works already have
// page tests in src/pages/StandaloneTakeoffPage.*.test.tsx.

import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const marketState = vi.hoisted(() => ({ code: "NG" }));
vi.mock("@/lib/international/market-context", () => ({
  useSeoOfferCurrency: () => "NGN",
  useMarket: () => ({
    market: {
      marketCode: marketState.code,
      country_name: marketState.code === "US" ? "United States" : "Nigeria",
      measurementSystem: marketState.code === "US" ? "imperial" : "metric",
    },
    availableMarkets: [
      { country_code: "NG", country_name: "Nigeria" },
      { country_code: "US", country_name: "United States" },
    ],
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

import StandaloneTakeoffPage from "../StandaloneTakeoffPage";

type Engine = React.ComponentProps<typeof StandaloneTakeoffPage>["initialEngine"];

function renderPage(engine: Engine) {
  return render(
    <MemoryRouter>
      <StandaloneTakeoffPage initialEngine={engine} />
    </MemoryRouter>,
  );
}

function type(label: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function calculate() {
  fireEvent.click(screen.getByRole("button", { name: /^Calculate/i }));
}

/** The value printed next to a result label. */
function resultFor(label: string) {
  const cell = screen.getByText(label).nextElementSibling;
  return cell?.textContent ?? "";
}

describe("Standalone takeoff page — behaviour", () => {
  beforeEach(() => {
    localStorage.clear();
    marketState.code = "NG";
  });

  it("paving: 100 m² of 200 × 100 mm pavers at 5% → 5,022 pavers", () => {
    renderPage("paving");
    // Each paver occupies (0.200 + 0.003 joint) × (0.100 + 0.003) = 0.020909 m²;
    // 100 / 0.020909 = 4,782.6 × 1.05 = 5,021.7 → 5,022.
    calculate();
    expect(resultFor("Pavers required")).toMatch(/5,?022/);
    expect(resultFor("Paved area (m²)")).toMatch(/^100/);
  });

  it("paving: a blank area is not quoted", () => {
    renderPage("paving");
    type(/Paved area/i, "");
    calculate();
    // The required box stops the form (the browser names the empty field), so
    // no take-off is shown for a blank area.
    expect(screen.queryByText("Pavers required")).not.toBeInTheDocument();
  });

  it("paving: a zero area is refused with a message", () => {
    renderPage("paving");
    type(/Paved area/i, "0");
    calculate();
    expect(
      screen.getByText(/greater than zero for the required measurements/i),
    ).toBeInTheDocument();
    expect(screen.queryByText("Pavers required")).not.toBeInTheDocument();
  });

  it("drywall in a feet market labels the partition in feet and converts it", () => {
    marketState.code = "US";
    renderPage("drywall");
    // The page reads these two boxes in feet for a feet market, so the label
    // must say so: 20 ft × 8 ft = 6.096 × 2.4384 m = 14.86 m².
    const length = screen.getByLabelText(/Partition run length/i);
    expect(length.closest("label")?.textContent).toMatch(/\(ft\)/);
    expect(
      screen.getByLabelText(/Partition height/i).closest("label")?.textContent,
    ).toMatch(/\(ft\)/);
    type(/Partition run length/i, "20");
    type(/Partition height/i, "8");
    calculate();
    expect(resultFor("Gross wall area (m²)")).toMatch(/^14\.86/);
  });

  it("insulation opens on its own 100 mm, 1 layer and quotes packs", () => {
    renderPage("insulation");
    expect(
      (screen.getByLabelText(/Insulation thickness/i) as HTMLInputElement)
        .value,
    ).toBe("100");
    expect(
      (screen.getByLabelText(/Number of layers/i) as HTMLInputElement).value,
    ).toBe("1");
    // 100 m² × 1.05 = 105 m²; 105 × 1 × 0.100 = 10.5 m³; 105 ÷ 5 m²/pack = 21.
    calculate();
    expect(
      screen.queryByText(/greater than zero for the required/i),
    ).not.toBeInTheDocument();
    const [packs] = screen.getAllByText(/^Packs required/i);
    expect(packs.nextElementSibling?.textContent).toBe("21");
    const [volume] = screen.getAllByText(/^Installed volume/i);
    expect(volume.nextElementSibling?.textContent).toMatch(/^10\.5/);
  });

  it("insulation thickness and plaster coat thickness are separate boxes", () => {
    const { unmount } = renderPage("plastering");
    expect(
      (screen.getByLabelText(/Total coat thickness/i) as HTMLInputElement)
        .value,
    ).toBe("12");
    unmount();
    renderPage("insulation");
    expect(
      (screen.getByLabelText(/Insulation thickness/i) as HTMLInputElement)
        .value,
    ).toBe("100");
  });

  it("septic: 4 people × 120 L × 2 days + 20% freeboard → 1.152 m³ tank", () => {
    renderPage("septic");
    // 480 L/day × 2 days = 0.96 m³ working volume × 1.20 = 1.152 m³.
    calculate();
    expect(document.body.textContent).toMatch(/0\.96/);
    expect(document.body.textContent).toMatch(/1\.15/);
  });

  it("Start over puts the typed figures back to the page's opening values", () => {
    renderPage("paving");
    type(/Paved area/i, "250");
    type(/Paver length/i, "300");
    calculate();
    expect(screen.getByText("Pavers required")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start over" }));
    expect(screen.queryByText("Pavers required")).not.toBeInTheDocument();
    expect(
      (screen.getByLabelText(/Paved area/i) as HTMLInputElement).value,
    ).toBe("100");
    expect(
      (screen.getByLabelText(/Paver length/i) as HTMLInputElement).value,
    ).toBe("200");
    calculate();
    expect(resultFor("Pavers required")).toMatch(/5,?022/);
  });
});
