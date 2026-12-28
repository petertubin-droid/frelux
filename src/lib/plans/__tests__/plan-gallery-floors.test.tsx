/**
 * The gallery a visitor opens shows every floor of a multi-storey plan.
 *
 * The geometry can carry three floors and the page still show one if the card
 * draws the wrong thing; this renders the real gallery card by card.
 */
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({ marketCode: "NG" }),
}));
vi.mock("@/lib/home/market-sample-rates", () => ({
  marketSampleResolver: () => new Promise(() => {}),
}));

import PlanGallery from "@/components/plans/PlanGallery";
import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";

function show(key: string) {
  const programme = BUILDING_TYPE_CATALOGUE.find((p) => p.key === key)!;
  const plans = buildPlanSpecifications(programme, "NG");
  const view = render(
    <MemoryRouter>
      <PlanGallery plans={plans} typeKey={key} />
    </MemoryRouter>,
  );
  return { plans, view };
}

describe("the plan gallery shows every floor", () => {
  it.each([
    ["4br-duplex", 2],
    ["5br-duplex", 2],
    ["2br-maisonette", 2],
    ["4br-terrace", 3],
    ["4br-townhouse", 3],
    ["mixed-use-block", 2],
  ])("draws %s on %i floors in every card", (key, storeys) => {
    const { plans, view } = show(key);
    expect(plans).toHaveLength(6);
    // One drawing per card, plus the editor's live drawing of the card that
    // opens first; every one carries a panel for every floor.
    const sheets = [...view.container.querySelectorAll("svg")].filter(
      (svg) =>
        (svg.textContent ?? "").includes("GROUND FLOOR PLAN") &&
        !svg.parentElement?.closest("svg"),
    );
    expect(sheets).toHaveLength(plans.length + 1);
    for (const sheet of sheets) {
      const text = sheet.textContent ?? "";
      expect(text).toContain("FIRST FLOOR PLAN");
      if (storeys === 3) expect(text).toContain("SECOND FLOOR PLAN");
      else expect(text).not.toContain("SECOND FLOOR PLAN");
    }
  });

  it("draws a bungalow on its ground floor alone", () => {
    const { container } = show("3br-bungalow").view;
    expect(container.textContent).not.toContain("FIRST FLOOR PLAN");
  });
});
