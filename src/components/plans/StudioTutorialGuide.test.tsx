import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

import StudioTutorialGuide from "./StudioTutorialGuide";
import { tutorialBody, tutorialSteps } from "@/content/plan-studio-tutorial";

const steps = tutorialSteps("desktop");

function renderGuide(onShowStep = vi.fn()) {
  render(
    <StudioTutorialGuide
      mode="desktop"
      onModeChange={() => {}}
      onShowStep={onShowStep}
    />,
  );
  const list = screen.getByRole("list", { name: "Tutorial steps" });
  const items = within(list).getAllByRole("listitem");
  const header = (index: number) =>
    within(items[index]).getByRole("button", {
      name: `Tutorial step ${index + 1}`,
    });
  return { list, items, header, onShowStep };
}

describe("the written Plan Studio tutorial", () => {
  it("is a single-column list, not a grid", () => {
    const { list, items } = renderGuide();
    expect(list.className).not.toMatch(/grid/);
    expect(items).toHaveLength(steps.length);
  });

  it("opens and highlights the first step to begin with", () => {
    const { items, header } = renderGuide();
    expect(header(0).getAttribute("aria-expanded")).toBe("true");
    expect(items[0].dataset.active).toBe("true");
    expect(items.filter((item) => item.dataset.active === "true")).toHaveLength(
      1,
    );
  });

  it("highlights the clicked step and closes the one that was open", () => {
    const { items, header } = renderGuide();
    fireEvent.click(header(3));
    expect(header(3).getAttribute("aria-expanded")).toBe("true");
    expect(items[3].dataset.active).toBe("true");
    expect(items[0].dataset.active).toBeUndefined();
    expect(header(0).getAttribute("aria-expanded")).toBe("false");
    expect(
      within(items[3]).getByText(tutorialBody(steps[3], "desktop")),
    ).toBeTruthy();
  });

  it("opens a step when its title row is clicked", () => {
    const { items, header } = renderGuide();
    fireEvent.click(within(items[2]).getByText(steps[2].title));
    expect(header(2).getAttribute("aria-expanded")).toBe("true");
    expect(items[2].dataset.active).toBe("true");
  });

  it("does not give a step the name of a board control", () => {
    renderGuide();
    expect(screen.queryAllByRole("button", { name: /Add room/ })).toHaveLength(
      0,
    );
    expect(screen.queryAllByRole("button", { name: /Add floor/ })).toHaveLength(
      0,
    );
  });

  it("closes an open step when it is clicked again", () => {
    const { items, header } = renderGuide();
    fireEvent.click(header(0));
    expect(header(0).getAttribute("aria-expanded")).toBe("false");
    expect(items.some((item) => item.dataset.active === "true")).toBe(false);
  });

  it("keeps every step's text in the page for crawlers, hiding closed ones", () => {
    const { items } = renderGuide();
    steps.forEach((step, index) => {
      const region = items[index].querySelector(
        '[role="region"]',
      ) as HTMLElement;
      expect(region.textContent).toContain(tutorialBody(step, "desktop"));
      expect(region.hidden).toBe(index !== 0);
    });
  });

  it("starts the guided tour at the open step", () => {
    const { items, header, onShowStep } = renderGuide();
    fireEvent.click(header(5));
    fireEvent.click(
      within(items[5]).getByRole("button", {
        name: "Show me step 6 on the board",
      }),
    );
    expect(onShowStep).toHaveBeenCalledWith(5);
  });
});
