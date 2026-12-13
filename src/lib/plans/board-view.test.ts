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
  drawerSectionClass,
  isDesktop,
  isPhone,
  isRotatedPhone,
  showDesktopNote,
  type Viewport,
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
    expect(isRotatedPhone({ width: 1200, height: 500, touch: false })).toBe(false);
  });
});

describe("the board frame", () => {
  it("gives a phone no border and no rounded corner", () => {
    const className = boardFrameClass({ viewport: phone, boardSize: "standard", fullscreen: false });
    expect(className).toContain("border-0");
    expect(className).not.toContain("border-border");
    expect(className).toContain("rounded-none");
  });

  it("gives a desktop its drawing sheet border", () => {
    const className = boardFrameClass({ viewport: desktop, boardSize: "standard", fullscreen: false });
    expect(className).toContain("border border-border");
    expect(className).toContain("rounded-lg");
  });

  it("gives a rotated phone the whole viewport height", () => {
    const className = boardFrameClass({ viewport: rotated, boardSize: "compact", fullscreen: false });
    expect(className).toContain("h-[100svh]");
    // The cap is what made the board a strip, so it must not survive rotation.
    expect(className).not.toMatch(/h-\[4\dsvh\]/);
    expect(boardHeightClass("compact", rotated)).toBe("h-[100svh] min-h-0");
  });

  it("keeps the chosen size on an upright phone, with no cap below the drawing", () => {
    expect(boardHeightClass("compact", phone)).toContain("46svh");
    expect(boardHeightClass("tall", phone)).toContain("78svh");
    expect(boardHeightClass("compact", desktop)).toBe("h-[380px]");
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
    expect(requested).toContain("h-[100svh]");
    expect(requested).not.toContain("46svh");
    expect(requested).toContain("border-0");
  });

  it("takes the screen when fullscreen, with no border and no cap", () => {
    const className = boardFrameClass({ viewport: desktop, boardSize: "standard", fullscreen: true });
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
