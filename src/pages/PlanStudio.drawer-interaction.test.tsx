/**
 * The plan drawer's interaction contract (2026-12-12).
 *
 * Reported from use, not from reading the code: a room could not be kept
 * selected, so its name could not be typed and no door or window could be
 * placed on it, and dragging a dimension stalled. These are behavioural: each
 * one drives the control a person drives and reads back what the page says.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { validatePreset } from "@/lib/plans/preset-document";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
// The plan checks are wrapped, not replaced, so the responsiveness test can
// count how often the page re-checks the plan instead of timing the machine.
vi.mock("@/lib/plans/preset-document", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/plans/preset-document")>();
  return { ...actual, validatePreset: vi.fn(actual.validatePreset) };
});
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

const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

const ROOM = "Room 1";

const addRoom = () =>
  fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));

/** The room as the drawing exposes it: a keyboard reachable button. */
const roomOnDrawing = (name: string) =>
  screen.getByRole("button", { name: `Select ${name}` });

const nameField = () => screen.getByLabelText("Room name") as HTMLInputElement;

describe("choosing a room on the drawing", () => {
  beforeEach(() => window.localStorage.clear());

  it("keeps the room selected after it is clicked", () => {
    renderStudio();
    addRoom();

    // Deselect by clicking the empty board, the way a draughtsman does.
    fireEvent.click(screen.getByRole("button", { name: `Select ${ROOM}` }));
    fireEvent.click(
      screen.getByRole("group", { name: /Draft of .*, \d+ rooms/ }),
    );
    expect(screen.queryByLabelText("Room name")).toBeNull();

    // Now choose it from the drawing. Before the fix the click bubbled to the
    // board and cleared the selection in the same gesture, so the drawer never
    // stayed open on a room a person had just picked.
    fireEvent.click(roomOnDrawing(ROOM));
    expect(nameField().value).toBe(ROOM);
  });

  it("offers every room in the drawer, so a small screen can reach them", () => {
    renderStudio();
    addRoom();
    addRoom();
    const list = screen.getByRole("list", { name: "Rooms in this plan" });
    const buttons = within(list).getAllByRole("button");
    expect(buttons.length).toBe(2);
    fireEvent.click(buttons[0]);
    expect(nameField()).toBeDefined();
  });
});

describe("writing a room name", () => {
  beforeEach(() => window.localStorage.clear());

  it("writes the name onto the drawing and into the room list", () => {
    renderStudio();
    addRoom();
    fireEvent.change(nameField(), { target: { value: "Master bedroom" } });

    // The drawing names the room, and it can still be reached by that name.
    expect(roomOnDrawing("Master bedroom")).toBeDefined();
    const list = screen.getByRole("list", { name: "Rooms in this plan" });
    expect(within(list).getByText("Master bedroom")).toBeDefined();
  });

  it("undoes a typed name in one step, not one letter at a time", () => {
    renderStudio();
    addRoom();
    // Twelve keystrokes, each one a commit.
    for (const length of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      fireEvent.change(nameField(), {
        target: { value: "Guest suite".slice(0, length) },
      });
    }
    expect(nameField().value).toBe("Guest suite");

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(nameField().value).toBe(ROOM);
  });
});

describe("undo across a run of typing", () => {
  beforeEach(() => window.localStorage.clear());

  it("gives the typing after an undo its own step", () => {
    renderStudio();
    addRoom();

    fireEvent.change(nameField(), { target: { value: "Master" } });
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(nameField().value).toBe(ROOM);

    // Typing again immediately must not join the entry that was just undone:
    // one more undo returns to the name, not past the room itself.
    fireEvent.change(nameField(), { target: { value: "Guest" } });
    expect(nameField().value).toBe("Guest");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(nameField().value).toBe(ROOM);
    expect(roomOnDrawing(ROOM)).toBeDefined();
  });
});

describe("placing doors and windows", () => {
  beforeEach(() => window.localStorage.clear());

  it("puts a window on the wall of a room chosen by clicking it", () => {
    renderStudio();
    addRoom();
    fireEvent.click(roomOnDrawing(ROOM));

    const openingsLine = () =>
      screen.queryByText(/placed openings:/)?.textContent ?? "";

    fireEvent.click(screen.getByRole("button", { name: /Window 1200 × 1200/ }));

    // The room's own opening list now says what was placed on it. The first
    // placement carries the room's counted door and window onto its walls, so
    // the list holds the counted pair plus the window just placed.
    expect(openingsLine()).toMatch(/3 placed openings/);
    expect(openingsLine()).toMatch(/2\s+windows/);
    expect(openingsLine()).toMatch(/1\s+doors/);
    // And the drawing carries the mark, named with its room and wall.
    expect(
      screen.getByRole("button", {
        name: new RegExp(`Window.* on the south wall of ${ROOM}`, "i"),
      }),
    ).toBeDefined();
  });

  it("places a door from the type and wall pickers", () => {
    renderStudio();
    addRoom();
    fireEvent.click(roomOnDrawing(ROOM));
    fireEvent.change(screen.getByLabelText("New opening type"), {
      target: { value: "entrance_door" },
    });
    fireEvent.change(screen.getByLabelText("New opening wall"), {
      target: { value: "east" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Place opening" }));
    expect(
      screen.getByRole("button", {
        name: new RegExp(`on the east wall of ${ROOM}`, "i"),
      }),
    ).toBeDefined();
  });

  it("takes a door off the wall again", () => {
    renderStudio();
    addRoom();
    fireEvent.click(roomOnDrawing(ROOM));
    fireEvent.click(
      screen.getByRole("button", { name: /Internal door 750 × 2100/ }),
    );
    const onSouthWall = () =>
      screen.queryAllByRole("button", {
        name: new RegExp(`on the south wall of ${ROOM}`, "i"),
      });
    // The placed door joins the counted pair the room already had.
    const before = onSouthWall().length;
    expect(before).toBeGreaterThan(0);

    // Remove the first opening listed on that wall; every placed opening has
    // its own remove control.
    fireEvent.click(
      screen.getAllByRole("button", {
        name: new RegExp(`Remove.* on the south wall`, "i"),
      })[0],
    );
    expect(onSouthWall().length).toBe(before - 1);
  });
});

describe("resizing a room", () => {
  beforeEach(() => window.localStorage.clear());

  it("moves the drawn size on the keystroke, and the cost follows", () => {
    renderStudio();
    addRoom();
    const width = screen.getByLabelText(/^Width \(/) as HTMLInputElement;
    fireEvent.change(width, { target: { value: "6" } });

    // The room's own readout is immediate: it is the drawing, not an engine.
    expect(screen.getByLabelText("Drawn size").textContent).toMatch(/^6/);
    // The priced panel still reports a figure, from the deferred pass.
    const cost = screen.getByTestId("studio-cost-total").textContent ?? "";
    expect(Number(cost.replace(/[^\d]/g, ""))).toBeGreaterThan(0);
  });

  it("stays responsive across a ten room plan", () => {
    renderStudio();
    for (let index = 0; index < 10; index += 1) addRoom();
    fireEvent.click(roomOnDrawing(ROOM));
    const width = screen.getByLabelText(/^Width \(/) as HTMLInputElement;

    // Counted, not timed. This test used a 1.5 s wall-clock budget, which a
    // busy CI runner missed now and then; each miss failed the unit job and so
    // skipped the E2E smoke tests that depend on it. What the budget guarded
    // against is the plan being re-checked more than once per keystroke, and
    // that is a number, the same on any machine.
    const checks = vi.mocked(validatePreset);
    checks.mockClear();
    const steps = 20;
    for (let step = 1; step <= steps; step += 1) {
      fireEvent.change(width, { target: { value: String(3 + step * 0.1) } });
    }
    expect(checks.mock.calls.length).toBeGreaterThan(0);
    expect(checks.mock.calls.length).toBeLessThanOrEqual(steps);
    // The typed size still lands.
    expect(width.value).toBe("5");
  });
});

/**
 * One sitting, start to finish: a person opens the studio with nothing drawn,
 * names a room, sizes it, hangs a door and a window on it, saves, and the next
 * visit reads back exactly that. This is the whole report in one run rather
 * than five separate assertions.
 */
describe("drawing a room in one sitting", () => {
  beforeEach(() => window.localStorage.clear());

  it("names, sizes, opens and saves a room that survives a reload", () => {
    const first = renderStudio();
    addRoom();

    fireEvent.change(nameField(), { target: { value: "Master bedroom" } });
    fireEvent.change(screen.getByLabelText(/^Width \(/), {
      target: { value: "4.5" },
    });
    fireEvent.change(screen.getByLabelText(/^Depth \(/), {
      target: { value: "3.6" },
    });

    // The name is on the drawing and the size is the one typed.
    expect(roomOnDrawing("Master bedroom")).toBeDefined();
    expect(screen.getByLabelText("Drawn size").textContent).toMatch(/^4\.5/);

    // A door and a window, both chosen by clicking, both on the room.
    fireEvent.click(
      screen.getByRole("button", { name: /Internal door 750 × 2100/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Window 1200 × 1200/ }));
    expect(
      screen.getByText(/placed openings: \d+ windows, \d+ doors/),
    ).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: /^Save$/ }));

    // The next visit reads the saved document, not a picture of it.
    const stored = JSON.parse(
      window.localStorage.getItem("frelux.preset-studio.v1") ?? "[]",
    ) as {
      document: {
        rooms: {
          name: string;
          w: number;
          h: number;
          openings?: { category: string }[];
        }[];
      };
    }[];
    expect(stored.length).toBeGreaterThan(0);
    const room = stored[0].document.rooms[0];
    expect(room.name).toBe("Master bedroom");
    expect(room.w).toBeCloseTo(4.5, 2);
    expect(room.h).toBeCloseTo(3.6, 2);
    const categories = (room.openings ?? []).map((entry) => entry.category);
    expect(categories).toContain("internal_door");
    expect(categories).toContain("window");

    first.unmount();
    renderStudio();
    // The saved plan is listed by its plan name; opening it brings the room
    // back with the name and size it was given.
    fireEvent.click(
      screen.getAllByRole("button", { name: /Untitled plan/ })[0],
    );
    const list = screen.getByRole("list", { name: "Rooms in this plan" });
    expect(within(list).getByText("Master bedroom")).toBeDefined();
    fireEvent.click(
      within(list).getByRole("button", { name: /Master bedroom/ }),
    );
    expect(screen.getByLabelText("Drawn size").textContent).toMatch(/^4\.5/);
  });
});

/**
 * The drawer on a duplex, and in a market that thinks in feet. Both are the
 * same complaint from a different user: the panel has to describe the drawing
 * in front of them, not some other floor or some other unit.
 */
describe("a plan with more than one floor", () => {
  beforeEach(() => window.localStorage.clear());

  it("lists only the floor being drawn, and adds onto that floor", () => {
    renderStudio();
    addRoom();

    // Adding a floor copies the floor below it, so floor 2 opens with the same
    // room. What matters is that the drawer describes the floor on the board.
    fireEvent.click(screen.getByRole("button", { name: "Add floor" }));
    const upstairs = screen.getByRole("list", { name: "Rooms on floor 2" });
    expect(within(upstairs).getAllByRole("button").length).toBe(1);

    // A room added while drawing floor 2 lands on floor 2.
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    expect(within(upstairs).getByText("Room 3")).toBeDefined();

    // Floor 1 does not list the room added upstairs.
    fireEvent.click(screen.getByRole("tab", { name: /^Floor 1/ }));
    const downstairs = screen.getByRole("list", {
      name: "Rooms on floor 1",
    });
    expect(within(downstairs).getAllByRole("button").length).toBe(1);
    expect(within(downstairs).queryByText("Room 3")).toBeNull();
  });
});

describe("a market that measures in feet", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem("frelux_unit_system", "imperial");
  });

  it("types a room size in feet and keeps it in feet", () => {
    renderStudio();
    addRoom();
    const width = screen.getByLabelText(/^Width \(/) as HTMLInputElement;
    expect(width.value).toBe("11.81");

    fireEvent.change(width, { target: { value: "12" } });
    // 12 ft stored as 12 ft on the inch grid, not as 11.98.
    expect((screen.getByLabelText(/^Width \(/) as HTMLInputElement).value).toBe(
      "12",
    );
    expect(screen.getByLabelText("Drawn size").textContent).toMatch(/ft/);
  });
});
