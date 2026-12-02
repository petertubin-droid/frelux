import { describe, it, expect, vi, beforeEach } from "vitest";

const insert = vi.fn();
const invoke = vi.fn();
let currentUser: { id: string; email?: string | null } | null = {
  id: "u1",
  email: "owner@example.com",
};

vi.mock("@/lib/supabase-lazy", () => ({
  isSupabaseConfigured: true,
  getSupabase: async () => ({
    auth: { getUser: async () => ({ data: { user: currentUser } }) },
    from: () => ({
      insert: (row: Record<string, unknown>) => {
        insert(row);
        return {
          select: () => ({
            single: async () => ({ data: { id: "lead-1" }, error: null }),
          }),
        };
      },
    }),
    functions: { invoke },
  }),
  getFunctionErrorMessage: async (e: unknown) =>
    e instanceof Error ? e.message : "Request failed",
}));

import { requestDocumentEmail } from "./document-lead";

describe("requestDocumentEmail", () => {
  beforeEach(() => {
    insert.mockReset();
    invoke.mockReset();
    currentUser = { id: "u1", email: "owner@example.com" };
  });

  it("sends to the account's own address, never a supplied one", async () => {
    invoke.mockResolvedValue({ data: { sent: true }, error: null });
    const result = await requestDocumentEmail({
      documentId: "boq-1",
      documentTitle: "Ground floor BOQ",
      lines: ["Cement - 40 bags"],
    });
    expect(result).toEqual({ ok: true });
    expect(insert).toHaveBeenCalledTimes(1);
    expect(insert.mock.calls[0][0]).toMatchObject({
      user_id: "u1",
      email: "owner@example.com",
    });
    expect(invoke).toHaveBeenCalledWith("send-email", {
      body: { type: "document_lead", id: "lead-1" },
    });
  });

  it("refuses an empty summary instead of mailing nothing", async () => {
    const result = await requestDocumentEmail({
      documentId: "boq-1",
      documentTitle: "Ground floor BOQ",
      lines: [],
    });
    expect(result.ok).toBe(false);
    expect(insert).not.toHaveBeenCalled();
  });

  it("refuses when the account has no email address", async () => {
    currentUser = { id: "u1", email: null };
    const result = await requestDocumentEmail({
      documentId: "boq-1",
      documentTitle: "Ground floor BOQ",
      lines: ["Cement - 40 bags"],
    });
    expect(result.ok).toBe(false);
    expect(insert).not.toHaveBeenCalled();
  });

  it("reports an already-sent summary plainly", async () => {
    invoke.mockResolvedValue({
      data: { sent: false, reason: "already_sent" },
      error: null,
    });
    const result = await requestDocumentEmail({
      documentId: "boq-1",
      documentTitle: "Ground floor BOQ",
      lines: ["Cement - 40 bags"],
    });
    expect(result).toEqual({
      ok: false,
      error: "This summary was already emailed to you.",
    });
  });
});
