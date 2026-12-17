/**
 * Behavioural tests for the Tyrolene estimator: a visitor enters a count of
 * standard partitions (or the actual size of each partition), presses Tyrolene
 * Estimate and reads the material requirement.
 *
 * Hand-worked with the FRELUX ratio (per 4 standard partitions: 1 bag cement,
 * 6 bags sand, 3 kg acrylic bond, 1 kg water seal, 0.5 kg anti-fungal), a
 * 1.2 × 2.4 m standard partition (2.88 m²) and no pack sizes, so each quantity
 * rounds up to a whole unit:
 *   10 partitions → × 2.5 → cement 2.5 → 3 bags, sand 15, bond 7.5 → 8 kg,
 *     seal 2.5 → 3 kg, anti-fungal 1.25 → 2 kg. Cement at the NG book price 13,000 → 39,000.
 *   3 partitions of 2.4 × 2.4 m = 17.28 m² ÷ 2.88 = 6 equivalent → × 1.5 →
 *     cement 1.5 → 2, sand 9, bond 4.5 → 5.
 *   3 partitions of 8 × 8 ft = 3 × 2.4384² = 17.8377 m² ÷ 2.88 = 6.1937.
 */
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getCreditTransactions: vi.fn().mockResolvedValue([]),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));
vi.mock("@/lib/analytics", () => ({
  track: vi.fn(),
  logAnalyticsEvent: vi.fn(),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/calculators/SaveToProjectButton", () => ({
  default: () => null,
}));
vi.mock("@/lib/price-index/calculator-prices", () => ({
  resolveCityAwarePriceByRole: vi.fn().mockResolvedValue(null),
}));

const MATERIALS = [
  ["cement", "Cement", "bags"],
  ["sand", "Sharp sand", "bags"],
  ["acrylic-bond", "Acrylic bond", "kg"],
  ["water-seal", "Water seal", "kg"],
  ["anti-fungal", "Anti-fungal", "kg"],
].map(([slug, name, unit]) => ({
  id: "mat-" + slug,
  slug,
  name,
  unit,
  is_active: true,
}));

const rule = (rule_key: string, rule_value: unknown) => ({
  id: "rule-" + rule_key,
  calculator_type: "tyrolene",
  rule_key,
  rule_value,
  is_active: true,
});

vi.mock("@/lib/estimation/queries", () => ({
  fetchEstimationProducts: vi.fn(async () => ({
    data: [
      { id: "prod-tyr", name: "Tyrolene", category: "tyrolene", is_active: true },
    ],
    error: null,
  })),
  fetchEstimationMaterials: vi.fn(async () => ({ data: MATERIALS, error: null })),
  fetchActivePriceForMarket: vi.fn(async (_t: string, refId: string) => ({
    data:
      refId === "mat-cement"
        ? {
            id: "price-cement",
            ref_type: "material",
            ref_id: "mat-cement",
            price: 13000,
            currency: "NGN",
            effective_date: "2026-12-01",
            is_active: true,
          }
        : null,
    error: null,
  })),
  fetchCalcRules: vi.fn(async () => ({
    data: [
      rule("material_ratio", {
        partitions_per_ratio: 4,
        materials: [
          { slug: "cement", quantity: 1, unit: "bags" },
          { slug: "sand", quantity: 6, unit: "bags" },
          { slug: "acrylic-bond", quantity: 3, unit: "kg" },
          { slug: "water-seal", quantity: 1, unit: "kg" },
          { slug: "anti-fungal", quantity: 0.5, unit: "kg" },
        ],
      }),
      rule("standard_partition_dimensions", { width: 1.2, height: 2.4 }),
      rule("purchase_rounding_rule", { rule: "ceil" }),
    ],
    error: null,
  })),
  createEstimate: vi.fn(async () => ({ data: null, error: null })),
  createEstimateItem: vi.fn(async () => ({ error: null })),
  createAuditLog: vi.fn(async () => ({ error: null })),
}));

vi.mock("@/lib/supabase", () => {
  const chainable: Record<string, unknown> = { data: null, error: null };
  const methods = [
    "select",
    "eq",
    "neq",
    "gt",
    "gte",
    "lt",
    "lte",
    "like",
    "ilike",
    "in",
    "is",
    "not",
    "or",
    "and",
    "order",
    "range",
    "limit",
    "single",
    "maybeSingle",
    "insert",
    "update",
    "delete",
    "upsert",
    "count",
    "head",
  ];
  for (const m of methods) chainable[m] = vi.fn(() => chainable);
  const supabase = {
    from: vi.fn(() => chainable),
    channel: vi.fn(() => ({ on: vi.fn(() => ({ subscribe: vi.fn() })) })),
    removeChannel: vi.fn(),
    auth: {
      getSession: vi
        .fn()
        .mockResolvedValue({ data: { session: null }, error: null }),
      getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
    },
  };
  return { supabase };
});

import TyroleneEstimator from "@/pages/TyroleneEstimator";

beforeEach(() => {
  localStorage.clear();
});

async function open() {
  render(
    <MemoryRouter>
      <TyroleneEstimator />
    </MemoryRouter>,
  );
  await screen.findByLabelText(/Number of Standard Partitions/i);
  // Config loads asynchronously; the standard size line appears once rules land.
  await screen.findByText(/Standard partition: 1\.2m/);
}

const estimate = () =>
  fireEvent.click(screen.getByRole("button", { name: /Tyrolene Estimate/ }));

/** Theoretical and practical figures printed on a material's card. */
function material(name: string) {
  const label = screen
    .getAllByText(name, { selector: "span" })
    .find((el) => el.closest("div.rounded-lg"));
  if (!label) throw new Error("no material card " + name);
  const card = label.closest("div.rounded-lg") as HTMLElement;
  const text = card.textContent ?? "";
  const num = (re: RegExp) => {
    const m = text.match(re);
    return m ? Number(m[1].replace(/,/g, "")) : NaN;
  };
  return {
    theoretical: num(/Theoretical:\s*([\d.,]+)/),
    practical: num(/Practical:\s*([\d.,]+)/),
    text,
  };
}

const setNumber = (el: HTMLElement, value: string) => {
  fireEvent.change(el, { target: { value } });
  fireEvent.blur(el);
};

describe("Tyrolene estimator — visitor flow", () => {
  it("10 standard partitions scale the 4-partition ratio by 2.5 and round up", async () => {
    await open();
    setNumber(screen.getByLabelText(/Number of Standard Partitions/i), "10");
    estimate();
    await screen.findByText("Material Requirement");
    expect(material("Cement")).toMatchObject({ theoretical: 2.5, practical: 3 });
    expect(material("Sharp sand")).toMatchObject({ theoretical: 15, practical: 15 });
    expect(material("Acrylic bond")).toMatchObject({ theoretical: 7.5, practical: 8 });
    expect(material("Water seal")).toMatchObject({ theoretical: 2.5, practical: 3 });
    expect(material("Anti-fungal")).toMatchObject({ theoretical: 1.25, practical: 2 });
    expect(material("Cement").text).toMatch(/39,000/);
  });

  it("the + button adds one partition to the default count", async () => {
    await open();
    const box = screen.getByLabelText(/Number of Standard Partitions/i) as HTMLInputElement;
    const start = Number(box.value);
    fireEvent.click(screen.getByRole("button", { name: "+" }));
    expect(Number(box.value)).toBe(start + 1);
  });

  it("actual dimensions: 3 partitions of 2.4 × 2.4 m count as 6 standard", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Actual Dimensions" }));
    setNumber(screen.getByLabelText(/^Qty/), "3");
    setNumber(screen.getByLabelText(/^Width/), "2.4");
    setNumber(screen.getByLabelText(/^Height/), "2.4");
    estimate();
    await screen.findByText("Material Requirement");
    expect(material("Cement")).toMatchObject({ theoretical: 1.5, practical: 2 });
    expect(material("Sharp sand")).toMatchObject({ theoretical: 9, practical: 9 });
    expect(material("Acrylic bond")).toMatchObject({ theoretical: 4.5, practical: 5 });
  });

  it("actual dimensions in feet are converted before comparing to the standard", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Actual Dimensions" }));
    fireEvent.click(screen.getByRole("button", { name: "Feet" }));
    setNumber(screen.getByLabelText(/^Qty/), "3");
    setNumber(screen.getByLabelText(/^Width/), "8");
    setNumber(screen.getByLabelText(/^Height/), "8");
    estimate();
    await screen.findByText("Material Requirement");
    // 6.1937 ÷ 4 × 1 bag = 1.5484 bags of cement → 2
    expect(material("Cement").theoretical).toBeCloseTo(1.5484, 3);
    expect(material("Cement").practical).toBe(2);
  });

  it("lists each related tool once", async () => {
    await open();
    const section = screen.getByRole("region", { name: /Related calculators/i });
    const hrefs = Array.from(section.querySelectorAll("a")).map((a) =>
      a.getAttribute("href"),
    );
    expect(hrefs.length).toBeGreaterThan(0);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("zero partitions refuses to estimate and says an input is needed", async () => {
    await open();
    setNumber(screen.getByLabelText(/Number of Standard Partitions/i), "0");
    estimate();
    await waitFor(() =>
      expect(document.body.textContent).toMatch(/At least one partition input is required/),
    );
    expect(screen.queryByText("Material Requirement")).toBeNull();
  });
});
