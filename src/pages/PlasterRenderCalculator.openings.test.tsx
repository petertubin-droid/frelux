// Regression: on this page the "Openings deducted" box was sent next to an
// area the engine read as already net, so a window never came off and only
// the reported gross area went up. The wall box is now the whole wall and the
// openings are deducted from it.
import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: () => {},
  useBreadcrumbJsonLd: () => {},
}));
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));
// The shared template picker reads the signed-in user's templates; a test
// render has no session, so it gets an empty list instead of a request.
vi.mock("@/lib/useTemplates", () => ({
  useUserTemplates: vi.fn(() => ({ templates: [], loading: false })),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import PlasterRenderCalculator from "./PlasterRenderCalculator";
import { plasterOpeningAreaM2 } from "@/pages/PlasterRenderCalculator";

describe("Plaster & Render openings", () => {
  it("takes the openings off the wall area", () => {
    const { container } = render(
      <MemoryRouter>
        <PlasterRenderCalculator />
      </MemoryRouter>,
    );
    const wall = screen.getByLabelText(/Wall area, including openings/i);
    const openings = screen.getByLabelText(/Openings deducted/i);
    fireEvent.change(wall, { target: { value: "100" } });
    fireEvent.change(openings, { target: { value: "0" } });
    expect(container.textContent).toMatch(/100\s*(m²|sq ft)\s*net/);
    fireEvent.change(openings, { target: { value: "12" } });
    expect(container.textContent).toMatch(/88\s*(m²|sq ft)\s*net/);
    expect(container.textContent).toMatch(/100\s*\S+\s*wall\s*−\s*12\s*\S+\s*openings/);
    // Removing the window puts the area back.
    fireEvent.change(openings, { target: { value: "0" } });
    expect(container.textContent).toMatch(/100\s*(m²|sq ft)\s*net/);
  });
});

describe("plaster and render openings use the shared policy", () => {
  const door = {
    id: "d1",
    label: "Door",
    widthM: 0.9,
    heightM: 2.1,
    count: 1,
    category: "internal_door" as const,
  };

  it("deducts a door at 85%, as the plastering trade rule says", () => {
    // 0.9 x 2.1 = 1.89 m², so 1.607 m² comes off the wall.
    expect(plasterOpeningAreaM2([door])).toBeCloseTo(1.607, 3);
  });

  it("keeps a small opening, because the reveal is plastered round it", () => {
    const vent = {
      id: "v1",
      label: "Vent",
      widthM: 0.3,
      heightM: 0.3,
      count: 1,
      category: "window" as const,
    };
    expect(plasterOpeningAreaM2([vent])).toBe(0);
  });

  it("deducts a large opening in full", () => {
    const wide = {
      id: "w1",
      label: "Wide window",
      widthM: 2.4,
      heightM: 1.8,
      count: 1,
      category: "window" as const,
    };
    expect(plasterOpeningAreaM2([wide])).toBeCloseTo(4.32, 2);
  });

  it("deducts nothing when there are no openings", () => {
    expect(plasterOpeningAreaM2([])).toBe(0);
  });
});
