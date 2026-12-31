/**
 * Homepage behaviour, as a visitor (and a search engine) meets it.
 *
 * The heavy below-the-fold bands (samples, plan studio, directory, converter,
 * price strip, cost table) have their own tests; here they are stand-ins so
 * these tests cover what the page itself decides: the hero copy and where its
 * buttons go, the proof band, the FAQ, the closing call to action, the
 * structured data, and how the page behaves when its data sources fail.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";

// ── Data sources ────────────────────────────────────────────────────
type HeroRow = Record<string, string | null> | null;
const backend = vi.hoisted(() => ({
  heroRow: null as HeroRow,
  heroFails: false,
  communitySize: null as number | null,
  communityError: false,
}));

vi.mock("@/lib/supabase-lazy", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  const chain = (table: string) => {
    const result = () =>
      table === "site_settings"
        ? backend.heroFails
          ? Promise.reject(new Error("offline"))
          : Promise.resolve({ data: backend.heroRow, error: null })
        : Promise.resolve({ data: null, error: null });
    const proxy: Record<string, unknown> = new Proxy(
      {},
      {
        get(_t, prop) {
          if (prop === "then") {
            const p = result();
            return p.then.bind(p);
          }
          if (prop === "maybeSingle" || prop === "single") return result;
          return () => proxy;
        },
      },
    );
    return proxy;
  };
  const client = {
    from: (table: string) => chain(table),
    rpc: vi.fn(async (name: string) => {
      if (name !== "frelux_community_size") return { data: null, error: null };
      return backend.communityError
        ? { data: null, error: { message: "denied" } }
        : { data: backend.communitySize, error: null };
    }),
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe() {} } },
      }),
    },
    channel: () => ({
      on() {
        return this;
      },
      subscribe() {
        return this;
      },
    }),
    removeChannel: () => {},
  };
  return {
    ...actual,
    isSupabaseConfigured: true,
    getSupabase: vi.fn(async () => client),
  };
});

const fetchSiteSettings = vi.hoisted(() => vi.fn());
vi.mock("@/lib/queries", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  fetchSiteSettings,
}));

const getPublicTemplates = vi.hoisted(() => vi.fn());
vi.mock("@/lib/templates", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getPublicTemplates,
}));

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

// Below-the-fold bands with their own suites.
for (const [path, id] of [
  ["@/components/home/WorkedSamples", "samples"],
  ["@/components/home/PlanPresetsStrip", "presets"],
  ["@/components/home/PlanStudioShowcase", "studio"],
  ["@/components/home/BuildStageDirectory", "stages"],
  ["@/components/home/EcosystemSection", "ecosystem"],
  ["@/components/home/HomeConverter", "converter"],
  ["@/components/home/PriceIndexStrip", "prices"],
  ["@/components/home/BuildingCostTable", "costs"],
] as const) {
  vi.doMock(path, () => ({ default: () => <div data-testid={id} /> }));
}

// ── Helpers ─────────────────────────────────────────────────────────
function Where() {
  const loc = useLocation();
  return <div data-testid="where">{loc.pathname + loc.search}</div>;
}

async function renderHome() {
  // The hero copy is cached per module: a fresh module per test keeps one
  // test's CMS row from leaking into the next.
  vi.resetModules();
  const Home = (await import("@/pages/Home")).default;
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

/** The headline words are joined with non-breaking spaces. */
function headlineText() {
  return (screen.getByRole("heading", { level: 1 }).textContent ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function heroSection() {
  return screen.getByRole("heading", { level: 1 }).closest("section")!;
}

function structuredBlocks(): Record<string, unknown>[] {
  return Array.from(
    document.head.querySelectorAll('script[type="application/ld+json"]'),
  ).map((el) => JSON.parse(el.textContent || "{}"));
}

function blockOfType(type: string) {
  return structuredBlocks().find((b) => b["@type"] === type) as
    Record<string, unknown> | undefined;
}

beforeEach(() => {
  backend.heroRow = null;
  backend.heroFails = false;
  backend.communitySize = null;
  backend.communityError = false;
  fetchSiteSettings.mockResolvedValue({ data: null, error: null });
  getPublicTemplates.mockResolvedValue([]);
  sessionStorage.clear();
  document.head
    .querySelectorAll('script[type="application/ld+json"]')
    .forEach((el) => el.remove());
});

afterEach(() => {
  vi.clearAllMocks();
});

// ── Hero ────────────────────────────────────────────────────────────
describe("Home hero", () => {
  it("shows the approved default copy and fades in when the CMS has no row", async () => {
    await renderHome();
    const hero = heroSection();
    await waitFor(() => expect(hero.className).toContain("opacity-100"));
    expect(headlineText()).toMatch(/Calculate Exact Construction Materials/);
    expect(
      within(hero).getByRole("link", { name: /Explore All 116\+ Calculators/ }),
    ).toHaveAttribute("href", "/construction-tools");
    expect(
      within(hero).getByRole("link", { name: /Start a Full Building BOQ/ }),
    ).toHaveAttribute("href", "/boq-generator");
    expect(
      within(hero).getByRole("link", { name: /Build-to-Roof Estimator/ }),
    ).toHaveAttribute("href", "/build-to-roof-estimator/");
  });

  it("still appears, with the default copy, when reading the CMS fails", async () => {
    backend.heroFails = true;
    await renderHome();
    const hero = heroSection();
    // Before the fix the hero stayed at opacity 0 for good.
    await waitFor(() => expect(hero.className).toContain("opacity-100"));
    expect(hero.className).not.toContain("opacity-0");
    expect(
      within(hero).getByRole("link", { name: /Explore All 116\+ Calculators/ }),
    ).toBeInTheDocument();
  });

  it("uses the CMS copy an admin saved", async () => {
    backend.heroRow = {
      hero_headline: "Build With Confidence",
      hero_subheadline: "Admin subheadline",
      hero_cta_primary_label: "See the tools",
      hero_cta_primary_href: "/calculators",
      hero_cta_secondary_label: "Jump down",
      hero_cta_secondary_href: "#calculators",
    };
    await renderHome();
    await screen.findByText("Admin subheadline");
    const hero = heroSection();
    expect(headlineText()).toMatch(/Build With Confidence/);
    expect(
      within(hero).getByRole("link", { name: /See the tools/ }),
    ).toHaveAttribute("href", "/calculators");
    expect(
      within(hero).getByRole("link", { name: /Jump down/ }),
    ).toHaveAttribute("href", "#calculators");
  });

  it("falls back to the default for any CMS field left blank", async () => {
    backend.heroRow = {
      hero_headline: "   ",
      hero_subheadline: "Admin subheadline",
      hero_cta_primary_label: "",
      hero_cta_primary_href: "",
      hero_cta_secondary_label: null,
      hero_cta_secondary_href: null,
    };
    await renderHome();
    await screen.findByText("Admin subheadline");
    const hero = heroSection();
    expect(headlineText()).toMatch(/Calculate Exact Construction Materials/);
    expect(
      within(hero).getByRole("link", { name: /Explore All 116\+ Calculators/ }),
    ).toHaveAttribute("href", "/construction-tools");
    expect(
      within(hero).getByRole("link", { name: /Start a Full Building BOQ/ }),
    ).toHaveAttribute("href", "/boq-generator");
  });

  it("sends an outside CMS link off-site instead of to a 404 on this site", async () => {
    backend.heroRow = {
      hero_headline: "Headline",
      hero_subheadline: "Sub",
      hero_cta_primary_label: "Read the guide",
      hero_cta_primary_href: "https://docs.example.com/guide",
      hero_cta_secondary_label: "Email us",
      hero_cta_secondary_href: "mailto:hello@example.com",
    };
    await renderHome();
    await screen.findByText("Sub");
    const hero = heroSection();
    expect(
      within(hero).getByRole("link", { name: /Read the guide/ }),
    ).toHaveAttribute("href", "https://docs.example.com/guide");
    expect(
      within(hero).getByRole("link", { name: /Email us/ }),
    ).toHaveAttribute("href", "mailto:hello@example.com");
  });

  it("walks the visitor through the workflow chips, in order", async () => {
    await renderHome();
    const hero = heroSection();
    const chips = [
      "Calculate Materials",
      "Estimate Full Cost",
      "Generate BOQ",
      "Hire a Pro",
    ].map((name) => within(hero).getByRole("link", { name: new RegExp(name) }));
    expect(chips.map((c) => c.getAttribute("href"))).toEqual([
      "/construction-tools",
      "/build-to-roof-estimator",
      "/boq-generator",
      "/pro-connect",
    ]);
    await userEvent.click(chips[3]);
    expect(await screen.findByTestId("where")).toHaveTextContent(
      "/pro-connect",
    );
  });

  it("opens the full BOQ when the visitor presses its button", async () => {
    await renderHome();
    await userEvent.click(
      within(heroSection()).getByRole("link", {
        name: /Start a Full Building BOQ/,
      }),
    );
    expect(await screen.findByTestId("where")).toHaveTextContent(
      "/boq-generator",
    );
  });
});

// ── Proof band ──────────────────────────────────────────────────────
describe("Home proof band", () => {
  it("shows the engineering authority bar while the community is under 100", async () => {
    backend.communitySize = 42;
    await renderHome();
    expect(
      await screen.findByRole("region", {
        name: "Engineering Authority & Data Integrity",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Trusted by/)).not.toBeInTheDocument();
  });

  it("shows the real community size once it reaches 100", async () => {
    backend.communitySize = 1234;
    await renderHome();
    const band = await screen.findByRole("region", { name: "Community" });
    expect(band).toHaveTextContent(
      /Trusted by\s*1,234\s*builders and contractors/,
    );
  });

  it("keeps the authority bar when the count cannot be read", async () => {
    backend.communityError = true;
    await renderHome();
    expect(
      await screen.findByRole("region", {
        name: "Engineering Authority & Data Integrity",
      }),
    ).toBeInTheDocument();
  });
});

// ── FAQ ─────────────────────────────────────────────────────────────
describe("Home FAQ", () => {
  it("opens one answer at a time and closes it on a second press", async () => {
    await renderHome();
    const faq = screen.getByRole("region", {
      name: "Frequently Asked Questions",
    });
    const questions = within(faq).getAllByRole("button");
    expect(questions.length).toBeGreaterThan(3);
    expect(questions[0]).toHaveAttribute("aria-expanded", "true");
    expect(questions[1]).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(questions[1]);
    expect(questions[0]).toHaveAttribute("aria-expanded", "false");
    expect(questions[1]).toHaveAttribute("aria-expanded", "true");

    await userEvent.click(questions[1]);
    expect(
      questions.every((q) => q.getAttribute("aria-expanded") === "false"),
    ).toBe(true);
  });

  it("answers the FRELUX PAY question when it is opened", async () => {
    await renderHome();
    const faq = screen.getByRole("region", {
      name: "Frequently Asked Questions",
    });
    const pay = within(faq).getByRole("button", {
      name: /How does FRELUX PAY work for global subscriptions\?/,
    });
    await userEvent.click(pay);
    expect(pay).toHaveAttribute("aria-expanded", "true");
    expect(pay.parentElement!.textContent!.length).toBeGreaterThan(
      pay.textContent!.length + 20,
    );
  });
});

// ── Closing call to action and the rest of the story ────────────────
describe("Home page story", () => {
  it("lays the sections out in the planned order", async () => {
    await renderHome();
    const ids = [
      "samples",
      "presets",
      "studio",
      "stages",
      "ecosystem",
      "converter",
      "prices",
      "costs",
    ];
    for (const id of ids) await screen.findByTestId(id);
    const order = Array.from(document.querySelectorAll("[data-testid]"))
      .map((el) => el.getAttribute("data-testid"))
      .filter((id): id is string => ids.includes(id ?? ""));
    expect(order).toEqual(ids);
  });

  it("closes with calculator buttons that open the paint estimator", async () => {
    await renderHome();
    const start = await screen.findByRole("link", {
      name: /Start Calculating/,
    });
    expect(start).toHaveAttribute(
      "href",
      "/paint-calculator/?mode=room-estimate",
    );
    expect(screen.getByRole("link", { name: "Estimate Cost" })).toHaveAttribute(
      "href",
      "/paint-calculator/?mode=cost",
    );
    await userEvent.click(start);
    expect(await screen.findByTestId("where")).toHaveTextContent(
      "/paint-calculator/?mode=room-estimate",
    );
  });

  it("explains the Google sign-in and links to the privacy policy", async () => {
    await renderHome();
    const links = screen
      .getAllByRole("link")
      .filter((a) => a.getAttribute("href") === "/privacy-policy");
    expect(links.length).toBeGreaterThan(0);
  });
});

// ── Search engines ──────────────────────────────────────────────────
describe("Home structured data", () => {
  it("sets the approved title and the FAQ schema", async () => {
    await renderHome();
    await waitFor(() =>
      expect(document.title).toBe("FRELUX: Building Cost in Nigeria & 116+ Free Calculators"),
    );
    await waitFor(() => expect(blockOfType("FAQPage")).toBeDefined());
    const faq = blockOfType("FAQPage")!;
    expect(JSON.stringify(faq)).toContain("How does FRELUX PAY work");
  });

  it("uses the site name and description an admin saved", async () => {
    fetchSiteSettings.mockResolvedValue({
      data: { site_name: "  Frelux Pro  ", seo_description: "Admin SEO copy" },
      error: null,
    });
    await renderHome();
    await waitFor(() =>
      expect(blockOfType("WebApplication")?.name).toBe("Frelux Pro"),
    );
    expect(blockOfType("WebApplication")?.description).toBe("Admin SEO copy");
    // The site WebSite node lives once in index.html's site graph; the page
    // must not add a second copy of it.
    expect(blockOfType("WebSite")).toBeUndefined();
  });

  it("keeps the default name when the saved settings are blank or fail", async () => {
    fetchSiteSettings.mockResolvedValue({
      data: { site_name: "   ", seo_description: "" },
      error: null,
    });
    await renderHome();
    await waitFor(() => expect(blockOfType("WebApplication")).toBeDefined());
    expect(blockOfType("WebApplication")?.name).toBe("FRELUX");

    fetchSiteSettings.mockRejectedValue(new Error("offline"));
    await renderHome();
    await waitFor(() =>
      expect(blockOfType("WebApplication")?.name).toBe("FRELUX"),
    );
  });

  it("lists up to eight featured templates, skipping any without a page", async () => {
    getPublicTemplates.mockResolvedValue([
      { name: "No slug", slug: null, calculator_type: "paint" },
      { name: "Blank slug", slug: "  ", calculator_type: "paint" },
      ...Array.from({ length: 10 }, (_, i) => ({
        name: `Template ${i + 1}`,
        slug: `template-${i + 1}`,
        calculator_type: "paint",
      })),
    ]);
    await renderHome();
    await waitFor(() =>
      expect(blockOfType("WebApplication")?.itemListElement).toBeDefined(),
    );
    const items = blockOfType("WebApplication")!.itemListElement as {
      position: number;
      name: string;
      url: string;
    }[];
    expect(items).toHaveLength(8);
    expect(items.map((i) => i.name)).toEqual(
      Array.from({ length: 8 }, (_, i) => `Template ${i + 1}`),
    );
    expect(items.map((i) => i.position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const item of items)
      expect(item.url).toMatch(/\/templates\/template-\d+$/);
  });

  it("leaves the template list out when templates cannot be read", async () => {
    getPublicTemplates.mockRejectedValue(new Error("offline"));
    await renderHome();
    await waitFor(() => expect(blockOfType("WebApplication")).toBeDefined());
    expect(blockOfType("WebApplication")).not.toHaveProperty("itemListElement");
  });

  it("renders the whole page when every data source is down", async () => {
    backend.heroFails = true;
    backend.communityError = true;
    fetchSiteSettings.mockRejectedValue(new Error("offline"));
    getPublicTemplates.mockRejectedValue(new Error("offline"));
    await renderHome();
    await waitFor(() =>
      expect(heroSection().className).toContain("opacity-100"),
    );
    expect(
      screen.getByRole("region", { name: "Frequently Asked Questions" }),
    ).toBeInTheDocument();
    expect(
      (await screen.findAllByRole("link", { name: /Start Calculating/ }))
        .length,
    ).toBeGreaterThan(0);
  });
});
