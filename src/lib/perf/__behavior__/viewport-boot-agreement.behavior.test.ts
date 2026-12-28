/**
 * The page's zoom (the viewport meta) has two writers: the boot script in
 * index.html, which sets it before the first paint, and the app's
 * DisplayPreferencesProvider, which keeps it right afterwards. Each write fires
 * a resize. When the two computed different widths, every resize made the
 * other write its own value back, and the page re-laid itself out hundreds of
 * times while loading: Lighthouse's phone run recorded ~280 swaps between
 * width=1029 and width=588 and over a minute of blocked main thread. Any phone
 * held on its side hit the same disagreement.
 *
 * These run the real boot script against phones held both ways and require
 * both writers to land on the same viewport.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import {
  NEUTRAL_VIEWPORT,
  applyViewport,
  deviceCssShortEdge,
  deviceCssWidth,
  deviceTakesTouch,
  resetViewportWriteGuard,
  viewportContent,
} from "@/lib/display-viewport";

const html = readFileSync(join(process.cwd(), "index.html"), "utf8");
const bootScript = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map((m) => m[1])
  .find((body) => body.includes("frelux_display_preferences_v1"));

interface Device {
  name: string;
  width: number;
  height: number;
  dpr: number;
  orientation: string;
}

function fakeWindow(device: Device) {
  const store = new Map<string, string>();
  const listeners = new Map<string, Set<() => void>>();
  const meta = { name: "viewport", content: NEUTRAL_VIEWPORT, writes: 0 };
  const metaProxy = new Proxy(meta, {
    set(target, key, value) {
      if (key === "content" && target.content !== value) target.writes += 1;
      (target as Record<string | symbol, unknown>)[key] = value;
      return true;
    },
  });
  const doc = {
    documentElement: {
      style: { setProperty() {} },
      dataset: {} as Record<string, string>,
      setAttribute() {},
    },
    querySelector: (selector: string) =>
      selector.includes("viewport") ? metaProxy : null,
  };
  const win = {
    document: doc,
    screen: {
      width: device.width,
      height: device.height,
      orientation: { type: device.orientation },
    },
    devicePixelRatio: device.dpr,
    innerWidth: device.width,
    navigator: {
      userAgent:
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36",
      maxTouchPoints: 5,
    },
    location: { hash: "", search: "", pathname: "/" },
    localStorage: {
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      setItem: (k: string, v: string) => void store.set(k, String(v)),
      removeItem: (k: string) => void store.delete(k),
    },
    matchMedia: () => ({ matches: false }),
    addEventListener(type: string, fn: () => void) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: () => void) {
      listeners.get(type)?.delete(fn);
    },
    dispatch(type: string) {
      for (const fn of [...(listeners.get(type) ?? [])]) fn();
    },
    listenerCount: (type: string) => listeners.get(type)?.size ?? 0,
  };
  return { win, meta };
}

type FakeWindow = ReturnType<typeof fakeWindow>["win"];

function runBoot(win: FakeWindow) {
  new Function(
    "window",
    "document",
    "localStorage",
    "navigator",
    "sessionStorage",
    bootScript!,
  )(win, win.document, win.localStorage, win.navigator, win.localStorage);
}

function appContent(win: FakeWindow, scale = 80) {
  const w = win as unknown as Window;
  return viewportContent({
    deviceWidth: deviceCssWidth(w),
    deviceShortEdge: deviceCssShortEdge(w),
    touch: deviceTakesTouch(w),
    scalePercent: scale,
  }).content;
}

const devices: Device[] = [
  { name: "phone upright", width: 412, height: 915, dpr: 2.625, orientation: "portrait-primary" },
  { name: "phone on its side", width: 915, height: 412, dpr: 2.625, orientation: "landscape-primary" },
  // Lighthouse's emulated Moto G: an upright screen reporting landscape.
  { name: "upright screen reporting landscape", width: 412, height: 823, dpr: 1.75, orientation: "landscape-primary" },
  // WebViews that report physical pixels instead of CSS pixels.
  { name: "physical-pixel WebView upright", width: 1080, height: 2400, dpr: 2.625, orientation: "portrait-primary" },
  { name: "physical-pixel WebView on its side", width: 2400, height: 1080, dpr: 2.625, orientation: "landscape-primary" },
];

describe("boot script and app agree on the phone's viewport", () => {
  beforeEach(() => resetViewportWriteGuard());

  it("finds the boot script in index.html", () => {
    expect(bootScript).toBeTruthy();
  });

  for (const device of devices) {
    it(`writes one viewport, never two, for a ${device.name}`, () => {
      const { win, meta } = fakeWindow(device);
      runBoot(win);
      const boot = meta.content;
      expect(boot).not.toBe(NEUTRAL_VIEWPORT);
      // The app computes after the boot script, as on a real load.
      expect(appContent(win)).toBe(boot);
      win.dispatch("resize");
      expect(meta.content).toBe(boot);
      expect(meta.writes).toBe(1);
    });
  }

  it("hands the resize over to the app once it mounts", () => {
    const { win, meta } = fakeWindow(devices[2]);
    runBoot(win);
    expect(win.listenerCount("resize")).toBe(1);
    (win as unknown as { __freluxStopBootViewport: () => void }).__freluxStopBootViewport();
    expect(win.listenerCount("resize")).toBe(0);
    meta.content = "width=999";
    win.dispatch("resize");
    expect(meta.content).toBe("width=999");
  });
});

describe("applyViewport refuses to run away", () => {
  const meta = () =>
    document.head.querySelector<HTMLMetaElement>('meta[name="viewport"]')!;
  beforeEach(() => {
    resetViewportWriteGuard();
    document.head.innerHTML = `<meta name="viewport" content="${NEUTRAL_VIEWPORT}">`;
  });

  it("stops rewriting a viewport that keeps flipping between two widths", () => {
    let writes = 0;
    for (let i = 0; i < 300; i++) {
      const before = meta().content;
      applyViewport(
        i % 2 ? "width=588, initial-scale=0.7993" : "width=1029, initial-scale=0.7998",
      );
      if (meta().content !== before) writes += 1;
    }
    expect(writes).toBeLessThanOrEqual(6);
  });

  it("still follows a visitor dragging the scale through many values", () => {
    for (const scale of [50, 60, 70, 75, 80, 90, 100, 110, 125]) {
      applyViewport(`width=${Math.round(41200 / scale)}, initial-scale=${scale / 100}`);
    }
    expect(meta().content).toBe("width=330, initial-scale=1.25");
  });

  it("does not count a write that changes nothing", () => {
    for (let i = 0; i < 50; i++) applyViewport("width=515, initial-scale=0.8");
    applyViewport("width=824, initial-scale=0.5");
    expect(meta().content).toBe("width=824, initial-scale=0.5");
  });
});
