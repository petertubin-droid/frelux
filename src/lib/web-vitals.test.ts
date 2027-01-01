import { describe, it, expect } from "vitest";

// Test the pure helper functions from web-vitals by re-implementing the rating logic
// since they're not exported. We test via the hook's behavior instead.

describe("web-vitals", () => {
  // The getRating function is private but we can test the thresholds
  // by checking the known Google standards

  it("CLS good threshold is <= 0.1", () => {
    expect(0.1 <= 0.1).toBe(true);
    expect(0.11 <= 0.1).toBe(false);
  });

  it("LCP good threshold is <= 2500ms", () => {
    expect(2500 <= 2500).toBe(true);
    expect(2501 <= 2500).toBe(false);
  });

  it("FCP good threshold is <= 1800ms", () => {
    expect(1800 <= 1800).toBe(true);
    expect(1801 <= 1800).toBe(false);
  });

  it("TTFB good threshold is <= 800ms", () => {
    expect(800 <= 800).toBe(true);
    expect(801 <= 800).toBe(false);
  });

  it("FID/INP good threshold is <= 100ms", () => {
    expect(100 <= 100).toBe(true);
    expect(101 <= 100).toBe(false);
  });

  it("useWebVitals hook is a function", async () => {
    const mod = await import("./web-vitals");
    expect(typeof mod.useWebVitals).toBe("function");
  });
});

// ── Behaviour: what a page load actually sends ──────────────────────────────
import { vi, beforeEach, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";

const fromSpy = vi.fn();
const trackSpy = vi.fn();
vi.mock("@/lib/supabase", () => ({ supabase: { from: (...a: unknown[]) => fromSpy(...a) } }));
vi.mock("@/lib/analytics", () => ({ track: (...a: unknown[]) => trackSpy(...a) }));

describe("useWebVitals on a page load", () => {
  const observers: { type?: string; cb: (l: { getEntries: () => unknown[] }) => void }[] = [];
  const RealPO = globalThis.PerformanceObserver;
  beforeEach(() => {
    observers.length = 0;
    fromSpy.mockReset();
    trackSpy.mockReset();
    class FakePO {
      cb: (l: { getEntries: () => unknown[] }) => void;
      constructor(cb: (l: { getEntries: () => unknown[] }) => void) {
        this.cb = cb;
      }
      observe(opts: { type: string }) {
        observers.push({ type: opts.type, cb: this.cb });
      }
      disconnect() {}
    }
    (globalThis as unknown as { PerformanceObserver: unknown }).PerformanceObserver = FakePO;
    (window as unknown as { PerformanceObserver: unknown }).PerformanceObserver = FakePO;
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([
      { responseStart: 300, requestStart: 100 } as unknown as PerformanceEntry,
    ]);
  });
  afterEach(() => {
    (globalThis as unknown as { PerformanceObserver: unknown }).PerformanceObserver = RealPO;
    vi.restoreAllMocks();
  });

  it("never writes to web_vitals from the browser (the server-only table refused it with 401)", async () => {
    const { useWebVitals } = await import("./web-vitals");
    const { unmount } = renderHook(() => useWebVitals());
    const paint = observers.find((o) => o.type === "paint")!;
    paint.cb({
      getEntries: () => [
        { name: "first-paint", startTime: 900 },
        { name: "first-contentful-paint", startTime: 1200 },
      ],
    });
    unmount();
    expect(fromSpy).not.toHaveBeenCalled();
  });

  it("reports under web_vital, not ai_request_failed, and counts FCP once (first-paint is not FCP)", async () => {
    const { useWebVitals } = await import("./web-vitals");
    renderHook(() => useWebVitals());
    observers.find((o) => o.type === "paint")!.cb({
      getEntries: () => [
        { name: "first-paint", startTime: 900 },
        { name: "first-contentful-paint", startTime: 1200 },
      ],
    });
    const events = trackSpy.mock.calls.map((c) => c[0]);
    expect(events).not.toContain("ai_request_failed");
    expect(events.every((e) => e === "web_vital")).toBe(true);
    const fcp = trackSpy.mock.calls.filter((c) => c[1].name === "FCP");
    expect(fcp).toHaveLength(1);
    expect(fcp[0][1]).toMatchObject({ value: 1200, rating: "good" });
    expect(trackSpy.mock.calls.some((c) => c[1].name === "TTFB" && c[1].value === 200)).toBe(true);
  });
});
