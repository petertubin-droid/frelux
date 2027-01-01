import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import EmbedPromo from "@/components/home/EmbedPromo";
import { EMBED_CALCULATORS } from "@/embed/embed-config";

/**
 * Regression guard for the homepage embed section. It must stay a signpost:
 * one link to each main calculator page, and none of the calculators' own
 * content (fields, results, units, engines or the embed frame) copied in.
 * The expected links come from the embed config, not from the component, so
 * a calculator dropped or re-pathed in the section fails here.
 */

const SOURCE = readFileSync(join(__dirname, "EmbedPromo.tsx"), "utf8");

const renderSection = () =>
  render(
    <MemoryRouter>
      <EmbedPromo />
    </MemoryRouter>,
  );

describe("EmbedPromo regression: links to the main calculators", () => {
  it("links once to each main calculator page, by its full name", () => {
    renderSection();
    const section = screen.getByTestId("embed-promo");
    const hrefs = within(section)
      .getAllByRole("link")
      .map((a) => a.getAttribute("href"));
    for (const calc of EMBED_CALCULATORS) {
      const link = within(section).getByRole("link", { name: calc.title });
      expect(link.getAttribute("href")).toBe(calc.path);
      expect(hrefs.filter((h) => h === calc.path), `${calc.path} linked once`).toHaveLength(1);
    }
  });

  it("uses plain in-app links to the calculator pages, not the embed frame", () => {
    renderSection();
    for (const link of screen.getAllByRole("link")) {
      const href = link.getAttribute("href") ?? "";
      expect(href.startsWith("/")).toBe(true);
      expect(href).not.toMatch(/^\/embed\//);
      expect(href).not.toMatch(/utm_|[?#]/);
      expect(link.getAttribute("target")).toBeNull();
    }
  });
});

describe("EmbedPromo regression: no embedded or duplicated calculator", () => {
  it("renders no frame, form, field or control", () => {
    const { container } = renderSection();
    expect(
      container.querySelector("iframe, object, embed, form, input, select, textarea, button, output, script"),
    ).toBeNull();
    for (const role of ["textbox", "spinbutton", "combobox", "slider", "button", "tab", "tablist"]) {
      expect(screen.queryAllByRole(role, { hidden: true }), role).toHaveLength(0);
    }
  });

  it("shows no quantities, units or calculator actions", () => {
    const { container } = renderSection();
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/\d/);
    expect(text).not.toMatch(/m²|m³|ft²|ft³|sq ?ft|\bbags?\b|\bkg\b|\btonnes?\b/i);
    expect(text).not.toMatch(/\b(calculate|reset|wall length|wall height|thickness|you need)\b/i);
  });

  it("imports no calculator engine, embed widget or embed config", () => {
    const imports = [...SOURCE.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1]);
    expect(imports.sort()).toEqual(
      ["@/components/ui/Container", "@/lib/i18n", "lucide-react", "react-router-dom"].sort(),
    );
    expect(SOURCE).not.toMatch(/import\(/);
    expect(SOURCE).not.toMatch(/<iframe|srcDoc|dangerouslySetInnerHTML/);
  });
});
