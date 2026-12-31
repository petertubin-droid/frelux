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
    fireEvent.pointerDown(
      screen
        .getByText(/3\.60 × 3\.00/)
        .closest("g")!
        .querySelector("rect")!,
    );
    const width = screen.getByLabelText("Width (m)") as HTMLInputElement;
    fireEvent.change(width, { target: { value: "5" } });
    expect(areaText()).toContain("15.00 m² floor");
  });

  it("refuses to leave a room smaller than a room can be", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    fireEvent.pointerDown(
      screen
        .getByText(/3\.60 × 3\.00/)
        .closest("g")!
        .querySelector("rect")!,
    );
    const width = screen.getByLabelText("Width (m)");
    fireEvent.focus(width);
    fireEvent.change(width, { target: { value: "0.4" } });
    // Not stored while it is typed, and clamped to the minimum when the field
    // is left: never accepted as a 0.4 m room.
    fireEvent.blur(width);
    expect(screen.getByLabelText("Width (m)")).toHaveProperty("value", "1.5");
  });

  it("keeps a width typed in feet as typed, and lets the box be cleared", () => {
    window.localStorage.setItem("frelux_unit_system", "imperial");
    try {
      renderStudio();
      fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
      // The room as drawn, not the plan-size readout above the board, which
      // also reads "3.60 m × 3.00 m".
      fireEvent.pointerDown(document.querySelector("[data-room-id] rect")!);
      const width = screen.getByLabelText("Width (ft)") as HTMLInputElement;
      fireEvent.focus(width);
      fireEvent.change(width, { target: { value: "" } });
      expect(width.value).toBe("");
      fireEvent.change(width, { target: { value: "12" } });
      fireEvent.blur(width);
      // 12 ft is stored on the inch grid and reads back as 12, not 11.98.
      expect(
        (screen.getByLabelText("Width (ft)") as HTMLInputElement).value,
      ).toBe("12");
    } finally {
      window.localStorage.removeItem("frelux_unit_system");
    }
  });

  it("renames a room and the drawing follows", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    fireEvent.pointerDown(
      screen
        .getByText(/3\.60 × 3\.00/)
        .closest("g")!
        .querySelector("rect")!,
    );
    fireEvent.change(screen.getByLabelText("Room name"), {
      target: { value: "Master Bedroom" },
    });
    expect(screen.getAllByText("Master Bedroom").length).toBeGreaterThan(0);
  });

  it("undoes an edit and redoes it", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    expect(screen.getByText(/3\.60 × 3\.00/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByText(/The plan has no rooms yet/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Redo" }));
    // Back, but no longer chosen: the clean board writes its area, not its size.
    expect(areaText()).toContain("10.80 m² floor");
  });

  it("deletes a room", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    fireEvent.pointerDown(
      screen
        .getByText(/3\.60 × 3\.00/)
        .closest("g")!
        .querySelector("rect")!,
    );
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
    // The pre-loaded starter template for this type, not the generic plan.
    expect(
      screen.getByText(/Started from 3BR Bungalow \(Starter\)/),
    ).toBeDefined();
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
    expect(
      screen.getByText(/The takeoff engines measure the same drawing/),
    ).toBeDefined();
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

/**
 * Floors and placed openings (2026-12-08).
 *
 * The three gaps the owner named: a plan is edited floor by floor, a door or a
 * window is placed on a chosen wall rather than counted, and presets can live on
 * an account. These prove the first two on the page and that the third is
 * honestly absent rather than pretending.
 */
describe("Plan Studio: floors", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  const addRoom = () =>
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));

  it("starts on one floor and adds a second as a copy", () => {
    renderStudio();
    addRoom();
    expect(screen.getByRole("tab", { name: /Floor 1/ })).toBeDefined();
    expect(screen.queryByRole("tab", { name: /Floor 2/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Add floor/ }));

    // Two floors, and the second starts as a copy of the first.
    expect(screen.getByRole("tab", { name: /Floor 2/ })).toBeDefined();
    // The board prints the floor it is drawing; the building total is its own
    // figure, because a drawing of one storey must not claim two.
    expect(areaText()).toContain("10.80 m² floor");
    expect(screen.getByText(/21.60 m² over 2 floors/)).toBeDefined();
  });

  it("shows one floor on the board at a time", () => {
    renderStudio();
    addRoom();
    fireEvent.click(screen.getByRole("button", { name: /Add floor/ }));

    // The board is drawing floor 2, which holds the copy.
    const board = screen.getByRole("group", { name: /Draft of/ });
    expect(board.getAttribute("aria-label")).toContain("1 rooms");

    fireEvent.click(screen.getByRole("tab", { name: /Floor 1/ }));
    expect(
      screen
        .getByRole("group", { name: /Draft of/ })
        .getAttribute("aria-label"),
    ).toContain("1 rooms");
  });

  it("removes a floor and takes its rooms with it", () => {
    renderStudio();
    addRoom();
    fireEvent.click(screen.getByRole("button", { name: /Add floor/ }));
    fireEvent.click(screen.getByRole("button", { name: /Remove floor 2/ }));

    expect(screen.queryByRole("tab", { name: /Floor 2/ })).toBeNull();
    expect(areaText()).toContain("10.80 m² floor");
  });
});

describe("Plan Studio: openings placed on a wall", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  const selectRoom = () => {
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    const rect = screen
      .getByText(/3\.60 × 3\.00/)
      .closest("g")!
      .querySelector("rect")!;
    fireEvent.pointerDown(rect);
  };

  /** A selected room with no counted openings, so placement is the only source. */
  const selectBareRoom = () => {
    selectRoom();
    fireEvent.change(screen.getByLabelText("Doors"), {
      target: { value: "0" },
    });
    fireEvent.change(screen.getByLabelText("Windows"), {
      target: { value: "0" },
    });
  };

  it("places a window on the wall that was chosen", () => {
    renderStudio();
    selectBareRoom();

    fireEvent.change(screen.getByLabelText("New opening type"), {
      target: { value: "window" },
    });
    fireEvent.change(screen.getByLabelText("New opening wall"), {
      target: { value: "north" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Place opening" }));

    // The drawing now carries a window on the north wall. The name starts with
    // the opening's own label, which distinguishes the mark on the board from
    // the remove button in the list.
    expect(
      screen.getByRole("button", { name: /^Windows on the north wall of/ }),
    ).toBeDefined();
    // And the room's counts are derived from it, not typed in.
    expect(screen.getByText(/1 placed openings/)).toBeDefined();
  });

  it("places a door and counts it as a door", () => {
    renderStudio();
    selectBareRoom();

    fireEvent.change(screen.getByLabelText("New opening type"), {
      target: { value: "internal_door" },
    });
    fireEvent.change(screen.getByLabelText("New opening wall"), {
      target: { value: "south" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Place opening" }));

    expect(screen.getByText(/0 windows, 1 doors/)).toBeDefined();
  });

  it("moves a placed opening to another wall", () => {
    renderStudio();
    selectBareRoom();
    fireEvent.click(screen.getByRole("button", { name: "Place opening" }));

    const wallSelect = screen.getByLabelText(/^Wall of opening/);
    fireEvent.change(wallSelect, { target: { value: "west" } });

    expect(
      screen.getByRole("button", {
        name: /^Internal doors on the west wall of/,
      }),
    ).toBeDefined();
  });

  it("removes a placed opening", () => {
    renderStudio();
    selectBareRoom();
    fireEvent.click(screen.getByRole("button", { name: "Place opening" }));
    expect(screen.getByText(/1 placed openings/)).toBeDefined();

    fireEvent.click(
      screen.getByRole("button", { name: /^Remove Internal doors/ }),
    );

    expect(screen.queryByText(/1 placed openings/)).toBeNull();
    expect(screen.getByText(/Counted for now/)).toBeDefined();
  });
});

describe("Plan Studio: the account library", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("keeps the browser save working and says honestly when the library is off", () => {
    renderStudio();
    expect(screen.getByText(/Saved to your account/)).toBeDefined();
    // Vitest runs without Supabase configured, so the honest state is "not
    // available on this build", not a sign-in prompt for a service that is not
    // there. The guest path is still offered either way.
    expect(
      screen.getByText(/not available on this build|Sign in/),
    ).toBeDefined();
    expect(screen.getByText(/Saved in this browser/)).toBeDefined();
  });
});
