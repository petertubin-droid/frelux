import { describe, vi, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import { ConcreteTakeoffCalculator } from "./StructuralCalculator";

// LoadTemplateButton reads the session, so the page needs an auth context.
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: null, loading: false }),
}));

/**
 * The reported failure: a visitor who knows the size of the pour but not what a
 * "mix part" is was asked for three figures with the placeholder "Specified
 * mix", pressed calculate, and got "3 fields still need a figure". Nothing was
 * calculated and the page offered no way to learn what to type.
 *
 * These tests pin the fix from the visitor's side: the mix is answered by
 * choosing a ratio, every opaque field explains itself, and a dimension-only
 * visitor gets a real takeoff instead of a wall of errors.
 */

function renderCalculator() {
  render(
    <MemoryRouter>
      <ConcreteTakeoffCalculator />
    </MemoryRouter>,
  );
}

function enterDimensions() {
  fireEvent.change(screen.getByRole("textbox", { name: "Slab length" }), {
    target: { value: "5" },
  });
  fireEvent.change(screen.getByRole("textbox", { name: "Slab width" }), {
    target: { value: "4" },
  });
  fireEvent.change(screen.getByRole("textbox", { name: "Slab thickness" }), {
    target: { value: "0.15" },
  });
}

describe("concrete takeoff input guidance", () => {
  it("offers the mix as a ratio instead of three unexplained parts", () => {
    renderCalculator();
    const ratio = screen.getByRole("combobox", {
      name: /Concrete mix ratio/i,
    });
    expect(ratio).toBeInTheDocument();
    // The usual structural mix is already selected, so the field is answered.
    expect(ratio).toHaveValue("1:2:4");
    expect(
      screen.getByText(/Cement : sand : aggregate = 1 : 2 : 4/),
    ).toBeInTheDocument();
  });

  it("explains the fields a first-time visitor cannot answer", () => {
    renderCalculator();
    // The three parts, the allowance and the bag size each carry a helper.
    expect(
      screen.getByTestId("field-helper-mix-cement-parts"),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("field-helper-mix-coarse-aggregate-parts"),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("field-helper-concrete-waste-allowance"),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("field-helper-cement-bag-size"),
    ).toBeInTheDocument();
  });

  it("no longer shows a bare 'Specified mix' placeholder", () => {
    renderCalculator();
    const placeholders = screen
      .getAllByRole("spinbutton")
      .map((input) => input.getAttribute("placeholder"));
    expect(placeholders).not.toContain("Specified mix");
  });

  it("calculates for a visitor who only enters the dimensions", () => {
    renderCalculator();
    enterDimensions();
    fireEvent.click(
      screen.getByRole("button", { name: /Calculate concrete takeoff/i }),
    );
    // A real takeoff, not "fields still need a figure".
    expect(screen.queryByText(/still need a figure/i)).not.toBeInTheDocument();
    expect(screen.getAllByText(/m³/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/bags/i).length).toBeGreaterThan(0);
  });

  it("lets a visitor change the ratio and still get a takeoff", () => {
    renderCalculator();
    enterDimensions();
    fireEvent.change(
      screen.getByRole("combobox", { name: /Concrete mix ratio/i }),
      { target: { value: "1:3:6" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Calculate concrete takeoff/i }),
    );
    // The chosen ratio stays on screen and the takeoff still comes back.
    expect(
      screen.getByRole("combobox", { name: /Concrete mix ratio/i }),
    ).toHaveValue("1:3:6");
    expect(screen.queryByText(/still need a figure/i)).not.toBeInTheDocument();
    expect(screen.getAllByText(/bags/i).length).toBeGreaterThan(0);
  });
});
