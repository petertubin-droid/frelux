import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// Site-wide batch: the Design plans index. Market, SEO and the published-preset
// fetch are mocked; the catalogue and plan presets are real.

const market = vi.hoisted(() => ({ code: "NG" }));
vi.mock("@/lib/international/market-context", () => ({
  useMarket: () => ({ marketCode: market.code }),
}));
vi.mock("@/hooks/usePublishedPlanPresets", () => ({
  usePublishedPlanPresets: () => undefined,
}));
vi.mock("@/lib/seo", () => ({
  useSeo: () => undefined,
  useBreadcrumbJsonLd: () => undefined,
}));

import DesignPlans from "@/pages/DesignPlans";
import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { plansForProgramme } from "@/lib/plans/published-presets";

function renderPage() {
  return render(
    <MemoryRouter>
      <DesignPlans />
    </MemoryRouter>,
  );
}

describe("Design plans page behaviour", () => {
  it.each(["NG", "GB", "US"])(
    "every building type lists exactly six plans, two per tier in order (%s)",
    (code) => {
      market.code = code;
      renderPage();
      const cards = screen.getAllByRole("article");
      expect(cards).toHaveLength(BUILDING_TYPE_CATALOGUE.length);
      for (const card of cards) {
        const items = within(card).getAllByRole("listitem");
        expect(items, card.querySelector("h3")?.textContent ?? "").toHaveLength(6);
        const tiers = items.map((li) => li.querySelector("a span")?.textContent);
        expect(tiers).toEqual(["Economy", "Economy", "Standard", "Standard", "Luxury", "Luxury"].map((t) => expect.stringMatching(new RegExp(t, "i"))));
      }
      // The headline count is what is actually listed, not a hard-coded multiple.
      const total = screen.getAllByRole("listitem").length;
      expect(screen.getByText(new RegExp(`${BUILDING_TYPE_CATALOGUE.length} building types,\\s*${total} plans`))).toBeInTheDocument();
      expect(screen.getByText(new RegExp(`in\\s+${code}`))).toBeInTheDocument();
    },
  );

  it("each plan links to the estimator with that plan and type loaded, and states its real figures", () => {
    market.code = "NG";
    renderPage();
    const type = BUILDING_TYPE_CATALOGUE[0];
    const plans = plansForProgramme(type, "NG");
    const card = screen.getAllByRole("article")[0];
    expect(within(card).getByRole("link", { name: type.label })).toHaveAttribute("href", `/building-types/${type.key}`);
    for (const plan of plans) {
      const link = card.querySelector(`a[href="/build-to-roof-estimator?plan=${plan.id}&type=${type.key}"]`);
      expect(link, plan.id).not.toBeNull();
      const li = link!.closest("li") as HTMLElement;
      const openings = plan.openings.reduce((n, o) => n + o.quantity, 0);
      expect(li.textContent).toContain(`${Math.round(plan.floorAreaM2)} m²`);
      expect(li.textContent).toContain(`${plan.rooms.length} spaces`);
      expect(li.textContent).toContain(`${openings} openings`);
      expect(li.textContent).toContain(`${plan.footprint.lengthM} × ${plan.footprint.widthM} m`);
      expect(plan.floorAreaM2).toBeGreaterThan(0);
      expect(openings).toBeGreaterThan(0);
    }
    expect(within(card).getByRole("link", { name: /see the six drawings/i })).toHaveAttribute("href", `/building-types/${type.key}`);
  });

  it("plan ids are unique across the page, so no two rows open the same plan", () => {
    market.code = "NG";
    renderPage();
    const hrefs = [...document.querySelectorAll('a[href^="/build-to-roof-estimator"]')].map((a) => a.getAttribute("href"));
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});

describe("Design plans: Track My Build link", () => {
  it("after choosing a plan, the visitor is pointed to tracking the build's spending", async () => {
    renderPage();
    const box = await screen.findByTestId("track-my-build-link");
    const link = within(box).getByRole("link", { name: "Track My Build" });
    expect(link.getAttribute("href")).toBe("/track-my-build");
    expect(box.textContent).toMatch(/Chosen a plan and started building\?/);
  });
});
