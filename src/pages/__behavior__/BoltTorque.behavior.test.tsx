import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BoltTorque from "@/pages/BoltTorque";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false })),
}));

/**
 * Bolt torque, as a visitor uses it, against figures worked by hand:
 *
 *   As = π/4 × (d − 0.9382p)², preload = As × proof stress,
 *   torque = K × preload × d
 *
 * M20 coarse (p 2.5) class 8.8 (580 MPa), K 0.20:
 *   As = π/4 × 17.6545² = 244.79 mm², preload 141.98 kN, torque 567.9 N·m.
 */

function renderPage() {
  return render(
    <MemoryRouter>
      <BoltTorque />
    </MemoryRouter>,
  );
}

const field = (label: string) =>
  screen.getByText(label).closest("label")!.querySelector("input, select") as
    HTMLInputElement | HTMLSelectElement;
const set = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const stat = (label: string) =>
  screen.getByText(label, { selector: "p" }).nextElementSibling as HTMLElement;

describe("Bolt Torque, worked by hand", () => {
  it("an M20 8.8 coarse bolt as received: 244.79 mm², 141.98 kN, 567.9 N·m", () => {
    renderPage();
    expect(stat("Stress area")).toHaveTextContent("244.79 mm²");
    expect(stat("Preload")).toHaveTextContent("141.98 kN");
    expect(stat("Torque")).toHaveTextContent("567.9 N·m");
    expect(stat("Proof stress")).toHaveTextContent("580 MPa");
  });

  it("an M16 10.9 lubricated bolt: 156.67 mm², 130.03 kN, 249.7 N·m", () => {
    renderPage();
    set("Diameter (mm)", "16");
    set("Property class", "10.9");
    set("Nut factor K", "0.12");
    expect(stat("Stress area")).toHaveTextContent("156.67 mm²");
    expect(stat("Preload")).toHaveTextContent("130.03 kN");
    expect(stat("Torque")).toHaveTextContent("249.7 N·m");
    expect(stat("Proof stress")).toHaveTextContent("830 MPa");
  });

  it("a typed fine pitch overrides the coarse table: M20 × 1.5 gives 629.9 N·m", () => {
    renderPage();
    set("Pitch (mm, blank for coarse)", "1.5");
    expect(stat("Stress area")).toHaveTextContent("271.50 mm²");
    expect(stat("Torque")).toHaveTextContent("629.9 N·m");
    set("Pitch (mm, blank for coarse)", "");
    expect(stat("Torque")).toHaveTextContent("567.9 N·m");
  });

  it("asks for the pitch of a diameter the coarse table does not list", () => {
    renderPage();
    set("Diameter (mm)", "22");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "No coarse pitch is tabulated for that diameter, so enter the pitch.",
    );
    set("Pitch (mm, blank for coarse)", "2.5");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("a blank diameter asks for the diameter, not the pitch", () => {
    renderPage();
    set("Diameter (mm)", "");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Diameter must be greater than zero.",
    );
    expect(
      screen.queryByText("Preload", { selector: "p" }),
    ).not.toBeInTheDocument();
  });

  it("rejects a nut factor outside 0.05–0.5", () => {
    renderPage();
    set("Nut factor K", "0.6");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Nut factor must sit between 0.05 and 0.5.",
    );
  });
});
