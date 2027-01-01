import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";

vi.mock("@/lib/branding", () => ({ useBranding: () => ({ branding: null }) }));
vi.mock("@/lib/theme", () => ({ useTheme: () => ({ theme: "light" }) }));

import Logo from "@/components/brand/Logo";
import SeasonalEffects from "./SeasonalEffects";
import SeasonalDecorToggle from "./SeasonalDecorToggle";
import SeasonalParticles, {
  SNOW_MAX_R,
  SNOW_MIN_R,
  makeFlakes,
  stepFlakes,
  traceSnowflake,
} from "./SeasonalParticles";
import BottomNavSeasonal from "./BottomNavSeasonal";
import MobileBottomNav from "@/components/ui/MobileBottomNav";
import { MemoryRouter } from "react-router-dom";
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
  bottomNavDecor: true,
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
  it("renders light header snow that ignores the pointer", async () => {
    act(() => setSeasonalDecorConfig(live));
    render(<SeasonalEffects />);
    const canvas = await screen.findByTestId("seasonal-particles");
    expect(canvas).toHaveAttribute("data-kind", "snow");
    expect(canvas).toHaveAttribute("data-scope", "header");
    expect(canvas).toHaveAttribute("aria-hidden", "true");
    expect(canvas.className).toContain("seasonal-particles");
    expect(Number(canvas.getAttribute("data-count"))).toBeGreaterThan(0);
  });

  it("visitor can turn decorations off and back on, and it is remembered", async () => {
    act(() => setSeasonalDecorConfig(live));
    render(
      <>
        <Logo />
        <SeasonalEffects />
        <SeasonalDecorToggle />
      </>,
    );
    // The snow is on screen before the visitor turns it off.
    expect(await screen.findByTestId("seasonal-particles")).toBeInTheDocument();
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
    expect(await screen.findByTestId("seasonal-particles")).toBeInTheDocument();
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

describe("snowflakes are real ❄ crystals, not round bubbles", () => {
  it("traces six arms, each with two pairs of side branches", () => {
    const moves: Array<[number, number]> = [];
    const lines: Array<[number, number]> = [];
    traceSnowflake(
      {
        moveTo: (x: number, y: number) => void moves.push([x, y]),
        lineTo: (x: number, y: number) => void lines.push([x, y]),
      },
      10,
    );
    // 6 arms + 6 × 4 branches = 30 strokes.
    expect(moves).toHaveLength(30);
    expect(lines).toHaveLength(30);
    // Arm tips sit on the crystal's radius, 60° apart.
    const tips = lines.filter(
      ([x, y]) => Math.abs(Math.hypot(x, y) - 10) < 1e-9,
    );
    expect(tips).toHaveLength(6);
    // Nothing reaches past the radius.
    for (const [x, y] of lines)
      expect(Math.hypot(x, y)).toBeLessThanOrEqual(10 + 1e-9);
  });

  it("draws crystals with strokes, never circles", () => {
    const calls: string[] = [];
    const ctx = new Proxy(
      {},
      {
        get: (_t, key: string) =>
          typeof key === "string"
            ? (...args: unknown[]) => {
                calls.push(key);
                return args;
              }
            : undefined,
        set: () => true,
      },
    );
    const proto = HTMLCanvasElement.prototype;
    const original = proto.getContext;
    proto.getContext = vi.fn(() => ctx) as unknown as typeof proto.getContext;
    const raf = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation(() => 1);
    try {
      render(
        <SeasonalParticles kind="snow" count={8} speed="slow" scope="page" />,
      );
      const tick = raf.mock.calls[0]?.[0];
      expect(tick).toBeTypeOf("function");
      act(() => tick?.(100));
      expect(calls).toContain("drawImage");
      expect(calls).toContain("stroke");
      expect(calls).not.toContain("arc");
    } finally {
      proto.getContext = original;
      raf.mockRestore();
    }
  });

  it("snow crystals are sized to read as snowflakes, and bigger ones fall faster", () => {
    const flakes = makeFlakes(MAX_PARTICLES, 400, 400, Math.random, "snow");
    for (const f of flakes) {
      expect(f.r).toBeGreaterThanOrEqual(SNOW_MIN_R);
      expect(f.r).toBeLessThanOrEqual(SNOW_MAX_R);
      expect(Math.abs(f.spin)).toBeLessThanOrEqual(0.015);
    }
    let i = 0;
    const seq = (vals: number[]) => () => vals[i++ % vals.length];
    const [small] = makeFlakes(
      1,
      10,
      10,
      seq([0, 0.5, 0.5, 0, 0, 0, 0, 0, 0]),
      "snow",
    );
    i = 0;
    const [big] = makeFlakes(
      1,
      10,
      10,
      seq([1, 0.5, 0.5, 0, 0, 0, 0, 0, 0]),
      "snow",
    );
    expect(big.r).toBeGreaterThan(small.r);
    expect(big.vy).toBeGreaterThan(small.vy);
  });
});

function renderBar() {
  return render(
    <MemoryRouter>
      <MobileBottomNav />
    </MemoryRouter>,
  );
}

describe("bottom navigation bar decoration", () => {
  it("is plain when no season runs", () => {
    renderBar();
    expect(screen.queryByTestId("nav-seasonal")).toBeNull();
  });

  it("wears the Santa cap on its corner with an animated snow heap on top", () => {
    act(() => setSeasonalDecorConfig(live));
    renderBar();
    const decor = screen.getByTestId("nav-seasonal");
    expect(decor).toHaveAttribute("aria-hidden", "true");
    expect(decor).toHaveAttribute("data-animated", "true");
    expect(decor.className).toContain("nav-seasonal-animated");
    expect(screen.getByTestId("nav-seasonal-accessory")).toHaveAttribute(
      "data-accessory",
      "santa-hat",
    );
    // Big enough to read as the bar wearing it (it was 28px and looked lost).
    expect(screen.getByTestId("nav-seasonal-accessory")).toHaveStyle({
      width: "56px",
      height: "56px",
    });
    // The cap is the same artwork as the logo's.
    expect(within(decor).getByTestId("seasonal-accessory")).toHaveAttribute(
      "data-accessory",
      "santa-hat",
    );
    expect(screen.getByTestId("nav-snow-heap")).toBeInTheDocument();
    // The decoration lives inside the bar and does not rename its links.
    const nav = screen.getByRole("navigation", { name: "Bottom navigation" });
    expect(nav).toContainElement(decor);
    expect(within(nav).getAllByRole("link")).toHaveLength(5);
    expect(within(nav).getByRole("link", { name: "Home" })).toBeInTheDocument();
  });

  it("stands still for reduced-motion visitors but keeps the look", () => {
    setReducedMotion(true);
    act(() => setSeasonalDecorConfig(live));
    renderBar();
    const decor = screen.getByTestId("nav-seasonal");
    expect(decor).toHaveAttribute("data-animated", "false");
    expect(decor.className).not.toContain("nav-seasonal-animated");
    expect(screen.getByTestId("nav-snow-heap")).toBeInTheDocument();
    expect(screen.getByTestId("seasonal-accessory")).toHaveAttribute(
      "data-animation",
      "none",
    );
  });

  it("goes away with the visitor's switch, and comes back", () => {
    act(() => setSeasonalDecorConfig(live));
    render(
      <MemoryRouter>
        <MobileBottomNav />
        <SeasonalDecorToggle />
      </MemoryRouter>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Turn off seasonal decorations" }),
    );
    expect(screen.queryByTestId("nav-seasonal")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Show seasonal decorations" }),
    );
    expect(screen.getByTestId("nav-snow-heap")).toBeInTheDocument();
  });

  it("follows the season: hearts but no snow heap for Valentine's", () => {
    act(() =>
      setSeasonalDecorConfig({
        ...live,
        ...SEASONAL_PRESETS.valentine,
        schedule: live.schedule,
      }),
    );
    renderBar();
    expect(screen.getByTestId("nav-seasonal-accessory")).toHaveAttribute(
      "data-accessory",
      "heart",
    );
    expect(screen.queryByTestId("nav-snow-heap")).toBeNull();
  });

  it("respects the admin turning the bar decoration off", () => {
    act(() => setSeasonalDecorConfig({ ...live, bottomNavDecor: false }));
    renderBar();
    expect(screen.queryByTestId("nav-seasonal")).toBeNull();
  });

  it("an admin preview shows the draft look out of season", () => {
    render(
      <BottomNavSeasonal
        preview={{
          ...live,
          bottomNavDecor: true,
          schedule: { mode: "dates", start: "06-01", end: "06-02" },
        }}
      />,
    );
    expect(screen.getByTestId("nav-snow-heap")).toBeInTheDocument();
  });
});
