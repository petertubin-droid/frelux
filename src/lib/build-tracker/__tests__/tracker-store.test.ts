import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  rows: [] as {
    id: string;
    user_id: string;
    name: string;
    doc: unknown;
    updated_at: string;
  }[],
  uploads: [] as string[],
  removed: [] as string[],
  fail: null as null | string,
}));

vi.mock("@/lib/supabase", () => {
  const table = () => {
    const filters: [string, unknown][] = [];
    const api = {
      select: () => api,
      eq: (column: string, value: unknown) => {
        filters.push([column, value]);
        return api;
      },
      order: async () =>
        h.fail
          ? { data: null, error: { message: h.fail } }
          : {
              data: h.rows.filter((r) =>
                filters.every(
                  ([c, v]) => (r as Record<string, unknown>)[c] === v,
                ),
              ),
              error: null,
            },
      upsert: async (row: {
        id: string;
        user_id: string;
        name: string;
        doc: unknown;
      }) => {
        if (h.fail) return { error: { message: h.fail } };
        h.rows = [
          { ...row, updated_at: new Date().toISOString() },
          ...h.rows.filter((r) => r.id !== row.id),
        ];
        return { error: null };
      },
      delete: () => ({
        eq: (_c: string, id: string) => ({
          eq: async (_c2: string, user: string) => {
            h.rows = h.rows.filter((r) => !(r.id === id && r.user_id === user));
            return { error: null };
          },
        }),
      }),
    };
    return api;
  };
  return {
    supabase: {
      from: () => table(),
      storage: {
        from: () => ({
          upload: async (path: string) => {
            if (h.fail) return { error: { message: h.fail } };
            h.uploads.push(path);
            return { error: null };
          },
          remove: async (paths: string[]) => {
            h.removed.push(...paths);
            return { error: null };
          },
          createSignedUrl: async (path: string, ttl: number) => ({
            data: { signedUrl: `https://signed.test/${path}?ttl=${ttl}` },
            error: null,
          }),
        }),
      },
    },
  };
});

const store = await import("../tracker-store");
const { trackerFromBudgets } = await import("../build-tracker");

const tracker = (name = "Ajah duplex") =>
  trackerFromBudgets(
    { foundation: 1e6 },
    {
      name,
      currencyCode: "NGN",
      marketCode: "NG",
      source: "manual",
      sourceLabel: "typed",
    },
  );

const photo = (type = "image/jpeg", size = 1000, name = "slip.jpg") => {
  const file = new File(["abc"], name, { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  h.rows = [];
  h.uploads = [];
  h.removed = [];
  h.fail = null;
});

describe("trackers on this device", () => {
  it("saves, lists newest first, and removes", () => {
    const a = tracker("A");
    const b = tracker("B");
    store.upsertLocalTracker(a);
    store.upsertLocalTracker(b);
    expect(store.loadLocalTrackers().map((t) => t.name)).toEqual(["B", "A"]);
    store.upsertLocalTracker({ ...a, name: "A2" });
    expect(store.loadLocalTrackers().map((t) => t.name)).toEqual(["A2", "B"]);
    store.removeLocalTracker(b.id);
    expect(store.loadLocalTrackers().map((t) => t.name)).toEqual(["A2"]);
  });

  it("says plainly when the device is full instead of losing the change", () => {
    const spy = vi
      .spyOn(window.localStorage, "setItem")
      .mockImplementationOnce(() => {
        throw new DOMException("full", "QuotaExceededError");
      });
    expect(() => store.upsertLocalTracker(tracker())).toThrow(
      /storage for Frelux is full/,
    );
    expect(spy).toHaveBeenCalled();
  });

  it("ignores a corrupted store", () => {
    localStorage.setItem(store.LOCAL_KEY, "{oops");
    expect(store.loadLocalTrackers()).toEqual([]);
  });
});

describe("trackers in the owner's account", () => {
  it("saves and loads only the owner's own builds", async () => {
    const mine = tracker("Mine");
    await store.saveAccountTracker("u1", mine);
    await store.saveAccountTracker("u2", tracker("Theirs"));
    expect((await store.loadAccountTrackers("u1")).map((t) => t.name)).toEqual([
      "Mine",
    ]);
  });

  it("reports an account failure in plain words", async () => {
    h.fail = "network down";
    await expect(store.loadAccountTrackers("u1")).rejects.toThrow(
      "Could not load builds from your account: network down.",
    );
  });

  it("deletes a build with its receipts", async () => {
    const t = {
      ...tracker(),
      expenses: [
        {
          id: "e1",
          date: "2026-03-01",
          stage: null,
          description: "x",
          amount: 5,
          kind: "material" as const,
          paidTo: "",
          method: "cash" as const,
          receipt: { name: "r", type: "image/jpeg", path: "u1/b/r.jpg" },
        },
      ],
    };
    await store.saveAccountTracker("u1", t);
    await store.deleteAccountTracker("u1", t);
    expect(h.removed).toEqual(["u1/b/r.jpg"]);
    expect(h.rows).toEqual([]);
  });

  it("moves device builds into the account, uploading their receipts to the owner's own folder", async () => {
    const t = tracker();
    store.upsertLocalTracker({
      ...t,
      expenses: [
        {
          id: "e1",
          date: "2026-03-01",
          stage: "foundation",
          description: "Cement",
          amount: 90_000,
          kind: "material",
          paidTo: "Musa",
          method: "transfer",
          receipt: {
            name: "slip.jpg",
            type: "image/jpeg",
            dataUrl: "data:image/jpeg;base64,YWJj",
          },
        },
      ],
    });
    const result = await store.moveLocalTrackersToAccount("u1");
    expect(result).toEqual({ moved: [t.id], failed: [] });
    expect(store.loadLocalTrackers()).toEqual([]);
    expect(h.uploads[0].startsWith(`u1/${t.id}/`)).toBe(true);
    const saved = (await store.loadAccountTrackers("u1"))[0];
    expect(saved.expenses[0].receipt?.path).toBe(h.uploads[0]);
    expect(saved.expenses[0].receipt?.dataUrl).toBeUndefined();
  });

  it("keeps a build on the device when the account can't take it", async () => {
    store.upsertLocalTracker(tracker());
    h.fail = "offline";
    const result = await store.moveLocalTrackersToAccount("u1");
    expect(result.moved).toEqual([]);
    expect(store.loadLocalTrackers()).toHaveLength(1);
  });
});

describe("receipts", () => {
  it("accepts photos and PDFs up to 8 MB only", () => {
    expect(store.checkReceiptFile(photo("image/png"))).toBe("png");
    expect(() => store.checkReceiptFile(photo("text/plain"))).toThrow(
      /JPG, PNG/,
    );
    expect(() =>
      store.checkReceiptFile(photo("image/jpeg", 9 * 1024 * 1024)),
    ).toThrow(/8 MB/);
  });

  it("keeps a photo on the device shrunk, and a small PDF as it is", async () => {
    const shrunk = await store.localReceipt(
      photo(),
      async () => new Blob(["small"], { type: "image/jpeg" }),
    );
    expect(shrunk.dataUrl?.startsWith("data:image/jpeg")).toBe(true);
    const pdf = await store.localReceipt(
      photo("application/pdf", 1000, "inv.pdf"),
    );
    expect(pdf).toMatchObject({ name: "inv.pdf", type: "application/pdf" });
  });

  it("keeps the photo as it is when the browser can't shrink it", async () => {
    const kept = await store.localReceipt(
      photo("image/heic", 1000, "x.heic"),
      async () => {
        throw new Error("cannot decode");
      },
    );
    expect(kept.name).toBe("x.heic");
    expect(kept.dataUrl).toBeTruthy();
  });

  it("sends a big PDF receipt to the account", async () => {
    await expect(
      store.localReceipt(photo("application/pdf", 900 * 1024)),
    ).rejects.toThrow(/Sign in/);
  });

  it("opens an account receipt through a ten-minute signed link", async () => {
    expect(
      await store.receiptLink({
        name: "r",
        type: "image/jpeg",
        path: "u1/b/r.jpg",
      }),
    ).toBe("https://signed.test/u1/b/r.jpg?ttl=600");
    expect(
      await store.receiptLink({
        name: "r",
        type: "image/jpeg",
        dataUrl: "data:x",
      }),
    ).toBe("data:x");
  });
});

describe("a quote's budget handed to the tracker", () => {
  it("is taken once and can be cleared", () => {
    store.saveQuoteBudget({
      label: "Emeka's quote",
      currencyCode: "NGN",
      marketCode: "NG",
      budgets: { foundation: 1 },
      unassigned: 0,
    });
    expect(store.takeQuoteBudget()?.label).toBe("Emeka's quote");
    store.clearQuoteBudget();
    expect(store.takeQuoteBudget()).toBeNull();
  });
});
