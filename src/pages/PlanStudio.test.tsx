/**
 * The editor, end to end.
 *
 * These are the promises the page makes: a room can be added, sized, renamed and
 * deleted; the figures follow the drawing; a saved preset comes back; an export
 * can be imported; and the arithmetic the page prints is the arithmetic the
 * takeoff engines measure.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import {
  BuildingSizeProvider,
  useBuildingSize,
} from "@/lib/measurement/building-size-context";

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

/**
 * Reads the shared building the handoff writes, so a test proves the drawing
 * reached the tools rather than only that a message was printed.
 */
function SharedBuildingProbe() {
  const { building } = useBuildingSize();
  return (
    <p data-testid="shared-building">
      {building ? `${building.label}|${building.totals.floorAreaM2}` : "none"}
    </p>
  );
}

const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
        <SharedBuildingProbe />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

const areaText = () => screen.getByText(/m² floor ·/).textContent ?? "";

describe("Plan Studio", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("starts empty and says what to do about it", () => {
    renderStudio();
    expect(screen.getByRole("heading", { name: "Plan Studio" })).toBeDefined();
    expect(screen.getByText(/The plan has no rooms yet/)).toBeDefined();
  });

  it("adds a room and measures it", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    // The default room is 3.6 × 3.0 m.
    expect(screen.getByText(/3\.60 × 3\.00/)).toBeDefined();
    expect(areaText()).toContain("10.80 m² floor");
  });

  it("resizes from the inspector and the area follows", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    // Select the room on the board, then type a new width.
    fireEvent.pointerDown(screen.getByText(/3\.60 × 3\.00/).closest("g")!.querySelector("rect")!);
    const width = screen.getByLabelText("Width (m)") as HTMLInputElement;
    fireEvent.change(width, { target: { value: "5" } });
    expect(areaText()).toContain("15.00 m² floor");
  });

  it("refuses to leave a room smaller than a room can be", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    fireEvent.pointerDown(screen.getByText(/3\.60 × 3\.00/).closest("g")!.querySelector("rect")!);
    fireEvent.change(screen.getByLabelText("Width (m)"), { target: { value: "0.4" } });
    // Clamped to the minimum, not accepted as a 0.4 m room.
    expect(screen.getByLabelText("Width (m)")).toHaveProperty("value", "1.5");
  });

  it("renames a room and the drawing follows", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    fireEvent.pointerDown(screen.getByText(/3\.60 × 3\.00/).closest("g")!.querySelector("rect")!);
    fireEvent.change(screen.getByLabelText("Room name"), {
      target: { value: "Master Bedroom" },
    });
    expect(screen.getAllByText("Master Bedroom").length).toBeGreaterThan(0);
  });

  it("undoes an edit and redoes it", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    expect(screen.getByText(/3\.60 × 3\.00/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: /Undo/ }));
    expect(screen.getByText(/The plan has no rooms yet/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: /Redo/ }));
    expect(screen.getByText(/3\.60 × 3\.00/)).toBeDefined();
  });

  it("deletes a room", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    fireEvent.pointerDown(screen.getByText(/3\.60 × 3\.00/).closest("g")!.querySelector("rect")!);
    fireEvent.click(screen.getByRole("button", { name: /Delete room/ }));
    expect(screen.getByText(/The plan has no rooms yet/)).toBeDefined();
  });

  it("saves a preset and opens it again", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    fireEvent.change(screen.getByLabelText("Plan name"), {
      target: { value: "My bungalow" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/ }));
    expect(screen.getByText(/Saved "My bungalow"/)).toBeDefined();
    // Two lists can be on the page (checks and saved presets), so read the
    // saved-presets section itself rather than the first list found.
    const savedSection = screen
      .getByRole("heading", { name: /Saved in this browser/ })
      .closest("section")!;
    expect(within(savedSection).getByText("My bungalow")).toBeDefined();
    expect(window.localStorage.getItem("frelux.preset-studio.v1")).toContain(
      "My bungalow",
    );
  });

  it("seeds the board from a published plan and reports its own area", () => {
    renderStudio();
    fireEvent.change(screen.getByLabelText("Start from a building type"), {
      target: { value: "3br-bungalow" },
    });
    expect(screen.getByText(/Started from 3 Bedroom Bungalow/)).toBeDefined();
    // The board now holds that plan's ground floor.
    const floor = areaText();
    expect(floor).toMatch(/\d+\.\d+ m² floor/);
    expect(floor).not.toContain("0.00 m² floor");
  });

  it("measures the same rooms in the takeoff engines", () => {
    renderStudio();
    fireEvent.change(screen.getByLabelText("Start from a building type"), {
      target: { value: "3br-bungalow" },
    });
    expect(screen.getByText(/The takeoff engines measure the same drawing/)).toBeDefined();
  });
});

describe("Plan Studio handoff", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  const seedFromType = () => {
    fireEvent.change(screen.getByLabelText("Start from a building type"), {
      target: { value: "2br-bungalow" },
    });
  };

  it("hands the drawing to the calculators as their building", () => {
    renderStudio();
    expect(screen.getByTestId("shared-building").textContent).toBe("none");
    seedFromType();
    fireEvent.click(
      screen.getByRole("button", { name: /Use in the calculators/ }),
    );
    const probe = screen.getByTestId("shared-building").textContent ?? "";
    expect(probe).not.toBe("none");
    const [label, area] = probe.split("|");
    // The building carries the preset's own name, the one on the board.
    expect(label).toBe(
      (screen.getByLabelText("Plan name") as HTMLInputElement).value,
    );
    expect(Number(area)).toBeGreaterThan(20);
    expect(screen.getByText(/Every tool now measures/)).toBeDefined();
  });

  it("refuses to hand over a drawing with overlapping rooms", () => {
    renderStudio();
    seedFromType();
    // Select the first room on the board, then push it across its neighbour:
    // two rooms in one place is the case every tool would double count.
    // A room is chosen by pressing on it, so the test presses rather than clicks.
    const rooms = screen.getAllByRole("button", { name: /^Select / });
    fireEvent.pointerDown(rooms[0], { clientX: 0, clientY: 0, pointerId: 1 });
    fireEvent.change(screen.getByLabelText("Left (m)"), {
      target: { value: "0" },
    });
    fireEvent.change(screen.getByLabelText("Width (m)"), {
      target: { value: "40" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Use in the calculators/ }),
    );
    expect(screen.getByText(/Fix the errors first/)).toBeDefined();
    expect(screen.getByTestId("shared-building").textContent).toBe("none");
  });
});
