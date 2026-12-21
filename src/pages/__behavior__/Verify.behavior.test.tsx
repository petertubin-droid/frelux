import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { FunctionsHttpError } from "@supabase/supabase-js";

// Site-wide batch S1: FRELUX VERIFY as a client holding a quote uses it.
// Only the Edge Function call is mocked; hashing (Web Crypto), the lookup
// helper and the page are real.

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase")>();
  return { ...actual, supabase: { functions: { invoke } } };
});
vi.mock("@/lib/seo", () => ({ useSeo: vi.fn(), useFaqJsonLd: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import Verify from "@/pages/Verify";
import { toast } from "sonner";

// SHA-256("hello") — the standard test vector.
const HELLO_SHA256 =
  "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824";

const confirmed = {
  success: true,
  verified: true,
  record_found: true,
  fingerprint_matches: true,
  result: "verified_confirmed",
  document: {
    verification_id: "FRX-VER-2026-X8K2M9",
    document_title: "Duplex BOQ",
    document_type: "boq",
    document_hash: HELLO_SHA256,
    created_at: "2026-12-01T10:00:00Z",
    status: "Confirmed",
  },
  proof: {
    bitcoin_block_height: 875000,
    calendar_urls: ["https://a.pool.opentimestamps.org"],
    ots_proof_base64: null,
    is_blockchain_confirmed: true,
  },
};

const notFoundBody = {
  success: false,
  verified: false,
  record_found: false,
  fingerprint_matches: false,
  result: "not_found",
  message: "No registered FRELUX document fingerprint matches this lookup.",
};

function httpError(status: number, body: unknown) {
  return new FunctionsHttpError(
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
}

function renderPage(path = "/verify") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Verify />
    </MemoryRouter>,
  );
}

function search(text: string) {
  fireEvent.change(
    screen.getByLabelText("Verification ID or SHA-256 fingerprint"),
    { target: { value: text } },
  );
  fireEvent.click(screen.getByRole("button", { name: /verify document/i }));
}

beforeEach(() => {
  invoke.mockReset();
  vi.mocked(toast.success).mockReset();
  vi.mocked(toast.error).mockReset();
});

describe("FRELUX VERIFY: a client checking a document", () => {
  it("hashes an uploaded file in the browser and sends only its SHA-256", async () => {
    invoke.mockResolvedValue({ data: confirmed, error: null });
    const { container } = renderPage();
    const input = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    const file = new File(["hello"], "quote.pdf", { type: "application/pdf" });
    fireEvent.change(input, { target: { files: [file] } });

    expect(
      await screen.findByText("Fingerprint Matched & Bitcoin Anchored"),
    ).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledWith("opentimestamps-verify", {
      body: { document_hash: HELLO_SHA256, verification_id: undefined },
    });
    expect(screen.getByText("Duplex BOQ")).toBeInTheDocument();
    expect(screen.getAllByText("FRX-VER-2026-X8K2M9").length).toBeGreaterThan(0);
  });

  it("sends a pasted 0x/uppercase fingerprint as the plain lowercase hash", async () => {
    invoke.mockResolvedValue({ data: confirmed, error: null });
    renderPage();
    search(`0x${HELLO_SHA256.toUpperCase()}`);
    await screen.findByText("Fingerprint Matched & Bitcoin Anchored");
    expect(invoke).toHaveBeenCalledWith("opentimestamps-verify", {
      body: { document_hash: HELLO_SHA256, verification_id: undefined },
    });
  });

  it("a verification ID finds the record but says the file was not compared", async () => {
    invoke.mockResolvedValue({
      data: {
        ...confirmed,
        verified: false,
        fingerprint_matches: null,
        result: "record_found",
        document: { ...confirmed.document, status: "Awaiting Timestamp" },
      },
      error: null,
    });
    renderPage();
    search("FRX-VER-2026-X8K2M9");
    expect(
      await screen.findByText("Verification Record Found; File Not Compared"),
    ).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledWith("opentimestamps-verify", {
      body: { document_hash: undefined, verification_id: "FRX-VER-2026-X8K2M9" },
    });
    expect(toast.success).toHaveBeenCalledWith("Verification record found!");
  });

  it("an edited document is reported as a mismatch against its record", async () => {
    invoke.mockResolvedValue({
      data: {
        success: false,
        verified: false,
        record_found: true,
        fingerprint_matches: false,
        result: "tampered_mismatch",
        message:
          "The supplied document fingerprint does not match this verification record.",
      },
      error: null,
    });
    renderPage();
    search("f".repeat(64));
    expect(
      await screen.findByText("Fingerprint Does Not Match This Record"),
    ).toBeInTheDocument();
    expect(screen.getByText("Fingerprint Mismatch")).toBeInTheDocument();
    expect(screen.getByText("Mismatch")).toBeInTheDocument();
  });

  it("an unregistered fingerprint (HTTP 404) says not found, not tampered", async () => {
    invoke.mockResolvedValue({ data: null, error: httpError(404, notFoundBody) });
    renderPage();
    search("a".repeat(64));
    expect(
      await screen.findByText("Verification Failed / Unregistered Document"),
    ).toBeInTheDocument();
    expect(screen.getByText("Not found")).toBeInTheDocument();
    expect(screen.queryByText("Tampered")).toBeNull();
    expect(
      screen.getByText(
        "No registered FRELUX document fingerprint matches this lookup.",
      ),
    ).toBeInTheDocument();
  });

  it("a verifier outage (HTTP 503) is not reported as an untrusted file", async () => {
    invoke.mockResolvedValue({
      data: null,
      error: httpError(503, { error: "VERIFICATION_LOOKUP_FAILED" }),
    });
    renderPage();
    search("a".repeat(64));
    expect(
      await screen.findByText("Verification Service Unavailable"),
    ).toBeInTheDocument();
    expect(screen.getByText("Not checked")).toBeInTheDocument();
    expect(screen.queryByText("Untrusted or Modified File")).toBeNull();
    expect(toast.error).toHaveBeenCalledWith(
      "Could not reach the verification service. Try again.",
    );
  });

  it("will not search an empty box", () => {
    renderPage();
    const button = screen.getByRole("button", { name: /verify document/i });
    expect(button).toBeDisabled();
    fireEvent.change(
      screen.getByLabelText("Verification ID or SHA-256 fingerprint"),
      { target: { value: "   " } },
    );
    expect(button).toBeDisabled();
    expect(invoke).not.toHaveBeenCalled();
  });

  it("a QR link whose hosted copy expired tells the client to upload their file", async () => {
    invoke.mockResolvedValue({
      data: { available: false, reason: "expired" },
      error: null,
    });
    renderPage("/verify?c=tok123");
    await waitFor(() =>
      expect(invoke).toHaveBeenCalledWith("verify-copy-get", {
        body: { token: "tok123" },
      }),
    );
    expect(
      await screen.findByText(/deleted after its retention period/i),
    ).toBeInTheDocument();
  });
});
