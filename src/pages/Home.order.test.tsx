import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Home from "@/pages/Home";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

vi.mock("@/components/home/WorkedSamples", () => ({
  default: () => <div data-testid="samples">samples</div>,
}));
vi.mock("@/components/home/HomeConverter", () => ({
  default: () => <div data-testid="converter">converter</div>,
}));
vi.mock("@/components/home/MapWeatherBand", () => ({
  default: () => <div data-testid="map">map</div>,
}));
vi.mock("@/components/home/FlagshipToolsSection", () => ({
  default: () => <div data-testid="flagship">flagship</div>,
}));
vi.mock("@/components/home/BuildStageDirectory", () => ({
  default: () => <div data-testid="stages">stages</div>,
}));
vi.mock("@/components/home/PlanStudioShowcase", () => ({
  default: () => <div data-testid="studio">studio</div>,
}));
vi.mock("@/components/home/EcosystemSection", () => ({
  default: () => <div data-testid="ecosystem">ecosystem</div>,
}));
// The other lazy bands share the Suspense boundaries above. Left real, the
// first test paid for compiling them (their whole data catalogues) and the
// samples stand-in missed findByTestId's one-second window on a cold run.
vi.mock("@/components/home/PlanPresetsStrip", () => ({
  default: () => <div data-testid="presets">presets</div>,
}));
vi.mock("@/components/home/PriceIndexStrip", () => ({
  default: () => <div data-testid="prices">prices</div>,
}));
vi.mock("@/components/home/BuildingCostTable", () => ({
  default: () => <div data-testid="costs">costs</div>,
}));

describe("homepage order", () => {
  it("leads with the samples, then the converter", async () => {
    // 2026-12-03: the map and weather band came off the homepage in the
    // sanitising pass. It still renders on its own page; it is no longer part
    // of the homepage story, so only the sample and converter order is kept.
    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>,
    );
    const samples = await screen.findByTestId("samples");
    const converter = await screen.findByTestId("converter");
    expect(
      samples.compareDocumentPosition(converter) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("no longer mounts the sections the sanitising pass removed", async () => {
    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>,
    );
    await screen.findByTestId("flagship");
    expect(screen.queryByTestId("map")).toBeNull();
  });

  it("leads with the flagship shelf, then the building samples, then Plan Studio, then the build stages and the ecosystem", async () => {
    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>,
    );
    const order = await Promise.all(
      ["flagship", "samples", "studio", "stages", "ecosystem"].map((id) =>
        screen.findByTestId(id),
      ),
    );
    for (let i = 0; i < order.length - 1; i++) {
      expect(
        order[i].compareDocumentPosition(order[i + 1]) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
  });
});
