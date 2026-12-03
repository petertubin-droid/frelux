import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const market = vi.hoisted(() => ({ code: "NG" }));
vi.mock("@/lib/international/market-context", async (orig) => ({
  ...(await orig<typeof import("@/lib/international/market-context")>()),
  useMarket: () => ({ marketCode: market.code }),
}));

import FlagshipToolsSection, {
  PRESET_BUILDING_TYPE_COUNT,
  MARKET_COUNT,
} from "@/components/home/FlagshipToolsSection";
import BuildStageDirectory from "@/components/home/BuildStageDirectory";
import { buildStageCards } from "@/config/home-showcase";
import EcosystemSection from "@/components/home/EcosystemSection";
import { BUILDING_TYPES } from "@/lib/estimation/building-types";

const wrap = (ui: React.ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe("FlagshipToolsSection", () => {
  it("shows the four flagship cards with working links", () => {
    wrap(<FlagshipToolsSection />);
    const building = screen.getByTestId("flagship-building");
    expect(
      within(building)
        .getByRole("link", { name: /Open Build-to-Roof/i })
        .getAttribute("href"),
    ).toBe("/build-to-roof-estimator");
    expect(
      within(screen.getByTestId("flagship-photo"))
        .getByRole("link", { name: /Count materials/i })
        .getAttribute("href"),
    ).toBe("/count-vision");
    expect(
      within(screen.getByTestId("flagship-smart"))
        .getByRole("link", { name: /Describe your build/i })
        .getAttribute("href"),
    ).toBe("/smart-calculator");
    expect(
      within(screen.getByTestId("flagship-prices"))
        .getByRole("link", { name: /Check a quote/i })
        .getAttribute("href"),
    ).toBe("/quote-check");
  });

  it("states building-type and market counts read from the registries", () => {
    expect(PRESET_BUILDING_TYPE_COUNT).toBe(BUILDING_TYPES.length - 1);
    wrap(<FlagshipToolsSection />);
    expect(
      within(screen.getByTestId("flagship-building")).getByText(
        new RegExp(
          `${PRESET_BUILDING_TYPE_COUNT} building types · ${MARKET_COUNT} markets`,
        ),
      ),
    ).toBeTruthy();
  });
});

describe("BuildStageDirectory", () => {
  it("renders the six stages in build order", () => {
    market.code = "NG";
    wrap(<BuildStageDirectory />);
    const ids = screen
      .getAllByTestId(/^stage-/)
      .map((el) => el.getAttribute("data-testid"));
    expect(ids).toEqual([
      "stage-project",
      "stage-structure",
      "stage-roofing",
      "stage-mep",
      "stage-finishes",
      "stage-external",
    ]);
    expect(
      within(screen.getByTestId("stage-project"))
        .getByRole("link", { name: /FRELUX VERIFY/i })
        .getAttribute("href"),
    ).toBe("/verify");
  });

  it("drops regional trades outside their market", () => {
    const slugsFor = (code: string) =>
      buildStageCards(code)
        .find((s) => s.id === "finishes")!
        .resolvedTools.map((t) => t.slug);
    expect(slugsFor("NG")).toContain("pop-ceiling");
    expect(slugsFor("US")).not.toContain("pop-ceiling");
  });
});

describe("EcosystemSection", () => {
  it("links bids and Pro Connect", () => {
    wrap(<EcosystemSection />);
    expect(
      within(screen.getByTestId("ecosystem-bids"))
        .getByRole("link", { name: "Post a job" })
        .getAttribute("href"),
    ).toBe("/marketplace/post/");
    expect(
      within(screen.getByTestId("ecosystem-pros"))
        .getByRole("link", { name: /Find a professional/i })
        .getAttribute("href"),
    ).toBe("/pro-connect");
  });
});
