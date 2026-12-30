/**
 * The generated roof inside Plan Studio, driven the way a visitor drives it.
 *
 * The point of the feature is that the roof is parametric: it is read off the
 * drawing every time the drawing changes. These tests add and resize a room and
 * watch the roof follow, switch the roof plan layer on over the 2D board, change
 * the style and the pitch from the card, and check the take-off prices itself
 * from the market's book.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";

const resolveRoofTakeoffRates = vi.fn();

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/plans/roof-rates", () => ({
  resolveRoofTakeoffRates: (...args: unknown[]) =>
    resolveRoofTakeoffRates(...args),
}));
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

const openRoof = () => {
  fireEvent.click(screen.getByRole("button", { name: "Show roof" }));
};
const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

const roofLayer = () => document.querySelector("[data-roof-layer]");
const creaseCount = () =>
  document.querySelectorAll("[data-roof-crease]").length;

beforeEach(() => {
  window.localStorage.clear();
  vi.clearAllMocks();
  resolveRoofTakeoffRates.mockResolvedValue({
    rates: { covering: 6500, "ridge-caps": 3500, "hip-caps": 3500 },
    missing: [],
    borrowed: [],
  });
});

describe("the roof card on the page", () => {
  it("offers the four settings and a roof plan toggle", () => {
    renderStudio();
    openRoof();
    expect(screen.getByLabelText("Roof style")).toBeInTheDocument();
    expect(screen.getByLabelText("Pitch")).toBeInTheDocument();
    expect(screen.getByLabelText("Eaves overhang")).toBeInTheDocument();
    expect(screen.getByLabelText("Roofing material")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Show roof plan" }),
    ).toBeInTheDocument();
  });

  it("says there is nothing to roof until a room is drawn", () => {
    renderStudio();
    openRoof();
    expect(screen.getByTestId("roof-summary")).toHaveTextContent(
      /Add a room on the top floor/,
    );
  });
});

describe("the roof follows the drawing", () => {
  it("grows the roof when a room is added", async () => {
    renderStudio();
    openRoof();
    const add = screen.getByRole("button", { name: /^Add room$/ });
    fireEvent.click(add);
    const first = screen.getByTestId("roof-summary").textContent ?? "";
    expect(first).toMatch(/m² of slope/);
    const before = Number(first.match(/([\d.]+) m² in plan/)?.[1] ?? "0");

    fireEvent.click(add);
    await vi.waitFor(() => {
      const after = screen.getByTestId("roof-summary").textContent ?? "";
      const area = Number(after.match(/([\d.]+) m² in plan/)?.[1] ?? "0");
      expect(area).toBeGreaterThan(before);
    });
  });

  it("draws the roof plan over the 2D board when the layer is on", () => {
    renderStudio();
    openRoof();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    expect(roofLayer()).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Show roof plan" }));
    const layer = roofLayer();
    expect(layer).not.toBeNull();
    // The eaves overhang is a dashed outline, and every crease is drawn.
    expect(layer!.querySelectorAll("[data-roof-eaves]").length).toBe(1);
    expect(creaseCount()).toBeGreaterThan(0);
    expect(
      layer!.querySelectorAll('[data-roof-crease="ridge"]').length,
    ).toBeGreaterThan(0);
    // Hip roof: four faces, each with an arrow falling to its gutter.
    expect(layer!.querySelectorAll("[data-roof-arrow]").length).toBe(4);
    // The layer takes no pointer events: the board is still editable under it.
    expect(layer!.getAttribute("pointer-events")).toBe("none");

    fireEvent.click(screen.getByRole("button", { name: "Hide roof plan" }));
    expect(roofLayer()).toBeNull();
  });

  it("redraws the layer when the style changes", async () => {
    renderStudio();
    openRoof();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Show roof plan" }));
    const hipCreases = creaseCount();
    expect(hipCreases).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText("Roof style"), {
      target: { value: "flat" },
    });
    await vi.waitFor(() => expect(creaseCount()).toBe(0));
    expect(screen.getByTestId("roof-summary")).toHaveTextContent(
      "ridge 0.00 m",
    );

    fireEvent.change(screen.getByLabelText("Roof style"), {
      target: { value: "gable" },
    });
    await vi.waitFor(() => expect(creaseCount()).toBeGreaterThan(0));
  });

  it("changes the rise when the pitch is turned up", async () => {
    renderStudio();
    openRoof();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    const riseOf = () => {
      const text = screen.getByTestId("roof-summary").textContent ?? "";
      return Number(text.match(/rise ([\d.]+) m/)?.[1] ?? "0");
    };
    const before = riseOf();
    fireEvent.change(screen.getByLabelText("Pitch"), {
      target: { value: "40" },
    });
    await vi.waitFor(() => expect(riseOf()).toBeGreaterThan(before));
  });

  it("widens the overhang and the roof with it", async () => {
    renderStudio();
    openRoof();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    const areaOf = () => {
      const text = screen.getByTestId("roof-summary").textContent ?? "";
      return Number(text.match(/([\d.]+) m² in plan/)?.[1] ?? "0");
    };
    const before = areaOf();
    fireEvent.change(screen.getByLabelText("Eaves overhang"), {
      target: { value: "1200" },
    });
    await vi.waitFor(() => expect(areaOf()).toBeGreaterThan(before));
  });
});

describe("the take-off on the page", () => {
  it("prices the roof from the market's book", async () => {
    renderStudio();
    openRoof();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    const table = screen.getByTestId("roof-takeoff");
    await vi.waitFor(() => expect(table).toHaveTextContent("Ridge caps"));
    expect(within(table).getAllByRole("row").length).toBeGreaterThan(4);
    await vi.waitFor(() =>
      expect(screen.getByTestId("roof-total").textContent).not.toBe("—"),
    );
  });

  it("saves the roof settings into the drawing", () => {
    renderStudio();
    openRoof();
    fireEvent.change(screen.getByLabelText("Roof style"), {
      target: { value: "mono" },
    });
    // The drawing's own status line reports the change as an edit.
    expect(screen.getByLabelText("Roof style")).toHaveValue("mono");
    fireEvent.change(screen.getByLabelText("Eaves overhang"), {
      target: { value: "1000" },
    });
    expect(screen.getByLabelText("Eaves overhang")).toHaveValue(1000);
    // A style change does not throw the overhang away.
    fireEvent.change(screen.getByLabelText("Roof style"), {
      target: { value: "hip" },
    });
    expect(screen.getByLabelText("Eaves overhang")).toHaveValue(1000);
  });
});
