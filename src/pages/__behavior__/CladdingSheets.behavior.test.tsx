import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CladdingSheets from "@/pages/CladdingSheets";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

/**
 * Cladding sheets, as a visitor uses it, against figures worked by hand.
 *
 * Default: 20 × 3 m wall, 1000 mm cover, 3000 mm sheets, 150 mm end lap,
 * 10% waste → 20 across, one row (a 3 m sheet covers 3 m with no lap),
 * 20 sheets, ⌈22⌉ = 22 to buy.
 */

function renderPage() {
  return render(
    <MemoryRouter>
      <CladdingSheets />
    </MemoryRouter>,
  );
}

const field = (label: string) =>
  screen
    .getByText(label)
    .closest("label")!
    .querySelector("input") as HTMLInputElement;
const set = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const stat = (label: string) =>
  screen.getByText(label, { selector: "p" }).nextElementSibling as HTMLElement;

describe("Cladding Sheets, worked by hand", () => {
  it("a 20 × 3 m wall in 3 m sheets is one row of 20, 22 to buy", () => {
    renderPage();
    expect(stat("Wall area")).toHaveTextContent("60.00 m²");
    expect(stat("Sheets across")).toHaveTextContent("20 sheets");
    expect(stat("Rows")).toHaveTextContent("1 rows");
    expect(stat("Sheets to buy")).toHaveTextContent("22 sheets");
  });

  it("a 5 m wall adds a lapped second row: 1 + ⌈2000 ÷ 2850⌉ = 2 rows, 44 to buy", () => {
    renderPage();
    set("Wall height (m)", "5");
    expect(stat("Rows")).toHaveTextContent("2 rows");
    expect(stat("Sheets to buy")).toHaveTextContent("44 sheets");
    // 8.5 m: 1 + ⌈5500 ÷ 2850⌉ = 3 rows, 60 sheets, 66 with waste.
    set("Wall height (m)", "8.5");
    expect(stat("Rows")).toHaveTextContent("3 rows");
    expect(stat("Sheets to buy")).toHaveTextContent("66 sheets");
  });

  it("16.1 m over a 1150 mm cover is exactly 14 sheets, not 15", () => {
    renderPage();
    set("Wall length (m)", "16.1");
    set("Cover width (mm)", "1150");
    set("Waste (%)", "0");
    expect(stat("Sheets across")).toHaveTextContent("14 sheets");
    expect(stat("Sheets to buy")).toHaveTextContent("14 sheets");
  });

  it("refuses an end lap as long as the sheet", () => {
    renderPage();
    set("End lap (mm)", "3000");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "End lap must be zero or more and shorter than the sheet.",
    );
    expect(
      screen.queryByText("Rows", { selector: "p" }),
    ).not.toBeInTheDocument();
  });

  it("asks for the wall size when it is blank", () => {
    renderPage();
    set("Wall length (m)", "");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Wall length and height must be greater than zero.",
    );
  });
});
