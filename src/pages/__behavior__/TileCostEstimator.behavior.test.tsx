import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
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
vi.mock("@/lib/queries", () => ({
  logAnalyticsEvent: vi.fn().mockResolvedValue(null),
  fetchTileSizes: vi.fn().mockResolvedValue({ data: [], error: null }),
  fetchTileMaterials: vi.fn().mockResolvedValue({ data: [], error: null }),
  fetchSiteSettings: vi.fn().mockResolvedValue({ data: null, error: null }),
  saveUserProject: vi.fn().mockResolvedValue({ data: null, error: null }),
}));
// The real labour module, minus its network read: labour stays off by
// default, so the totals here are materials only.
vi.mock("@/lib/labour", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/labour")>()),
  fetchLabourSettings: vi.fn().mockResolvedValue(null),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

async function renderPage() {
  const Comp = (await import("@/pages/TileCostEstimator")).default;
  const view = render(
    <MemoryRouter>
      <ToastProvider>
        <Comp />
      </ToastProvider>
    </MemoryRouter>,
  );
  // The form appears once the price book has loaded.
  await screen.findByLabelText(/Surface type/i, undefined, { timeout: 5000 });
  return view;
}

const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const generate = () =>
  fireEvent.click(screen.getByRole("button", { name: /Generate Estimate/i }));

/** The value printed beside a result row label. */
const rowValue = (label: string) =>
  screen.getByText(label).nextElementSibling?.textContent ?? "";

/**
 * Behavioural tests: a visitor prices a tiled floor or wall with the page's
 * default 300 × 300 mm tile, 11 tiles a box at 12,000 a box and a 10% waste
 * margin. Figures are worked by hand: a 4 × 3 m floor is 12 m², which with
 * 10% waste is 13.2 m², or 146.7 tiles of 0.09 m², so 147 tiles, 14 boxes,
 * and 14 × 12,000 = 168,000 of tile.
 */
describe("Tile cost estimator: a visitor pricing a floor", () => {
  it("prices a 4 × 3 m floor at 147 tiles, 14 boxes and 168,000 of tile", async () => {
    await renderPage();
    type(/Floor length/i, "4");
    type(/Floor width/i, "3");
    generate();
    expect(rowValue("Tiles needed")).toBe("147");
    expect(rowValue("Boxes needed")).toBe("14");
    expect(rowValue("Tile cost").replace(/[^\d]/g, "")).toBe("168000");
  });

  it("caps an opening typed larger than the wall at the wall's 12 m²", async () => {
    await renderPage();
    fireEvent.change(screen.getByLabelText(/Surface type/i), {
      target: { value: "wall" },
    });
    type(/Wall length/i, "4");
    type(/Wall height/i, "3");
    type(/Total door and window opening area/i, "20");
    expect(
      screen.getByLabelText(/Total door and window opening area/i),
    ).toHaveValue(12);
  });

  it("takes a 2 m² opening off a 4 × 3 m wall before counting tiles", async () => {
    await renderPage();
    fireEvent.change(screen.getByLabelText(/Surface type/i), {
      target: { value: "wall" },
    });
    type(/Wall length/i, "4");
    type(/Wall height/i, "3");
    type(/Total door and window opening area/i, "2");
    generate();
    // 12 − 2 = 10 m²; × 1.1 = 11 m² ÷ 0.09 = 122.2, so 123 tiles, 12 boxes.
    expect(rowValue("Tiles needed")).toBe("123");
    expect(rowValue("Boxes needed")).toBe("12");
  });

  it("Start over clears the estimate and the measurements", async () => {
    await renderPage();
    type(/Floor length/i, "4");
    type(/Floor width/i, "3");
    generate();
    fireEvent.click(screen.getByRole("button", { name: "Start over" }));
    expect(screen.queryByText("Tiles needed")).toBeNull();
    expect(screen.getByLabelText(/Floor length/i)).toHaveValue(null);
  });
});
