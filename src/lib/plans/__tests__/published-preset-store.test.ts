/**
 * The store against an in-memory database that applies the migration's read
 * policy: drafts stay with admins, published rows reach visitors, writes need
 * an admin, and every write refreshes the site's registry.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createFakeDb, type FakeDb } from "./fake-plan-presets-db";

const state = vi.hoisted(() => ({ db: null as null | { client: unknown } }));
vi.mock("@/lib/supabase-lazy", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/supabase-lazy")>()),
  isSupabaseConfigured: true,
  getSupabase: async () => state.db!.client,
}));

import {
  checkPlanFile,
  deletePreset,
  getPreset,
  listAllPresets,
  loadPublishedPresets,
  savePreset,
  setPresetStatus,
  uploadPlanImage,
} from "../published-preset-store";
import { findPublishedPlan, publishedPlanId, registerPublishedPresets } from "../published-presets";
import { draftFromExtraction } from "../published-presets";
import { extractionFixture } from "./plan-preset-fixtures";

function verified() {
  const { draft } = draftFromExtraction(extractionFixture(), {
    name: "Ante-room bungalow",
    typeKey: "1br-bungalow",
    tier: "economy",
    variantLabel: "C",
  });
  draft.rooms = draft.rooms.map((room) => (room.widthM === null ? { ...room, widthM: 1.5 } : room));
  return draft;
}

let db: FakeDb;
beforeEach(() => {
  db = createFakeDb();
  state.db = db;
  registerPublishedPresets([]);
});

describe("published preset store", () => {
  it("keeps a draft off the site and publishes it on demand", async () => {
    const saved = await savePreset(verified(), "draft", { createdBy: "admin-1" });
    expect(saved.status).toBe("draft");
    expect(saved.created_by).toBe("admin-1");
    const id = publishedPlanId(saved.slug);

    db.admin = false;
    expect(await loadPublishedPresets(true)).toHaveLength(0);
    expect(findPublishedPlan("1br-bungalow", id, "NG")).toBeNull();

    db.admin = true;
    await setPresetStatus(saved.id, "published");
    db.admin = false;
    expect(await loadPublishedPresets(true)).toHaveLength(1);
    expect(findPublishedPlan("1br-bungalow", id, "NG")?.floorAreaM2).toBeCloseTo(40.14, 2);
  });

  it("updates a row in place and refreshes the registry", async () => {
    const saved = await savePreset(verified(), "published");
    const bigger = verified();
    bigger.rooms[0] = { ...bigger.rooms[0], lengthM: 4.2 };
    await savePreset(bigger, "published", { id: saved.id, slug: saved.slug });
    expect(db.rows).toHaveLength(1);
    expect((await getPreset(saved.id))?.rooms[0].lengthM).toBe(4.2);
    const plan = findPublishedPlan("1br-bungalow", publishedPlanId(saved.slug), "NG")!;
    expect(plan.floorAreaM2).toBeCloseTo(40.14 + 0.6 * 3.6, 2);
  });

  it("unpublishing and deleting take the plan off the site", async () => {
    const saved = await savePreset(verified(), "published");
    const id = publishedPlanId(saved.slug);
    expect(findPublishedPlan("1br-bungalow", id, "NG")).not.toBeNull();
    await setPresetStatus(saved.id, "archived");
    expect(findPublishedPlan("1br-bungalow", id, "NG")).toBeNull();
    await deletePreset(saved.id);
    expect(await listAllPresets()).toHaveLength(0);
  });

  it("refuses writes from a non-admin with a readable message", async () => {
    db.admin = false;
    await expect(savePreset(verified(), "published")).rejects.toThrow(/row-level security/);
    await expect(uploadPlanImage(new File(["x"], "a.png", { type: "image/png" }))).rejects.toThrow(/row-level security/);
  });

  it("uploads the drawing to the plan-presets bucket", async () => {
    const result = await uploadPlanImage(new File(["<svg/>"], "Plan.SVG", { type: "image/svg+xml" }));
    expect(result.path).toMatch(/^drawings\/.+\.svg$/);
    expect(result.url).toBe(`https://storage.example/plan-presets/${result.path}`);
    expect(db.uploads[0]).toMatchObject({ bucket: "plan-presets", contentType: "image/svg+xml" });
  });

  it("checks file type and size before upload", () => {
    expect(checkPlanFile({ type: "image/png", size: 1000 })).toBeNull();
    expect(checkPlanFile({ type: "application/pdf", size: 1000 })).toBeNull();
    expect(checkPlanFile({ type: "image/gif", size: 1000 })).toMatch(/PNG/);
    expect(checkPlanFile({ type: "image/png", size: 11 * 1024 * 1024 })).toMatch(/10 MB/);
    expect(checkPlanFile({ type: "image/png", size: 0 })).toMatch(/empty/);
  });
});
