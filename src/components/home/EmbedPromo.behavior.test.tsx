import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import EmbedPromo, {
  EMBED_PROMO_CALCULATORS,
  EMBED_PROMO_PAGE_PATH,
} from "@/components/home/EmbedPromo";
import { EMBED_CALCULATORS, EMBED_PAGE_PATH } from "@/embed/embed-config";

const wrap = () =>
  render(
    <MemoryRouter>
      <EmbedPromo />
    </MemoryRouter>,
  );

describe("EmbedPromo on the homepage", () => {
  it("speaks to site owners and sends them to the embed page", () => {
    wrap();
    const section = screen.getByRole("region", {
      name: /Put FRELUX calculators on your website/i,
    });
    expect(within(section).getByText(/For site owners/i)).toBeTruthy();
    const cta = within(section).getByRole("link", { name: /Get the embed code/i });
    expect(cta.getAttribute("href")).toBe("/embed-calculator");
  });

  it("is not a calculator: no fields, buttons, frames or results", () => {
    const { container } = wrap();
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
    expect(screen.queryAllByRole("spinbutton")).toHaveLength(0);
    expect(screen.queryAllByRole("combobox")).toHaveLength(0);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(container.querySelector("iframe, input, select, textarea, form")).toBeNull();
    expect(container.querySelector("script")).toBeNull();
  });

  it("keeps the frame preview decorative and out of the accessibility tree", () => {
    wrap();
    const preview = screen.getByTestId("embed-promo-preview");
    expect(preview.getAttribute("aria-hidden")).toBe("true");
    expect(preview.className).toContain("pointer-events-none");
    // The tab labels are only drawn; none of them is a control or a link.
    expect(within(preview).queryAllByRole("link", { hidden: true })).toHaveLength(0);
    expect(within(preview).getByText("Blocks")).toBeTruthy();
  });

  it("points people doing their own build to the full calculators", () => {
    wrap();
    for (const calc of EMBED_PROMO_CALCULATORS) {
      const link = screen.getByRole("link", { name: calc.title });
      expect(link.getAttribute("href")).toBe(calc.path);
    }
    // Four calculator links plus the embed page: nothing else competes.
    expect(screen.getAllByRole("link")).toHaveLength(EMBED_PROMO_CALCULATORS.length + 1);
  });

  it("lists exactly the calculators the embed frame holds", () => {
    expect(EMBED_PROMO_PAGE_PATH).toBe(EMBED_PAGE_PATH);
    expect(EMBED_PROMO_CALCULATORS.map(({ key, label, title, path }) => ({ key, label, title, path }))).toEqual(
      EMBED_CALCULATORS.map(({ key, label, title, path }) => ({ key, label, title, path })),
    );
  });
});

describe("EmbedPromo placement", () => {
  const home = readFileSync(join(__dirname, "..", "..", "pages", "Home.tsx"), "utf8");
  const at = (tag: string) => {
    const i = home.indexOf(tag);
    expect(i, `${tag} is on the homepage`).toBeGreaterThan(-1);
    return i;
  };

  it("loads lazily, in its own chunk", () => {
    expect(home).toMatch(/const EmbedPromo = lazy\(\s*\(\) => import\("@\/components\/home\/EmbedPromo"\)/);
    expect(home).not.toMatch(/import EmbedPromo from/);
  });

  it("sits below every calculator section and above the FAQ", () => {
    const promo = at("<EmbedPromo />");
    for (const before of [
      "<FlagshipToolsSection />",
      "<WorkedSamples />",
      "<BuildStageDirectory />",
      "<HomeConverter />",
      "<BuildingCostTable />",
    ]) {
      expect(at(before)).toBeLessThan(promo);
    }
    expect(promo).toBeLessThan(at("<FaqSection"));
  });

  it("does not load the embed frame or its bundle on the homepage", () => {
    expect(home).not.toContain("/embed/block-calculator");
    expect(home).not.toContain("@/embed/");
  });
});
