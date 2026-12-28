/**
 * Behavioural tests for the Construction Tools library (/construction-tools,
 * /tools/:category). Written from a visitor's point of view: what they see,
 * what they can type and pick, and where each control takes them.
 */
import { describe, it, expect, beforeEach, vi } from "vitest";
import { act, render, screen, fireEvent, within } from "@testing-library/react";
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import ConstructionTools from "@/pages/ConstructionTools";
import {
  CONSTRUCTION_TOOLS,
  TOOL_CATEGORIES,
} from "@/config/construction-tools";
import { DEFAULT_MARKET_CODE } from "@/lib/international/market-context";
import { getMarketToolCopy } from "@/lib/globalization/construction-terminology";
import { domainForTool } from "@/config/engine-domains";
import { track } from "@/lib/analytics";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));
vi.mock("@/lib/analytics", async (orig) => ({
  ...(await orig<typeof import("@/lib/analytics")>()),
  track: vi.fn(),
}));

const RECENT_KEY = "frelux:recent-tools";
const titleOf = (slug: string) => {
  const tool = CONSTRUCTION_TOOLS.find((t) => t.slug === slug)!;
  return getMarketToolCopy(tool.slug, DEFAULT_MARKET_CODE, tool).title;
};

let currentLocation = "";
let goBack: () => void = () => {};
function LocationProbe() {
  const location = useLocation();
  const navigate = useNavigate();
  currentLocation = `${location.pathname}${location.search}`;
  goBack = () => navigate(-1);
  return null;
}

function renderPage(route = "/construction-tools") {
  // The SEO hook reads the real address bar, as it does in a browser.
  window.history.replaceState(null, "", route);
  return render(
    <MemoryRouter initialEntries={[route]}>
      <LocationProbe />
      <Routes>
        <Route path="/construction-tools" element={<ConstructionTools />} />
        <Route path="/tools/:category" element={<ConstructionTools />} />
        <Route path="*" element={<p>Opened tool page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

const searchBox = () => screen.getByLabelText(/Search construction tools/i);

beforeEach(() => {
  window.localStorage.clear();
  vi.clearAllMocks();
  currentLocation = "";
});

describe("Construction Tools — searching", () => {
  it("narrows by every word typed and puts the search in the link", () => {
    renderPage();
    fireEvent.change(searchBox(), { target: { value: "solar" } });
    expect(screen.getAllByText("Solar PV Estimator").length).toBeGreaterThan(0);
    expect(screen.queryByText("Paint Calculator")).toBeNull();
    expect(currentLocation).toBe("/construction-tools?q=solar");
    // The "most used" band is for browsing, not for a search.
    expect(screen.queryByRole("heading", { name: /most used/i })).toBeNull();
  });

  it("opens with the search from a shared link already applied", () => {
    renderPage("/construction-tools?q=solar");
    expect((searchBox() as HTMLInputElement).value).toBe("solar");
    expect(screen.queryByText("Paint Calculator")).toBeNull();
  });

  it("counts the matches, using 'tool' for exactly one", () => {
    renderPage();
    fireEvent.change(searchBox(), { target: { value: "solar" } });
    const status = screen.getByText(/tools? found/i);
    const n = Number(status.textContent!.trim().split(" ")[0]);
    expect(n).toBeGreaterThan(0);
    expect(status.textContent).toMatch(n === 1 ? /1 tool found/ : /tools found/);
  });

  it("says nothing matched, and how to search, for a nonsense query", () => {
    renderPage();
    fireEvent.change(searchBox(), { target: { value: "zzqxw" } });
    expect(screen.getByText(/No tools match “zzqxw”/)).toBeTruthy();
    expect(screen.getByText(/Try a material/)).toBeTruthy();
  });

  it("the clear button empties the box, the link and restores the library", () => {
    renderPage();
    fireEvent.change(searchBox(), { target: { value: "solar" } });
    fireEvent.click(screen.getByRole("button", { name: /clear search/i }));
    expect((searchBox() as HTMLInputElement).value).toBe("");
    expect(currentLocation).toBe("/construction-tools");
    expect(screen.getAllByText("Paint Calculator").length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { name: /most used/i })).toBeTruthy();
    expect(document.activeElement).toBe(searchBox());
  });

  it("the clear button keeps the other filters", () => {
    renderPage("/construction-tools?audience=engineers&q=beam");
    fireEvent.click(screen.getByRole("button", { name: /clear search/i }));
    expect(currentLocation).toBe("/construction-tools?audience=engineers");
    expect(screen.queryByText("For Home Owners")).toBeNull();
  });

  it("the browser back button brings the box in line with the page", () => {
    renderPage("/construction-tools?q=solar");
    // A filter change pushes a history entry.
    fireEvent.change(screen.getByLabelText(/Filter by who the tool is for/i), {
      target: { value: "engineers" },
    });
    expect(currentLocation).toContain("audience=engineers");
    // Clearing the search via the URL (e.g. a link to the plain library)
    // must empty the box too.
    fireEvent.click(screen.getByRole("button", { name: /clear search/i }));
    expect(currentLocation).toBe("/construction-tools?audience=engineers");
    act(() => goBack());
    // Back to ?q=solar: the box shows the search the page is filtering by.
    expect(currentLocation).toBe("/construction-tools?q=solar");
    expect((searchBox() as HTMLInputElement).value).toBe("solar");
    expect(screen.queryByText("Paint Calculator")).toBeNull();
  });

  it("reports searches of three letters or more, not every keystroke", () => {
    renderPage();
    fireEvent.change(searchBox(), { target: { value: "so" } });
    expect(track).not.toHaveBeenCalledWith(
      "construction_tools_searched",
      expect.anything(),
    );
    fireEvent.change(searchBox(), { target: { value: "sol" } });
    expect(track).toHaveBeenCalledWith("construction_tools_searched", {
      query: "sol",
    });
  });
});

describe("Construction Tools — filters", () => {
  it("'Who it is for' shows one audience and is kept in the link", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(/Filter by who the tool is for/i), {
      target: { value: "homeowners" },
    });
    expect(currentLocation).toBe("/construction-tools?audience=homeowners");
    expect(screen.getByText("For Home Owners")).toBeTruthy();
    expect(screen.queryByText("For Civil Engineers & QS")).toBeNull();
    const expected = CONSTRUCTION_TOOLS.filter(
      (t) => t.audience === "homeowners",
    ).length;
    expect(screen.getByText(new RegExp(`^${expected} tools? found`))).toBeTruthy();
  });

  it("choosing Everyone again removes the audience from the link", () => {
    renderPage("/construction-tools?audience=homeowners");
    fireEvent.change(screen.getByLabelText(/Filter by who the tool is for/i), {
      target: { value: "all" },
    });
    expect(currentLocation).toBe("/construction-tools");
  });

  it("an unknown audience in the link shows the whole library", () => {
    renderPage("/construction-tools?audience=astronauts");
    expect(screen.getByRole("heading", { name: /most used/i })).toBeTruthy();
    expect(
      (screen.getByLabelText(/Filter by who the tool is for/i) as HTMLSelectElement)
        .value,
    ).toBe("all");
  });

  it("'Trade' moves to the trade's own page, keeping the search", () => {
    renderPage();
    fireEvent.change(searchBox(), { target: { value: "paint" } });
    fireEvent.change(screen.getByLabelText(/Filter by trade/i), {
      target: { value: "finishes" },
    });
    expect(currentLocation).toBe("/tools/finishes?q=paint");
    expect(screen.getByRole("heading", { name: /tools$/, level: 2 }).textContent)
      .toMatch(/Materials & Finishes/);
    // Back to all trades returns to the library address.
    fireEvent.change(screen.getByLabelText(/Filter by trade/i), {
      target: { value: "all" },
    });
    expect(currentLocation).toBe("/construction-tools?q=paint");
  });

  it("only offers trades that have tools, each with its count", () => {
    renderPage();
    const select = screen.getByLabelText(/Filter by trade/i);
    const options = within(select).getAllByRole("option").slice(1);
    for (const option of options) {
      const id = (option as HTMLOptionElement).value;
      const n = CONSTRUCTION_TOOLS.filter((t) => t.category === id).length;
      expect(n).toBeGreaterThan(0);
      expect(option.textContent).toContain(`(${n})`);
    }
    expect(options.length).toBe(
      TOOL_CATEGORIES.filter((c) =>
        CONSTRUCTION_TOOLS.some((t) => t.category === c.id),
      ).length,
    );
  });

  it("an unknown trade in ?category= shows the library, not an empty page", () => {
    renderPage("/construction-tools?category=not-a-trade");
    expect(screen.queryByText(/No tools match/)).toBeNull();
    expect(screen.getAllByText("Paint Calculator").length).toBeGreaterThan(0);
    expect(
      (screen.getByLabelText(/Filter by trade/i) as HTMLSelectElement).value,
    ).toBe("all");
  });

  it("'Construction domain' shows only that domain's tools", () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(/Filter by construction domain/i), {
      target: { value: "mep" },
    });
    expect(currentLocation).toBe("/construction-tools?domain=mep");
    const shown = CONSTRUCTION_TOOLS.filter(
      (t) => domainForTool(t.slug) === "mep",
    );
    const hidden = CONSTRUCTION_TOOLS.filter(
      (t) => domainForTool(t.slug) !== "mep",
    );
    const library = Array.from(
      document.querySelectorAll('section[id^="for-"] a'),
    ).map((a) => a.getAttribute("href"));
    for (const t of shown) expect(library).toContain(t.to);
    const leak = hidden.filter(
      (t) => !shown.some((s) => s.to === t.to) && library.includes(t.to),
    );
    expect(leak.map((t) => t.slug)).toEqual([]);
  });

  it("filters that leave nothing say so plainly and offer a way back", () => {
    // Pick a trade and a domain that share no tool.
    let pair: [string, string] | null = null;
    for (const c of TOOL_CATEGORIES) {
      for (const d of [
        "substructure",
        "superstructure",
        "finishes",
        "mep",
        "qs-renovation",
        "infrastructure",
      ]) {
        const inCat = CONSTRUCTION_TOOLS.filter((t) => t.category === c.id);
        if (inCat.length && !inCat.some((t) => domainForTool(t.slug) === d)) {
          pair = [c.id, d];
          break;
        }
      }
      if (pair) break;
    }
    expect(pair).not.toBeNull();
    renderPage(`/tools/${pair![0]}?domain=${pair![1]}`);
    // No empty quotation marks: there is no search to quote.
    expect(screen.queryByText(/No tools match “”/)).toBeNull();
    expect(screen.getByText(/No tools match these filters/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /show all tools/i }));
    expect(currentLocation).toBe("/construction-tools");
    expect(screen.getAllByText("Paint Calculator").length).toBeGreaterThan(0);
  });
});

describe("Construction Tools — opening tools and recent tools", () => {
  it("opening a tool remembers it, reports it and goes to its page", () => {
    renderPage();
    const tool = CONSTRUCTION_TOOLS.find((t) => !t.featured)!;
    const link = document.querySelector(`a[href="${tool.to}"]`) as HTMLElement;
    fireEvent.click(link);
    expect(screen.getByText("Opened tool page")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(RECENT_KEY)!)).toEqual([tool.slug]);
    expect(track).toHaveBeenCalledWith("construction_tool_opened", {
      tool: tool.slug,
      category: tool.category,
      audience: tool.audience,
    });
  });

  it("shows recently used tools newest first, and ignores retired ones", () => {
    const [a, b] = CONSTRUCTION_TOOLS;
    localStorage.setItem(
      RECENT_KEY,
      JSON.stringify([b.slug, "a-retired-tool", a.slug]),
    );
    renderPage();
    const band = screen.getByRole("heading", { name: /recently used/i })
      .parentElement as HTMLElement;
    const links = within(band).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual([b.to, a.to]);
    // Same names as the rest of the page uses for this market.
    expect(links[0].textContent).toBe(titleOf(b.slug));
  });

  it("survives a corrupt recent-tools list", () => {
    localStorage.setItem(RECENT_KEY, "{not json");
    renderPage();
    expect(screen.queryByRole("heading", { name: /recently used/i })).toBeNull();
    expect(screen.getAllByText("Paint Calculator").length).toBeGreaterThan(0);
  });

  it("hides the recent band while searching", () => {
    localStorage.setItem(
      RECENT_KEY,
      JSON.stringify([CONSTRUCTION_TOOLS[0].slug]),
    );
    renderPage();
    expect(screen.getByRole("heading", { name: /recently used/i })).toBeTruthy();
    fireEvent.change(searchBox(), { target: { value: "solar" } });
    expect(screen.queryByRole("heading", { name: /recently used/i })).toBeNull();
  });
});

describe("Construction Tools — units and page details", () => {
  it("the units switch remembers the choice for the next visit", () => {
    const { unmount } = renderPage();
    const imperial = screen.getByRole("button", { name: /Imperial/ });
    fireEvent.click(imperial);
    expect(imperial.className).toContain("bg-primary");
    unmount();
    renderPage();
    expect(screen.getByRole("button", { name: /Imperial/ }).className).toContain(
      "bg-primary",
    );
    expect(
      screen.getByRole("button", { name: /Metric/ }).className,
    ).not.toContain("bg-primary text-primary-foreground");
  });

  it("names the trade in the browser tab and points search engines at it", () => {
    renderPage("/tools/finishes");
    expect(document.title).toMatch(/^Materials & Finishes Tools/);
    const canonical = document.querySelector('link[rel="canonical"]');
    expect(canonical?.getAttribute("href")).toMatch(/\/tools\/finishes\/$/);
  });

  it("the plain library points search engines at /construction-tools", () => {
    renderPage("/construction-tools?q=paint");
    expect(document.title).toMatch(/^Construction Material Calculators/);
    const canonical = document.querySelector('link[rel="canonical"]');
    expect(canonical?.getAttribute("href")).toMatch(/\/construction-tools\/$/);
  });

  it("links the price index and price submissions from the intro", () => {
    renderPage();
    const hrefs = (name: RegExp) =>
      screen.getAllByRole("link", { name }).map((l) => l.getAttribute("href"));
    expect(hrefs(/^Material price index$/i)).toContain("/material-price-index");
    expect(hrefs(/^Submit or review a price$/i)).toContain("/material-prices");
  });
});
