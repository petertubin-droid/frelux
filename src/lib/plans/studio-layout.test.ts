/**
 * The Plan Studio window: which panes sit side by side, how wide each is, and
 * how the drawer's groups open and close (2026-12-21 redesign).
 */
import { describe, expect, it } from "vitest";

import {
  COMPACT_RAIL_PX,
  INSPECTOR_GROUPS,
  PAGE_THREE_MIN_PX,
  pageColumns,
  pageGridColumns,
  pageRailShowsLabels,
  defaultInspectorState,
  effectiveInspectorState,
  openForSelection,
  railShowsLabels,
  rulerTicks,
  setAllInspectorGroups,
  studioGridStyle,
  inspectorStartsOpen,
  workspaceBoardHeight,
  autoWorkspaceFromMedia,
  resolveWorkspace,
  AUTO_WORKSPACE_QUERIES,
  toggleInspectorGroup,
  workspaceDrawerWidth,
  workspaceLayout,
  workspaceRailWidth,
} from "./studio-layout";

const PHONE = { width: 390, height: 844, touch: true };
const ROTATED = { width: 844, height: 390, touch: true };
const TABLET = { width: 1024, height: 768 };
const DESKTOP = { width: 1440, height: 900 };
const LAPTOP = { width: 1280, height: 800 };

describe("landscape workspace layout", () => {
  it("puts tools, board and drawer side by side on anything wider than tall", () => {
    expect(workspaceLayout(DESKTOP)).toBe("columns");
    expect(workspaceLayout(LAPTOP)).toBe("columns");
    expect(workspaceLayout(TABLET)).toBe("columns");
    expect(workspaceLayout(ROTATED)).toBe("columns");
  });

  it("stacks only on an upright phone", () => {
    expect(workspaceLayout(PHONE)).toBe("stacked");
  });

  it("keeps the board the widest pane in every side-by-side layout", () => {
    for (const viewport of [DESKTOP, LAPTOP, TABLET, ROTATED]) {
      const board =
        viewport.width -
        workspaceRailWidth(viewport) -
        workspaceDrawerWidth(viewport);
      expect(board).toBeGreaterThan(workspaceDrawerWidth(viewport));
    }
  });

  it("gives a rotated phone an icon palette and a narrower drawer", () => {
    expect(workspaceRailWidth(ROTATED)).toBe(56);
    expect(workspaceDrawerWidth(ROTATED)).toBeGreaterThanOrEqual(260);
    expect(workspaceDrawerWidth(ROTATED)).toBeLessThanOrEqual(320);
    expect(railShowsLabels(ROTATED, true)).toBe(false);
  });

  it("shows palette labels where there is room", () => {
    expect(railShowsLabels(DESKTOP, true)).toBe(true);
    expect(railShowsLabels(DESKTOP, false)).toBe(true);
    expect(railShowsLabels(PHONE, false)).toBe(false);
    expect(railShowsLabels(PHONE, true)).toBe(false);
  });

  it("writes a three-column grid with the board height for the window", () => {
    const style = studioGridStyle(LAPTOP, true);
    expect(style.gridTemplateColumns).toBe("200px minmax(0, 1fr) 320px");
    expect(style["--studio-board-h"]).toContain("100dvh");
    const wide = studioGridStyle({ width: 1920, height: 1080 }, true);
    expect(wide.gridTemplateColumns).toBe("200px minmax(0, 1fr) 360px");
  });

  it("writes stacked rows on an upright phone and nothing outside the workspace", () => {
    expect(studioGridStyle(PHONE, true).gridTemplateRows).toBe(
      "auto fit-content(58%) minmax(0, 1fr)",
    );
    expect(studioGridStyle(DESKTOP, false)).toEqual({});
  });
});

describe("inspector groups", () => {
  it("starts with every group open", () => {
    const state = defaultInspectorState();
    for (const group of INSPECTOR_GROUPS) expect(state[group.id]).toBe(true);
  });

  it("toggles one group without touching the others", () => {
    const next = toggleInspectorGroup(defaultInspectorState(), "plot");
    expect(next.plot).toBe(false);
    expect(next.walls && next.rooms && next.checks && next.library).toBe(true);
    expect(toggleInspectorGroup(next, "plot").plot).toBe(true);
  });

  it("expands and collapses every group", () => {
    expect(Object.values(setAllInspectorGroups(false)).every((v) => !v)).toBe(
      true,
    );
    expect(Object.values(setAllInspectorGroups(true)).every(Boolean)).toBe(
      true,
    );
  });

  it("opens the group that edits what was chosen on the board", () => {
    const closed = setAllInspectorGroups(false);
    expect(openForSelection(closed, { room: true }).rooms).toBe(true);
    expect(openForSelection(closed, { wall: true }).walls).toBe(true);
    expect(openForSelection(closed, {})).toBe(closed);
    const open = defaultInspectorState();
    expect(openForSelection(open, { room: true })).toBe(open);
  });

  it("opens every group while the tutorial runs and restores them after", () => {
    const closed = setAllInspectorGroups(false);
    expect(
      Object.values(effectiveInspectorState(closed, true)).every(Boolean),
    ).toBe(true);
    expect(effectiveInspectorState(closed, false)).toBe(closed);
  });
});

describe("ruler ticks", () => {
  it("marks every tenth pixel and every fifth tick as major", () => {
    const ticks = rulerTicks(100);
    expect(ticks).toHaveLength(11);
    expect(ticks.filter((tick) => tick.major).map((tick) => tick.at)).toEqual([
      0, 50, 100,
    ]);
  });

  it("returns nothing for an empty or invalid ruler", () => {
    expect(rulerTicks(0)).toEqual([]);
    expect(rulerTicks(-5)).toEqual([]);
    expect(rulerTicks(Number.NaN)).toEqual([]);
    expect(rulerTicks(100, 0)).toEqual([]);
  });
});

describe("page window layout (measured by the window, not the screen)", () => {
  it("keeps the full palette and inspector only in a wide window", () => {
    expect(pageColumns(1300)).toBe("three");
    expect(pageColumns(PAGE_THREE_MIN_PX)).toBe("three");
    expect(pageGridColumns("three")).toBe("200px minmax(0, 1fr) 340px");
  });

  it("drops to captioned icons beside the site navigation before squeezing the board", () => {
    // A 1440 px screen less the ~300 px side navigation.
    expect(pageColumns(1060)).toBe("three-compact");
    expect(pageGridColumns("three-compact")).toBe(
      `${COMPACT_RAIL_PX}px minmax(0, 1fr) 300px`,
    );
    expect(pageRailShowsLabels("three-compact", false)).toBe(false);
  });

  it("puts the inspector under the board in a medium window", () => {
    expect(pageColumns(800)).toBe("two");
    expect(pageGridColumns("two")).toBe(`${COMPACT_RAIL_PX}px minmax(0, 1fr)`);
  });

  it("stacks narrow and unmeasured windows in one column that cannot grow", () => {
    expect(pageColumns(500)).toBe("stacked");
    expect(pageColumns(0)).toBe("stacked");
    expect(pageColumns(Number.NaN)).toBe("stacked");
    expect(pageGridColumns("stacked")).toBe("minmax(0, 1fr)");
  });

  it("captions the stacked palette with names off a phone, icons on one", () => {
    expect(pageRailShowsLabels("stacked", false)).toBe(true);
    expect(pageRailShowsLabels("stacked", true)).toBe(false);
    expect(pageRailShowsLabels("three", true)).toBe(true);
  });
});

describe("CAD workspace (2026-12-26)", () => {
  it("starts the inspector closed only on a rotated phone", () => {
    expect(inspectorStartsOpen(ROTATED)).toBe(false);
    expect(inspectorStartsOpen(LAPTOP)).toBe(true);
    expect(inspectorStartsOpen(DESKTOP)).toBe(true);
    expect(inspectorStartsOpen({ width: 1180, height: 820 })).toBe(true);
  });

  it("drops the inspector column when it is closed and gives the canvas the width", () => {
    expect(studioGridStyle(LAPTOP, true, false).gridTemplateColumns).toBe(
      "200px minmax(0, 1fr)",
    );
    expect(studioGridStyle(ROTATED, true, false).gridTemplateColumns).toBe(
      "56px minmax(0, 1fr)",
    );
    expect(studioGridStyle(ROTATED, true, true).gridTemplateColumns).toMatch(
      /^56px minmax\(0, 1fr\) \d+px$/,
    );
  });

  it("keeps the floor row on screen on a desktop and gives a phone the height", () => {
    expect(workspaceBoardHeight(LAPTOP)).toBe(
      "min(calc(100dvh - 11.5rem), 760px)",
    );
    expect(workspaceBoardHeight(PHONE)).toBe("clamp(270px, 47dvh, 450px)");
    expect(
      workspaceBoardHeight({ width: 980, height: 1900, touch: true }),
    ).toBe("clamp(270px, 47dvh, 450px)");
    expect(
      workspaceBoardHeight({ width: 1080, height: 2200, touch: true }),
    ).toBe("min(calc(100dvh - 11.5rem), 600px)");
    expect(workspaceBoardHeight(ROTATED)).toBe("calc(100dvh - 4.25rem)");
    expect(studioGridStyle(ROTATED, true)["--studio-board-h"]).toBe(
      "calc(100dvh - 4.25rem)",
    );
  });

  it("opens automatically for a desktop or a landscape touch screen only", () => {
    expect(autoWorkspaceFromMedia((q) => q === AUTO_WORKSPACE_QUERIES[0])).toBe(
      true,
    );
    expect(autoWorkspaceFromMedia((q) => q === AUTO_WORKSPACE_QUERIES[1])).toBe(
      true,
    );
    expect(autoWorkspaceFromMedia(() => false)).toBe(false);
    expect(
      autoWorkspaceFromMedia(() => {
        throw new Error("no media");
      }),
    ).toBe(false);
  });

  it("lets the visitor's choice win over the automatic one", () => {
    expect(resolveWorkspace(null, true)).toBe(true);
    expect(resolveWorkspace(null, false)).toBe(false);
    expect(resolveWorkspace("off", true)).toBe(false);
    expect(resolveWorkspace("on", false)).toBe(true);
  });
});
