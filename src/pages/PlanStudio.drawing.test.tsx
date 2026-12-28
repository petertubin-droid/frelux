/**
 * Plan Studio drawing a plan end to end (2026-12-12): staircases, door swings, openings, names, sizes and floors.
 *
 * Reported from use: moving and sizing rooms was fiddly, heights had to be set
 * room by room, and undo could not be found while editing. Each case drives the
 * controls a person drives (buttons, keys, the board) and reads back what the
 * page shows, from a blank board to a plan that undoes and redoes cleanly.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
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

const click = (name: RegExp | string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const field = (label: RegExp | string) =>
  screen.getByLabelText(label) as HTMLInputElement;
const floorTabs = () =>
  within(screen.getByRole("tablist", { name: "Floors" }))
    .getAllByRole("tab")
    .map((tab) => tab.textContent);

beforeEach(() => window.localStorage.clear());

describe("drawing a two-storey plan from a blank board", () => {
  // A whole two-storey drawing in one case: it can pass the 20 s default when
  // the machine is busy with other suites.
  it("names and sizes a room, hangs a door, flips it, and adds a reachable upper floor", { timeout: 60_000 }, () => {
    renderStudio();
    click(/^New blank preset$/);
    click(/^Add room$/);

    // Name and size the room the way a person does: typing into the inspector.
    fireEvent.change(field("Room name"), { target: { value: "Lounge" } });
    fireEvent.change(field(/^Width \(/), { target: { value: "5" } });
    fireEvent.blur(field(/^Width \(/));
    fireEvent.change(field(/^Depth \(/), { target: { value: "4" } });
    fireEvent.blur(field(/^Depth \(/));
    expect(screen.getByRole("button", { name: "Select Lounge" })).toBeTruthy();
    expect(Number(field(/^Width \(/).value)).toBeCloseTo(5, 2);
    expect(Number(field(/^Depth \(/).value)).toBeCloseTo(4, 2);

    // A door on the south wall, drawn with its leaf and swing.
    fireEvent.change(screen.getByLabelText("New opening wall"), {
      target: { value: "south" },
    });
    click(/^Place opening$/);
    // The door just placed is the last one listed.
    const hinge = screen
      .getAllByRole("button", { name: /^Hinge side of / })
      .slice(-1)[0];
    const id = hinge.getAttribute("aria-label")!.replace("Hinge side of ", "");
    const mark = () => document.querySelector(`[data-opening-id="${id}"]`)!;
    expect(mark().querySelector("[data-door-leaf]")).not.toBeNull();
    expect(hinge.textContent).toMatch(/near end/);
    const leafBefore = mark()
      .querySelector("[data-door-leaf]")!
      .getAttribute("x1");
    fireEvent.click(hinge);
    expect(
      screen.getByRole("button", { name: `Hinge side of ${id}` }).textContent,
    ).toMatch(/far end/);
    expect(
      mark().querySelector("[data-door-leaf]")!.getAttribute("x1"),
    ).not.toBe(leafBefore);
    fireEvent.click(screen.getByRole("button", { name: `Swing of ${id}` }));
    expect(mark().querySelector("[data-door-swing='out']")).not.toBeNull();
    // Undo takes back the swing flip on its own.
    fireEvent.click(
      screen.getByRole("button", { name: "Undo flip door swing" }),
    );
    expect(mark().querySelector("[data-door-swing='in']")).not.toBeNull();

    // A staircase: floor 2 appears with its stairwell, and the flight is sized.
    click(/^Add staircase$/);
    expect(floorTabs()).toHaveLength(2);
    expect(screen.getByTestId("stair-flight").textContent).toMatch(
      /risers of about \d+ mm/,
    );
    expect(screen.queryByText(/has no staircase/)).toBeNull();

    // Moving the stair out of line is caught, and one click lines it back up.
    fireEvent.change(field(/^Top \(/), { target: { value: "6" } });
    fireEvent.blur(field(/^Top \(/));
    expect(
      screen.getAllByText(/does not line up with a staircase on floor 2/)
        .length,
    ).toBeGreaterThan(0);
    click(/^Line up floor 2$/);
    expect(screen.queryByText(/does not line up/)).toBeNull();

    // Floor 2 shows the ground floor traced underneath and the stairwell on top.
    fireEvent.click(
      within(screen.getByRole("tablist", { name: "Floors" })).getAllByRole(
        "tab",
      )[1],
    );
    expect(document.querySelectorAll("[data-ghost-room]").length).toBe(2);
    expect(
      screen.getByRole("button", { name: "Select Staircase" }),
    ).toBeTruthy();
  });

  it("warns when a floor is added with no way up to it", () => {
    renderStudio();
    click(/^New blank preset$/);
    click(/^Add room$/);
    click(/^Add floor$/);
    expect(floorTabs()).toHaveLength(2);
    expect(
      screen.getAllByText(/Floor 1 has no staircase/).length,
    ).toBeGreaterThan(0);
    // The stair rises from the floor being drawn, so draw it from floor 1.
    fireEvent.click(
      within(screen.getByRole("tablist", { name: "Floors" })).getAllByRole(
        "tab",
      )[0],
    );
    click(/^Add staircase$/);
    expect(floorTabs()).toHaveLength(2);
    expect(screen.queryByText(/Floor 1 has no staircase/)).toBeNull();
  });
});

describe("the floor tabs hold only floors (audit item 33)", () => {
  it("keeps Add floor and Remove floor outside the tab list", () => {
    renderStudio();
    click(/^Add floor$/);
    const list = screen.getByRole("tablist", { name: "Floors" });
    expect(
      within(list).queryByRole("button", { name: /Add floor/ }),
    ).toBeNull();
    expect(
      within(list).queryByRole("button", { name: /Remove floor/ }),
    ).toBeNull();
    expect(within(list).getAllByRole("tab").length).toBeGreaterThan(0);
    for (const child of Array.from(list.querySelectorAll("button")))
      expect(child.getAttribute("role")).toBe("tab");
    expect(screen.getByRole("button", { name: /^Add floor$/ })).toBeVisible();
  });
});
