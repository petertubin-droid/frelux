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
});
