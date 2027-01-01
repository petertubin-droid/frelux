/**
 * Behaviour: a visitor opening a paint colour page reads a mixing answer with
 * real doses, never "undefined", and grammatical tone words ("an off white").
 * Regression for the 2027-01 site audit: ~790 colour pages printed
 * "measure undefined parts titanium white base".
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";
import {
  articleFor,
  colourDescription,
  colourFaq,
  lrvFromHex,
  toneWordForLrv,
} from "../../../scripts/lib/color-mixing.mjs";

/** "a off white", "a extra" — an "a" before a vowel-led tone or colour word. */
const BROKEN_ARTICLE = /\ba (?:off|[aeiou]\w*) (?:white|tone|colour|neutral)/i;

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue(null),
  getActivityStreak: vi.fn().mockResolvedValue(null),
  recordActivity: vi.fn().mockResolvedValue(true),
  REWARD_EVENTS: {},
}));

const absinthe = {
  id: "c-absinthe",
  name: "Absinthe",
  slug: "absinthe",
  hex_code: "#A8B84A",
  rgb_r: 168,
  rgb_g: 184,
  rgb_b: 74,
  hsl_h: 69,
  hsl_s: 44,
  hsl_l: 51,
  color_family_id: null,
  category_id: null,
  recommended_usage: [],
  finish_compatibility: [],
  is_interior: true,
  is_exterior: false,
  popularity_score: 0,
  is_featured: false,
  is_trending: false,
  display_order: 0,
  is_active: true,
  image_url: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

vi.mock("@/lib/queries", () => ({
  fetchPaintColorBySlug: vi.fn(async () => ({ data: absinthe, error: null })),
  fetchRelatedPaintColors: vi.fn(async () => ({ data: [] })),
  fetchColorFamilies: vi.fn(async () => ({ data: [] })),
  fetchColorCategories: vi.fn(async () => ({ data: [] })),
  fetchRelationshipOverrides: vi.fn(async () => ({ data: [] })),
  fetchPaintColors: vi.fn(async () => ({ data: [] })),
  trackColorView: vi.fn(),
  toggleFavoriteColor: vi.fn(async () => ({ favorited: false })),
  fetchFavoriteColorIds: vi.fn(async () => ({ ids: [] })),
}));

beforeEach(() => vi.clearAllMocks());

async function openColourPage() {
  const Page = (await import("@/pages/PaintColorDetail")).default;
  return render(
    <MemoryRouter initialEntries={["/colors/paint/absinthe"]}>
      <ToastProvider>
        <Routes>
          <Route path="/colors/paint/:slug" element={<Page />} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe("Paint colour page — mixing answer a visitor reads", () => {
  it("shows the mixing question with millilitre doses and no 'undefined'", async () => {
    const { container } = await openColourPage();
    expect(
      await screen.findByText(/What colours do you mix to get Absinthe\?/),
    ).toBeInTheDocument();
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/undefined/i);
    expect(text).not.toMatch(/NaN/);
    expect(text).toMatch(/For one litre of mixed paint, measure \d+ ml of /);
  });

  it("never prints 'a off white' or other broken articles", async () => {
    const { container } = await openColourPage();
    await screen.findByText(/What colours do you mix to get Absinthe\?/);
    const text = container.textContent ?? "";
    expect(text).not.toMatch(BROKEN_ARTICLE);
  });

  it("states one light reflectance value, and its tone word agrees with it", async () => {
    const { container } = await openColourPage();
    await screen.findByText(/How bright will Absinthe look on a wall\?/);
    const text = container.textContent ?? "";
    const values = [...text.matchAll(/(\d+) of 100/g)].map((m) => m[1]);
    expect(values.length).toBeGreaterThan(1);
    expect(new Set(values).size).toBe(1);
    const lrv = lrvFromHex(absinthe.hex_code)!;
    expect(values[0]).toBe(String(lrv));
    expect(text).toContain(`makes it ${articleFor(toneWordForLrv(lrv))} ${toneWordForLrv(lrv)} colour`);
  });
});

describe("Colour copy across the palette", () => {
  // A sweep across the hue wheel and lightness range, the way ~790 stored
  // colours spread, so no shade slips back to "undefined" or "a off white".
  const hexes: string[] = [];
  for (let h = 0; h < 360; h += 30) {
    for (const l of [15, 40, 65, 88]) {
      const c = (1 - Math.abs((2 * l) / 100 - 1)) * 0.55;
      const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
      const m = l / 100 - c / 2;
      const [r, g, b] =
        h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x]
        : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
      const hex = [r, g, b]
        .map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0"))
        .join("");
      hexes.push(`#${hex.toUpperCase()}`);
    }
  }
  hexes.push("#FFFFFF", "#000000", "#808080");

  it.each(hexes)("%s reads cleanly in its description and FAQ", (hex) => {
    const faq = colourFaq("Test Shade", hex);
    const copy = [colourDescription("Test Shade", hex), ...faq.map((f) => f.answer)].join(" ");
    expect(copy).not.toMatch(/undefined|NaN/);
    expect(copy).not.toMatch(BROKEN_ARTICLE);
    if (faq.length) {
      expect(faq[0].answer).toMatch(/\d+ ml|straight from the can/);
    }
  });
});
