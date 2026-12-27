/**
 * Behavioral tests for the redesigned Plan Studio architectural workspace:
 * studio brand chrome, unboxed save-state feedback, floor/board segmented
 * controls, EmptyBoardCard quick starts, collapsible inspector state
 * preservation, LiveCostSection & ChecksSection readouts, BoardSelectionBar
 * contextual actions, and responsive CAD workspace layout across desktop,
 * laptop, tablet, and phone viewports.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudio from "./PlanStudio";
import { BuildingSizeProvider } from "@/lib/measurement/building-size-context";
import { BoardSelectionBar } from "@/components/plans/studio/BoardSelectionBar";
import { StudioBrandMark } from "@/components/plans/studio/StudioChrome";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({
    market: {
      marketCode: "NG",
      countryName: "Nigeria",
      currencyCode: "NGN",
    },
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

const renderStudio = () =>
  render(
    <MemoryRouter initialEntries={["/plan-studio"]}>
      <BuildingSizeProvider>
        <PlanStudio />
      </BuildingSizeProvider>
    </MemoryRouter>,
  );

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState({}, "", "/plan-studio");
  setViewport(1440, 900);
  document.body.style.overflow = "";
  document.documentElement.style.overflow = "";
});

describe("Plan Studio redesigned chrome & brand identity", () => {
  it("renders the architectural StudioBrandMark without fake macOS window dots", () => {
    renderStudio();
    const titlebar = document.querySelector(
      "[data-studio-titlebar]",
    ) as HTMLElement;
    expect(titlebar).not.toBeNull();
    const brand = titlebar.querySelector("[data-studio-brand]");
    expect(brand).not.toBeNull();
    expect(brand?.textContent).toContain("Plan Studio");
    expect(titlebar.innerHTML).not.toContain("#ff5f57");
    expect(titlebar.innerHTML).not.toContain("#febc2e");
    expect(titlebar.innerHTML).not.toContain("#28c840");
  });

  it("supports compact brand mark for narrow icon-rail screens", () => {
    const { container } = render(<StudioBrandMark compact />);
    const label = container.querySelector("span.sr-only");
    expect(label?.textContent).toBe("Plan Studio");
  });

  it("renders the unboxed save-state indicator and updates across save and edit", () => {
    renderStudio();
    const saveState = screen.getByTestId("studio-save-state");
    expect(saveState.getAttribute("data-save-state")).toBe("new");
    expect(saveState.className).not.toContain("rounded-full");

    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(
      screen.getByTestId("studio-save-state").getAttribute("data-save-state"),
    ).toBe("saved");

    const nameInput = screen.getByRole("textbox", { name: "Plan name" });
    fireEvent.change(nameInput, { target: { value: "Lekki Terrace A" } });
    const afterState = screen
      .getByTestId("studio-save-state")
      .getAttribute("data-save-state");
    expect(["changed", "saved"]).toContain(afterState);
  });

  it("renders the unboxed capability ledger highlights without shadow clutter", () => {
    renderStudio();
    const highlights = screen.getByRole("list", {
      name: "What Plan Studio does",
    });
    expect(within(highlights).getAllByRole("listitem")).toHaveLength(4);
    expect(within(highlights).getByText("Draw room by room")).toBeTruthy();
    expect(within(highlights).getByText("Quantities and cost")).toBeTruthy();
  });
});

describe("Plan Studio drafting board & empty state flows", () => {
  it("starts on an empty board with three primary actions and adds a room cleanly", () => {
    renderStudio();
    const startCard = screen.getByRole("region", { name: "Start drawing" });
    expect(within(startCard).getByText("Start your plan")).toBeTruthy();
    expect(
      within(startCard).getByRole("button", { name: "Use a published plan" }),
    ).toBeTruthy();
    expect(
      within(startCard).getByRole("button", { name: "Guided tour" }),
    ).toBeTruthy();

    fireEvent.click(
      within(startCard).getByRole("button", { name: "Add your first room" }),
    );
    expect(screen.queryByRole("region", { name: "Start drawing" })).toBeNull();
    expect(screen.getByTestId("plan-size").textContent).not.toBe("empty");
    expect(screen.getByTestId("studio-cost-total").textContent).not.toBe("—");
  });

  it("switches floors and board sizes cleanly via segmented controls", () => {
    renderStudio();
    const tallBtn = screen.getByRole("button", { name: "Tall board" });
    fireEvent.click(tallBtn);
    expect(tallBtn.getAttribute("aria-pressed")).toBe("true");
    const board = document.querySelector(
      '[data-tutorial="board"]',
    ) as HTMLElement;
    expect(board.getAttribute("data-board-size")).toBe("tall");

    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    fireEvent.click(screen.getByRole("button", { name: /Add floor/i }));
    const floorTabs = screen.getByRole("tablist", { name: "Floors" });
    const tabs = within(floorTabs).getAllByRole("tab");
    expect(tabs).toHaveLength(2);
    expect(tabs[1].getAttribute("aria-selected")).toBe("true");
    expect(tabs[1].textContent).toContain("Floor 2");
  });

  it("updates undo and redo states across toolbar and board actions", () => {
    renderStudio();
    const toolbar = screen.getByRole("toolbar", {
      name: "Plan Studio actions",
    });
    const undoBtn = within(toolbar).getByRole("button", { name: "Undo" });
    const redoBtn = within(toolbar).getByRole("button", { name: "Redo" });
    expect((undoBtn as HTMLButtonElement).disabled).toBe(true);
    expect((redoBtn as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    expect((undoBtn as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(undoBtn);
    expect((redoBtn as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByTestId("plan-size").textContent).toBe("empty");

    fireEvent.click(redoBtn);
    expect(screen.getByTestId("plan-size").textContent).not.toBe("empty");
  });
});

describe("Plan Studio inspector & live feedback precision", () => {
  it("preserves hidden controls when collapsing an inspector group", () => {
    renderStudio();
    const wallsBtn = within(
      document.querySelector('[data-inspector-group="walls"]') as HTMLElement,
    ).getByRole("button", { name: /Walls & partitions/ });
    expect(wallsBtn.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(wallsBtn);
    expect(wallsBtn.getAttribute("aria-expanded")).toBe("false");
    const body = document.getElementById("inspector-walls") as HTMLElement;
    expect(body.hidden).toBe(true);
    expect(body.childElementCount).toBeGreaterThan(0);
  });

  it("shows live checks summary and live cost ledger after adding a room", () => {
    renderStudio();
    fireEvent.click(screen.getByRole("button", { name: /^Add room$/ }));
    const summary = screen.getByTestId("checks-summary");
    expect(summary.textContent).toMatch(/All clear|to review|to fix/);
    expect(summary.className).not.toContain("rounded-full");
    expect(screen.getByTestId("studio-cost-total").textContent).toBeTruthy();
  });
});

describe("Plan Studio responsive CAD workspace viewports", () => {
  const openWorkspace = () => {
    fireEvent.click(screen.getByRole("button", { name: /CAD workspace/ }));
    return document.querySelector("[data-studio-window]") as HTMLElement;
  };

  it("opens full 3-column layout on desktop (1440x900) and toggles inspector", () => {
    setViewport(1440, 900);
    renderStudio();
    const win = openWorkspace();
    expect(win.dataset.workspaceLayout).toBe("columns");
    const body = win.querySelector("[data-studio-body]") as HTMLElement;
    expect(body.style.gridTemplateColumns).toBe("200px minmax(0, 1fr) 360px");

    const toggle = within(win).getByRole("button", { name: "Inspector" });
    fireEvent.click(toggle);
    expect(body.style.gridTemplateColumns).toBe("200px minmax(0, 1fr)");
    fireEvent.click(toggle);
    expect(body.style.gridTemplateColumns).toBe("200px minmax(0, 1fr) 360px");
  });

  it("uses balanced 320px inspector column on laptop (1280x800)", () => {
    setViewport(1280, 800);
    renderStudio();
    const win = openWorkspace();
    const body = win.querySelector("[data-studio-body]") as HTMLElement;
    expect(body.style.gridTemplateColumns).toBe("200px minmax(0, 1fr) 320px");
  });

  it("stacks cleanly on upright mobile (390x844) with a proportional board height cap", () => {
    setViewport(390, 844);
    renderStudio();
    const win = openWorkspace();
    expect(win.dataset.workspaceLayout).toBe("stacked");
    expect(win.dataset.studioTheme).toBe("dark");
    const body = win.querySelector("[data-studio-body]") as HTMLElement;
    expect(body.style.gridTemplateColumns).toBe("minmax(0, 1fr)");
    expect(body.style.gridTemplateRows).toBe(
      "auto fit-content(58%) minmax(0, 1fr)",
    );
    expect(body.style.getPropertyValue("--studio-board-h")).toBe(
      "clamp(250px, 44dvh, 420px)",
    );
  });

  it("caps the drafting board height on a tall portrait phone in desktop mode (1080x2200)", () => {
    setViewport(1080, 2200);
    renderStudio();
    const win = openWorkspace();
    const body = win.querySelector("[data-studio-body]") as HTMLElement;
    expect(body.style.getPropertyValue("--studio-board-h")).toBe(
      "min(calc(100dvh - 11.5rem), 520px)",
    );
    const sheet = win.querySelector(".plan-studio-sheet") as HTMLElement;
    expect(sheet.dataset.sheetTheme).toBe("cad-light");
    expect(sheet.classList.contains("dark")).toBe(false);
  });

  it("exits workspace with Escape", () => {
    setViewport(1440, 900);
    renderStudio();
    const win = openWorkspace();
    expect(win.dataset.workspace).toBe("true");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(win.dataset.workspace).toBeUndefined();
  });
});

describe("BoardSelectionBar contextual architectural HUD", () => {
  it("handles outer wall Out/In nudge, Edit, and Clear actions cleanly", () => {
    const onNudge = vi.fn();
    const onEdit = vi.fn();
    const onClear = vi.fn();
    render(
      <BoardSelectionBar
        selection={{
          kind: "outerWall",
          title: "Outer wall",
          where: "north",
          lengthM: 8.5,
          group: "walls",
          deletable: false,
        }}
        length="8.50 m"
        step="0.05 m"
        onNudge={onNudge}
        onEdit={onEdit}
        onClear={onClear}
      />,
    );
    const bar = screen.getByRole("region", { name: /Outer wall, north/i });
    expect(bar.textContent).toContain("8.50 m");
    expect(bar.className).not.toContain("rounded-full");

    fireEvent.click(within(bar).getByRole("button", { name: /Move .* out/i }));
    fireEvent.click(within(bar).getByRole("button", { name: /Move .* in/i }));
    fireEvent.click(within(bar).getByRole("button", { name: /Edit/i }));
    fireEvent.click(
      within(bar).getByRole("button", { name: /Clear the choice/i }),
    );
    expect(onNudge).toHaveBeenNthCalledWith(1, "out");
    expect(onNudge).toHaveBeenNthCalledWith(2, "in");
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("exposes Delete for deletable openings", () => {
    const onDelete = vi.fn();
    render(
      <BoardSelectionBar
        selection={{
          kind: "opening",
          title: "Door",
          where: "Living room",
          lengthM: 0.9,
          group: "rooms",
          deletable: true,
        }}
        length="0.90 m"
        onEdit={vi.fn()}
        onDelete={onDelete}
        onClear={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Delete Door/i }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});
