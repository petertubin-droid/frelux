import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/lib/branding", () => ({ useBranding: () => ({ branding: null }) }));
vi.mock("@/lib/theme", () => ({ useTheme: () => ({ theme: "light" }) }));

import Logo from "@/components/brand/Logo";
import SeasonalEffects from "./SeasonalEffects";
import SeasonalDecorToggle from "./SeasonalDecorToggle";
import SeasonalParticles, { makeFlakes, stepFlakes } from "./SeasonalParticles";
import {
  DISMISS_STORAGE_KEY,
  resetSeasonalStore,
  setSeasonalDecorConfig,
} from "@/lib/seasonal/seasonal-store";
import { MAX_PARTICLES, SEASONAL_PRESETS } from "@/lib/seasonal/seasonal-decor";

const live = {
  ...SEASONAL_PRESETS.christmas,
  enabled: true,
  allowVisitorDismiss: true,
  schedule: { mode: "always" as const, start: "12-01", end: "01-06" },
};

function setReducedMotion(reduce: boolean) {
  window.matchMedia = vi.fn().mockImplementation((q: string) => ({
    matches: reduce && q.includes("prefers-reduced-motion"),
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    onchange: null,
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  window.localStorage.clear();
  setReducedMotion(false);
  resetSeasonalStore();
});
afterEach(() => {
  act(() => resetSeasonalStore());
});

describe("FRELUX name decoration", () => {
  it("shows the plain brand when no season is set", () => {
    render(<Logo />);
    expect(screen.queryByTestId("seasonal-accessory")).toBeNull();
    expect(screen.getByText("Smart Calc")).toBeInTheDocument();
  });

  it("puts a swaying Santa hat on the mark and the greeting under the name", () => {
    act(() => setSeasonalDecorConfig(live));
    render(<Logo />);
    const hat = screen.getByTestId("seasonal-accessory");
    expect(hat).toHaveAttribute("data-accessory", "santa-hat");
    expect(hat).toHaveAttribute("aria-hidden", "true");
    expect(hat.className).toContain("seasonal-anim-sway");
    expect(screen.getByText("Merry Christmas")).toBeInTheDocument();
    // Accessible name of the lockup is still just the brand.
    expect(screen.getByRole("img", { name: /FRELUX/ })).toBeInTheDocument();
  });

  it("applies the chosen name style and shimmer animation", () => {
    act(() =>
      setSeasonalDecorConfig({
        ...live,
        wordmark: "gold",
        animation: "shimmer",
      }),
    );
    render(<Logo />);
    const name = screen.getByText("FRELUX");
    expect(name.className).toContain("seasonal-wm-gold");
    expect(name.className).toContain("seasonal-wm-shimmer");
  });

  it("keeps the hat but stops all motion for reduced-motion visitors", () => {
    setReducedMotion(true);
    act(() => setSeasonalDecorConfig(live));
    render(
      <>
        <Logo />
        <SeasonalEffects />
      </>,
    );
    const hat = screen.getByTestId("seasonal-accessory");
    expect(hat).toHaveAttribute("data-animation", "none");
    expect(hat.className).not.toContain("seasonal-anim");
    expect(screen.queryByTestId("seasonal-particles")).toBeNull();
  });

  it("hides the decoration outside the scheduled dates", () => {
    act(() =>
      setSeasonalDecorConfig({
        ...live,
        schedule: { mode: "dates", start: "01-01", end: "01-01" },
      }),
    );
    const today = new Date();
    render(<Logo />);
    const isJan1 = today.getMonth() === 0 && today.getDate() === 1;
    expect(Boolean(screen.queryByTestId("seasonal-accessory"))).toBe(isJan1);
  });

  it("an admin preview shows a draft look even when the season is off", () => {
    render(
      <Logo
        seasonalPreview={{
          ...live,
          enabled: true,
          accessory: "holly",
          schedule: { mode: "dates", start: "06-01", end: "06-02" },
        }}
      />,
    );
    expect(screen.getByTestId("seasonal-accessory")).toHaveAttribute(
      "data-accessory",
      "holly",
    );
  });
});

describe("snow layer and visitor switch", () => {
  it("renders light header snow that ignores the pointer", () => {
    act(() => setSeasonalDecorConfig(live));
    render(<SeasonalEffects />);
    const canvas = screen.getByTestId("seasonal-particles");
    expect(canvas).toHaveAttribute("data-kind", "snow");
    expect(canvas).toHaveAttribute("data-scope", "header");
    expect(canvas).toHaveAttribute("aria-hidden", "true");
    expect(canvas.className).toContain("seasonal-particles");
    expect(Number(canvas.getAttribute("data-count"))).toBeGreaterThan(0);
  });

  it("visitor can turn decorations off and back on, and it is remembered", () => {
    act(() => setSeasonalDecorConfig(live));
    render(
      <>
        <Logo />
        <SeasonalEffects />
        <SeasonalDecorToggle />
      </>,
    );
    const off = screen.getByRole("button", {
      name: "Turn off seasonal decorations",
    });
    expect(off).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(off);
    expect(screen.queryByTestId("seasonal-accessory")).toBeNull();
    expect(screen.queryByTestId("seasonal-particles")).toBeNull();
    expect(screen.getByText("Smart Calc")).toBeInTheDocument();
    expect(window.localStorage.getItem(DISMISS_STORAGE_KEY)).toBe("1");

    fireEvent.click(
      screen.getByRole("button", { name: "Show seasonal decorations" }),
    );
    expect(screen.getByTestId("seasonal-accessory")).toBeInTheDocument();
    expect(window.localStorage.getItem(DISMISS_STORAGE_KEY)).toBeNull();
  });

  it("the switch is hidden when no season runs or the admin disallows it", () => {
    const { rerender } = render(<SeasonalDecorToggle />);
    expect(screen.queryByRole("button")).toBeNull();
    act(() => setSeasonalDecorConfig({ ...live, allowVisitorDismiss: false }));
    rerender(<SeasonalDecorToggle />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("renders nothing for zero particles or the none effect", () => {
    const { container, rerender } = render(
      <SeasonalParticles kind="snow" count={0} speed="slow" scope="page" />,
    );
    expect(container.firstChild).toBeNull();
    rerender(
      <SeasonalParticles kind="none" count={30} speed="slow" scope="page" />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("caps flakes and recycles them from the top so the effect never builds up", () => {
    expect(makeFlakes(500, 100, 100)).toHaveLength(MAX_PARTICLES);
    const flakes = makeFlakes(10, 100, 50, () => 0.5);
    flakes.forEach((f) => (f.y = 60));
    stepFlakes(flakes, 100, 50, 1, 0);
    for (const f of flakes) {
      expect(f.y).toBeLessThan(0);
      expect(f.x).toBeGreaterThanOrEqual(-10);
      expect(f.x).toBeLessThanOrEqual(110);
    }
  });
});
