import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const market = { marketCode: "NG" };
vi.mock("@/lib/international/market-context", () => ({ useMarket: () => market }));
vi.mock("@/lib/i18n", () => ({ useLanguage: () => ({ t: (s: string) => s }) }));
const trendingThreads = vi.fn();
vi.mock("@/lib/discussions", () => ({ trendingThreads: (...a: unknown[]) => trendingThreads(...a) }));

const { default: DiscussionsStrip } = await import("@/components/home/DiscussionsStrip");

const row = (over: Record<string, unknown> = {}) => ({
  id: "t1",
  title: "How much is a bag of cement in Nigeria today? Depot vs retailer prices",
  slug: "how-much-is-a-bag-of-cement-in-nigeria-today",
  board_slug: "building-material-prices",
  board_name: "Building Material Prices in Nigeria: Cement, Rods, Sand, Blocks",
  reply_count: 3,
  location_name: "Lagos",
  last_activity_at: "2027-01-02T09:00:00Z",
  ...over,
});

const show = () =>
  render(
    <MemoryRouter>
      <DiscussionsStrip />
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  market.marketCode = "NG";
  // jsdom has no IntersectionObserver: the section loads at once.
  // @ts-expect-error test environment
  delete globalThis.IntersectionObserver;
});

describe("homepage forum section", () => {
  it("shows a Nigerian visitor the answered threads, each linking to its thread", async () => {
    trendingThreads.mockResolvedValue([
      row(),
      row({ id: "t2", slug: "foundation-on-waterlogged-laterite-soil-what-works", title: "Foundation on waterlogged laterite soil: what works?", board_slug: "building-problems-and-solutions", board_name: "Building Problems & Solutions", reply_count: 1, location_name: null }),
    ]);
    show();
    expect(screen.getByTestId("home-discussions-loading")).toBeTruthy();
    const links = await screen.findAllByTestId("home-discussion");
    expect(trendingThreads).toHaveBeenCalledWith("NG", 4);
    expect(links).toHaveLength(2);
    expect(links[0].getAttribute("href")).toBe(
      "/discussions/nigeria/building-material-prices/how-much-is-a-bag-of-cement-in-nigeria-today",
    );
    expect(links[0].textContent).toContain("3 answers · Lagos");
    expect(links[1].textContent).toContain("1 answer");
    expect(links[1].textContent).not.toContain("·");
    expect(screen.getByRole("heading", { name: "What Nigerian builders are asking" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Ask a question/ }).getAttribute("href")).toBe("/discussions/nigeria");
  });

  it("never sends a visitor to an unanswered question", async () => {
    trendingThreads.mockResolvedValue([row(), row({ id: "t3", slug: "nobody-yet", reply_count: 0 })]);
    show();
    const links = await screen.findAllByTestId("home-discussion");
    expect(links).toHaveLength(1);
    expect(screen.queryByText(/nobody-yet/)).toBeNull();
  });

  it("is left out when the forum has nothing answered yet", async () => {
    trendingThreads.mockResolvedValue([]);
    const { container } = show();
    await waitFor(() => expect(container.querySelector("[data-testid=home-discussions]")).toBeNull());
  });

  it("is left out when the forum cannot be reached", async () => {
    trendingThreads.mockRejectedValue(new Error("offline"));
    const { container } = show();
    await waitFor(() => expect(container.querySelector("[data-testid=home-discussions]")).toBeNull());
  });

  it("shows nothing and asks for nothing in a country whose forum is not open", () => {
    market.marketCode = "GB";
    const { container } = show();
    expect(container.innerHTML).toBe("");
    expect(trendingThreads).not.toHaveBeenCalled();
  });

  it("waits until the section nears the screen before asking the forum", async () => {
    let fire: (entries: Array<{ isIntersecting: boolean }>) => void = () => {};
    const disconnect = vi.fn();
    // @ts-expect-error minimal observer
    globalThis.IntersectionObserver = class {
      constructor(cb: typeof fire) {
        fire = cb;
      }
      observe() {}
      disconnect = disconnect;
    };
    trendingThreads.mockResolvedValue([row()]);
    show();
    expect(trendingThreads).not.toHaveBeenCalled();
    fire([{ isIntersecting: true }]);
    expect(await screen.findAllByTestId("home-discussion")).toHaveLength(1);
    expect(disconnect).toHaveBeenCalled();
  });
});
