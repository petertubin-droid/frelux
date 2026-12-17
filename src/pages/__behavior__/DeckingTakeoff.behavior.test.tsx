import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";

vi.mock("@/components/tools/ToolShell", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/components/ShareEstimateButton", () => ({
  ShareEstimateButton: () => null,
}));

import DeckingTakeoff from "@/pages/DeckingTakeoff";

function renderPage() {
  return render(
    <MemoryRouter>
      <DeckingTakeoff />
    </MemoryRouter>,
  );
}

// Labels that carry a field helper also read its summary, so match the start.
function field(label: string) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return screen.getByLabelText(new RegExp(`^${escaped}`)) as HTMLInputElement;
}

function set(label: string, value: string) {
  fireEvent.change(field(label), { target: { value } });
}

/** The figure printed in the result tile with this label. */
function stat(label: string) {
  const result = screen.getByRole("region", { name: "Result" });
  const tile = within(result).getByText(label).parentElement!;
  return tile.querySelector("p:nth-of-type(2) span")!.textContent;
}

describe("Decking takeoff — a visitor sizes a deck", () => {
  it("prices the default 5 × 4 m deck by hand-worked counts", () => {
    renderPage();
    // Cover = 145 + 5 = 150 mm. Rows = ceil(4000 / 150) = 27.
    // Boards per row = ceil(5 / 4.8) = 2 → 54 boards, +10% = 59.4 → 60.
    // Joists = ceil(5000 / 400) + 1 = 14, each 4 m → 56 m.
    // Screws = 27 rows × (14 joists + 1 butt joint) × 2 = 810, +10% = 891.
    expect(stat("Deck area")).toBe("20.00");
    expect(stat("Boards to buy")).toBe("60");
    expect(stat("Joists")).toBe("14");
    expect(stat("Joist timber")).toBe("56.00");
    expect(stat("Screws")).toBe("891");
  });

  it("follows the visitor's edits: 3.6 m deck, 3.6 m boards, 600 mm joists, no waste", () => {
    renderPage();
    set("Deck length (m)", "3.6");
    set("Deck width (m)", "3");
    set("Board length (m)", "3.6");
    set("Joist centres (mm)", "600");
    set("Waste (%)", "0");
    // Rows = ceil(3000 / 150) = 20, one board per row → 20 boards.
    // Joists = ceil(3600 / 600) + 1 = 7, each 3 m → 21 m.
    // Screws = 20 × (7 + 0) × 2 = 280.
    expect(stat("Deck area")).toBe("10.80");
    expect(stat("Boards to buy")).toBe("20");
    expect(stat("Joists")).toBe("7");
    expect(stat("Joist timber")).toBe("21.00");
    expect(stat("Screws")).toBe("280");
  });

  it("a wider gap means fewer rows", () => {
    renderPage();
    set("Gap between boards (mm)", "10");
    // Cover 155 mm → rows = ceil(4000 / 155) = 26 → 52 boards, +10% = 57.2 → 58.
    expect(stat("Boards to buy")).toBe("58");
    // Screws = 26 × 15 × 2 = 780, +10% = 858.
    expect(stat("Screws")).toBe("858");
  });

  it("shows the working the figures came from", () => {
    renderPage();
    expect(
      screen.getByText("Board cover = 145 mm face + 5 mm gap = 150 mm"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Screws = 27 rows x (14 joists + 1 butt joints) x 2 = 810, with 10 percent waste = 891",
      ),
    ).toBeInTheDocument();
  });

  it("a blank deck width shows an error and no result", () => {
    renderPage();
    set("Deck width (m)", "");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Deck length and width must be greater than zero.",
    );
    expect(screen.queryByRole("region", { name: "Result" })).toBeNull();
  });

  it("negative waste is refused rather than quoting fewer boards than needed", () => {
    renderPage();
    set("Waste (%)", "-5");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Waste cannot be negative.",
    );
  });
});
