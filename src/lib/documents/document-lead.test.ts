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

import {
  confirmSummaryEmail,
  requestAnonymousSummary,
  requestDocumentEmail,
} from "./document-lead";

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

describe("anonymous summary request", () => {
  beforeEach(() => {
    invoke.mockReset();
  });

  it("refuses an invalid address without calling the server", async () => {
    const result = await requestAnonymousSummary({
      email: "not-an-email",
      documentId: "boq-1",
      documentTitle: "BOQ",
      lines: ["Cement - 40 bags"],
    });
    expect(result.ok).toBe(false);
    expect(invoke).not.toHaveBeenCalled();
  });

  it("refuses an empty summary", async () => {
    const result = await requestAnonymousSummary({
      email: "visitor@example.com",
      documentId: "boq-1",
      documentTitle: "BOQ",
      lines: [],
    });
    expect(result.ok).toBe(false);
    expect(invoke).not.toHaveBeenCalled();
  });

  it("asks the server for a confirmation link", async () => {
    invoke.mockResolvedValue({ data: { sent: true }, error: null });
    const result = await requestAnonymousSummary({
      email: " Visitor@Example.com ",
      documentId: "boq-1",
      documentTitle: "BOQ",
      lines: ["Cement - 40 bags"],
    });
    expect(result).toEqual({ ok: true });
    const body = invoke.mock.calls[0][1].body as Record<string, unknown>;
    expect(body.type).toBe("document_lead_request");
    expect(body.email).toBe("Visitor@Example.com");
    expect(body.lines).toEqual(["Cement - 40 bags"]);
  });

  it("reports the server's refusal rather than claiming success", async () => {
    invoke.mockResolvedValue({
      data: { error: "We already sent a link to that address this hour." },
      error: null,
    });
    const result = await requestAnonymousSummary({
      email: "visitor@example.com",
      documentId: "boq-1",
      documentTitle: "BOQ",
      lines: ["Cement - 40 bags"],
    });
    expect(result.ok).toBe(false);
    expect(result).toMatchObject({
      error: "We already sent a link to that address this hour.",
    });
  });
});

describe("confirming the opt-in", () => {
  beforeEach(() => {
    invoke.mockReset();
  });

  it("rejects a token that is too short to be real", async () => {
    const result = await confirmSummaryEmail("abc");
    expect(result).toEqual({ ok: false, reason: "invalid" });
    expect(invoke).not.toHaveBeenCalled();
  });

  it("passes the server's reason through", async () => {
    invoke.mockResolvedValue({
      data: { sent: false, reason: "already_sent" },
      error: null,
    });
    const result = await confirmSummaryEmail("x".repeat(43));
    expect(result).toEqual({ ok: false, reason: "already_sent" });
  });

  it("reports success only when the server sent the summary", async () => {
    invoke.mockResolvedValue({ data: { sent: true }, error: null });
    const result = await confirmSummaryEmail("x".repeat(43));
    expect(result.ok).toBe(true);
  });
});
