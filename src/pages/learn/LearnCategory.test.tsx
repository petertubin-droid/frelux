import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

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

const useMarketMock = vi.fn();
vi.mock("@/lib/international/market-context", () => ({
  useSeoOfferCurrency: () => "NGN",
  useMarket: () => useMarketMock(),
}));

// Capture every AdSlot render so tests can assert policy-relevant props
// (ad blocks must never be hidden-labeled).
const adSlotRenders: Array<{ slotKey: string; hideLabel?: boolean }> = [];
vi.mock("@/components/ui/AdSlot", () => ({
  default: ({
    slotKey,
    hideLabel,
  }: {
    slotKey: string;
    hideLabel?: boolean;
  }) => {
    adSlotRenders.push({ slotKey, hideLabel });
    return <div data-testid={`adslot-${slotKey}`} />;
  },
}));

// ── Supabase mock: per-query PostgREST builder ────────────────────────
// Result selection is driven by the recorded chain calls, so the tests can
// also verify HOW the page queries (parent vs child category fetches).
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

const state = {
  category: null as Record<string, unknown> | null,
  subcategories: [] as Array<Record<string, unknown>>,
  leafArticles: [] as Array<Record<string, unknown>>,
  childArticles: [] as Array<Record<string, unknown>>,
};

function makeBuilder(resultFor: (calls: Call[]) => unknown) {
  const calls: Call[] = [];
  const builder: Record<string, unknown> = {
    then: (
      onFulfilled: (r: unknown) => unknown,
      onRejected?: (reason: unknown) => unknown,
    ) => Promise.resolve(resultFor(calls)).then(onFulfilled, onRejected),
  };
  for (const m of METHODS) {
    builder[m] = vi.fn((...args: unknown[]) => {
      calls.push({ method: m, args });
      return builder;
    });
  }
  return builder;
}

vi.mock("@/lib/supabase", () => {
  const supabase = {
    __marketFilters: [] as string[][],
    // Every .in("category_slug", …) the page issues, so a test can prove a
    // parent category asks for its children's guides too.
    __categorySlugFilters: [] as string[][],
    from: vi.fn((table: string) =>
      makeBuilder((calls) => {
        const isSingle = calls.some(
          (c) => c.method === "maybeSingle" || c.method === "single",
        );
        if (table === "learn_categories") {
          if (isSingle) return { data: state.category, error: null };
          // Subcategory fetch: eq("parent_slug", slug)
          return { data: state.subcategories, error: null };
        }
        if (table === "learn_articles") {
          // Child-articles fetch for parent categories uses .in()
          const slugIn = calls.find(
            (c) => c.method === "in" && c.args[0] === "category_slug",
          );
          if (slugIn)
            supabase.__categorySlugFilters.push(slugIn.args[1] as string[]);
          const usesIn = Boolean(slugIn);
          const marketIn = calls.find(
            (c) => c.method === "in" && c.args[0] === "market",
          );
          if (marketIn) {
            supabase.__marketFilters.push(marketIn.args[1] as string[]);
            const codes = marketIn.args[1] as string[];
            if (!codes.includes("NG")) return { data: [], error: null };
          }
          if (usesIn) return { data: state.childArticles, error: null };
          return { data: state.leafArticles, error: null };
        }
        return { data: [], error: null };
      }),
    ),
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

import { supabase } from "@/lib/supabase";

beforeEach(() => {
  vi.clearAllMocks();
  adSlotRenders.length = 0;
  (supabase as unknown as { __marketFilters: string[][] }).__marketFilters = [];
  (
    supabase as unknown as { __categorySlugFilters: string[][] }
  ).__categorySlugFilters = [];
  useMarketMock.mockReturnValue({
    market: { countryName: "Nigeria" },
    marketCode: "NG",
  });
  state.category = {
    id: "cat-1",
    slug: "screeding",
    name: "Screeding",
    description: "Everything about screeding floors.",
    icon: null,
    parent_slug: null,
    is_active: true,
    sort_order: 1,
  };
  state.subcategories = [];
  state.leafArticles = [];
  state.childArticles = [];
});

function article(slug: string, categorySlug = "screeding") {
  return {
    id: `art-${slug}`,
    slug,
    title: `Article ${slug}`,
    excerpt: `Excerpt for ${slug}`,
    content: "Body content",
    category_slug: categorySlug,
    status: "published",
    is_featured: false,
    reading_time_minutes: 5,
    published_at: "2026-08-28T09:22:05.000Z",
    cover_image_url: null,
  };
}

async function renderCategory(slug = "screeding") {
  const Comp = (await import("@/pages/learn/LearnCategory")).default;
  return render(
    <MemoryRouter initialEntries={[`/learn/category/${slug}`]}>
      <ToastProvider>
        <Routes>
          <Route path="/learn/category/:categorySlug" element={<Comp />} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe("LearnCategory", () => {
  it("renders without crashing", async () => {
    const { container } = await renderCategory();
    expect(container.innerHTML).not.toBe("");
  });

  it("shows the category name, description, and its published articles", async () => {
    state.leafArticles = [article("screed-leveling"), article("screed-mixing")];
    await renderCategory();
    expect((await screen.findAllByText("Screeding")).length).toBeGreaterThan(0);
    expect(
      screen.getAllByText("Everything about screeding floors.").length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("Article screed-leveling")).toBeInTheDocument();
    expect(screen.getByText("Article screed-mixing")).toBeInTheDocument();
    // plural form
    expect(screen.getByText("2 articles", { exact: true })).toBeInTheDocument();
    // article cards link to the article routes
    const links = screen
      .getAllByRole("link")
      .map((a) => a.getAttribute("href"));
    expect(links).toContain("/learn/screed-leveling/");
    expect(links).toContain("/learn/screed-mixing/");
  });

  it("uses the singular 'article' for a category with one article", async () => {
    state.leafArticles = [article("screed-leveling")];
    await renderCategory();
    await waitFor(() => {
      expect(
        screen.getByText("1 article", { exact: true }),
      ).toBeInTheDocument();
    });
    expect(screen.queryByText("1 articles")).not.toBeInTheDocument();
  });

  it("shows a not-found page for an unknown category slug", async () => {
    state.category = null;
    await renderCategory("does-not-exist");
    await waitFor(() => {
      // PageHeader titles are split into per-word spans for the stagger reveal.
      expect(
        screen.getByRole("heading", { name: /Category not found/i }),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByText("This category doesn't exist or has been removed."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Learn" })).toHaveAttribute(
      "href",
      "/learn/",
    );
  });

  it("renders a parent category with its subcategories and child articles", async () => {
    state.category = {
      id: "cat-p",
      slug: "painting",
      name: "Painting",
      description: "All painting guides.",
      icon: null,
      parent_slug: null,
      is_active: true,
      sort_order: 1,
    };
    state.subcategories = [
      {
        id: "cat-2",
        slug: "interior-painting",
        name: "Interior Painting",
        description: "Indoors",
        icon: null,
        parent_slug: "painting",
        is_active: true,
        sort_order: 1,
      },
      {
        id: "cat-3",
        slug: "exterior-painting",
        name: "Exterior Painting",
        description: "Outdoors",
        icon: null,
        parent_slug: "painting",
        is_active: true,
        sort_order: 2,
      },
    ];
    state.childArticles = [
      article("choosing-paint", "interior-painting"),
      article("primer-basics", "exterior-painting"),
    ];
    await renderCategory("painting");

    // Subcategory section with topic count
    expect(
      await screen.findByText("Topics within Painting"),
    ).toBeInTheDocument();
    expect(screen.getByText("2 topics", { exact: true })).toBeInTheDocument();
    // Subcategory cards link to their own category routes
    const links = screen
      .getAllByRole("link")
      .map((a) => a.getAttribute("href"));
    expect(links).toContain("/learn/category/interior-painting/");
    expect(links).toContain("/learn/category/exterior-painting/");
    // Child articles (fetched via the .in() query) are listed under "All Articles"
    expect(screen.getByText("All Articles")).toBeInTheDocument();
    expect(screen.getByText("Article choosing-paint")).toBeInTheDocument();
    expect(screen.getByText("Article primer-basics")).toBeInTheDocument();
    // Child articles show their own category slug as the kicker label
    expect(screen.getByText("interior painting")).toBeInTheDocument();
    expect(screen.getByText("exterior painting")).toBeInTheDocument();
  });

  it("asks for a parent category's children's guides, not just its own slug", async () => {
    // Regression: the query asked only for the child slugs, so
    // /learn/category/painting/ counted 120 published guides in the sidebar and
    // rendered "No guide has been published in this category yet" in the body.
    state.category = {
      id: "cat-p",
      slug: "painting",
      name: "Painting",
      description: "All painting guides.",
      icon: null,
      parent_slug: null,
      is_active: true,
      sort_order: 1,
    };
    state.subcategories = [
      {
        id: "cat-2",
        slug: "interior-painting",
        name: "Interior Painting",
        description: "Indoors",
        icon: null,
        parent_slug: "painting",
        is_active: true,
        sort_order: 1,
      },
    ];
    state.childArticles = [article("choosing-paint", "interior-painting")];
    await renderCategory("painting");
    await screen.findByText("Article choosing-paint");

    const filters = (
      supabase as unknown as { __categorySlugFilters: string[][] }
    ).__categorySlugFilters;
    expect(filters.length).toBeGreaterThan(0);
    const asked = filters[filters.length - 1];
    expect(asked).toContain("painting");
    expect(asked).toContain("interior-painting");
  });

  it("marks a category with nothing published as noindex, matching its static HTML", async () => {
    // The prerenderer writes noindex for an empty category. The hydrated page
    // has to agree, or the same URL is indexable to a browser and refused to a
    // crawler.
    state.leafArticles = [];
    state.childArticles = [];
    await renderCategory();
    await waitFor(() => {
      const robots = document.querySelector('meta[name="robots"]');
      expect(robots?.getAttribute("content") ?? "").toContain("noindex");
    });
  });

  it("does not mark a category with guides as noindex", async () => {
    state.leafArticles = [article("screed-leveling")];
    await renderCategory();
    await screen.findByText("Article screed-leveling");
    const robots = document.querySelector('meta[name="robots"]');
    expect(robots?.getAttribute("content") ?? "").not.toContain("noindex");
  });

  it("renders its ad slots with visible labels (no hideLabel)", async () => {
    state.leafArticles = [article("screed-leveling")];
    await renderCategory();
    await waitFor(() => {
      expect(adSlotRenders.length).toBeGreaterThan(0);
    });
    // Ad network / Better Ads compliance: every ad block on the page
    // must be clearly labeled, hideLabel must never be set.
    for (const slot of adSlotRenders) {
      expect(slot.hideLabel).toBeFalsy();
    }
    const slotKeys = adSlotRenders.map((s) => s.slotKey);
    expect(slotKeys).toContain("learn_category_mid");
    expect(slotKeys).toContain("learn_category_native");
    // Owner directive 2026-10-27: page-level bottom slots are banned
    // (the AdSense-locked sticky anchor owns the bottom of every page).
    expect(slotKeys).not.toContain("learn_category_bottom");
  });
});

describe("LearnCategory market scoping", () => {
  beforeEach(() => {
    useMarketMock.mockReturnValue({
      market: { countryName: "United States" },
      marketCode: "US",
    });
    (supabase as unknown as { __marketFilters: string[][] }).__marketFilters =
      [];
    state.leafArticles = [article("screed-leveling")];
    state.subcategories = [];
    state.childArticles = [];
  });

  it("scopes category listings to the visitor's market plus GLOBAL", async () => {
    await renderCategory();
    await waitFor(() => {
      const filters = (supabase as unknown as { __marketFilters: string[][] })
        .__marketFilters;
      expect(filters.length).toBeGreaterThan(0);
      for (const codes of filters) {
        expect(codes).toEqual(["US", "GLOBAL"]);
      }
    });
  });

  it("shows a market-aware empty state instead of NG articles", async () => {
    await renderCategory();
    expect(
      await screen.findByText("No United States guides here yet"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Article screed-leveling"),
    ).not.toBeInTheDocument();
  });
});
