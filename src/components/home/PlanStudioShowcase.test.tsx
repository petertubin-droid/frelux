import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import PlanStudioShowcase from "./PlanStudioShowcase";

describe("PlanStudioShowcase", () => {
  it("introduces Plan Studio on the homepage and links to it", () => {
    render(
      <MemoryRouter>
        <PlanStudioShowcase />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("heading", { level: 2, name: /plan/i }),
    ).toBeInTheDocument();
    const links = screen.getAllByRole("link");
    expect(links.some((l) => l.getAttribute("href") === "/plan-studio")).toBe(
      true,
    );
    expect(
      links.some((l) => l.getAttribute("href") === "/floor-plan-ocr"),
    ).toBe(true);
  });

  it("does not present the illustration as a priced estimate", () => {
    const { container } = render(
      <MemoryRouter>
        <PlanStudioShowcase />
      </MemoryRouter>,
    );
    expect(container.textContent).not.toMatch(/₦|\$\s?\d|naira/i);
  });
});
