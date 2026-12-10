/**
 * The OCR page as a visitor meets it: the copy a search result shows, the reader
 * it offers, the answers it gives, and the route into the studio.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/components/plans/OcrDrawingReader", () => ({
  default: ({
    useLabel,
    onUse,
  }: {
    useLabel?: string;
    onUse: (doc: unknown) => void;
  }) => (
    <button data-testid="ocr-reader" onClick={() => onUse({ rooms: [] })}>
      {useLabel ?? "Use this plan"}
    </button>
  ),
}));

vi.mock("@/lib/seo", () => ({
  useSeo: () => undefined,
  useBreadcrumbJsonLd: () => undefined,
  useFaqJsonLd: () => undefined,
}));

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

const stageOcrDocument = vi.fn((_doc: unknown) => true);
vi.mock("@/lib/plans/ocr-handoff", () => ({
  stageOcrDocument: (doc: unknown) => stageOcrDocument(doc),
}));

import FloorPlanOcr from "./FloorPlanOcr";
import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import {
  FLOOR_PLAN_OCR_DESCRIPTION,
  FLOOR_PLAN_OCR_FAQS,
  FLOOR_PLAN_OCR_TITLE,
} from "@/content/floor-plan-ocr";

const renderPage = () =>
  render(
    <MemoryRouter>
      <FloorPlanOcr />
    </MemoryRouter>,
  );

describe("FloorPlanOcr", () => {
  it("offers the reader with a clear next step", () => {
    renderPage();
    expect(screen.getByTestId("ocr-reader").textContent).toBe(
      "Open in Plan Studio",
    );
  });

  it("answers the questions a searcher actually asks", () => {
    renderPage();
    expect(
      screen.getByText(
        /Can I get a floor plan from a photograph of a drawing\?/i,
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(/Are doors and windows read from the drawing\?/i),
    ).toBeTruthy();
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
    expect(
      screen.getByRole("link", { name: /Open Plan Studio/i }),
    ).toHaveProperty("href", expect.stringContaining("/plan-studio"));
    expect(
      screen.getByRole("link", {
        name: new RegExp(
          `${BUILDING_TYPE_CATALOGUE.length * 6} published plans`,
        ),
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /Building types and room schedules/i }),
    ).toBeTruthy();
  });

  it("says why the studio did not open instead of opening an empty board", () => {
    stageOcrDocument.mockReturnValueOnce(false);
    renderPage();
    fireEvent.click(screen.getByTestId("ocr-reader"));
    expect(screen.getByRole("alert").textContent).toMatch(
      /would not hold the plan/,
    );
  });

  it("keeps the search snippet within what a result shows", () => {
    expect(FLOOR_PLAN_OCR_TITLE.length).toBeLessThanOrEqual(60);
    expect(FLOOR_PLAN_OCR_DESCRIPTION.length).toBeGreaterThanOrEqual(120);
    expect(FLOOR_PLAN_OCR_DESCRIPTION.length).toBeLessThanOrEqual(160);
  });

  it("serves crawlers the same title, description and questions as the page", () => {
    const prerender = readFileSync(
      resolve(process.cwd(), "scripts/prerender.mjs"),
      "utf8",
    );
    const start = prerender.indexOf('path: "/floor-plan-ocr"');
    const block = prerender.slice(
      start,
      prerender.indexOf('path: "/plan-studio"', start),
    );
    expect(block).toContain(JSON.stringify(FLOOR_PLAN_OCR_TITLE));
    expect(block).toContain(JSON.stringify(FLOOR_PLAN_OCR_DESCRIPTION));
    for (const faq of FLOOR_PLAN_OCR_FAQS) {
      expect(block).toContain(JSON.stringify(faq.question));
      expect(block).toContain(JSON.stringify(faq.answer));
    }
  });
});
