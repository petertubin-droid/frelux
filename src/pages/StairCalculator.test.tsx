/**
 * The staircase page.
 *
 * What a person lands on when they search "stair calculator": a layout they can
 * read at a glance (how many risers, how high each one is, the going and the
 * pitch), the code checks that layout passed, what it takes to build, and the
 * guide that answers the question in words.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import StairCalculator from "@/pages/StairCalculator";

const norm = (value?: string | null) => (value ?? "").replace(/\u00a0/g, " ");
const hasText = (needle: string) =>
  screen.queryAllByText((_, node) => norm(node?.textContent).includes(needle))
    .length > 0;

const renderPage = () =>
  render(
    <MemoryRouter>
      <StairCalculator />
    </MemoryRouter>,
  );

describe("StairCalculator", () => {
  it("lays out a 3 m rise as 15 risers and shows the going and pitch", () => {
    renderPage();
    expect(hasText("Staircase Calculator")).toBe(true);
    expect(hasText("Risers")).toBe(true);
    expect(hasText("15 at 200.0 mm")).toBe(true);
    expect(hasText("225.0 mm")).toBe(true);
    expect(hasText("41.6")).toBe(true);
    expect(hasText("150 mm")).toBe(true);
  });

  it("shows the code checks it passed, not just the numbers", () => {
    renderPage();
    expect(hasText("Going within the code")).toBe(true);
    expect(hasText("2R + G comfort rule")).toBe(true);
    expect(hasText("Pitch within the code")).toBe(true);
    expect(hasText("Waist deflection")).toBe(true);
  });

  it("measures the materials the stair takes to build", () => {
    renderPage();
    expect(hasText("Cement in 50 kg bags")).toBe(true);
    expect(hasText("Soffit, riser and side formwork")).toBe(true);
    expect(hasText("Binding wire")).toBe(true);
  });

  it("recomputes when the rise changes", () => {
    renderPage();
    const rise = screen.getByLabelText(/floor-to-floor height/i);
    fireEvent.change(rise, { target: { value: "2.7" } });
    expect(hasText("14 at 192.9 mm")).toBe(true);
    expect(hasText("15 at 200.0 mm")).toBe(false);
  });

  it("carries the guide and its questions", () => {
    renderPage();
    expect(hasText("How the staircase calculator works")).toBe(true);
    expect(hasText("How many steps is a 3 metre staircase?")).toBe(true);
    expect(hasText("What is the 2R + G rule?")).toBe(true);
  });

  it("keeps the engineer caveat visible", () => {
    renderPage();
    expect(hasText("structural engineer")).toBe(true);
  });
});
