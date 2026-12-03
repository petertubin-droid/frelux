import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

type Call = { method: string; args: unknown[] };

const METHODS = [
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
  "textSearch",
];

const mockTables = {
  __prices: [] as Record<string, unknown>[],
  __materials: [] as Record<string, unknown>[],
  __history: [] as Record<string, unknown>[],
};

function makeBuilder(table: string) {
  const calls: Call[] = [];
  const builder: Record<string, unknown> = {
    then: (
      onFulfilled: (r: unknown) => unknown,
      onRejected?: (reason: unknown) => unknown,
    ) => {
      let data: unknown;
      if (table === "estimation_prices") {
        // PostgREST caps a response at 1000 rows, so the page reads in pages.
        // The mock honours the range call the way the real API does, which is
        // what makes the pagination testable at all.
        const ranged = [...calls].reverse().find((c) => c.method === "range");
        const rows = mockTables.__prices;
        // Without a range call the API returns at most 1000 rows, which is
        // the cap the page has to page past.
        data = ranged
          ? rows.slice(Number(ranged.args[0]), Number(ranged.args[1]) + 1)
          : rows.slice(0, 1000);
      } else if (table === "estimation_materials")
        data = mockTables.__materials;
      else if (table === "material_price_history") data = mockTables.__history;
      else data = [];
      return Promise.resolve({ data, error: null }).then(
        onFulfilled,
        onRejected,
      );
    },
  };
  for (const m of METHODS) {
    builder[m] = vi.fn((...args: unknown[]) => {
      calls.push({ method: m, args });
      return builder;
    });
  }
  return builder;
}

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: vi.fn((table: string) => makeBuilder(table)),
  },
}));

vi.mock("@/components/ui/AdSlot", () => ({
  default: () => null,
}));

import MaterialPrices from "@/pages/MaterialPrices";

function renderPage() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <MaterialPrices />
      </ToastProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mockTables.__prices = [
    {
      ref_id: "m-1",
      price: "7.99",
      currency: "GBP",
      effective_date: "2026-10-05",
      price_source: "B&Q",
      is_active: true,
    },
    {
      ref_id: "m-2",
      price: "15500",
      currency: "NGN",
      effective_date: "2026-08-22",
      price_source: null,
      is_active: true,
    },
  ];
  mockTables.__materials = [
    {
      id: "m-1",
      name: "Cement (25kg)",
      category: "cement",
      pack_size: "25kg bag",
    },
    { id: "m-2", name: "Cement", category: "cement", pack_size: null },
  ];
  mockTables.__history = [];
});

describe("MaterialPrices", () => {
  it("renders the joined price book grouped by category", async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText("Cement (25kg)")).toBeInTheDocument();
    });
    // Both rows visible, with formatted prices
    expect(screen.getByText("Cement (25kg)")).toBeInTheDocument();
    expect(screen.getByText("£7.99")).toBeInTheDocument();
    expect(screen.getByText("₦15,500")).toBeInTheDocument();
    // Movement hint appears while history is empty
    expect(
      screen.getByText(
        /Movement arrows will appear here as prices are updated/i,
      ),
    ).toBeInTheDocument();
  });

  it("keeps price source and effective-date columns in a responsive table on mobile", async () => {
    renderPage();
    await waitFor(() => {
      expect(screen.getByText("Cement (25kg)")).toBeInTheDocument();
    });

    const scrollRegion = screen.getByRole("region", {
      name: "Cement material prices",
    });
    expect(scrollRegion.className).not.toContain("overflow-x-auto");
    expect(scrollRegion.querySelector("table")?.className).toContain(
      "table-fixed",
    );
    expect(scrollRegion.getAttribute("tabindex")).toBe("0");
    expect(
      screen.getByRole("columnheader", { name: "Source" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "Effective" }),
    ).toBeInTheDocument();
    expect(screen.getByText("B&Q")).toBeInTheDocument();
    expect(screen.getByText("2026-10-05")).toBeInTheDocument();
  });

  it("searches available currencies and filters by the selected result", async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getByText("Cement (25kg)")).toBeInTheDocument(),
    );
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Search market or currency" }),
      {
        target: { value: "gb" },
      },
    );
    fireEvent.click(screen.getByRole("option", { name: /British Pound/ }));
    expect(screen.getByText("Cement (25kg)")).toBeInTheDocument();
    expect(screen.queryByText("₦15,500")).not.toBeInTheDocument();
  });

  it("shows an unavailable message when a known currency has no catalog prices", async () => {
    renderPage();
    await waitFor(() =>
      expect(screen.getByText("Cement (25kg)")).toBeInTheDocument(),
    );
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Search market or currency" }),
      {
        target: { value: "cad" },
      },
    );
    expect(screen.getByText("Currently not available")).toBeInTheDocument();
  });

  it("shows a movement percentage when history exists", async () => {
    mockTables.__history = [
      {
        material_name: "Cement (25kg)",
        old_price: 8.99,
        new_price: 7.99,
        created_at: "2026-10-05T00:00:00Z",
      },
    ];
    renderPage();
    await waitFor(() => {
      expect(screen.getByText("11%")).toBeInTheDocument();
    });
  });

  it("loads past the thousand-row cap so the whole book is shown", async () => {
    const count = 1250;
    mockTables.__prices = Array.from({ length: count }, (_, i) => ({
      id: `p-${i}`,
      ref_id: `m-${i}`,
      price: 100 + i,
      currency: "NGN",
      effective_date: "2026-12-01",
      price_source: "scan",
      is_active: true,
      market: "NG",
      verification_status: "promoted",
      supplier_name: null,
    }));
    mockTables.__materials = Array.from({ length: count }, (_, i) => ({
      id: `m-${i}`,
      name: `Material ${String(i).padStart(4, "0")}`,
      category: "cement",
      pack_size: null,
    }));

    render(
      <MemoryRouter>
        <ToastProvider>
          <MaterialPrices />
        </ToastProvider>
      </MemoryRouter>,
    );

    // The last row only exists on the second page of the book.
    await waitFor(
      () => expect(screen.getByText("Material 1249")).toBeInTheDocument(),
      { timeout: 20000 },
    );
  });
});
