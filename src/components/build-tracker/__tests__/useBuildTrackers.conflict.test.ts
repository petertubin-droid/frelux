/**
 * The page's save path against an account that another device also writes to.
 * The fake account enforces the same rule as the database: a save lands only
 * when it names the version currently stored.
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BuildTracker } from "@/lib/build-tracker/build-tracker";

const account = vi.hoisted(() => ({
  rows: new Map<string, BuildTracker>(),
  delay: 0,
}));

vi.mock("@/lib/build-tracker/tracker-store", async (importActual) => {
  const actual =
    await importActual<typeof import("@/lib/build-tracker/tracker-store")>();
  return {
    ...actual,
    loadAccountTrackers: vi.fn(async () =>
      [...account.rows.values()].map((t) => structuredClone(t)),
    ),
    saveAccountTracker: vi.fn(
      async (_user: string, tracker: BuildTracker, base?: string) => {
        if (account.delay)
          await new Promise((r) => setTimeout(r, account.delay));
        const current = account.rows.get(tracker.id);
        if (base === undefined ? current : current?.updatedAt !== base)
          throw new actual.TrackerConflictError();
        account.rows.set(tracker.id, structuredClone(tracker));
      },
    ),
  };
});

const { useBuildTrackers } = await import("../useBuildTrackers");
const { trackerFromBudgets } = await import(
  "@/lib/build-tracker/build-tracker"
);

const pay = (t: BuildTracker, id: string): BuildTracker => ({
  ...t,
  expenses: [
    ...t.expenses,
    {
      id,
      date: "2026-03-01",
      stage: "foundation",
      description: id,
      amount: 1000,
      kind: "material",
      paidTo: "Musa",
      receipt: null,
      method: "cash",
    },
  ],
});

const seed = () => {
  const t = trackerFromBudgets(
    { foundation: 1e6 },
    {
      name: "Ajah duplex",
      currencyCode: "NGN",
      marketCode: "NG",
      source: "manual",
      sourceLabel: "typed",
    },
  );
  const stored = { ...t, updatedAt: "2026-12-30T10:00:00.000Z" };
  account.rows.set(t.id, stored);
  return stored;
};

beforeEach(() => {
  account.rows.clear();
  account.delay = 0;
  localStorage.clear();
});

describe("saving a build signed in", () => {
  it("a stale tab does not erase a payment recorded on another device, and says why", async () => {
    const v0 = seed();
    const { result } = renderHook(() => useBuildTrackers("u1"));
    await waitFor(() => expect(result.current.loading).toBe(false));

    // Another device records cement after this tab loaded.
    account.rows.set(v0.id, {
      ...pay(v0, "cement-on-phone"),
      updatedAt: "2026-12-31T08:00:00.000Z",
    });

    await act(async () => {
      await result.current.save(pay(result.current.trackers[0], "sand-here"));
    });

    expect(
      account.rows.get(v0.id)!.expenses.map((e) => e.id),
    ).toEqual(["cement-on-phone"]);
    expect(result.current.saveState).toBe("error");
    expect(result.current.error).toMatch(/changed on another device or tab/);
    // The tab now shows the other device's copy, not its own unsaved one.
    await waitFor(() =>
      expect(result.current.trackers[0].expenses.map((e) => e.id)).toEqual([
        "cement-on-phone",
      ]),
    );

    // Recording again from the fresh copy works and keeps both payments.
    await act(async () => {
      await result.current.save(pay(result.current.trackers[0], "sand-here"));
    });
    expect(result.current.saveState).toBe("saved");
    expect(account.rows.get(v0.id)!.expenses.map((e) => e.id)).toEqual([
      "cement-on-phone",
      "sand-here",
    ]);
  });

  it("two quick saves in one tab both land, in order", async () => {
    seed();
    account.delay = 20;
    const { result } = renderHook(() => useBuildTrackers("u1"));
    await waitFor(() => expect(result.current.loading).toBe(false));

    const first = pay(result.current.trackers[0], "a");
    const second = pay(first, "b");
    await act(async () => {
      await Promise.all([
        result.current.save(first),
        result.current.save(second),
      ]);
    });
    expect(result.current.error).toBeNull();
    expect(result.current.saveState).toBe("saved");
    expect([...account.rows.values()][0].expenses.map((e) => e.id)).toEqual([
      "a",
      "b",
    ]);
  });

  it("a brand-new build is created, then saved again from its own version", async () => {
    const { result } = renderHook(() => useBuildTrackers("u1"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    const fresh = seed();
    account.rows.clear();
    let saved!: BuildTracker;
    await act(async () => {
      saved = await result.current.save(fresh);
    });
    await act(async () => {
      await result.current.save(pay(saved, "first-payment"));
    });
    expect(result.current.error).toBeNull();
    expect(account.rows.get(fresh.id)!.expenses.map((e) => e.id)).toEqual([
      "first-payment",
    ]);
  });
});
