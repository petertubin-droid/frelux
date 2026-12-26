/**
 * Plan Studio's wall panels in another language. A French visitor reshaping a
 * wall or placing a door sees French controls, French wall directions and a
 * French "where" line, and the panels still work. The translator stands in
 * with the real French dictionary; the panels and plan logic are real.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const fr = JSON.parse(
  readFileSync(join(__dirname, "../../lib/i18n/locales/fr.json"), "utf8"),
) as Record<string, string>;
vi.mock("@/lib/i18n", () => ({
  useLanguage: () => ({ t: (key: string) => fr[key] ?? key, language: "fr" }),
}));

import { OpeningPlacer } from "./OpeningPlacer";
import {
  WallShapeTool,
  startShapeDraft,
  shapeDraftWithPoint,
} from "./WallShapeTool";
import { addWall } from "@/lib/plans/partition-walls";
import { addRoom, emptyPreset } from "@/lib/plans/preset-document";
import { pickWallPoint } from "@/lib/plans/wall-pick";
import type { PresetDocument } from "@/lib/plans/preset-document";

function seed() {
  let doc = emptyPreset("Test");
  doc = addRoom(doc, { id: "a", name: "Living", x: 0, y: 0, w: 4, h: 3 });
  doc = {
    ...doc,
    rooms: [{ ...doc.rooms[0], doors: 0, windows: 0, openings: [] }],
  };
  return addWall(doc, { x: 0, y: 5 }, { x: 6, y: 5 });
}

describe("Plan Studio wall panels in French", () => {
  it("the reshape panel offers Décaler/Couder/Arrondir and applies a shift", () => {
    const doc = seed();
    const wall = doc.partitions![0];
    const onApply = vi.fn();
    const { rerender } = render(
      <WallShapeTool
        wall={wall}
        draft={null}
        onDraftChange={() => {}}
        onApply={onApply}
      />,
    );
    expect(screen.getByText("Remodeler un tronçon")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Arrondir : un tronçon de ce mur" }),
    ).toBeTruthy();

    let draft = startShapeDraft(wall.id, "shift");
    rerender(
      <WallShapeTool
        wall={wall}
        draft={draft}
        onDraftChange={() => {}}
        onApply={onApply}
      />,
    );
    expect(screen.getByRole("status").textContent).toContain(
      "Touchez le mur là où le tronçon commence (A).",
    );
    draft = shapeDraftWithPoint(shapeDraftWithPoint(draft, 1000), 3000);
    rerender(
      <WallShapeTool
        wall={wall}
        draft={draft}
        onDraftChange={() => {}}
        onApply={onApply}
      />,
    );
    expect(screen.getByRole("radiogroup", { name: "Remodeler" })).toBeTruthy();
    expect(screen.getByLabelText("Le tronçon commence à")).toBeTruthy();
    expect(screen.getByLabelText("Décaler le tronçon de")).toBeTruthy();
    // Push direction is a French compass word, not "north"/"south".
    const push = screen.getByRole("button", {
      name: /^Pousser vers (nord|sud) ; passer à (nord|sud)$/,
    });
    expect(push).toBeTruthy();
    expect(screen.getByRole("status").textContent).toMatch(
      /^Tronçon de .* pièces de mur · longueur du mur/,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Appliquer : décaler" }),
    );
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Annuler" }).textContent).toBe(
      fr["Cancel"],
    );
  });

  it("the door/window placer speaks French and still places a door", () => {
    const doc = seed();
    const pick = pickWallPoint(
      { x: 2.05, y: 0 },
      {
        mode: "opening" as const,
        rooms: doc.rooms,
        walls: (doc as PresetDocument).partitions ?? [],
        toleranceM: 0.3,
      },
    )!;
    const onPlace = vi.fn();
    render(
      <OpeningPlacer
        pick={pick}
        document={doc}
        marketCode="NG"
        onPlace={onPlace}
        onCancel={() => {}}
      />,
    );
    expect(
      screen.getByRole("region", { name: "Placer une porte ou une fenêtre" }),
    ).toBeTruthy();
    expect(
      screen.getByText(/^Living, mur nord · 2\.05 m depuis l'angle ouest$/),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Porte" }));
    const type = screen.getByLabelText("Type de porte") as HTMLSelectElement;
    expect([...type.options].map((o) => o.textContent)).toEqual([
      "Un vantail",
      "Double (deux vantaux)",
      "Coulissante (deux panneaux)",
      "À galandage (glisse dans le mur)",
      "Pliante",
      "Arcade (sans porte)",
    ]);
    expect(screen.getByLabelText("Largeur de l'ouverture")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Placer la porte ici" }),
    );
    expect(onPlace).toHaveBeenCalledTimes(1);
  });
});

describe("Plan Studio wall panel translations", () => {
  const files = ["WallShapeTool.tsx", "OpeningPlacer.tsx"].map((f) =>
    readFileSync(join(__dirname, f), "utf8"),
  );
  const keys = [
    "wall shape: shift",
    "wall shape: bend",
    "wall shape: curve",
    "Opening",
    ...["door", "window", "opening"].flatMap((c) => [
      `Width of the ${c}`,
      `Position of the ${c} along the wall`,
      `Remove the ${c} from this wall`,
    ]),
    ...new Set(
      files.flatMap((s) =>
        [...s.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]),
      ),
    ),
  ];
  const slots = (s: string) =>
    [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();
  const dir = join(__dirname, "../../lib/i18n/locales");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    it(`${file} has every panel string with matching placeholders`, () => {
      const dict = JSON.parse(readFileSync(join(dir, file), "utf8")) as Record<
        string,
        string
      >;
      for (const key of keys) {
        expect(dict[key], `${file}: ${key}`).toBeTruthy();
        expect(slots(dict[key]), `${file}: ${key}`).toEqual(slots(key));
      }
    });
  }
});
