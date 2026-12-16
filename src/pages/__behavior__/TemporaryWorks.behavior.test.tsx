/**
 * Behavioural tests for the temporary works (formwork and scaffold) page: a
 * visitor enters a slab and a scaffold run, presses Calculate, and reads the
 * contact area, sheets and scaffold members back.
 *
 * Figures are worked by hand: a 10 × 8 m slab is 80 m² of soffit; +10 % is
 * 88 m²; a 2440 × 1220 sheet is 2.9768 m², so 30 sheets. A 12 m run at 6 m
 * high on 2 m bays and 2 m lifts is 6 bays × 3 lifts: 2 × 7 × 4 = 56
 * standards, 6 × 4 × 2 = 48 ledgers, 6 × 3 × 2 = 36 transoms.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const rulesState = vi.hoisted(() => ({
  rules: {} as Record<string, { rule_value: { value: number } }>,
}));
vi.mock("@/lib/use-calc-defaults", () => ({
  useCalcRules: () => ({
    rules: rulesState.rules,
    loading: false,
    loadedCalculatorType: "temporary_works",
    error: null,
  }),
  getRuleValue: (
    rule: { rule_value?: { value?: number } } | undefined,
    fallback: number,
  ) =>
    typeof rule?.rule_value?.value === "number"
      ? rule.rule_value.value
      : fallback,
}));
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

import StandaloneTakeoffPage from "@/pages/StandaloneTakeoffPage";
import { publishEntitlement, resetEntitlement } from "@/lib/entitlement-store";

const renderPage = (path = "/") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <StandaloneTakeoffPage initialEngine="temporary-works" />
    </MemoryRouter>,
  );

const input = (label: RegExp) =>
  screen.getByLabelText(label) as HTMLInputElement;
const type = (label: RegExp, value: string) =>
  fireEvent.change(input(label), { target: { value } });
const calculate = () =>
  fireEvent.click(
    screen.getByRole("button", { name: /Calculate quantities/i }),
  );

/** The value beside a result row label. */
const row = (label: string) =>
  screen.getByText(label, { exact: true }).nextElementSibling?.textContent;

describe("Temporary works: what a visitor sees", () => {
  beforeEach(() => {
    rulesState.rules = {};
    publishEntitlement({ isPaid: true, isAdmin: false });
  });
  afterEach(() => resetEntitlement());

  it("takes off the default slab and scaffold the page opens with", () => {
    renderPage();
    calculate();
    expect(row("Formwork contact area (m²)")).toBe("80");
    expect(row("Formwork with cutting allowance (m²)")).toBe("88");
    expect(row("Formwork sheets to buy")).toBe("30");
    expect(row("Scaffold standards (two rows)")).toBe("56");
    expect(row("Scaffold ledgers")).toBe("48");
    expect(row("Scaffold transoms")).toBe("36");
    expect(row("Scaffold deck area (m²)")).toBe("21.6");
    expect(row("Scaffold guardrail (m)")).toBe("72");
  });

  it("recalculates from the slab the visitor types", () => {
    renderPage();
    type(/^Slab length/, "6");
    type(/^Slab width/, "5");
    calculate();
    // 30 m² × 1.1 = 33 m² → 33 / 2.9768 = 11.09 → 12 sheets.
    expect(row("Formwork contact area (m²)")).toBe("30");
    expect(row("Formwork sheets to buy")).toBe("12");
  });

  it("counts no scaffold when the run is zero", () => {
    renderPage();
    type(/^Scaffold run/, "0");
    calculate();
    expect(row("Scaffold standards (two rows)")).toBe("0");
    expect(row("Scaffold ledgers")).toBe("0");
  });

  it("refuses a zero slab thickness", () => {
    renderPage();
    type(/^Slab thickness/, "0");
    calculate();
    expect(
      screen.getByText(/greater than zero for the required measurements/),
    ).toBeInTheDocument();
    expect(screen.queryByText("Formwork sheets to buy")).toBeNull();
  });

  it("refuses a negative scaffold height", () => {
    renderPage();
    type(/^Working height/, "-2");
    calculate();
    // The browser's own range check stops the form before any takeoff.
    expect(input(/^Working height/).validity.rangeUnderflow).toBe(true);
    expect(screen.queryByText("Scaffold standards (two rows)")).toBeNull();
  });

  it("uses the formwork cutting allowance the visitor sets", () => {
    renderPage();
    type(/^Formwork cutting allowance/, "0");
    calculate();
    // 80 m² with no allowance → 80 / 2.9768 = 26.87 → 27 sheets.
    expect(row("Formwork with cutting allowance (m²)")).toBe("80");
    expect(row("Formwork sheets to buy")).toBe("27");
  });

  it("divides the sheets by the reuse cycles the visitor sets", () => {
    renderPage();
    type(/^Formwork reuse cycles/, "4");
    calculate();
    // 88 m² / 4 uses = 22 m² → 22 / 2.9768 = 7.39 → 8 sheets.
    expect(row("Formwork after reuse (m²)")).toBe("22");
    expect(row("Formwork sheets to buy")).toBe("8");
  });

  it("applies the administrator's formwork allowance and reuse defaults", async () => {
    rulesState.rules = {
      default_formwork_waste_pct: { rule_value: { value: 0 } },
      default_formwork_reuse_cycles: { rule_value: { value: 2 } },
    };
    renderPage();
    await waitFor(() =>
      expect(input(/^Formwork reuse cycles/).value).toBe("2"),
    );
    expect(input(/^Formwork cutting allowance/).value).toBe("0");
    calculate();
    // 80 m² / 2 = 40 m² → 13.44 → 14 sheets.
    expect(row("Formwork after reuse (m²)")).toBe("40");
    expect(row("Formwork sheets to buy")).toBe("14");
  });

  it("keeps the competent-person caveat beside the numbers", () => {
    renderPage();
    calculate();
    expect(
      screen.getAllByText(/designed\/checked by a competent person/).length,
    ).toBeGreaterThan(0);
  });
});

describe("Temporary works: a free visitor", () => {
  beforeEach(() => {
    rulesState.rules = {};
  });
  afterEach(() => resetEntitlement());

  it("sees the first rows and the plan panel, with no PDF of the full takeoff", () => {
    publishEntitlement({ isPaid: false, isAdmin: false });
    renderPage("/temporary-works-calculator");
    calculate();
    expect(row("Formwork contact area (m²)")).toBe("80");
    expect(
      screen.queryByText("Scaffold guardrail (m)", { exact: true }),
    ).toBeNull();
    expect(screen.getAllByText("What stays free").length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /Export PDF/ })).toBeNull();
  });

  it("gets every row and the PDF on a plan", () => {
    publishEntitlement({ isPaid: true, isAdmin: false });
    renderPage("/temporary-works-calculator");
    calculate();
    expect(row("Scaffold guardrail (m)")).toBe("72");
    expect(screen.queryByText("What stays free")).toBeNull();
    expect(
      screen.getByRole("button", { name: /Export PDF/ }),
    ).toBeInTheDocument();
  });
});
