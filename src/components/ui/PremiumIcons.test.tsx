import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import {
  PremiumIcon,
  PremiumCrown,
  PremiumGem,
  PremiumShield,
  PremiumAIEngine,
  PremiumAward,
  PremiumWatchlist,
  PremiumCompass,
  PremiumSpark,
  PremiumVerified,
} from "./PremiumIcons";

describe("PremiumIcons pack", () => {
  it("renders specific icon components without crashing", () => {
    const { container: c1 } = render(<PremiumCrown />);
    expect(c1.querySelector("svg")).toBeTruthy();

    const { container: c2 } = render(<PremiumGem />);
    expect(c2.querySelector("svg")).toBeTruthy();

    const { container: c3 } = render(<PremiumShield />);
    expect(c3.querySelector("svg")).toBeTruthy();

    const { container: c4 } = render(<PremiumAIEngine />);
    expect(c4.querySelector("svg")).toBeTruthy();

    const { container: c5 } = render(<PremiumAward />);
    expect(c5.querySelector("svg")).toBeTruthy();

    const { container: c6 } = render(<PremiumWatchlist active />);
    expect(c6.querySelector("svg")).toBeTruthy();

    const { container: c7 } = render(<PremiumCompass />);
    expect(c7.querySelector("svg")).toBeTruthy();

    const { container: c8 } = render(<PremiumSpark />);
    expect(c8.querySelector("svg")).toBeTruthy();

    const { container: c9 } = render(<PremiumVerified />);
    expect(c9.querySelector("svg")).toBeTruthy();
  });

  it("renders polymorphic PremiumIcon across variants", () => {
    const variants = [
      "crown",
      "gem",
      "shield",
      "ai",
      "award",
      "watchlist",
      "compass",
      "spark",
      "verified",
    ] as const;

    for (const v of variants) {
      const { container } = render(<PremiumIcon variant={v} size="md" />);
      expect(container.querySelector("svg")).toBeTruthy();
    }
  });

  it("renders glass and glow wrappers when enabled", () => {
    const { container } = render(<PremiumCrown glass glow size="sm" />);
    const span = container.querySelector("span");
    expect(span).toBeTruthy();
    expect(span?.className).toContain("backdrop-blur");
    expect(span?.className).toContain("ring-1");
  });
});
