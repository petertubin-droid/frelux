import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

let mockQueryBehavior: "ok" | "reject" = "ok";
const mockSetMarket = vi.fn().mockResolvedValue(undefined);

vi.mock("@/lib/international/market-context", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => ({
      market: { marketCode: "NG", countryName: "Nigeria" },
      setMarket: mockSetMarket,
    }),
  };
});
vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: () => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        order: () =>
          mockQueryBehavior === "reject"
            ? Promise.reject(new Error("network failure"))
            : Promise.resolve({
                data: [
                  {
                    id: "a1",
                    slug: "screed-basics",
                    title: "Screed Basics Nigeria",
                    excerpt: "Preparing smooth cement screed walls.",
                    category_slug: "wall-finishing",
                    read_time_minutes: 5,
                    wall_market_code: "NG",
                    wall_language_code: "en",
                    wall_article_theme: "overview",
                    cover_image_url: null,
                  },
                  {
                    id: "a2",
                    slug: "primer-coat",
                    title: "Primer Coat Standards",
                    excerpt: "Sealing porous plaster surfaces.",
                    category_slug: "wall-finishing",
                    read_time_minutes: 4,
                    wall_market_code: "NG",
                    wall_language_code: "en",
                    wall_article_theme: "materials",
                    cover_image_url: null,
                  },
                ],
                error: null,
              }),
      };
      return chain;
    },
  },
}));

describe("WallFinishingLibrary page behavior", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockQueryBehavior = "ok";
  });

  async function renderLib(path = "/learn/wall-finishing/ng") {
    const Comp = (await import("@/pages/learn/WallFinishingLibrary")).default;
    return render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/learn/wall-finishing/:marketCode" element={<Comp />} />
          <Route path="/learn/wall-finishing" element={<Comp />} />
        </Routes>
      </MemoryRouter>,
    );
  }

  it("loads and filters approved market articles by search query", async () => {
    await renderLib();
    await waitFor(() => {
      expect(screen.getByText("Screed Basics Nigeria")).toBeInTheDocument();
      expect(screen.getByText("Primer Coat Standards")).toBeInTheDocument();
    });

    const input = screen.getByPlaceholderText(/Search approved guidance/i);
    fireEvent.change(input, { target: { value: "Primer" } });
    expect(screen.queryByText("Screed Basics Nigeria")).not.toBeInTheDocument();
    expect(screen.getByText("Primer Coat Standards")).toBeInTheDocument();
  });

  it("shows unavailable error instead of spinning forever when Supabase rejects (regression)", async () => {
    mockQueryBehavior = "reject";
    await renderLib();
    await waitFor(() => {
      expect(screen.getByText(/temporarily unavailable/i)).toBeInTheDocument();
    });
  });
});
