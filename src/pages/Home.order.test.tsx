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
vi.mock("@/components/home/EcosystemSection", () => ({
  default: () => <div data-testid="ecosystem">ecosystem</div>,
}));

describe("homepage order", () => {
  it("leads with the samples, then the converter, then the map", async () => {
    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>,
    );
    const samples = await screen.findByTestId("samples");
    const converter = await screen.findByTestId("converter");
    const map = await screen.findByTestId("map");
    expect(
      samples.compareDocumentPosition(converter) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      converter.compareDocumentPosition(map) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("leads with the flagship shelf, then the building samples, then the build stages and the ecosystem", async () => {
    render(
      <MemoryRouter>
        <Home />
      </MemoryRouter>,
    );
    const order = await Promise.all(
      ["flagship", "samples", "stages", "ecosystem"].map((id) =>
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
