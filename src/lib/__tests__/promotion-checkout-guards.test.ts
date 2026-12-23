import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// The checkout must refuse before it records a pending promotion or asks a
// payment provider for money: the page's checks can be bypassed by a direct call.
const fn = readFileSync(
  resolve(process.cwd(), "supabase/functions/promotion-checkout/index.ts"),
  "utf8",
);
const insertAt = fn.indexOf('.from("marketplace_promotions")\n    .insert(');

describe("promotion-checkout server guards", () => {
  it("records a pending promotion only after every guard", () => {
    expect(insertAt).toBeGreaterThan(0);
  });

  it("refuses a product buyers cannot see (paused, sold, removed or taken down)", () => {
    const guard = fn.indexOf('String(product.status ?? "active") !== "active"');
    expect(guard).toBeGreaterThan(0);
    expect(guard).toBeLessThan(insertAt);
    expect(fn).toMatch(/product\.admin_removed \|\|/);
    expect(fn).toMatch(/select\("id,seller_id,title,currency,images,status,admin_removed"\)/);
  });

  it("refuses a second promotion while one is live, since it would overlap rather than extend", () => {
    const guard = fn.indexOf('.gt("ends_at", new Date().toISOString())');
    expect(guard).toBeGreaterThan(0);
    expect(guard).toBeLessThan(insertAt);
    expect(fn.slice(guard - 300, guard)).toContain('.eq("status", "active")');
  });

  it("refuses a package with no positive price in the seller's currency", () => {
    const guard = fn.indexOf("!Number.isFinite(amountMinor) || amountMinor <= 0");
    expect(guard).toBeGreaterThan(0);
    expect(guard).toBeLessThan(insertAt);
  });
});
