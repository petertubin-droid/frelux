import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import {
  PLAN_STUDIO_GESTURES,
  PLAN_STUDIO_SHORTCUTS,
  PLAN_STUDIO_TUTORIAL,
  TUTORIAL_STORAGE_KEY,
  readTutorialState,
  tutorialBody,
  tutorialSteps,
  writeTutorialState,
} from "@/content/plan-studio-tutorial";

const ROOT = join(__dirname, "../../..");
const source = [
  "src/pages/PlanStudio.tsx",
  "src/components/plans/WallInspector.tsx",
  "src/components/plans/RoomWallPanel.tsx",
  ...readdirSync(join(__dirname, "../../components/plans/studio"))
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => `src/components/plans/studio/${file}`),
]
  .map((file) => readFileSync(join(ROOT, file), "utf8"))
  .join("\n");

describe("the Plan Studio tutorial steps", () => {
  it("have unique ids and a body for every screen they are shown on", () => {
    const ids = PLAN_STUDIO_TUTORIAL.map((step) => step.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const mode of ["desktop", "touch"] as const) {
      for (const step of tutorialSteps(mode)) {
        expect(
          tutorialBody(step, mode).length,
          `${step.id} on ${mode}`,
        ).toBeGreaterThan(40);
      }
    }
  });

  it("give phones and desktops different instructions where the hands differ", () => {
    const board = PLAN_STUDIO_TUTORIAL.find((step) => step.id === "board")!;
    expect(board.desktop).toMatch(/Ctrl \+ wheel/);
    expect(board.touch).toMatch(/Pinch/);
    expect(board.touch).not.toMatch(/Ctrl|Alt|wheel/);
    expect(tutorialSteps("desktop").map((s) => s.id)).toContain("shortcuts");
    expect(tutorialSteps("touch").map((s) => s.id)).not.toContain("shortcuts");
    expect(tutorialSteps("touch").map((s) => s.id)).toContain("precision");
  });

  it("point only at anchors the page carries", () => {
    for (const step of PLAN_STUDIO_TUTORIAL) {
      expect(step.targets.length).toBeGreaterThan(0);
      for (const target of step.targets) {
        expect(source, `${step.id} → ${target}`).toContain(
          `data-tutorial="${target}"`,
        );
      }
    }
  });

  it("name controls by the labels the page shows", () => {
    for (const label of [
      "Add room",
      "Add staircase",
      "New blank preset",
      "Read a plan photo",
      "Draw wall",
      "Add floor",
      "Full screen",
      "Landscape",
      "Show 3D shell",
      "Use in the calculators",
      "Export JSON",
      "Import JSON",
      "Export PDF",
      "Plot and walls",
      "Selected room",
      "Doors and windows",
      "Live cost",
      "Checks",
    ]) {
      expect(source, label).toContain(label);
    }
  });

  it("list the shortcuts the board actually handles", () => {
    const keys = PLAN_STUDIO_SHORTCUTS.map((item) => item.keys).join(" ");
    for (const key of [
      "Arrows",
      "Alt + arrows",
      "Ctrl + D",
      "Delete",
      "Escape",
      "Ctrl + Z",
      "Ctrl + Y",
      "[ and ]",
    ]) {
      expect(keys).toContain(key);
    }
    expect(PLAN_STUDIO_GESTURES.some((item) => /pinch/i.test(item.keys))).toBe(
      true,
    );
  });

  it("promise no single country's currency", () => {
    const copy = JSON.stringify(PLAN_STUDIO_TUTORIAL);
    expect(copy).not.toMatch(/naira|₦|NGN|\$\d/i);
  });
});

describe("whether the tour has been seen", () => {
  beforeEach(() => localStorage.clear());

  it("starts unseen and remembers done or dismissed", () => {
    expect(readTutorialState()).toBe("unseen");
    writeTutorialState("dismissed");
    expect(readTutorialState()).toBe("dismissed");
    writeTutorialState("done");
    expect(localStorage.getItem(TUTORIAL_STORAGE_KEY)).toBe("done");
  });

  it("treats anything else as unseen", () => {
    localStorage.setItem(TUTORIAL_STORAGE_KEY, "maybe");
    expect(readTutorialState()).toBe("unseen");
  });
});
