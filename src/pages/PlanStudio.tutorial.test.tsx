/**
 * The Plan Studio tutorial as a visitor meets it: offered once, opened from the
 * toolbar, the written guide or a link, walked step by step with the right
 * instructions for the screen in hand, and pointing at controls that exist.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";
import { findTutorialTarget } from "@/lib/plans/tutorial-placement";
import {
  TUTORIAL_STORAGE_KEY,
  tutorialSteps,
  type TutorialMode,
} from "@/content/plan-studio-tutorial";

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

const setViewport = (width: number, height: number) => {
  Object.defineProperty(window, "innerWidth", {
    value: width,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(window, "innerHeight", {
    value: height,
    configurable: true,
    writable: true,
  });
};

/** The address bar, as the router holds it. */
function Address() {
  const location = useLocation();
  return <span data-testid="address">{location.search}</span>;
}

const renderStudio = (path = "/plan-studio") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <BuildingSizeProvider>
        <PlanStudio />
        <Address />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

const openTour = () =>
  fireEvent.click(
    screen.getByRole("button", {
      name: /Tutorial: open the step-by-step guide/,
    }),
  );

const tour = () => screen.getByRole("dialog");
const desktopSteps = tutorialSteps("desktop");
const touchSteps = tutorialSteps("touch");

beforeEach(() => {
  localStorage.clear();
  setViewport(1440, 900);
});

describe("the first-visit offer", () => {
  it("offers the tour once, and Not now keeps it away", () => {
    const { unmount } = renderStudio();
    const offer = screen.getByRole("region", { name: /tutorial offer/i });
    expect(within(offer).getByText(/mouse and keyboard/)).toBeTruthy();
    fireEvent.click(within(offer).getByRole("button", { name: "Not now" }));
    expect(
      screen.queryByRole("region", { name: /tutorial offer/i }),
    ).toBeNull();
    expect(localStorage.getItem(TUTORIAL_STORAGE_KEY)).toBe("dismissed");
    unmount();
    renderStudio();
    expect(
      screen.queryByRole("region", { name: /tutorial offer/i }),
    ).toBeNull();
  });

  it("opens the tour from the offer", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: "Start the tour" }));
    expect(
      within(tour()).getByText(`Step 1 of ${desktopSteps.length}`),
    ).toBeTruthy();
    expect(
      within(tour()).getByRole("heading", { name: "Welcome to Plan Studio" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("region", { name: /tutorial offer/i }),
    ).toBeNull();
  });
});

describe("the guided tour on a desktop", () => {
  it("walks forward and back, and Escape closes it and remembers", () => {
    renderStudio();
    fireEvent.click(
      screen.getByRole("button", {
        name: /Tutorial: open the step-by-step guide/,
      }),
    );
    expect(tour().dataset.tutorialCard).toBe("desktop");
    fireEvent.click(within(tour()).getByRole("button", { name: /Next/ }));
    expect(
      within(tour()).getByRole("heading", { name: desktopSteps[1].title }),
    ).toBeTruthy();
    expect(within(tour()).getByText(desktopSteps[1].desktop)).toBeTruthy();
    fireEvent.keyDown(tour(), { key: "ArrowRight" });
    expect(
      within(tour()).getByRole("heading", { name: desktopSteps[2].title }),
    ).toBeTruthy();
    fireEvent.click(within(tour()).getByRole("button", { name: /Back/ }));
    expect(
      within(tour()).getByRole("heading", { name: desktopSteps[1].title }),
    ).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(localStorage.getItem(TUTORIAL_STORAGE_KEY)).toBe("dismissed");
    expect(screen.getByRole("status").textContent).toMatch(/Tutorial closed/);
  });

  it("finishes on the last step, which is the keyboard legend", () => {
    renderStudio();
    fireEvent.click(
      screen.getByRole("button", {
        name: /Tutorial: open the step-by-step guide/,
      }),
    );
    const lastIndex = desktopSteps.length - 1;
    fireEvent.click(
      within(tour()).getByRole("button", {
        name: `Go to step ${lastIndex + 1}`,
      }),
    );
    expect(
      within(tour()).getByRole("heading", { name: "Keyboard shortcuts" }),
    ).toBeTruthy();
    fireEvent.click(within(tour()).getByRole("button", { name: /Finish/ }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(localStorage.getItem(TUTORIAL_STORAGE_KEY)).toBe("done");
    expect(screen.getByRole("status").textContent).toMatch(/Tutorial finished/);
  });

  it("switches to the phone instructions without losing the step", () => {
    renderStudio();
    fireEvent.click(
      screen.getByRole("button", {
        name: /Tutorial: open the step-by-step guide/,
      }),
    );
    const boardIndex = desktopSteps.findIndex((step) => step.id === "board");
    fireEvent.click(
      within(tour()).getByRole("button", {
        name: `Go to step ${boardIndex + 1}`,
      }),
    );
    expect(within(tour()).getByText(/Ctrl \+ wheel/)).toBeTruthy();
    fireEvent.click(
      within(tour()).getByRole("button", { name: /Phone & tablet/ }),
    );
    expect(tour().dataset.tutorialCard).toBe("touch");
    expect(
      within(tour()).getByRole("heading", {
        name: desktopSteps[boardIndex].title,
      }),
    ).toBeTruthy();
    expect(within(tour()).getByText(/Pinch with two fingers/)).toBeTruthy();
    expect(within(tour()).queryByText(/Ctrl \+ wheel/)).toBeNull();
  });

  it("opens straight away from a ?tutorial=1 link, with no offer on top", () => {
    renderStudio("/plan-studio?tutorial=1");
    expect(
      within(tour()).getByText(`Step 1 of ${desktopSteps.length}`),
    ).toBeTruthy();
    expect(
      screen.queryByRole("region", { name: /tutorial offer/i }),
    ).toBeNull();
  });

  it("says what a step needs when its control is not on the page yet", () => {
    renderStudio();
    fireEvent.click(
      screen.getByRole("button", {
        name: /Tutorial: open the step-by-step guide/,
      }),
    );
    const chips = desktopSteps.findIndex((step) => step.id === "room-chips");
    fireEvent.click(
      within(tour()).getByRole("button", { name: `Go to step ${chips + 1}` }),
    );
    expect(within(tour()).getByText(/Press Add room to see them/)).toBeTruthy();
  });

  it("leaves the page usable while it is open", () => {
    renderStudio();
    fireEvent.click(
      screen.getByRole("button", {
        name: /Tutorial: open the step-by-step guide/,
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
    expect(
      screen.getByRole("group", { name: "Rooms on this floor" }),
    ).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});

describe("the guided tour on a phone", () => {
  beforeEach(() => setViewport(390, 844));

  it("is a bottom sheet with touch instructions and the phone-only step", () => {
    renderStudio();
    const offer = screen.getByRole("region", { name: /tutorial offer/i });
    expect(within(offer).getByText(/your phone or tablet/)).toBeTruthy();
    fireEvent.click(
      within(offer).getByRole("button", { name: "Start the tour" }),
    );
    expect(tour().dataset.tutorialCard).toBe("touch");
    expect(tour().className).toContain("bottom-0");
    expect(
      within(tour()).getByText(`Step 1 of ${touchSteps.length}`),
    ).toBeTruthy();
    expect(touchSteps.some((step) => step.id === "precision")).toBe(true);
    expect(touchSteps.some((step) => step.id === "shortcuts")).toBe(false);
    const last = touchSteps.length - 1;
    fireEvent.click(
      within(tour()).getByRole("button", { name: `Go to step ${last + 1}` }),
    );
    expect(within(tour()).getByText(/Import JSON there/)).toBeTruthy();
  });
});

describe("the written tutorial", () => {
  it("follows the screen, switches sets, and opens the tour at a step", () => {
    setViewport(390, 844);
    renderStudio();
    const guide = document.getElementById("studio-tutorial") as HTMLElement;
    expect(
      within(guide)
        .getByRole("tab", { name: /Phone & tablet/ })
        .getAttribute("aria-selected"),
    ).toBe("true");
    expect(within(guide).getByText("Touch gestures")).toBeTruthy();
    expect(guide.querySelectorAll("[data-tutorial-step]").length).toBe(
      touchSteps.length,
    );

    fireEvent.click(within(guide).getByRole("tab", { name: /Desktop/ }));
    expect(within(guide).getByText("Keyboard and mouse")).toBeTruthy();
    expect(within(guide).getByText("Alt + arrows")).toBeTruthy();
    expect(guide.querySelectorAll("[data-tutorial-step]").length).toBe(
      desktopSteps.length,
    );

    // A list, one step open at a time: open step 4, then show it.
    fireEvent.click(
      within(guide).getByRole("button", { name: "Tutorial step 4" }),
    );
    fireEvent.click(
      within(guide).getByRole("button", {
        name: "Show me step 4 on the board",
      }),
    );
    expect(
      within(tour()).getByRole("heading", { name: desktopSteps[3].title }),
    ).toBeTruthy();
    expect(tour().dataset.tutorialCard).toBe("desktop");
  });

  it("is in the page's jump links", () => {
    renderStudio();
    const nav = screen.getByRole("navigation", {
      name: "Jump to a part of this page",
    });
    expect(within(nav).getByRole("button", { name: "Tutorial" })).toBeTruthy();
    expect(document.getElementById("studio-tutorial")).toBeTruthy();
  });
});

describe("every step points at a real control", () => {
  it.each<TutorialMode>(["desktop", "touch"])(
    "on %s, once a room is chosen",
    (mode) => {
      setViewport(
        mode === "desktop" ? 1440 : 390,
        mode === "desktop" ? 900 : 844,
      );
      renderStudio();
      act(() => {
        fireEvent.click(screen.getByRole("button", { name: /Add room/ }));
      });
      for (const step of tutorialSteps(mode)) {
        const found = findTutorialTarget(step);
        expect(found.element, `${step.id} → ${step.targets[0]}`).not.toBeNull();
        expect(found.primary, `${step.id} primary ${step.targets[0]}`).toBe(
          true,
        );
      }
    },
  );
});

describe("tutorial fixes (2026-12-14)", () => {
  it("Escape on the board lets go of the room and leaves the tour open", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    openTour();
    const room = screen.getByRole("button", { name: /^Select / });
    expect(room.getAttribute("aria-pressed")).toBe("true");
    fireEvent.keyDown(room, { key: "Escape" });
    expect(room.getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("dialog")).toBeTruthy();
    // Escape from the tour itself still closes it.
    fireEvent.keyDown(tour(), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Escape typed in a field leaves the tour open", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    openTour();
    fireEvent.keyDown(screen.getByLabelText(/^Width \(/), { key: "Escape" });
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("closing a ?tutorial=1 tour takes the flag off the address", () => {
    renderStudio("/plan-studio?tutorial=1&type=3br-bungalow");
    expect(screen.getByTestId("address").textContent).toContain("tutorial=1");
    fireEvent.click(
      within(tour()).getByRole("button", { name: "Close the tutorial" }),
    );
    const address = screen.getByTestId("address").textContent ?? "";
    expect(address).not.toContain("tutorial");
    expect(address).toContain("type=3br-bungalow");
  });

  it("covers furniture and door styles, and the legend has their keys", () => {
    renderStudio();
    openTour();
    const furniture = desktopSteps.findIndex((step) => step.id === "furniture");
    expect(furniture).toBeGreaterThan(0);
    fireEvent.click(
      within(tour()).getByRole("button", {
        name: `Go to step ${furniture + 1}`,
      }),
    );
    expect(
      within(tour()).getByRole("heading", { name: "Try the furniture" }),
    ).toBeTruthy();
    expect(within(tour()).getByText(/Twin, Full, Queen and King/)).toBeTruthy();
    const openings = desktopSteps.findIndex((step) => step.id === "openings");
    expect(desktopSteps[openings].desktop).toMatch(/pocket or bifold door/);
    const guide = document.getElementById("studio-tutorial") as HTMLElement;
    fireEvent.click(within(guide).getByRole("tab", { name: /Desktop/ }));
    expect(
      within(guide).getByText("Turn the selected piece of furniture 90°"),
    ).toBeTruthy();
  });

  it("the guide's tabs move with the arrow keys", () => {
    renderStudio();
    const guide = document.getElementById("studio-tutorial") as HTMLElement;
    const desktop = within(guide).getByRole("tab", { name: /Desktop/ });
    expect(desktop.getAttribute("aria-selected")).toBe("true");
    expect(desktop.tabIndex).toBe(0);
    fireEvent.keyDown(desktop, { key: "ArrowRight" });
    const phone = within(guide).getByRole("tab", { name: /Phone & tablet/ });
    expect(phone.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(phone);
    expect(desktop.tabIndex).toBe(-1);
    fireEvent.keyDown(phone, { key: "Home" });
    expect(desktop.getAttribute("aria-selected")).toBe("true");
  });
});
