import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import PlanStudioShowcase from "./PlanStudioShowcase";
import { PLAN_STUDIO_ABOUT } from "@/content/plan-studio";

describe("About Plan Studio on the homepage band", () => {
  it("carries the tool's scope and method, closed until asked for", () => {
    render(
      <MemoryRouter>
        <PlanStudioShowcase />
      </MemoryRouter>,
    );
    const about = screen.getByTestId("home-plan-studio-about") as HTMLDetailsElement;
    expect(about.open).toBe(false);
    expect(about.textContent).toContain(PLAN_STUDIO_ABOUT.scope);
    expect(about.textContent).toContain(PLAN_STUDIO_ABOUT.methodology ?? "");
    fireEvent.click(within(about).getByText(/About Plan Studio/));
    const link = within(about).getByRole("link", {
      name: "Read the full method and assumptions",
    });
    expect(link.getAttribute("href")).toBe("/plan-studio#studio-about");
  });
});
