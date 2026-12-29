/**
 * The roof card in the site's other languages (2026-12-29).
 *
 * A visitor who reads French, Arabic or Japanese gets the four settings, the
 * drawing controls and the take-off in their own language, and the figures keep
 * their digits and decimal separator. Every string the card routes through t()
 * must exist in every locale, or the card quietly falls back to English.
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { emptyPreset, addRoom } from "@/lib/plans/preset-document";
import RoofStudioPanel from "./RoofStudioPanel";

const LOCALES = readdirSync(join(__dirname, "../../lib/i18n/locales"))
  .filter((name) => name.endsWith(".json"))
  .map((name) => name.replace(".json", ""));

const dictionary = (lang: string) =>
  JSON.parse(
    readFileSync(
      join(__dirname, `../../lib/i18n/locales/${lang}.json`),
      "utf8",
    ),
  ) as Record<string, string>;

const active: { t: (key: string) => string } = { t: (key) => key };
vi.mock("@/lib/i18n", () => ({
  useLanguage: () => active,
}));
vi.mock("@/lib/plans/roof-rates", () => ({
  resolveRoofTakeoffRates: async () => ({ rates: {}, missing: [], source: "" }),
}));

const plan = () => {
  let doc = emptyPreset("12 Adeola Street", "NG");
  doc = addRoom(doc, {
    id: "r1",
    name: "Living",
    spaceType: "living_room",
    x: 0,
    y: 0,
    w: 6,
    h: 4,
    ceilingM: 3,
  });
  return doc;
};

/** Every string the card asks the translator for. */
const usedStrings = (): string[] => {
  const source = readFileSync(join(__dirname, "RoofStudioPanel.tsx"), "utf8");
  const found = new Set<string>();
  for (const match of source.matchAll(/\bt\("([^"]{1,200})"\)/g)) {
    found.add(match[1]);
  }
  return [...found];
};

describe("the roof card in every language", () => {
  it("has a translation for every string it shows, in all of them", () => {
    expect(LOCALES.length).toBeGreaterThanOrEqual(12);
    const missing: string[] = [];
    for (const lang of LOCALES) {
      const dict = dictionary(lang);
      for (const key of usedStrings()) {
        const value = dict[key];
        if (!value || !value.trim()) missing.push(`${lang}: ${key}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("draws the four settings in the visitor's language", () => {
    const fr = dictionary("fr");
    active.t = (key: string) => fr[key] ?? key;
    render(
      <RoofStudioPanel
        document={plan()}
        marketCode="NG"
        onRoofChange={() => {}}
      />,
    );
    expect(screen.getByLabelText(fr["Roof style"])).toBeInTheDocument();
    expect(screen.getByLabelText(fr["Roofing material"])).toBeInTheDocument();
    expect(screen.getByLabelText(fr["Eaves overhang"])).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: fr["Show roof plan"] }),
    ).toBeInTheDocument();
    // The take-off is named in French too, with its columns.
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText(fr["Roof take-off"])).toBeInTheDocument();
  });

  it("keeps Western digits and a full stop in the figures in Arabic", () => {
    const ar = dictionary("ar");
    active.t = (key: string) => ar[key] ?? key;
    render(
      <RoofStudioPanel
        document={plan()}
        marketCode="NG"
        onRoofChange={() => {}}
      />,
    );
    const summary = screen.getByTestId("roof-summary");
    // The measurements are the same numbers in every language.
    expect(summary.textContent).toContain(`m² ${ar["in plan"]}`);
    expect(summary.textContent).toMatch(/\d+\.\d m² /);
    expect(summary.textContent).not.toMatch(/[٠-٩]/);
    expect(summary.textContent).toContain("m²");
  });

  it("names every take-off line and figure in French", () => {
    const fr = dictionary("fr");
    active.t = (key: string) => fr[key] ?? key;
    render(
      <RoofStudioPanel
        document={plan()}
        marketCode="NG"
        onRoofChange={() => {}}
      />,
    );
    const table = screen.getByTestId("roof-takeoff");
    for (const name of [
      "Ridge caps",
      "Hip caps",
      "Fascia board",
      "Rafters",
      "Purlins",
      "Tie beams",
      "Downpipes",
    ]) {
      expect(table).toHaveTextContent(fr[name]);
    }
    expect(screen.getByTestId("roof-line-covering")).toHaveTextContent(
      fr["sheets"],
    );
    // No line keeps its English name.
    expect(table).not.toHaveTextContent("Ridge caps");
    expect(table).not.toHaveTextContent("Rafters");
    const summary = screen.getByTestId("roof-summary");
    expect(summary).toHaveTextContent(`m² ${fr["in plan"]}`);
    expect(summary).toHaveTextContent(`${fr["ridge"]} `);
    expect(summary).not.toHaveTextContent("in plan");
  });
});
