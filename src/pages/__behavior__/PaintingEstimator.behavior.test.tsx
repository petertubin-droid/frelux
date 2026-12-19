import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

// ── Page plumbing that has nothing to do with the sums ──
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/analytics", async () => {
  const actual = await vi.importActual("@/lib/analytics");
  return { ...actual, track: vi.fn(), pushEvent: vi.fn() };
});
vi.mock("@/lib/seo", () => ({
  useSeo: vi.fn(),
  SITE_URL: "https://freluxtools.com",
  useBreadcrumbJsonLd: vi.fn(() => null),
  useFaqJsonLd: vi.fn(() => null),
}));
vi.mock("@/lib/achievements", () => ({ trackCalculation: vi.fn() }));
vi.mock("@/lib/rewards-integration", () => ({
  trackCalculationWithRewards: vi.fn(),
}));
vi.mock("@/lib/smart-defaults", () => ({ trackRecentTool: vi.fn() }));
vi.mock("@/lib/calculator-monitor", () => ({
  monitoredCalc: vi.fn((_n: string, fn: () => unknown) => fn()),
}));
vi.mock("@/lib/queries", () => ({ saveUserProject: vi.fn() }));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/calculators", () => ({
  SaveToProjectButton: () => null,
  EstimateDisclaimer: () => null,
  ReportCalculationIssue: () => null,
}));
vi.mock("@/components/seo/SeoSections", () => ({
  FaqSection: () => null,
  RelatedTools: () => null,
  CALC_LINKS: {},
}));
vi.mock("@/components/seo/SeoContent", () => ({
  PaintingEstimatorSeo: () => null,
}));
vi.mock("@/lib/use-calc-defaults", () => ({
  useCalcDefaults: vi.fn(() => ({ defaults: {}, rules: {} })),
}));
// Labour stays off: the page's own total is materials only.
vi.mock("@/components/labour/LabourCostSection", () => ({
  default: () => null,
  useLabourConfig: () => ({
    config: { includeLabour: false, method: "per_m2", rate: 0 },
    setConfig: vi.fn(),
  }),
}));
vi.mock("@/lib/labour", async () => {
  const actual = await vi.importActual("@/lib/labour");
  return { ...actual, calculateLabourCost: () => 0 };
});
// Nigeria: feet rooms, 20 L buckets, prices in NGN.
vi.mock("@/lib/international/market-context", async () => {
  const actual = await vi.importActual("@/lib/international/market-context");
  const market = {
    marketCode: "NG",
    currencyCode: "NGN",
    measurementSystem: "metric",
    defaultLengthUnit: "meters",
    preferredAreaUnit: "sqm",
  };
  return {
    ...actual,
    useSeoOfferCurrency: () => "NGN",
    useQuoteCurrencyCode: () => "NGN",
    useLocalTerm: () => (_key: string, fallback: string) => fallback,
    useMarket: () => ({ ...market, market }),
  };
});
vi.mock("@/lib/estimation/market-materials", async () => {
  const actual = await vi.importActual("@/lib/estimation/market-materials");
  return { ...actual, resolveMaterialPriceByRole: vi.fn(async () => null) };
});
const makeChain = () => {
  const proxy: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_t, prop) =>
        prop === "then" || prop === "catch" ? undefined : vi.fn(() => proxy),
    },
  );
  return proxy;
};
vi.mock("@/lib/supabase", () => ({
  supabase: { from: vi.fn(() => makeChain()) },
}));

// ── Fixture price book: one emulsion, Premium tier, 10 m²/L walls and
// ceiling, 25,000 NGN per 20 L bucket. ──
const { product, quality, bucketPrice } = vi.hoisted(() => ({
  product: {
    id: "prod-1",
    name: "Frelux Emulsion",
    slug: "emulsion",
    category: "emulsion",
    has_quality_levels: true,
    is_active: true,
  },
  quality: {
    id: "qual-1",
    product_id: "prod-1",
    name: "Premium",
    slug: "premium",
    coverage: 10,
    coverage_unit: "m2_per_liter",
    ceiling_coverage: 10,
    is_active: true,
  },
  bucketPrice: (refId: string, type: "quality" | "product") => ({
    id: `price-${refId}`,
    price_type: type,
    ref_id: refId,
    price: 25000,
    currency: "NGN",
    pack_size_id: null,
    effective_date: "2026-12-01",
    notes: null,
    is_active: true,
    created_at: "2026-12-01",
    updated_at: "2026-12-01",
  }),
}));

vi.mock("@/lib/estimation/queries", () => ({
  fetchEstimationProducts: vi.fn().mockResolvedValue({ data: [product] }),
  fetchProductQualityLevels: vi.fn().mockResolvedValue({ data: [quality] }),
  fetchActivePriceForMarket: vi.fn(
    async (type: "quality" | "product", id: string) => ({
      data: bucketPrice(id, type),
      error: null,
    }),
  ),
  fetchCalcRules: vi.fn().mockResolvedValue({ data: [] }),
  fetchColourConditions: vi.fn().mockResolvedValue({
    data: [
      {
        id: "cc-1",
        condition_key: "new_unpainted",
        name: "New / Unpainted",
        requires_warning: false,
        is_active: true,
      },
      {
        id: "cc-2",
        condition_key: "dark_to_light",
        name: "Dark to light",
        requires_warning: true,
        is_active: true,
      },
    ],
  }),
  fetchSurfaceConditions: vi.fn().mockResolvedValue({
    data: [
      {
        id: "sc-1",
        condition_key: "new_plastered",
        name: "New plastered",
        requires_preparation: false,
        primer_recommended: false,
        is_active: true,
      },
    ],
  }),
  createEstimate: vi.fn(),
  createEstimateItem: vi.fn(),
  createAdjustment: vi.fn(),
  createAuditLog: vi.fn(),
}));

import PaintingEstimator from "@/pages/PaintingEstimator";
import * as estimationQueries from "@/lib/estimation/queries";

const renderPage = () =>
  render(
    <MemoryRouter>
      <ToastProvider>
        <PaintingEstimator embedded />
      </ToastProvider>
    </MemoryRouter>,
  );

/** Wait until the config has loaded and the paint is preselected. */
async function ready() {
  await waitFor(
    () =>
      expect(
        (screen.getByLabelText(/Paint Type/i) as HTMLSelectElement).value,
      ).toBe("prod-1"),
    { timeout: 4000 },
  );
}
const calc = () =>
  fireEvent.click(screen.getByRole("button", { name: /Calculate Estimate/i }));
const summary = () => screen.findByRole("heading", { name: "Project Summary" });
const setNumber = (label: RegExp | string, value: string, index = 0) => {
  const input = screen.getAllByLabelText(label)[index] as HTMLInputElement;
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
};
/** The result card for one room, found by its heading. */
const roomResult = (name: string) =>
  screen
    .getAllByRole("heading", { name })
    .map((h) => h.closest(".calc-card"))
    .find(Boolean) as HTMLElement;
const text = (el: HTMLElement) => (el.textContent ?? "").replace(/\s+/g, " ");

beforeEach(() => {
  localStorage.clear();
});

describe("Painting Estimator, as a visitor uses it", () => {
  it("prices the default 10 × 12 × 8 ft room net of its door and window in one 20 L bucket", async () => {
    renderPage();
    await ready();
    calc();
    await summary();
    // 3.048 × 3.6576 × 2.4384 m: walls 2 × 6.7056 × 2.4384 = 32.70 m².
    // Door 3 × 7 ft = 1.95 m², window 4 × 4 ft = 1.49 m², net 29.26 m².
    // 29.26 × 2 coats ÷ 10 m²/L = 5.85 L = 0.29 bucket → buy 1 × 20 L.
    const card = roomResult("Room 1");
    const t = text(card);
    expect(t).toMatch(/Net Wall Area\s*29\.26 m²/);
    expect(t).toMatch(/Requirement: 0\.29 buckets \(5\.85 L\)/);
    expect(t).toMatch(/Purchase: 1 × 20 L bucket(?!s)/);
    expect(t).toMatch(/Material Cost: ₦25,000/);
    expect(t).toMatch(/Estimated remaining: 14\.15 L/);
    // 8 ft is the FRELUX standard: not a high wall.
    expect(t).not.toMatch(/Height Notice/);
    const project = roomResult("Project Summary");
    expect(text(project)).toMatch(/Estimated Material Cost\s*₦25,000/);
    expect(text(project)).toMatch(
      /Estimated Total \(Materials Only\)\s*₦25,000/,
    );
  });

  it("bills the paint lines in buckets at the bucket price, not in litres", async () => {
    renderPage();
    await ready();
    calc();
    await summary();
    const project = text(roomResult("Project Summary"));
    expect(project).toMatch(/1 bucket × ₦25,000\/bucket/);
    expect(project).not.toMatch(/\d L × ₦/);
    expect(project).not.toMatch(/\/L\b/);
  });

  it("adds the ceiling as its own bucket at the ceiling coverage", async () => {
    renderPage();
    await ready();
    fireEvent.click(screen.getByLabelText(/Include ceiling/i));
    calc();
    await summary();
    // Ceiling 3.048 × 3.6576 = 11.15 m² × 2 ÷ 10 = 2.23 L, bought on its own.
    // Walls 5.85 L + ceiling 2.23 L = 8.08 L; 1 + 1 buckets = 50,000.
    const t = text(roomResult("Room 1"));
    expect(t).toMatch(/Requirement: 0\.40 buckets \(8\.08 L\)/);
    expect(t).toMatch(/Purchase: 2 × 20 L buckets/);
    expect(t).toMatch(/Material Cost: ₦50,000/);
    expect(t).toMatch(/Ceiling: 0\.1115 bucket/);
    expect(text(roomResult("Project Summary"))).toMatch(
      /Estimated Material Cost\s*₦50,000/,
    );
  });

  it("goes to a second bucket for a big high-walled room on three coats and warns about the height", async () => {
    renderPage();
    await ready();
    setNumber(/Room 1 length \(ft\)/, "30");
    setNumber(/Room 1 breadth \(ft\)/, "24");
    setNumber(/Room 1 wall height \(ft\)/, "10");
    setNumber(/Door 1 quantity/, "2");
    setNumber(/Window 1 quantity/, "3");
    fireEvent.change(screen.getByLabelText(/Number of coats/i), {
      target: { value: "3" },
    });
    calc();
    await summary();
    // 9.144 × 7.3152 × 3.048 m: 2 × 16.4592 × 3.048 = 100.34 m².
    // 2 doors 3.90 m² + 3 windows 4.46 m² = 8.36 m² off → 91.98 m².
    // 91.98 × 3 ÷ 10 = 27.59 L = 1.38 buckets → 2 buckets, 12.41 L left.
    const t = text(roomResult("Room 1"));
    expect(t).toMatch(/Net Wall Area\s*91\.98 m²/);
    expect(t).toMatch(/Requirement: 1\.38 buckets \(27\.59 L\)/);
    expect(t).toMatch(/Purchase: 2 × 20 L buckets/);
    expect(t).toMatch(/Material Cost: ₦50,000/);
    expect(t).toMatch(/Estimated remaining: 12\.41 L/);
    expect(t).toMatch(/Height Notice/);
    expect(t).toMatch(/Doors: 2/);
    expect(t).toMatch(/Windows: 3/);
  });

  it("paints the full wall when the visitor does not know the openings", async () => {
    renderPage();
    await ready();
    fireEvent.click(screen.getByLabelText(/I don't know the door dimensions/i));
    fireEvent.click(
      screen.getByLabelText(/I don't know the window dimensions/i),
    );
    calc();
    await summary();
    // No deduction: 32.70 m² × 2 ÷ 10 = 6.54 L.
    const t = text(roomResult("Room 1"));
    expect(t).toMatch(/Net Wall Area\s*32\.7 m²/);
    expect(t).toMatch(/\(6\.54 L\)/);
    expect(t).toMatch(/Doors: Not provided/);
    expect(t).toMatch(/Windows: Not provided/);
    expect(document.body.textContent).toMatch(
      /Door dimensions not provided, estimate may be less precise/,
    );
  });

  it("adds a second room and totals both rooms in the project summary", async () => {
    renderPage();
    await ready();
    fireEvent.click(screen.getByRole("button", { name: /Add Another Room/i }));
    // The new room inherits the paint and opens expanded.
    await waitFor(() =>
      expect(
        (screen.getByLabelText(/Paint Type/i) as HTMLSelectElement).value,
      ).toBe("prod-1"),
    );
    setNumber(/Room 2 length \(ft\)/, "20");
    calc();
    await summary();
    // Room 2: 20 × 12 × 8 ft → 2 × 9.7536 × 2.4384 = 47.57 m² − 3.44 = 44.13 m².
    // 44.13 × 2 ÷ 10 = 8.83 L → 1 bucket. Project: 2 buckets, 14.68 L, 50,000.
    expect(text(roomResult("Room 2"))).toMatch(/Net Wall Area\s*44\.13 m²/);
    expect(text(roomResult("Room 2"))).toMatch(/\(8\.83 L\)/);
    const project = text(roomResult("Project Summary"));
    expect(project).toMatch(/Total Paint Buckets\s*2 bucket\(s\)/);
    expect(project).toMatch(/Theoretical \(internal\)\s*14\.68 L/);
    expect(project).toMatch(/2 room\(s\)/);
    expect(project).toMatch(/Estimated Material Cost\s*₦50,000/);
  });

  it("converts the room when the visitor switches to metres, so the paint stays the same", async () => {
    renderPage();
    await ready();
    fireEvent.change(screen.getByLabelText(/Room 1 unit/), {
      target: { value: "meters" },
    });
    // 10 × 12 × 8 ft reads as 3.048 × 3.658 × 2.438 m, not 10 × 12 × 8 m.
    expect(
      (screen.getByLabelText(/Room 1 length \(m\)/) as HTMLInputElement).value,
    ).toBe("3.048");
    expect(
      (screen.getByLabelText(/Room 1 breadth \(m\)/) as HTMLInputElement).value,
    ).toBe("3.658");
    expect(
      (screen.getByLabelText(/Room 1 wall height \(m\)/) as HTMLInputElement)
        .value,
    ).toBe("2.438");
    // The door and window are converted and labelled in metres too.
    expect(
      (screen.getByLabelText(/Door 1 width \(m\)/) as HTMLInputElement).value,
    ).toBe("0.914");
    expect(
      (screen.getByLabelText(/Window 1 height \(m\)/) as HTMLInputElement)
        .value,
    ).toBe("1.219");
    expect(screen.getAllByText("Width (m)")).toHaveLength(2); // door and window
    calc();
    await summary();
    const t = text(roomResult("Room 1"));
    expect(t).toMatch(/Net Wall Area\s*29\.2\d m²/);
    expect(t).toMatch(/Purchase: 1 × 20 L bucket(?!s)/);
  });

  it("adds a metre-sized door to a metre room", async () => {
    renderPage();
    await ready();
    fireEvent.change(screen.getByLabelText(/Room 1 unit/), {
      target: { value: "meters" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Add door type/i }));
    // The new door is 0.9 × 2.1 m, not a 3 × 7 m barn door.
    const widths = screen.getAllByLabelText(/Door 2 width/i);
    expect((widths[0] as HTMLInputElement).value).toBe("0.9");
    expect(
      (screen.getByLabelText(/Door 2 height/i) as HTMLInputElement).value,
    ).toBe("2.1");
    fireEvent.click(screen.getByRole("button", { name: /Add window type/i }));
    expect(
      (screen.getByLabelText(/Window 2 width/i) as HTMLInputElement).value,
    ).toBe("1.2");
  });

  it("names the problem and shows no estimate when a dimension is zero", async () => {
    renderPage();
    await ready();
    setNumber(/Room 1 wall height \(ft\)/, "0");
    calc();
    const alerts = await screen.findAllByRole("alert");
    expect(alerts.some((a) => /height/i.test(a.textContent ?? ""))).toBe(true);
    expect(
      screen.queryByRole("heading", { name: "Project Summary" }),
    ).toBeNull();
  });

  it("Start over brings back the default room, ready to calculate again", async () => {
    renderPage();
    await ready();
    setNumber(/Room 1 length \(ft\)/, "30");
    calc();
    await summary();
    fireEvent.click(screen.getByRole("button", { name: /Start over/i }));
    expect(
      screen.queryByRole("heading", { name: "Project Summary" }),
    ).toBeNull();
    expect(
      (screen.getByLabelText(/Room 1 length \(ft\)/) as HTMLInputElement).value,
    ).toBe("10");
    // The paint selection survives, so Calculate works straight away.
    expect(
      (screen.getByLabelText(/Paint Type/i) as HTMLSelectElement).value,
    ).toBe("prod-1");
    calc();
    await summary();
    expect(text(roomResult("Room 1"))).toMatch(/Net Wall Area\s*29\.26 m²/);
  });

  it("falls back to the paint's own bucket price when its quality tier has none", async () => {
    vi.mocked(estimationQueries.fetchActivePriceForMarket).mockImplementation(
      (async (type: "quality" | "product", id: string) => ({
        data:
          type === "product"
            ? { ...bucketPrice(id, type), price: 18000 }
            : null,
        error: null,
      })) as never,
    );
    renderPage();
    await ready();
    calc();
    await summary();
    expect(text(roomResult("Room 1"))).toMatch(/Material Cost: ₦18,000/);
    expect(text(roomResult("Project Summary"))).toMatch(
      /Estimated Material Cost\s*₦18,000/,
    );
  });
});
