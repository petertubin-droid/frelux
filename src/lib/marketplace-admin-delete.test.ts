import { describe, it, expect, vi, beforeEach } from "vitest";

type Result = { data?: unknown; error: unknown; count?: number | null };
const calls: Array<{ table: string; op: string; args: unknown[] }> = [];
let orderCount = 0;
let deletedRows: Array<{ id: string }> = [];
let deleteError: unknown = null;

function builder(table: string) {
  const state: { op: string } = { op: "select" };
  const chain: Record<string, unknown> = {};
  const settle = (): Result => {
    if (state.op === "count") return { count: orderCount, error: null };
    if (state.op === "delete") return { data: deletedRows, error: deleteError };
    if (state.op === "update")
      return { data: { id: "list-1", admin_removed: true }, error: null };
    return { data: [], error: null };
  };
  const record =
    (op: string) =>
    (...args: unknown[]) => {
      calls.push({ table, op, args });
      return chain;
    };
  chain.select = (...args: unknown[]) => {
    calls.push({ table, op: "select", args });
    const opts = args[1] as { count?: string } | undefined;
    if (opts?.count) state.op = "count";
    return chain;
  };
  chain.delete = (...args: unknown[]) => {
    state.op = "delete";
    return record("delete")(...args);
  };
  chain.update = (...args: unknown[]) => {
    state.op = "update";
    return record("update")(...args);
  };
  chain.eq = record("eq");
  chain.single = () => Promise.resolve(settle());
  chain.then = (res: (v: Result) => unknown, rej?: (e: unknown) => unknown) =>
    Promise.resolve(settle()).then(res, rej);
  return chain;
}

vi.mock("@/lib/supabase", () => ({
  supabase: { from: (table: string) => builder(table) },
}));

import {
  adminDeleteListing,
  adminDeleteProduct,
  ADMIN_DELETE_NOT_APPLIED,
} from "./marketplace";

beforeEach(() => {
  calls.length = 0;
  orderCount = 0;
  deletedRows = [{ id: "x" }];
  deleteError = null;
});

describe("admin hard delete", () => {
  it("deletes a job listing row that has no orders", async () => {
    deletedRows = [{ id: "list-1" }];
    await expect(adminDeleteListing("list-1")).resolves.toEqual({
      deleted: true,
    });
    expect(
      calls.some(
        (c) => c.table === "marketplace_listings" && c.op === "delete",
      ),
    ).toBe(true);
    expect(
      calls.some(
        (c) => c.table === "marketplace_listings" && c.op === "update",
      ),
    ).toBe(false);
  });

  it("hides, never deletes, a job that has orders so order history survives", async () => {
    orderCount = 3;
    await expect(adminDeleteListing("list-1")).resolves.toEqual({
      deleted: false,
      hidden: true,
      orderCount: 3,
    });
    expect(calls.some((c) => c.op === "delete")).toBe(false);
    const update = calls.find(
      (c) => c.table === "marketplace_listings" && c.op === "update",
    );
    expect(update?.args[0]).toMatchObject({
      admin_removed: true,
      is_active: false,
    });
  });

  it("reports a failed delete instead of pretending it worked when no row was removed", async () => {
    deletedRows = [];
    await expect(adminDeleteListing("list-1")).rejects.toThrow(
      ADMIN_DELETE_NOT_APPLIED,
    );
    await expect(adminDeleteProduct("prod-1")).rejects.toThrow(
      ADMIN_DELETE_NOT_APPLIED,
    );
  });

  it("deletes a product row rather than marking it removed", async () => {
    deletedRows = [{ id: "prod-1" }];
    await adminDeleteProduct("prod-1");
    const del = calls.find(
      (c) => c.table === "marketplace_products" && c.op === "delete",
    );
    expect(del).toBeTruthy();
    expect(
      calls.find((c) => c.table === "marketplace_products" && c.op === "eq")
        ?.args,
    ).toEqual(["id", "prod-1"]);
    expect(calls.some((c) => c.op === "update")).toBe(false);
  });

  it("surfaces database errors", async () => {
    deleteError = { message: "permission denied" };
    await expect(adminDeleteProduct("prod-1")).rejects.toEqual({
      message: "permission denied",
    });
  });
});
