/**
 * Behavioural tests for the wallpaper calculator: a visitor measures a wall,
 * reads the rolls to buy, and changes the wall or its openings to see the
 * quantity follow.
 *
 * The arithmetic is the trade's, worked here by hand for the standard roll
 * (0.53 m wide, 10 m long) with a 0.3 m trimming allowance and no pattern
 * repeat, so a drop is cut at wall height + 0.3 m:
 *   drops per wall = ceil(width ÷ 0.53)
 *   drops per roll = floor(10 ÷ (height + 0.3))
 *   rolls          = ceil(drops ÷ drops per roll)
 *
 * 3.6 m wide, 3 m high: ceil(3.6 / 0.53) = 7 drops, each cut at 3.3 m, so
 * floor(10 / 3.3) = 3 drops per roll and ceil(7 / 3) = 3 rolls.
 * 5.3 m wide, 3 m high: ceil(5.3 / 0.53) = 10 drops, still 3 per roll, so
 * ceil(10 / 3) = 4 rolls.
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/components/ui/Toast";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/ads/CampaignSlot", () => ({
  CalculatorAdBanner: () => null,
}));
vi.mock("@/lib/seo", () => ({
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(),
  useFaqJsonLd: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: null, loading: false }),
}));
vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn(async () => null),
  getActivityStreak: vi.fn(async () => null),
  recordActivity: vi.fn(async () => true),
  REWARD_EVENTS: {},
}));

import WallpaperCalculator from "@/pages/WallpaperCalculator";

function renderPage() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <WallpaperCalculator />
      </ToastProvider>
    </MemoryRouter>,
  );
}

/** The sentence the page puts under the rolls figure. */
function rollsSentence() {
  return (document.body.textContent ?? "").match(/You need [^.]+\./)?.[0] ?? "";
}

function type(field: RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(field), { target: { value } });
}

describe("WallpaperCalculator behaviour", () => {
  it("buys three rolls for a 3.6 by 3 m wall on a standard roll", () => {
    renderPage();
    // The page opens on one 3.6 x 3 m wall with no openings.
    expect(rollsSentence()).toBe(
      "You need 3 rolls, which is 3 packages from the shop.",
    );
  });

  it("buys a fourth roll when the wall is wider than three drops allow", () => {
    renderPage();
    type(/^width/i, "5.3");
    // 10 drops over 3 per roll, so 4 rolls rather than 3.
    expect(rollsSentence()).toBe(
      "You need 4 rolls, which is 4 packages from the shop.",
    );
  });

  it("deducts the doors but does not sell fewer drops because of them", () => {
    renderPage();
    type(/^doors/i, "2");
    // Two door openings take area out of the wall, but a drop is still hung
    // past them, so the roll count is unchanged.
    expect(rollsSentence()).toBe(
      "You need 3 rolls, which is 3 packages from the shop.",
    );
  });

  it("says a wall cannot be measured instead of quoting zero rolls", () => {
    renderPage();
    type(/^width/i, "0");
    expect(screen.getByRole("alert")).toHaveTextContent(
      /check wall 1: dimensions or opening deductions are invalid/i,
    );
  });
});
