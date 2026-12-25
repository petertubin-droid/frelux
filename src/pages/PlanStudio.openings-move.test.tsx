/**
 * Plan Studio: frameless glass windows and moving doors and windows (2026-12-25).
 *
 * From the comparison with a freehand planner: doors and windows needed real
 * styles, rooms needed furniture to check a layout, and a plan had to leave the
 * studio as a drawing (PNG and PDF), not only as JSON. Each case drives the
 * controls a person drives and reads back what the page and the board show.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    market: { marketCode: "NG", currencyCode: "NGN" },
    marketCode: "NG",
  }),
  useSeoOfferCurrency: () => "NGN",
  useProjectLocationCurrency: () => ({
    projectCurrencyCode: "NGN",
    projectCurrencySymbol: "₦",
  }),
}));

const exportCalls = vi.hoisted(() => ({
  png: [] as Array<{ scale: number; paper: string; svg: string }>,
  pdf: [] as Array<Array<{ floor: number; paper: string }>>,
  downloads: [] as string[],
}));
vi.mock("@/lib/plans/plan-export", () => ({
  sheetToPngBlob: async (sheet: {
    scale: number;
    paper: string;
    svg: string;
  }) => {
    exportCalls.png.push(sheet);
    return new Blob(["png"], { type: "image/png" });
  },
  sheetsToPdfBlob: async (sheets: Array<{ floor: number; paper: string }>) => {
    exportCalls.pdf.push(sheets);
    return new Blob(["pdf"], { type: "application/pdf" });
  },
  downloadBlob: (_blob: Blob, name: string) => exportCalls.downloads.push(name),
}));

const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

const board = () => document.querySelector("svg[data-zoom]") as SVGSVGElement;

beforeEach(() => {
  window.localStorage.clear();
  exportCalls.png.length = 0;
  exportCalls.pdf.length = 0;
  exportCalls.downloads.length = 0;
});

function roomWithWindow() {
  renderStudio();
  fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Window \d+ × \d+$/ }));
  const windows = board().querySelectorAll(
    '[data-opening-id][data-category="window"]',
  );
  return windows[windows.length - 1].getAttribute("data-opening-id")!;
}
const field = (label: string) =>
  screen.getByLabelText(label) as HTMLInputElement;

describe("frameless glass in the studio", () => {
  it("tall frameless glass fills the wall from floor to ceiling and draws as glass with no frame", () => {
    const id = roomWithWindow();
    const opening = () => board().querySelector(`[data-opening-id="${id}"]`)!;
    expect(
      opening().querySelectorAll('[data-mark="frame"]').length,
    ).toBeGreaterThan(0);
    const style = screen.getByLabelText(`Style of ${id}`) as HTMLSelectElement;
    expect([...style.options].map((o) => o.textContent)).toEqual(
      expect.arrayContaining([
        "Frameless glass",
        "Tall frameless glass (floor to ceiling)",
      ]),
    );
    fireEvent.change(style, { target: { value: "frameless_tall" } });
    expect(Number(field(`Sill mm of ${id}`).value)).toBe(0);
    const height = Number(field(`H mm of ${id}`).value);
    expect(height).toBeGreaterThanOrEqual(2400);
    expect(opening().querySelectorAll('[data-mark="frame"]')).toHaveLength(0);
    expect(opening().querySelectorAll('[data-mark="glass"]')).toHaveLength(2);
    // Back to a casement: the market's window size on its sill again.
    fireEvent.change(style, { target: { value: "casement" } });
    expect(Number(field(`Sill mm of ${id}`).value)).toBe(900);
    expect(Number(field(`H mm of ${id}`).value)).toBeLessThan(height);
    // Undo returns the tall glass in one step.
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(Number(field(`Sill mm of ${id}`).value)).toBe(0);
  });

  it("normal frameless glass keeps the window's size and sill", () => {
    const id = roomWithWindow();
    const before = {
      h: field(`H mm of ${id}`).value,
      s: field(`Sill mm of ${id}`).value,
    };
    fireEvent.change(screen.getByLabelText(`Style of ${id}`), {
      target: { value: "frameless" },
    });
    expect(field(`H mm of ${id}`).value).toBe(before.h);
    expect(field(`Sill mm of ${id}`).value).toBe(before.s);
    const opening = board().querySelector(`[data-opening-id="${id}"]`)!;
    expect(opening.querySelectorAll('[data-mark="glass"]')).toHaveLength(1);
  });
});
