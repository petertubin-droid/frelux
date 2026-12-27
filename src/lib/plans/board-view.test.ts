/**
 * How the board is framed at each size of screen.
 *
 * The three complaints were: a border on a phone, a height cap that turned a
 * rotated phone's board into a strip, and no way to take the screen on a
 * desktop. Each rule is pinned here, including the one that must not regress:
 * a phone never gets a border, and a desktop always does.
 */
import { describe, expect, it } from "vitest";
import {
  DESKTOP_NOTE,
  boardFrameClass,
  boardHeightClass,
  boardHeightStyle,
  boardFrameStyle,
  customBoardHeight,
  BOARD_HEIGHTS,
  drawerSectionClass,
  WORKSPACE_FRAME_CLASS,
  isDesktop,
  isPhone,
  isRotatedPhone,
  showDesktopNote,
  type Viewport,
  canUseLandscape,
  LANDSCAPE_FRAME_CLASS,
} from "./board-view";

const phone: Viewport = { width: 390, height: 844, touch: true };
const rotated: Viewport = { width: 844, height: 390, touch: true };
const tablet: Viewport = { width: 834, height: 1112, touch: true };
const desktop: Viewport = { width: 1440, height: 900, touch: false };

describe("viewport classification", () => {
  it("knows a phone, a rotated phone and a desktop apart", () => {
    expect(isPhone(phone)).toBe(true);
    expect(isPhone(tablet)).toBe(false);
    expect(isRotatedPhone(rotated)).toBe(true);
    expect(isRotatedPhone(phone)).toBe(false);
    expect(isDesktop(desktop)).toBe(true);
    expect(isDesktop(tablet)).toBe(false);
  });

  it("does not mistake a short desktop window for a rotated phone", () => {
    expect(isRotatedPhone({ width: 1200, height: 500, touch: false })).toBe(
      false,
    );
  });
});

describe("the board frame", () => {
  it("gives a phone no border and no rounded corner", () => {
    const className = boardFrameClass({
      viewport: phone,
      boardSize: "standard",
      fullscreen: false,
    });
    expect(className).toContain("border-0");
    expect(className).not.toContain("border-border");
    expect(className).toContain("rounded-none");
  });

  it("gives a desktop its drawing sheet border", () => {
    const className = boardFrameClass({
      viewport: desktop,
      boardSize: "standard",
      fullscreen: false,
    });
    expect(className).toContain("border border-border");
    expect(className).toContain("rounded-lg");
  });

  it("gives a rotated phone the whole viewport height", () => {
    const className = boardFrameClass({
      viewport: rotated,
      boardSize: "compact",
      fullscreen: false,
    });
    expect(className).toContain("h-[100svh]");
    // The cap is what made the board a strip, so it must not survive rotation.
    expect(className).not.toMatch(/h-\[4\dsvh\]/);
    expect(boardHeightClass("compact", rotated)).toBe("h-[100svh] min-h-0");
  });

  it("keeps the chosen size proportional on an upright phone without stretching vertically", () => {
    expect(boardHeightClass("compact", phone)).toContain("max-h-[42svh]");
    expect(boardHeightClass("standard", phone)).toContain("max-h-[54svh]");
    expect(boardHeightClass("tall", phone)).toContain("max-h-[66svh]");
    expect(boardHeightClass("compact", desktop)).toBe("h-[380px]");
    // Desktop Mode on a tall portrait phone (e.g. 980x1900) caps vertical stretch.
    const phoneDesktopMode: Viewport = { width: 980, height: 1900, touch: true };
    expect(boardHeightClass("standard", phoneDesktopMode)).toContain("max-h-[600px]");
    expect(boardHeightClass("tall", phoneDesktopMode)).toContain("max-h-[600px]");
  });

  it("honours a landscape request on an upright phone", () => {
    const requested = boardFrameClass({
      viewport: phone,
      boardSize: "compact",
      fullscreen: false,
      landscape: true,
    });
    // The control set a flag the frame used to ignore, so the board stayed at
    // 60svh: the browser test caught what jsdom could not.
    expect(requested).toBe(LANDSCAPE_FRAME_CLASS);
    expect(requested).not.toContain("46svh");
  });

  // 18 Dec 2026: a landscape board sized to 100svh inside the page sat under
  // the site's fixed top bar (z-40), its sticky section menu and the floating
  // feedback card, which together covered much of a ~370 px tall screen.
  it("puts a landscape board above the site's fixed bars, like full screen", () => {
    for (const viewport of [phone, rotated]) {
      const className = boardFrameClass({
        viewport,
        boardSize: "standard",
        fullscreen: false,
        landscape: true,
      });
      expect(className).toContain("fixed");
      expect(className).toContain("inset-0");
      expect(className).toContain("z-50");
      expect(className).toContain("h-[100dvh]");
      // inset-0 is the visible width; w-screen (100vw) ran under a desktop
      // scrollbar and clipped the board's right edge.
      expect(className).not.toContain("w-screen");
    }
  });

  it("offers the landscape control on a phone either way up, not on a desktop", () => {
    expect(canUseLandscape(phone)).toBe(true);
    // Wider than Tailwind's sm: `sm:hidden` hid the control on this phone.
    expect(canUseLandscape(rotated)).toBe(true);
    expect(canUseLandscape(desktop)).toBe(false);
  });

  it("takes the screen when fullscreen, with no border and no cap", () => {
    const className = boardFrameClass({
      viewport: desktop,
      boardSize: "standard",
      fullscreen: true,
    });
    expect(className).toContain("fixed inset-0");
    expect(className).toContain("h-[100dvh]");
    expect(className).not.toContain("border-border");
    expect(className).not.toContain("h-[520px]");
  });
});

describe("the drawer frame", () => {
  it("drops the border on a phone and keeps it on a desktop", () => {
    expect(drawerSectionClass(phone)).toContain("border-0");
    expect(drawerSectionClass(desktop)).toContain("border border-border");
  });
});

describe("the desktop note", () => {
  it("is shown to phones and tablets, and not to a desktop", () => {
    expect(showDesktopNote(phone)).toBe(true);
    expect(showDesktopNote(tablet)).toBe(true);
    expect(showDesktopNote(desktop)).toBe(false);
  });

  it("says what to do, and stays short", () => {
    expect(DESKTOP_NOTE).toMatch(/desktop/i);
    expect(DESKTOP_NOTE).toMatch(/landscape/i);
    expect(DESKTOP_NOTE.length).toBeLessThan(180);
  });
});

describe("board frame in the landscape workspace", () => {
  const base = {
    viewport: { width: 1440, height: 900 },
    boardSize: "standard" as const,
    fullscreen: false,
  };
  it("fills the workspace column at the window's board height", () => {
    const cls = boardFrameClass({ ...base, workspace: true });
    expect(cls).toBe(WORKSPACE_FRAME_CLASS);
    expect(cls).toContain("h-[var(--studio-board-h");
    expect(cls).toContain("min-h-[240px]");
  });
  it("still lets the board take the whole screen from inside the workspace", () => {
    expect(
      boardFrameClass({ ...base, workspace: true, fullscreen: true }),
    ).not.toBe(WORKSPACE_FRAME_CLASS);
  });
  it("leaves the page frame unchanged outside the workspace", () => {
    expect(boardFrameClass({ ...base, workspace: false })).toBe(
      boardFrameClass(base),
    );
  });
});

describe("board heights an admin has configured", () => {
  const heights = {
    compact: { phone: 200, desktop: 300 },
    standard: { phone: 360, desktop: 540 },
    tall: { phone: 480, desktop: 780 },
  };
  const phone: Viewport = { width: 390, height: 844 };
  const desktop: Viewport = { width: 1440, height: 900 };
  const rotatedPhone: Viewport = { width: 844, height: 390 };
  const portraitDesktopMode: Viewport = { width: 980, height: 1900 };

  // A class built from a saved number (h-[455px]) is never generated by
  // Tailwind, so a custom height must reach the board as an inline style.
  it("never builds a height class from a saved number", () => {
    for (const size of ["compact", "standard", "tall"] as const) {
      for (const vp of [phone, desktop, portraitDesktopMode]) {
        expect(boardHeightClass(size, vp, heights)).toBe("");
      }
    }
  });

  it("draws the configured height on a phone, with the shipped floor and screen cap", () => {
    expect(boardHeightStyle("standard", phone, heights)).toEqual({
      height: "360px",
      maxHeight: "54svh",
      minHeight: `${Math.round(360 * (290 / 370))}px`,
    });
    expect(boardHeightStyle("compact", phone, heights)?.maxHeight).toBe("42svh");
    expect(boardHeightStyle("tall", phone, heights)?.maxHeight).toBe("66svh");
  });

  it("never lets a phone floor drop below 160 px", () => {
    const tiny = { ...heights, compact: { phone: 160, desktop: 300 } };
    expect(boardHeightStyle("compact", phone, tiny)?.minHeight).toBe("160px");
  });

  it("draws the configured height on a wider screen", () => {
    expect(boardHeightStyle("tall", desktop, heights)).toEqual({ height: "780px" });
  });

  it("caps desktop mode on a tall portrait phone at 600 px", () => {
    expect(boardHeightStyle("tall", portraitDesktopMode, heights)).toEqual({
      height: "780px",
      maxHeight: "600px",
    });
    expect(boardHeightStyle("compact", portraitDesktopMode, heights)).toEqual({
      height: "300px",
      maxHeight: "300px",
    });
  });

  it("still gives a rotated phone the whole screen, whatever the sizes say", () => {
    expect(boardHeightClass("compact", rotatedPhone, heights)).toBe(
      "h-[100svh] min-h-0",
    );
    expect(boardHeightStyle("compact", rotatedPhone, heights)).toBeUndefined();
  });

  it("keeps the shipped class list when nothing is configured", () => {
    expect(boardHeightClass("standard", phone, null)).toBe(
      boardHeightClass("standard", phone),
    );
    expect(boardHeightStyle("standard", phone, null)).toBeUndefined();
  });

  it("gives saved heights equal to the shipped ones the exact original board", () => {
    for (const size of ["compact", "standard", "tall"] as const) {
      for (const vp of [phone, desktop, portraitDesktopMode]) {
        expect(boardHeightClass(size, vp, BOARD_HEIGHTS)).toBe(
          boardHeightClass(size, vp),
        );
        expect(boardHeightStyle(size, vp, BOARD_HEIGHTS)).toBeUndefined();
      }
    }
    expect(customBoardHeight("standard", { ...BOARD_HEIGHTS })).toBeNull();
  });

  it("treats only the sizes that differ as custom", () => {
    const one = { ...BOARD_HEIGHTS, tall: { phone: 500, desktop: 800 } };
    expect(boardHeightClass("standard", desktop, one)).toBe("h-[520px]");
    expect(boardHeightStyle("tall", desktop, one)).toEqual({ height: "800px" });
  });

  it("frames the page with the configured height as a style", () => {
    const input = {
      viewport: desktop,
      boardSize: "standard" as const,
      fullscreen: false,
      heights,
    };
    expect(boardFrameClass(input)).not.toMatch(/\bh-\[/);
    expect(boardFrameClass(input)).toContain("border");
    expect(boardFrameStyle(input)).toEqual({ height: "540px" });
  });

  it("leaves full screen, landscape and the workspace to size themselves", () => {
    const base = { viewport: desktop, boardSize: "standard" as const, heights };
    expect(boardFrameStyle({ ...base, fullscreen: true })).toBeUndefined();
    expect(boardFrameStyle({ ...base, fullscreen: false, landscape: true })).toBeUndefined();
    expect(boardFrameStyle({ ...base, fullscreen: false, workspace: true })).toBeUndefined();
  });
});
