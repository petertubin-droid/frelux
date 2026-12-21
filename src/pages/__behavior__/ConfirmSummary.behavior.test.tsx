import { StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { FunctionsHttpError } from "@supabase/supabase-js";

// Site-wide batch S3: the double opt-in link a visitor opens from the
// "Confirm your FRELUX summary" email. Only the Edge Function call is mocked;
// confirmSummaryEmail, the error parsing and the page are real.

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase-lazy", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase-lazy")>();
  return {
    ...actual,
    isSupabaseConfigured: true,
    getSupabase: async () => ({ functions: { invoke } }),
  };
});

import ConfirmSummary from "@/pages/ConfirmSummary";

let n = 0;
/** A fresh 32-character token per test (the page sends each token once). */
function token() {
  n += 1;
  return `tok${String(n).padStart(3, "0")}`.padEnd(32, "x");
}

function open(path: string, strict = false) {
  const tree = (
    <MemoryRouter initialEntries={[path]}>
      <ConfirmSummary />
    </MemoryRouter>
  );
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

function httpError(status: number, body: unknown) {
  return new FunctionsHttpError(
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

describe("Confirm summary link (site-wide batch S3)", () => {
  beforeEach(() => invoke.mockReset());

  it("sends the token from the link once and reports the summary sent", async () => {
    const t = token();
    invoke.mockResolvedValue({ data: { sent: true }, error: null });
    open(`/confirm-summary?token=${t}`);
    expect(
      screen.getByRole("heading", { name: "Sending your summary" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Summary sent" }),
    ).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledWith("send-email", {
      body: { type: "document_lead_confirm", token: t },
    });
    expect(
      screen.getByRole("link", { name: "See what a subscription adds" }),
    ).toHaveAttribute("href", "/pricing");
  });

  it("does not spend the link twice when the effect runs twice (StrictMode)", async () => {
    // The first call sends the email and marks the row sent; a second call
    // would answer already_sent and the page would say "Already sent".
    invoke
      .mockResolvedValueOnce({ data: { sent: true }, error: null })
      .mockResolvedValue({
        data: { sent: false, reason: "already_sent" },
        error: null,
      });
    open(`/confirm-summary?token=${token()}`, true);
    expect(
      await screen.findByRole("heading", { name: "Summary sent" }),
    ).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["already_sent", "Already sent"],
    ["expired", "This link expired"],
    ["not_found", "This link is not valid"],
  ])("server reason %s shows “%s”", async (reason, heading) => {
    invoke.mockResolvedValue({ data: { sent: false, reason }, error: null });
    open(`/confirm-summary?token=${token()}`);
    expect(
      await screen.findByRole("heading", { name: heading }),
    ).toBeInTheDocument();
  });

  it("a missing or short token is refused without calling the server", async () => {
    open("/confirm-summary");
    expect(
      await screen.findByRole("heading", { name: "This link is not valid" }),
    ).toBeInTheDocument();
    open("/confirm-summary?token=short");
    await waitFor(() =>
      expect(
        screen.getAllByRole("heading", { name: "This link is not valid" }),
      ).toHaveLength(2),
    );
    expect(invoke).not.toHaveBeenCalled();
  });

  it("an over-long token is a bad link, not a fault on our side", async () => {
    // send-email rejects tokens over 200 characters with HTTP 400 "Invalid link".
    invoke.mockResolvedValue({
      data: null,
      error: httpError(400, { error: "Invalid link" }),
    });
    open(`/confirm-summary?token=${"a".repeat(201)}`);
    expect(
      await screen.findByRole("heading", { name: "This link is not valid" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/went wrong on our side/i),
    ).not.toBeInTheDocument();
    expect(invoke).not.toHaveBeenCalled();
  });

  it("an HTTP 400 Invalid link answer is shown as a bad link", async () => {
    invoke.mockResolvedValue({
      data: null,
      error: httpError(400, { error: "Invalid link" }),
    });
    open(`/confirm-summary?token=${token()}`);
    expect(
      await screen.findByRole("heading", { name: "This link is not valid" }),
    ).toBeInTheDocument();
  });

  it("a server outage or a failed send says it went wrong on our side", async () => {
    invoke.mockResolvedValue({
      data: null,
      error: httpError(503, { error: "unavailable" }),
    });
    open(`/confirm-summary?token=${token()}`);
    expect(
      await screen.findByRole("heading", { name: "We could not send it" }),
    ).toBeInTheDocument();

    invoke.mockResolvedValue({ data: { sent: false }, error: null });
    open(`/confirm-summary?token=${token()}`);
    await waitFor(() =>
      expect(
        screen.getAllByRole("heading", { name: "We could not send it" }),
      ).toHaveLength(2),
    );
  });
});
