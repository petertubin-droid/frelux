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
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import PlasterRenderCalculator from "./PlasterRenderCalculator";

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
