import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/seo", () => ({
  useSeo: vi.fn(),
  SITE_URL: "https://freluxtools.netlify.app",
  useBreadcrumbJsonLd: vi.fn(() => null),
  useFaqJsonLd: vi.fn(() => null),
}));
vi.mock("@/lib/achievements", () => ({ trackCalculation: vi.fn() }));
vi.mock("@/lib/rewards-integration", () => ({
  trackCalculationWithRewards: vi.fn(),
}));
vi.mock("@/lib/smart-defaults", () => ({ trackRecentTool: vi.fn() }));
vi.mock("@/lib/measurement", () => ({
  useEngineFeatures: vi.fn(() => ({
    assessConfidence: vi.fn(() => ({
      level: "high",
      score: 0.9,
      reasons: [],
    })),
    wasteResolution: vi.fn(() => "rule"),
    userWaste: null,
    setUserWaste: vi.fn(),
    buildExplanation: vi.fn(() => ({ sections: [] })),
    buildMaterialSummary: vi.fn(() => ({ entries: [], totals: {} })),
  })),
}));
vi.mock("@/lib/calculator-monitor", () => ({
  monitoredCalc: vi.fn((_n: string, fn: () => unknown) => fn()),
}));
vi.mock("@/lib/queries", () => ({ saveUserProject: vi.fn() }));
// Resolvable chain: supabase.from(...).select(...).eq(...).eq(...).order(...).limit(...)
const makeChain = () => {
  const chain: Record<string, unknown> = {};
  const proxy = new Proxy(chain, {
    get: (_t, prop) => {
      if (prop === "then" || prop === "catch") return undefined;
      return vi.fn(() => proxy);
    },
  });
  return proxy;
};

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: vi.fn(() => makeChain()),
  },
}));
vi.mock("@/components/calculators", () => ({
  SaveToProjectButton: () => null,
  EstimateDisclaimer: () => null,
  ReportCalculationIssue: () => null,
}));
vi.mock("@/components/seo/SeoSections", () => ({
  FaqSection: () => null,
  RelatedTools: () => null,
  CALC_LINKS: [],
}));
vi.mock("@/components/seo/SeoContent", () => ({
  PaintingEstimatorSeo: () => null,
}));
vi.mock("@/lib/use-calc-defaults", () => ({
  useCalcDefaults: vi.fn(() => ({ defaults: {}, rules: {} })),
}));

const { product, quality } = vi.hoisted(() => ({
  product: {
    id: "prod-1",
    name: "Frelux Emulsion",
    slug: "emulsion",
    category: "emulsion",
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
}));

vi.mock("@/lib/estimation/queries", () => ({
  fetchEstimationProducts: vi.fn().mockResolvedValue({ data: [product] }),
  fetchProductQualityLevels: vi.fn().mockResolvedValue({ data: [quality] }),
  fetchActivePrice: vi.fn().mockResolvedValue({
    data: {
      id: "price-1",
      priceable_type: "quality",
      priceable_id: "qual-1",
      amount: 25000,
      currency: "NGN",
      effective_from: "2026-01-01",
      is_active: true,
    },
  }),
  fetchActivePriceForMarket: vi.fn().mockResolvedValue({
    data: {
      id: "price-1",
      priceable_type: "quality",
      priceable_id: "qual-1",
      amount: 25000,
      currency: "NGN",
      effective_from: "2026-01-01",
      is_active: true,
    },
    error: null,
  }),
  fetchCalcRules: vi.fn().mockResolvedValue({ data: [] }),
  fetchColourConditions: vi.fn().mockResolvedValue({
    data: [
      {
        id: "cc-1",
        key: "new_unpainted",
        label: "New / Unpainted",
        extra_coats: 0,
        is_active: true,
      },
    ],
  }),
  fetchSurfaceConditions: vi.fn().mockResolvedValue({
    data: [
      {
        id: "sc-1",
        key: "new_plastered",
        label: "New / Plastered",
        waste_factor: 1.05,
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

function renderEstimator(embedded = true) {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <PaintingEstimator embedded={embedded} />
      </ToastProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("PaintingEstimator", () => {
  it("auto-selects the first paint type and quality after config loads", async () => {
    renderEstimator();

    const paintType = await screen.findByLabelText(/Paint Type/i);
    await waitFor(
      () => {
        expect((paintType as unknown as HTMLSelectElement).value).toBe(
          "prod-1",
        );
      },
      { timeout: 4000 },
    );
    const qualitySelect = screen.getByLabelText(/Quality Level/i);
    expect((qualitySelect as unknown as HTMLSelectElement).value).toBe(
      "qual-1",
    );
  });

  it("calculates an estimate with the prefilled default room", async () => {
    const user = userEvent.setup();
    renderEstimator();

    await screen.findByLabelText(/Paint Type/i);
    await waitFor(
      () =>
        expect(
          (screen.getByLabelText(/Paint Type/i) as unknown as HTMLSelectElement)
            .value,
        ).toBe("prod-1"),
      { timeout: 4000 },
    );

    await user.click(
      screen.getByRole("button", { name: /Calculate Estimate/i }),
    );

    // A result panel appears, the button works out of the box
    await waitFor(
      () => {
        expect(
          screen.getByRole("button", { name: /^Save Estimate$/i }),
        ).toBeDefined();
      },
      { timeout: 4000 },
    );
  });

  it("quotes the default room in whole 20 L buckets only", async () => {
    const user = userEvent.setup();
    renderEstimator();
    await waitFor(
      () =>
        expect(
          (screen.getByLabelText(/Paint Type/i) as unknown as HTMLSelectElement)
            .value,
        ).toBe("prod-1"),
      { timeout: 4000 },
    );
    await user.click(
      screen.getByRole("button", { name: /Calculate Estimate/i }),
    );
    await waitFor(
      () => {
        const text = document.body.textContent ?? "";
        expect(text).toMatch(/Purchase: \d+ × 20 L bucket/);
        expect(text).not.toMatch(/× (1|4|5|10)[- ]L/);
      },
      { timeout: 4000 },
    );
  });

  describe("with no quality levels configured (live default state)", () => {
    beforeEach(() => {
      vi.mocked(estimationQueries.fetchProductQualityLevels).mockResolvedValue({
        data: [],
        error: null,
      } as never);
    });

    it("falls back to a built-in Standard quality instead of blocking", async () => {
      renderEstimator();
      await waitFor(
        () =>
          expect(
            (
              screen.getByLabelText(
                /Quality Level/i,
              ) as unknown as HTMLSelectElement
            ).value,
          ).toMatch(/^default-quality:/),
        { timeout: 4000 },
      );
      expect(screen.getByRole("option", { name: "Standard" })).toBeDefined();
    });

    it("calculates without any configured quality level", async () => {
      const user = userEvent.setup();
      renderEstimator();
      await waitFor(
        () =>
          expect(
            (
              screen.getByLabelText(
                /Quality Level/i,
              ) as unknown as HTMLSelectElement
            ).value,
          ).toMatch(/^default-quality:/),
        { timeout: 4000 },
      );
      await user.click(
        screen.getByRole("button", { name: /Calculate Estimate/i }),
      );
      await waitFor(
        () => {
          expect(
            screen.getByRole("button", { name: /^Save Estimate$/i }),
          ).toBeDefined();
        },
        { timeout: 4000 },
      );
      expect(screen.queryByText(/Quality level is required/i)).toBeNull();
    });
  });

  describe("worldwide customer location", () => {
    it("offers countries from every region, not just Owerri", async () => {
      renderEstimator(false);
      const select = (await screen.findByDisplayValue(
        /Nigeria|Select country/i,
      )) as unknown as HTMLSelectElement;
      const labels = Array.from(select.options).map((o) => o.textContent);
      expect(labels).toEqual(
        expect.arrayContaining([
          "Nigeria",
          "United States",
          "United Kingdom",
          "Ghana",
          "Other country",
        ]),
      );
    });

    it("only asks for the Owerri area when Nigeria is chosen", async () => {
      const user = userEvent.setup();
      renderEstimator(false);
      const select = (await screen.findByDisplayValue(
        /Nigeria|Select country/i,
      )) as unknown as HTMLSelectElement;

      await user.selectOptions(select, "US");
      expect(screen.queryByLabelText(/Area within Nigeria/i)).toBeNull();

      await user.selectOptions(select, "NG");
      const area = screen.getByLabelText(/Area within Nigeria/i);
      expect(area).toBeDefined();
      expect(screen.getByRole("option", { name: /Owerri/i })).toBeDefined();
      expect(
        screen.getByRole("option", { name: /Elsewhere in Nigeria/i }),
      ).toBeDefined();
    });
  });

  it("shows clear validation feedback when a required field is missing", async () => {
    const user = userEvent.setup();
    renderEstimator();

    const paintType = await screen.findByLabelText(/Paint Type/i);
    await waitFor(
      () =>
        expect((paintType as unknown as HTMLSelectElement).value).toBe(
          "prod-1",
        ),
      { timeout: 4000 },
    );

    // Deselect quality to force a validation failure
    await user.selectOptions(screen.getByLabelText(/Quality Level/i), "");

    await user.click(
      screen.getByRole("button", { name: /Calculate Estimate/i }),
    );

    // Inline error alert appears instead of failing silently
    // (the validation alert AND its toast both carry role="alert")
    const alerts = await screen.findAllByRole("alert", undefined, {
      timeout: 4000,
    });
    expect(
      alerts.some((a) => a.textContent?.match(/Quality level is required/i)),
    ).toBe(true);
  });
});
