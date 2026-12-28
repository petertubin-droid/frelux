/**
 * Plan Studio, as a person uses it: choosing a bay window and setting how far
 * it stands out, and writing the plan summary only once a plan is drawn.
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

const renderStudio = (url = "/plan-studio") =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

const board = () => document.querySelector("svg[data-zoom]") as SVGSVGElement;

beforeEach(() => window.localStorage.clear());

function roomWithWindow() {
  renderStudio();
  fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Window \d+ × \d+$/ }));
  const windows = board().querySelectorAll('[data-opening-id][data-category="window"]');
  return windows[windows.length - 1].getAttribute("data-opening-id")!;
}

describe("bay and bow windows in Plan Studio", () => {
  it("turns a window into a bay that stands out from the wall, and back", { timeout: 30000 }, () => {
    const id = roomWithWindow();
    const style = screen.getByLabelText(`Style of ${id}`) as HTMLSelectElement;
    const offered = Array.from(style.options).map((option) => option.value);
    expect(offered).toEqual(expect.arrayContaining(["awning", "hopper", "tilt_turn", "pivot", "sash", "clerestory", "bay", "bow"]));
    expect(screen.queryByLabelText(`Projection of ${id}`)).toBeNull();
    fireEvent.change(style, { target: { value: "bay" } });
    const opening = () => board().querySelector(`[data-opening-id="${id}"]`)!;
    expect(opening().querySelector('path[data-mark="frame"]')).not.toBeNull();
    const projection = screen.getByLabelText(`Projection of ${id}`) as HTMLInputElement;
    expect(Number(projection.value)).toBe(600);
    // A bay is widened to a size that leaves a front light between its cheeks.
    expect(Number((screen.getByLabelText(`W mm of ${id}`) as HTMLInputElement).value)).toBeGreaterThanOrEqual(1500);
    fireEvent.change(projection, { target: { value: "900" } });
    fireEvent.blur(projection);
    expect(Number((screen.getByLabelText(`Projection of ${id}`) as HTMLInputElement).value)).toBe(900);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(Number((screen.getByLabelText(`Projection of ${id}`) as HTMLInputElement).value)).toBe(600);
    fireEvent.change(screen.getByLabelText(`Style of ${id}`), { target: { value: "casement" } });
    expect(screen.queryByLabelText(`Projection of ${id}`)).toBeNull();
    expect(opening().querySelector('path[data-mark="frame"]')).toBeNull();
  });
});

describe("a bay's floor counts on the page", () => {
  const floorArea = () => {
    const label = screen
      .getAllByText(/^Floor area$/)
      .find((node) => node.tagName === "DT")!;
    return label.nextElementSibling!.textContent ?? "";
  };

  it("adds the bay's floor to the floor area and drops it when it is flat again", { timeout: 30000 }, () => {
    const id = roomWithWindow();
    const before = floorArea();
    expect(before).not.toMatch(/of bay/);
    fireEvent.change(screen.getByLabelText(`Style of ${id}`), { target: { value: "bay" } });
    expect(floorArea()).toMatch(/incl\. .* of bay/);
    expect(parseFloat(floorArea())).toBeGreaterThan(parseFloat(before));
    fireEvent.change(screen.getByLabelText(`Style of ${id}`), { target: { value: "casement" } });
    expect(floorArea()).toBe(before);
  });
});

describe("the plan summary is the owner's own words", () => {
  it("cannot be written before anything is drawn", { timeout: 30000 }, () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: "Drawing" }));
    expect(screen.queryByRole("textbox", { name: "Plan summary" })).toBeNull();
    expect(screen.getByText(/write the plan summary once the plan is drawn/)).toBeInTheDocument();
  });

  it("opens empty once a room is drawn, keeps what is typed, and undoes", { timeout: 30000 }, () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Drawing" }));
    const summary = screen.getByRole("textbox", { name: "Plan summary" }) as HTMLTextAreaElement;
    expect(summary.value).toBe("");
    fireEvent.change(summary, { target: { value: "Starter home for a young family." } });
    expect((screen.getByRole("textbox", { name: "Plan summary" }) as HTMLTextAreaElement).value).toBe("Starter home for a young family.");
    // The computed figures stay, under their own name.
    expect(screen.getByLabelText("Plan figures")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back to the board" }));
    fireEvent.click(screen.getByRole("button", { name: "Drawing" }));
    expect((screen.getByRole("textbox", { name: "Plan summary" }) as HTMLTextAreaElement).value).toBe("Starter home for a young family.");
  });

  it("does not carry a catalogue plan's generated description into it", { timeout: 30000 }, async () => {
    renderStudio("/plan-studio?type=2br-bungalow&plan=2br-bungalow-economy-a");
    await screen.findAllByRole("button", { name: /Bedroom/i });
    fireEvent.click(screen.getByRole("button", { name: "Drawing" }));
    expect((screen.getByRole("textbox", { name: "Plan summary" }) as HTMLTextAreaElement).value).toBe("");
  });
});
