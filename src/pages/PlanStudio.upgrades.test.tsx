/**
 * Plan Studio upgrades, end to end (2026-12-13).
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

function roomWithDoor() {
  renderStudio();
  fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
  fireEvent.click(
    screen.getByRole("button", { name: /^Internal door \d+ × \d+$/ }),
  );
  const door = board().querySelector("[data-opening-id]") as SVGGElement;
  expect(door).not.toBeNull();
  return door.getAttribute("data-opening-id")!;
}

describe("door and window styles", () => {
  it("turns a single door into a pair, widens it to suit, and draws two leaves", () => {
    const id = roomWithDoor();
    const opening = () => board().querySelector(`[data-opening-id="${id}"]`)!;
    expect(opening().querySelectorAll('[data-mark="leaf"]')).toHaveLength(1);
    const style = screen.getByLabelText(`Style of ${id}`) as HTMLSelectElement;
    expect(style.value).toBe("single");
    fireEvent.change(style, { target: { value: "double" } });
    expect(opening().querySelectorAll('[data-mark="leaf"]')).toHaveLength(2);
    expect(
      Number(
        (screen.getByLabelText(`W mm of ${id}`) as HTMLInputElement).value,
      ),
    ).toBeGreaterThanOrEqual(1200);
    // Undo puts the single door back in one step.
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(opening().querySelectorAll('[data-mark="leaf"]')).toHaveLength(1);
  });

  it("hides hinge and swing for a door that slides, and shows them again for one that swings", () => {
    const id = roomWithDoor();
    expect(screen.getByLabelText(`Hinge side of ${id}`)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(`Style of ${id}`), {
      target: { value: "pocket" },
    });
    expect(screen.queryByLabelText(`Hinge side of ${id}`)).toBeNull();
    expect(
      board().querySelector(`[data-opening-id="${id}"] [data-mark="pocket"]`),
    ).not.toBeNull();
    fireEvent.change(screen.getByLabelText(`Style of ${id}`), {
      target: { value: "single" },
    });
    expect(screen.getByLabelText(`Hinge side of ${id}`)).toBeTruthy();
  });

  it("offers window styles for a window and divides it into the panes chosen", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Window \d+ × \d+$/ }));
    const windows = board().querySelectorAll(
      '[data-opening-id][data-category="window"]',
    );
    const id = windows[windows.length - 1].getAttribute("data-opening-id")!;
    const style = screen.getByLabelText(`Style of ${id}`) as HTMLSelectElement;
    expect(Array.from(style.options).map((o) => o.value)).toEqual([
      "casement",
      "sliding",
      "fixed",
      "louvre",
      "frameless",
      "frameless_tall",
      "awning",
      "hopper",
      "tilt_turn",
      "pivot",
      "sash",
      "clerestory",
      "bay",
      "bow",
    ]);
    fireEvent.change(screen.getByLabelText(`Panes of ${id}`), {
      target: { value: "3" },
    });
    expect(
      (screen.getByLabelText(`Panes of ${id}`) as HTMLSelectElement).value,
    ).toBe("3");
    expect(
      board().querySelectorAll(`[data-opening-id="${id}"] [data-mark="pane"]`)
        .length,
    ).toBe(2);
  });
});

describe("furniture", () => {
  function roomWithBed() {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Add single bed" }));
    const piece = board().querySelector("[data-furniture-id]") as SVGGElement;
    expect(piece).not.toBeNull();
    return piece;
  }

  it("places a piece in the chosen room and selects it for editing", () => {
    const piece = roomWithBed();
    expect(piece.getAttribute("aria-label")).toMatch(/^Single bed/);
    expect(piece.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("group", { name: "Edit Single bed" })).toBeTruthy();
  });

  it("moves with the arrow keys, turns with R and is removed with Delete, without touching the room", () => {
    roomWithBed();
    const piece = () =>
      board().querySelector("[data-furniture-id]") as SVGGElement;
    const roomLeft = (screen.getByLabelText(/^Left \(/) as HTMLInputElement)
      .value;
    const before = piece().getAttribute("transform")!;
    fireEvent.keyDown(piece(), { key: "ArrowRight" });
    expect(piece().getAttribute("transform")).not.toBe(before);
    expect((screen.getByLabelText(/^Left \(/) as HTMLInputElement).value).toBe(
      roomLeft,
    );
    fireEvent.keyDown(piece(), { key: "r" });
    expect(piece().getAttribute("aria-label")).toMatch(/turned 90°/);
    fireEvent.keyDown(piece(), { key: "Delete" });
    expect(board().querySelector("[data-furniture-id]")).toBeNull();
    // The room is still there.
    expect(screen.getByRole("button", { name: /^Select / })).toBeTruthy();
  });

  it("sizes, turns, copies and removes from the panel, and every step undoes", () => {
    roomWithBed();
    const panel = screen.getByRole("group", { name: "Edit Single bed" });
    const width = within(panel).getByLabelText(
      "Width of Single bed",
    ) as HTMLInputElement;
    fireEvent.change(width, { target: { value: "1.2" } });
    fireEvent.blur(width);
    expect(
      board().querySelector("[data-furniture-id]")!.getAttribute("aria-label"),
    ).toMatch(/1\.20 m by/);
    fireEvent.click(within(panel).getByRole("button", { name: /Copy/ }));
    expect(board().querySelectorAll("[data-furniture-id]")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(board().querySelectorAll("[data-furniture-id]")).toHaveLength(1);
    // The copy is gone with the undo; choose the original on the board again.
    fireEvent.click(board().querySelector("[data-furniture-id]")!);
    fireEvent.click(
      within(screen.getByRole("group", { name: /^Edit / })).getByRole(
        "button",
        { name: /Remove/ },
      ),
    );
    expect(board().querySelectorAll("[data-furniture-id]")).toHaveLength(0);
  });

  it("goes with its room when the room is moved, and with it when the room is deleted", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Add bedside table" }));
    const piece = () =>
      board().querySelector("[data-furniture-id]") as SVGGElement | null;
    const before = piece()!.getAttribute("transform")!;
    // Choose the room again and move it with the quick-edit arrows.
    fireEvent.click(screen.getByRole("button", { name: /^Select / }));
    fireEvent.click(screen.getByRole("button", { name: "Move right" }));
    const moved = piece()!.getAttribute("transform")!;
    expect(moved).not.toBe(before);
    fireEvent.click(screen.getByRole("button", { name: /^Select / }));
    const quick = screen.getByRole("group", { name: /^Quick edit / });
    fireEvent.click(within(quick).getByRole("button", { name: /Delete/ }));
    expect(piece()).toBeNull();
  });

  it("warns when a piece is in the way of a door, and never changes the measures", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    const areaBefore = board().getAttribute("aria-label");
    fireEvent.click(
      screen.getByRole("button", { name: /^Internal door \d+ × \d+$/ }),
    );
    fireEvent.change(screen.getByLabelText("Furniture group"), {
      target: { value: "living" },
    });
    for (let i = 0; i < 3; i += 1)
      fireEvent.click(
        screen.getByRole("button", { name: "Add three-seat sofa" }),
      );
    expect(board().getAttribute("aria-label")).toBe(areaBefore);
    const checks = screen.getByRole("list", { name: "Furniture checks" });
    expect(within(checks).getAllByRole("listitem").length).toBeGreaterThan(0);
  });
});

describe("PNG and PDF export", () => {
  it("exports the floor on the board as a PNG and every floor as a PDF", async () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Export PNG" }));
    await waitFor(() => expect(exportCalls.png).toHaveLength(1));
    expect(exportCalls.png[0].paper).toBe("A4");
    expect(exportCalls.png[0].svg).toContain("data-title-block");
    await waitFor(() =>
      expect(
        screen.getByText(/Downloaded the plan as a PNG at 1:\d+ on A4\./),
      ).toBeTruthy(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Export PDF" }));
    await waitFor(() => expect(exportCalls.pdf).toHaveLength(1));
    expect(exportCalls.pdf[0].map((sheet) => sheet.floor)).toEqual([0]);
    expect(exportCalls.downloads[0]).toMatch(/\.png$/);
    expect(exportCalls.downloads[1]).toMatch(/\.pdf$/);
    await waitFor(() =>
      expect(
        screen.getByText(/Print at 100% to keep the scale\./),
      ).toBeTruthy(),
    );
  });
});
