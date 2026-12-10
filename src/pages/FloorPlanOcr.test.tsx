/**
 * The OCR page as a visitor meets it: the copy a search result shows, the reader
 * it offers, the answers it gives, and the route into the studio.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/components/plans/OcrDrawingReader", () => ({
  default: ({ useLabel }: { useLabel?: string }) => (
    <div data-testid="ocr-reader">{useLabel ?? "Use this plan"}</div>
  ),
}));

vi.mock("@/lib/seo", () => ({
  useSeo: () => undefined,
  useBreadcrumbJsonLd: () => undefined,
}));

import FloorPlanOcr from "./FloorPlanOcr";

const renderPage = () =>
  render(
    <MemoryRouter>
      <FloorPlanOcr />
    </MemoryRouter>,
  );

describe("FloorPlanOcr", () => {
  it("offers the reader with a clear next step", () => {
    renderPage();
    expect(screen.getByTestId("ocr-reader").textContent).toBe("Open in Plan Studio");
  });

  it("answers the questions a searcher actually asks", () => {
    renderPage();
    expect(
      screen.getByText(/Can I get a floor plan from a photograph of a drawing\?/i),
    ).toBeTruthy();
    expect(screen.getByText(/Are doors and windows read from the drawing\?/i)).toBeTruthy();
    expect(screen.getByText(/Is my drawing uploaded anywhere\?/i)).toBeTruthy();
  });

  it("says plainly what it does and does not read", () => {
    renderPage();
    expect(
      screen.getByText(/Yes, when the drawing marks them: D, D1, W2, DW/i),
    ).toBeTruthy();
  });

  it("links onward to the studio, the plans and the building types", () => {
    renderPage();
    expect(screen.getByRole("link", { name: /Open Plan Studio/i })).toHaveProperty(
      "href",
      expect.stringContaining("/plan-studio"),
    );
    expect(screen.getByRole("link", { name: /264 published plans/i })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Building types and room schedules/i })).toBeTruthy();
  });
});
