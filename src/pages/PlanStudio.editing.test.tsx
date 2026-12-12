/**
 * Plan Studio editing, end to end (2026-12-12).
 *
 * Reported from use: moving and sizing rooms was fiddly, heights had to be set
 * room by room, and undo could not be found while editing. Each case drives the
 * controls a person drives (buttons, keys, the board) and reads back what the
 * page shows, from a blank board to a plan that undoes and redoes cleanly.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createEvent,
  fireEvent,
  render,
  screen,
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

const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

const addRoom = () =>
  fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
const roomOnDrawing = (name: string) =>
  screen.getByRole("button", { name: `Select ${name}` });
const field = (label: RegExp | string) =>
  screen.getByLabelText(label) as HTMLInputElement;
const left = () => Number(field(/^Left \(/).value);
const top = () => Number(field(/^Top \(/).value);
const width = () => Number(field(/^Width \(/).value);
const depth = () => Number(field(/^Depth \(/).value);
const toolbarUndo = () => screen.getByRole("button", { name: "Undo" });
const toolbarRedo = () => screen.getByRole("button", { name: "Redo" });
const roomList = () => {
  const list = screen.queryByRole("list", { name: "Rooms in this plan" });
  return list
    ? within(list)
        .queryAllByRole("button")
        .map((button) => button.textContent)
    : [];
};

/** A key with modifiers, set on the event so the test DOM cannot drop them. */
function press(
  target: Element | Window,
  key: string,
  mods: { ctrl?: boolean; shift?: boolean; alt?: boolean; meta?: boolean } = {},
) {
  const event = createEvent.keyDown(target as Element, { key });
  Object.defineProperty(event, "ctrlKey", { value: Boolean(mods.ctrl) });
  Object.defineProperty(event, "shiftKey", { value: Boolean(mods.shift) });
  Object.defineProperty(event, "altKey", { value: Boolean(mods.alt) });
  Object.defineProperty(event, "metaKey", { value: Boolean(mods.meta) });
  fireEvent(target as Element, event);
}

/** The board's own box, as a browser would lay it out. */
function sizeBoard() {
  const svg = document.querySelector("svg[data-zoom]") as SVGSVGElement;
  svg.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      width: 600,
      height: 600,
      right: 600,
      bottom: 600,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect;
  return svg;
}

beforeEach(() => window.localStorage.clear());

describe("undo is where the editing is", () => {
  it("has undo and redo on the board itself, saying what they take back", () => {
    renderStudio();
    const history = screen.getByRole("group", { name: "History" });
    expect(
      within(history).getByRole("button", { name: "Nothing to undo" }),
    ).toHaveProperty("disabled", true);
    addRoom();
    const undo = within(history).getByRole("button", {
      name: "Undo add room",
    });
    fireEvent.click(undo);
    expect(roomList()).toEqual([]);
    const redo = within(history).getByRole("button", {
      name: "Redo add room",
    });
    fireEvent.click(redo);
    expect(roomList()).toHaveLength(1);
  });

  it("undoes with Ctrl+Z and redoes with Ctrl+Shift+Z and Ctrl+Y", () => {
    renderStudio();
    addRoom();
    fireEvent.change(field("Room name"), { target: { value: "Study" } });
    press(window, "z", { ctrl: true });
    expect(field("Room name").value).toBe("Room 1");
    press(window, "z", { ctrl: true, shift: true });
    expect(field("Room name").value).toBe("Study");
    press(window, "z", { meta: true });
    press(window, "y", { ctrl: true });
    expect(field("Room name").value).toBe("Study");
  });

  it("leaves Ctrl+Z to a text field being typed in", () => {
    renderStudio();
    addRoom();
    fireEvent.change(field("Room name"), { target: { value: "Study" } });
    press(field("Room name"), "z", { ctrl: true });
    expect(field("Room name").value).toBe("Study");
  });

  it("undoes the plan name in one step", () => {
    renderStudio();
    const name = field("Plan name");
    const before = name.value;
    for (const value of ["M", "My", "My h", "My house"]) {
      fireEvent.change(name, { target: { value } });
    }
    fireEvent.click(toolbarUndo());
    expect(field("Plan name").value).toBe(before);
  });
});

describe("moving and sizing a room from the keyboard and the quick bar", () => {
  it("moves the chosen room with the arrow keys, ten steps with Shift", () => {
    renderStudio();
    addRoom();
    addRoom();
    fireEvent.click(roomOnDrawing("Room 2"));
    const startLeft = left();
    const board = roomOnDrawing("Room 2");
    press(board, "ArrowRight");
    expect(left()).toBeCloseTo(startLeft + 0.05);
    press(board, "ArrowDown", { shift: true });
    expect(top()).toBeCloseTo(0.5);
    press(board, "ArrowLeft", { shift: true });
    expect(left()).toBeCloseTo(startLeft - 0.45);
    // A run of nudges on one room is one step back.
    fireEvent.click(toolbarUndo());
    expect(left()).toBeCloseTo(startLeft);
    expect(top()).toBeCloseTo(0);
  });

  it("resizes with Alt + arrows and holds the room's minimum", () => {
    renderStudio();
    addRoom();
    const board = roomOnDrawing("Room 1");
    press(board, "ArrowRight", { alt: true });
    expect(width()).toBeCloseTo(3.65);
    press(board, "ArrowUp", { alt: true, shift: true });
    expect(depth()).toBeCloseTo(2.5);
    for (let step = 0; step < 10; step += 1) {
      press(board, "ArrowUp", { alt: true, shift: true });
    }
    expect(depth()).toBeCloseTo(1.5);
  });

  it("moves and resizes from the quick bar under the board", () => {
    renderStudio();
    addRoom();
    const bar = screen.getByRole("group", { name: "Quick edit Room 1" });
    fireEvent.click(within(bar).getByRole("button", { name: "Move down" }));
    expect(top()).toBeCloseTo(0.05);
    fireEvent.click(within(bar).getByRole("button", { name: "Wider" }));
    expect(width()).toBeCloseTo(3.7);
    fireEvent.click(within(bar).getByRole("button", { name: "Shallower" }));
    expect(depth()).toBeCloseTo(2.9);
    expect(within(bar).getByText(/3\.70 m × 2\.90 m/)).toBeDefined();
  });

  it("steps a typed size with the arrow keys inside the field", () => {
    renderStudio();
    addRoom();
    const w = field(/^Width \(/);
    fireEvent.focus(w);
    press(w, "ArrowUp");
    expect(width()).toBeCloseTo(3.65);
    press(w, "ArrowUp", { shift: true });
    expect(width()).toBeCloseTo(4.15);
    press(w, "ArrowDown");
    expect(width()).toBeCloseTo(4.1);
    fireEvent.blur(w);
    expect(screen.getByLabelText("Drawn size").textContent).toMatch(/^4\.10/);
  });

  it("lets go of the room with Escape", () => {
    renderStudio();
    addRoom();
    press(roomOnDrawing("Room 1"), "Escape");
    expect(screen.queryByLabelText("Room name")).toBeNull();
  });
});

describe("copying and deleting", () => {
  it("copies a room clear of the plan with Ctrl+D, and undo takes it away", () => {
    renderStudio();
    addRoom();
    press(roomOnDrawing("Room 1"), "d", { ctrl: true });
    expect(roomList()).toHaveLength(2);
    expect(field("Room name").value).toBe("Room 1 copy");
    expect(left()).toBeCloseTo(3.6);
    expect(screen.queryByText(/^Error: .*overlap/i)).toBeNull();
    fireEvent.click(toolbarUndo());
    expect(roomList()).toHaveLength(1);
  });

  it("deletes the chosen room with the Delete key and brings it back", () => {
    renderStudio();
    addRoom();
    fireEvent.change(field("Room name"), { target: { value: "Pantry" } });
    press(roomOnDrawing("Pantry"), "Delete");
    expect(roomList()).toEqual([]);
    expect(screen.getByRole("status").textContent).toMatch(
      /Deleted "Pantry". Undo brings it back/,
    );
    expect(
      screen.getByRole("button", { name: "Undo delete Pantry" }),
    ).toBeDefined();
    fireEvent.click(toolbarUndo());
    expect(roomOnDrawing("Pantry")).toBeDefined();
    fireEvent.click(toolbarRedo());
    expect(screen.queryByRole("button", { name: "Select Pantry" })).toBeNull();
  });

  it("keeps the inspector's Duplicate free of overlaps and duplicate ids", () => {
    renderStudio();
    addRoom();
    fireEvent.click(screen.getByRole("button", { name: /Window 1200 × 1200/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Duplicate$/ }));
    expect(screen.queryByText(/^Error: .*overlap/i)).toBeNull();
    const marks = screen.getAllByRole("button", { name: /wall of Room 1/ });
    const ids = new Set(
      screen
        .getAllByLabelText(/^Type of /)
        .map((element) => element.getAttribute("aria-label")),
    );
    expect(marks.length).toBeGreaterThan(0);
    // Every opening on the copy answers to its own name.
    expect(ids.size).toBe(screen.getAllByLabelText(/^Type of /).length);
  });
});

describe("heights", () => {
  it("sets one ceiling on every room of the floor", () => {
    renderStudio();
    addRoom();
    addRoom();
    fireEvent.click(roomOnDrawing("Room 1"));
    fireEvent.change(field(/^Ceiling \(/), { target: { value: "2.7" } });
    fireEvent.click(
      screen.getByRole("button", {
        name: /Use this ceiling for every room on floor 1/,
      }),
    );
    fireEvent.click(roomOnDrawing("Room 2"));
    expect(field(/^Ceiling \(/).value).toBe("2.7");
    expect(
      screen.queryByRole("button", { name: /Use this ceiling for every room/ }),
    ).toBeNull();
    fireEvent.click(toolbarUndo());
    expect(field(/^Ceiling \(/).value).toBe("3");
  });

  it("steps the ceiling with the arrow keys", () => {
    renderStudio();
    addRoom();
    const ceiling = field(/^Ceiling \(/);
    fireEvent.focus(ceiling);
    press(ceiling, "ArrowDown", { shift: true });
    expect(field(/^Ceiling \(/).value).toBe("2.5");
  });
});

describe("dragging on the board", () => {
  it("records a whole drag as one undo step, named for the room", () => {
    renderStudio();
    addRoom();
    addRoom();
    const svg = sizeBoard();
    const room = roomOnDrawing("Room 2");
    fireEvent.pointerDown(room, { clientX: 400, clientY: 200, pointerId: 1 });
    for (let x = 380; x >= 300; x -= 20) {
      fireEvent.pointerMove(svg, { clientX: x, clientY: 260, pointerId: 1 });
    }
    expect(screen.getByTestId("drag-readout").textContent).toMatch(/Room 2/);
    fireEvent.pointerUp(svg, { pointerId: 1 });
    expect(screen.queryByTestId("drag-readout")).toBeNull();
    expect(top()).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Undo move Room 2" }));
    expect(left()).toBeCloseTo(3.6);
    expect(top()).toBe(0);
  });

  it("outlines overlapping rooms in red until they are pulled apart", () => {
    renderStudio();
    addRoom();
    addRoom();
    fireEvent.change(field(/^Left \(/), { target: { value: "1" } });
    const faulty = () =>
      document.querySelectorAll('[data-faulty="true"]').length;
    expect(faulty()).toBe(2);
    fireEvent.click(toolbarUndo());
    expect(faulty()).toBe(0);
  });
});

describe("starting again", () => {
  it("lets go of the selection and the floor, and undo brings the plan back", () => {
    renderStudio();
    addRoom();
    fireEvent.click(screen.getByRole("button", { name: /New blank preset/ }));
    expect(screen.queryByLabelText("Room name")).toBeNull();
    expect(roomList()).toEqual([]);
    fireEvent.click(toolbarUndo());
    expect(roomList()).toHaveLength(1);
  });
});
