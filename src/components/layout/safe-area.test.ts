import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) =>
  readFileSync(resolve(process.cwd(), path), "utf8");

/**
 * The store app draws edge to edge, so the header and the page under it have
 * to keep clear of the phone's status bar themselves. Without this the menu
 * button, logo and bell sat under the clock and battery icons.
 */
describe("the app keeps clear of the phone's status and gesture bars", () => {
  it("defines the safe-area values with Capacitor's injected insets first", () => {
    const css = read("src/index.css");
    expect(css).toMatch(
      /--frelux-safe-top:\s*var\(--safe-area-inset-top,\s*env\(safe-area-inset-top,\s*0px\)\)/,
    );
    expect(css).toMatch(
      /--frelux-safe-bottom:\s*var\(\s*--safe-area-inset-bottom,/,
    );
  });

  it("pads the header and the page below it by the status bar", () => {
    expect(read("src/components/layout/Navbar.tsx")).toContain(
      'paddingTop: "var(--frelux-safe-top)"',
    );
    expect(read("src/components/layout/Layout.tsx")).toContain(
      "pt-[calc(4rem+var(--frelux-safe-top))]",
    );
  });

  it("asks Capacitor to inject the insets for older Android WebViews", () => {
    expect(read("capacitor.config.ts")).toMatch(/insetsHandling:\s*"css"/);
  });

  it("leaves no raw env() inset that old Android WebViews report as 0", () => {
    for (const path of [
      "src/components/ui/MobileBottomNav.tsx",
      "src/components/ui/StickyActionBar.tsx",
      "src/components/ads/BottomAdSlot.tsx",
    ]) {
      expect(read(path)).not.toMatch(/env\(safe-area-inset/);
    }
  });
});
