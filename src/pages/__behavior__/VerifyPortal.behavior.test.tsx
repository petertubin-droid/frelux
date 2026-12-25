import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { FunctionsHttpError } from "@supabase/supabase-js";

// FRELUX VERIFY, second pass: the edges a client meets when the identifier is
// mistyped, the service misbehaves, answers arrive out of order, or the
// browser refuses the clipboard. Only the Edge Function call is mocked;
// hashing, the lookup helpers and the page are real.

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase")>();
  return { ...actual, supabase: { functions: { invoke } } };
});
vi.mock("@/lib/seo", () => ({ useSeo: vi.fn(), useFaqJsonLd: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import Verify from "@/pages/Verify";
import {
  fetchHostedCopy,
  verifyDocumentOnBlockchain,
} from "@/lib/blockchain/opentimestamps";
import { toast } from "sonner";

const HELLO_SHA256 =
  "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824";
const WORLD_SHA256 =
  "486ea46224d1bb4fb680f34f7c9ad96a8f24ec88be73ea8e5a6c65260e9cb8a7";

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
    ots_proof_base64: null as string | null,
    is_blockchain_confirmed: true,
  },
};

const notFound = {
  success: false,
  verified: false,
  record_found: false,
  fingerprint_matches: false,
  result: "not_found",
  message: "No registered FRELUX document fingerprint matches this lookup.",
};

function httpError(status: number, body: unknown) {
  return new FunctionsHttpError(
    new Response(typeof body === "string" ? body : JSON.stringify(body), {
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

const box = () =>
  screen.getByLabelText("Verification ID or SHA-256 fingerprint");

function search(text: string) {
  fireEvent.change(box(), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: /verify document/i }));
}

function upload(container: HTMLElement, text: string, name = "quote.pdf") {
  const input = container.querySelector(
    'input[type="file"]',
  ) as HTMLInputElement;
  const file = new File([text], name, { type: "application/pdf" });
  fireEvent.change(input, { target: { files: [file] } });
  return input;
}

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

beforeEach(() => {
  invoke.mockReset();
  vi.mocked(toast.success).mockReset();
  vi.mocked(toast.error).mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("FRELUX VERIFY: identifiers a client types", () => {
  it("a mistyped Verification ID is explained at once and never sent", () => {
    renderPage();
    // O and I are not used in Verification IDs (they read as 0 and 1).
    search("FRX-VER-2026-X8K2MO");
    expect(screen.getByRole("alert")).toHaveTextContent(
      /Verification ID like FRX-VER-2026-X8K2M9/,
    );
    expect(box()).toHaveAttribute("aria-invalid", "true");
    expect(invoke).not.toHaveBeenCalled();
  });

  it("a fingerprint missing a character says how long it is", () => {
    renderPage();
    search(HELLO_SHA256.slice(0, 63));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "exactly 64 characters; this one has 63",
    );
    expect(invoke).not.toHaveBeenCalled();
  });

  it("the hint clears as soon as the client edits the box", () => {
    renderPage();
    search("hello");
    expect(screen.getByRole("alert")).toBeInTheDocument();
    fireEvent.change(box(), { target: { value: "FRX" } });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(box()).not.toHaveAttribute("aria-invalid");
  });

  it("a lowercase ID copied with spaces from a PDF is sent clean and uppercase", async () => {
    invoke.mockResolvedValue({
      data: {
        ...confirmed,
        verified: false,
        fingerprint_matches: null,
        result: "record_found",
      },
      error: null,
    });
    renderPage();
    search(" frx-ver-2026- x8k2m9 \n");
    await screen.findByText("Verification Record Found; File Not Compared");
    expect(invoke).toHaveBeenCalledWith("opentimestamps-verify", {
      body: {
        document_hash: undefined,
        verification_id: "FRX-VER-2026-X8K2M9",
      },
    });
  });

  it("a fingerprint wrapped across two lines is joined before it is checked", async () => {
    invoke.mockResolvedValue({ data: confirmed, error: null });
    renderPage();
    search(`${HELLO_SHA256.slice(0, 32)}\n${HELLO_SHA256.slice(32)}`);
    await screen.findByText("Fingerprint Matched & Bitcoin Anchored");
    expect(invoke).toHaveBeenCalledWith("opentimestamps-verify", {
      body: { document_hash: HELLO_SHA256, verification_id: undefined },
    });
  });
});

describe("FRELUX VERIFY: when the service misbehaves", () => {
  it("a network failure shows 'service unavailable' instead of an empty page", async () => {
    invoke.mockRejectedValue(new TypeError("Failed to fetch"));
    renderPage();
    search("a".repeat(64));
    expect(
      await screen.findByText("Verification Service Unavailable"),
    ).toBeInTheDocument();
    expect(screen.getByText("Not checked")).toBeInTheDocument();
    expect(screen.queryByText("Untrusted or Modified File")).toBeNull();
    expect(
      screen.getByRole("button", { name: /verify document/i }),
    ).not.toBeDisabled();
  });

  it("an empty answer is a service failure, not a crash", async () => {
    invoke.mockResolvedValue({ data: null, error: null });
    renderPage();
    search("a".repeat(64));
    expect(
      await screen.findByText("Verification Service Unavailable"),
    ).toBeInTheDocument();
  });

  it("the verifier refusing an ID's format is not reported as an outage", async () => {
    invoke.mockResolvedValue({
      data: null,
      error: httpError(400, { error: "INVALID_VERIFICATION_ID" }),
    });
    const res = await verifyDocumentOnBlockchain({
      verificationId: "FRX-VER-2026-ZZZZZZ",
    });
    expect(res.service_error).toBeFalsy();
    expect(res.record_found).toBe(false);
    expect(res.message).toMatch(/not a valid FRELUX Verification ID/);
  });

  it("a rate limit (HTTP 429) is a service failure, not 'unregistered'", async () => {
    invoke.mockResolvedValue({
      data: null,
      error: httpError(429, { error: "RATE_LIMITED" }),
    });
    const res = await verifyDocumentOnBlockchain({
      documentHash: HELLO_SHA256,
    });
    expect(res.service_error).toBe(true);
  });
});

describe("FRELUX VERIFY: answers arriving out of order", () => {
  it("a slow first search cannot overwrite the answer to the second", async () => {
    const first = deferred<unknown>();
    invoke
      .mockImplementationOnce(() => first.promise)
      .mockResolvedValueOnce({ data: confirmed, error: null });
    renderPage();
    search("b".repeat(64));
    // Busy: the button is disabled; the client uploads instead.
    const { container } = { container: document.body };
    upload(container, "hello");
    await screen.findByText("Fingerprint Matched & Bitcoin Anchored");

    await act(async () => {
      first.resolve({ data: null, error: httpError(404, notFound) });
      await first.promise;
    });
    expect(
      screen.getByText("Fingerprint Matched & Bitcoin Anchored"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Verification Failed / Unregistered Document"),
    ).toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("picking the same file again checks it again", async () => {
    invoke.mockResolvedValue({ data: confirmed, error: null });
    const { container } = renderPage();
    const input = upload(container, "hello");
    await screen.findByText("Fingerprint Matched & Bitcoin Anchored");
    expect(input.value).toBe("");
    upload(container, "hello");
    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(2));
  });
});

describe("FRELUX VERIFY: what an uploaded file is told", () => {
  it("an unregistered file is not called tampered", async () => {
    invoke.mockResolvedValue({ data: null, error: httpError(404, notFound) });
    const { container } = renderPage();
    upload(container, "world");
    await screen.findByText("Verification Failed / Unregistered Document");
    expect(toast.error).toHaveBeenCalledWith(
      "No registered FRELUX document matches this file.",
    );
    expect(
      screen.getByText(`Calculated Hash: ${WORLD_SHA256}`),
    ).toBeInTheDocument();
  });

  it("a file that differs from its record says so", async () => {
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
    const { container } = renderPage();
    upload(container, "world");
    await screen.findByText("Fingerprint Does Not Match This Record");
    expect(toast.error).toHaveBeenCalledWith(
      "This file does not match its registered record.",
    );
  });

  it("a matched file still awaiting Bitcoin does not claim a block", async () => {
    invoke.mockResolvedValue({
      data: {
        ...confirmed,
        result: "verified_pending_block",
        document: {
          ...confirmed.document,
          status: "Bitcoin Confirmation Pending",
        },
        proof: {
          ...confirmed.proof,
          bitcoin_block_height: null,
          is_blockchain_confirmed: false,
          status: "Bitcoin Confirmation Pending",
        },
      },
      error: null,
    });
    const { container } = renderPage();
    upload(container, "hello");
    expect(
      await screen.findByText(
        "Fingerprint Matched; Bitcoin Confirmation Pending",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Confirmation Pending")).toBeInTheDocument();
    expect(screen.queryByText(/Block #/)).toBeNull();
  });

  it("a record without a creation date shows 'Not recorded', not 'Invalid Date'", async () => {
    invoke.mockResolvedValue({
      data: {
        ...confirmed,
        document: { ...confirmed.document, created_at: "" },
      },
      error: null,
    });
    const { container } = renderPage();
    upload(container, "hello");
    await screen.findByText("Duplex BOQ");
    expect(screen.getByText("Not recorded")).toBeInTheDocument();
    expect(screen.queryByText("Invalid Date")).toBeNull();
  });

  it("'Verify Another' is offered after a failed check too, and clears it", async () => {
    invoke.mockResolvedValue({ data: null, error: httpError(404, notFound) });
    renderPage();
    search("c".repeat(64));
    await screen.findByText("Verification Failed / Unregistered Document");
    fireEvent.click(screen.getByRole("button", { name: "Verify Another" }));
    expect(
      screen.queryByText("Verification Failed / Unregistered Document"),
    ).toBeNull();
    expect(box()).toHaveValue("");
  });
});

describe("FRELUX VERIFY: copying and downloading", () => {
  async function verified(proof?: Partial<typeof confirmed.proof>) {
    invoke.mockResolvedValue({
      data: { ...confirmed, proof: { ...confirmed.proof, ...proof } },
      error: null,
    });
    renderPage();
    search(HELLO_SHA256);
    await screen.findByText("Fingerprint Matched & Bitcoin Anchored");
  }

  it("a refused clipboard does not say 'Copied'", async () => {
    vi.stubGlobal("navigator", {
      ...navigator,
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
    });
    await verified();
    fireEvent.click(screen.getByRole("button", { name: /Copy Hash/ }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Could not copy. Select the text and copy it by hand.",
      ),
    );
    expect(toast.success).not.toHaveBeenCalledWith("Copied to clipboard");
    expect(screen.queryByText("Copied")).toBeNull();
  });

  it("a page without a clipboard (plain http) explains instead of throwing", async () => {
    vi.stubGlobal("navigator", { ...navigator, clipboard: undefined });
    await verified();
    fireEvent.click(
      screen.getByRole("button", { name: "Copy verification ID" }),
    );
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
  });

  it("copying the hash writes the exact fingerprint and confirms", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    await verified();
    fireEvent.click(screen.getByRole("button", { name: /Copy Hash/ }));
    expect(await screen.findByText("Copied")).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(HELLO_SHA256);
    expect(toast.success).toHaveBeenCalledWith("Copied to clipboard");
  });

  it("the certificate download is not cancelled by revoking its link at once", async () => {
    const created: Blob[] = [];
    const revoke = vi.fn();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: (b: Blob) => {
        created.push(b);
        return "blob:cert";
      },
      revokeObjectURL: revoke,
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    await verified();
    vi.useFakeTimers();
    fireEvent.click(
      screen.getByRole("button", { name: /Download Certificate/ }),
    );
    expect(click).toHaveBeenCalled();
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(revoke).toHaveBeenCalledWith("blob:cert");
    const cert = JSON.parse(await created[0].text());
    expect(cert.document.verification_id).toBe("FRX-VER-2026-X8K2M9");
    expect(cert.verification_status).toBe("verified_confirmed");
    click.mockRestore();
  });

  it("a damaged stored proof is reported instead of crashing the button", async () => {
    await verified({ ots_proof_base64: "%%%not base64%%%" });
    fireEvent.click(screen.getByRole("button", { name: /Download Proof/ }));
    expect(toast.error).toHaveBeenCalledWith(
      "The stored proof file is damaged and could not be downloaded.",
    );
    expect(toast.success).not.toHaveBeenCalledWith(
      "OpenTimestamps (.ots) proof downloaded",
    );
  });
});

describe("FRELUX VERIFY: the hosted copy behind a QR code", () => {
  it("an outage says the copy could not be opened, and Try again reopens it", async () => {
    invoke
      .mockResolvedValueOnce({
        data: null,
        error: httpError(503, { error: "LOOKUP_FAILED" }),
      })
      .mockResolvedValueOnce({
        data: {
          success: true,
          available: true,
          url: "https://storage.example/copy.pdf",
          expires_at: "2026-12-28T10:00:00Z",
          document: { ...confirmed.document, document_reference: "Q-104" },
          proof: { bitcoin_block_height: 875000 },
        },
        error: null,
      });
    renderPage("/verify?c=tok123");
    expect(
      await screen.findByText(/could not be opened right now/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/No hosted copy is registered/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Try again/ }));
    const link = await screen.findByRole("link", {
      name: /Open the original PDF/,
    });
    expect(link).toHaveAttribute("href", "https://storage.example/copy.pdf");
    expect(screen.getByText("Q-104")).toBeInTheDocument();
    expect(screen.getByText("Block #875000")).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledTimes(2);
  });

  it("an unknown QR token (HTTP 404) says no copy is registered", async () => {
    invoke.mockResolvedValue({
      data: null,
      error: httpError(404, {
        success: false,
        available: false,
        reason: "not_found",
      }),
    });
    renderPage("/verify?c=tok404");
    expect(
      await screen.findByText(/No hosted copy is registered/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Try again/ })).toBeNull();
  });

  it("a thrown request is an outage, not 'no copy'", async () => {
    await expect(
      (async () => {
        invoke.mockRejectedValue(new TypeError("Failed to fetch"));
        return fetchHostedCopy("tok");
      })(),
    ).resolves.toMatchObject({ available: false, reason: "unavailable" });
  });

  it("a malformed token (HTTP 400) reads as no copy registered", async () => {
    invoke.mockResolvedValue({
      data: null,
      error: httpError(400, { error: "INVALID_TOKEN" }),
    });
    await expect(fetchHostedCopy("x")).resolves.toMatchObject({
      reason: "not_found",
    });
  });
});
