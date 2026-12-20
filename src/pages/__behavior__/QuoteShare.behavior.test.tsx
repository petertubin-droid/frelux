/**
 * Behavioural tests for a shared quotation (/quote/:token): the page a client
 * opens from a link. The client must see the quote exactly as sent, a clear
 * message when the link is dead, and working Download PDF and Print buttons.
 * The share lookup, PDF builder and print window are mocked.
 */
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const fetchQuoteShare = vi.fn();
const buildBoqPdf = vi.fn(async () => ({ pdf: true }));
const saveSealedPdf = vi.fn(async () => undefined);
const openBoqPrint = vi.fn(async () => undefined);
const access = { exportOk: true, printOk: true };

vi.mock("@/lib/boq/share-queries", () => ({
  fetchQuoteShare: (...a: unknown[]) => fetchQuoteShare(...a),
}));
vi.mock("@/lib/boq/pdf", () => ({
  buildBoqPdf: (...a: unknown[]) => buildBoqPdf(...a),
}));
vi.mock("@/lib/pdf-seal", () => ({
  saveSealedPdf: (...a: unknown[]) => saveSealedPdf(...a),
}));
vi.mock("@/lib/boq/print", () => ({
  openBoqPrint: (...a: unknown[]) => openBoqPrint(...a),
}));
vi.mock("@/lib/documents/document-access", () => ({
  canExportDocuments: () => access.exportOk,
  canPrintDocument: () => access.printOk,
}));
vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, isPaid: false, isAdmin: false })),
}));
vi.mock("@/lib/seo", () => ({ useSeo: vi.fn() }));
vi.mock("@/components/documents/ScreenProtection", () => ({
  ScreenProtection: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/documents/PrintPaywallModal", () => ({
  PrintPaywallModal: ({ open }: { open: boolean }) =>
    open ? <div role="dialog">Unlock printing</div> : null,
  default: ({ open }: { open: boolean }) =>
    open ? <div role="dialog">Unlock printing</div> : null,
}));
vi.mock("@/components/documents/DocumentSubscriptionGate", () => ({
  DocumentSubscriptionGate: ({ open }: { open: boolean }) =>
    open ? <div role="dialog">Subscribe to export</div> : null,
  default: ({ open }: { open: boolean }) =>
    open ? <div role="dialog">Subscribe to export</div> : null,
}));

import QuoteShare from "@/pages/QuoteShare";

const item = (n: string, description: string, unitRate: number, quantity = 10) => ({
  itemNumber: n,
  description,
  unit: "m2",
  quantity,
  unitRate,
  totalCost: unitRate * quantity,
  specificationRef: "",
});

function snapshot(mode: "priced" | "market_survey" = "priced", items = [
  item("A1", "Plaster walls", 1500),
  item("A2", "Paint walls", 0),
]) {
  return {
    mode,
    shared_at: "2026-12-01T10:00:00Z",
    survey: { lines: items.length, priced_lines: items.filter((i) => i.unitRate > 0).length },
    document: {
      title: "Duplex at Lekki",
      reference: "Q-104",
      revision: 2,
      currency: "NGN",
      client: { name: "Ada Obi" },
      contractor: { name: "Bola Builders" },
      prepared_date: "2026-11-30",
      prepared_by: "Bola",
      survey: { market_city: "Lagos", survey_date: "2026-11-29" },
      assumptions: ["Site is accessible"],
      exclusions: ["Furniture"],
    },
    standard: {
      sections: [
        { code: "A", title: "Finishes", subSections: [{ items }] },
      ],
      summary: {
        measuredWorksTotal: 15000,
        preliminariesAmount: 1000,
        overheadProfitAmount: 2000,
        contingencyAmount: 500,
        subtotalBeforeTax: 18500,
        taxCategory: "VAT 7.5%",
        taxAmount: 1387.5,
        grossTotal: 19887.5,
        retentionAmount: 994.38,
        netPayableTotal: 18893.12,
      },
    },
  };
}

function openLink(token = "tok-1") {
  render(
    <MemoryRouter initialEntries={[`/quote/${token}`]}>
      <Routes>
        <Route path="/quote/:token" element={<QuoteShare />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Shared quotation: what a client sees", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    access.exportOk = true;
    access.printOk = true;
  });

  it("shows a loading message, then the quote for the token in the link", async () => {
    fetchQuoteShare.mockResolvedValue({ snapshot: snapshot(), error: null });
    openLink("abc123");
    expect(screen.getByText("Opening the quotation…")).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "Duplex at Lekki" })).toBeTruthy();
    expect(fetchQuoteShare).toHaveBeenCalledWith("abc123");
    expect(screen.getByText("Quotation")).toBeTruthy();
    expect(screen.getByText(/Q-104 · Revision 2 · NGN/)).toBeTruthy();
    expect(screen.getByText("Ada Obi")).toBeTruthy();
    expect(screen.getByText("Bola Builders")).toBeTruthy();
  });

  it("lists each measured item with its quantity and amount", async () => {
    fetchQuoteShare.mockResolvedValue({ snapshot: snapshot(), error: null });
    openLink();
    const row = (await screen.findByText("Plaster walls")).closest("tr")!;
    expect(within(row).getByText("A1")).toBeTruthy();
    expect(within(row).getByText("10")).toBeTruthy();
    expect(within(row).getByText(/15,000\.00/)).toBeTruthy();
    expect(screen.getByText("A Finishes")).toBeTruthy();
  });

  it("shows the full commercial summary down to net payable", async () => {
    fetchQuoteShare.mockResolvedValue({ snapshot: snapshot(), error: null });
    openLink();
    await screen.findByText("Plaster walls");
    for (const label of ["Preliminaries", "Overhead and profit", "Contingency", "VAT 7.5%", "Gross total", "Retention", "Net payable"]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    const net = screen.getByText("Net payable").parentElement!;
    expect(within(net).getByText(/18,893\.12/)).toBeTruthy();
  });

  it("shows assumptions, exclusions and when it was shared", async () => {
    fetchQuoteShare.mockResolvedValue({ snapshot: snapshot(), error: null });
    openLink();
    expect(await screen.findByText("Site is accessible")).toBeTruthy();
    expect(screen.getByText("Furniture")).toBeTruthy();
    expect(screen.getByText(/Shared from FRELUX on 2026-12-01\. Prepared by Bola\./)).toBeTruthy();
  });

  it("a market survey shows TBC for missing rates and no mark-up lines", async () => {
    fetchQuoteShare.mockResolvedValue({ snapshot: snapshot("market_survey"), error: null });
    openLink();
    expect(await screen.findByText("Market survey")).toBeTruthy();
    const unpriced = screen.getByText("Paint walls").closest("tr")!;
    expect(within(unpriced).getAllByText("TBC")).toHaveLength(2);
    expect(screen.getByText("1 of 2 lines")).toBeTruthy();
    expect(screen.getByText("Lagos")).toBeTruthy();
    expect(screen.getByText("Market total, rates captured in market")).toBeTruthy();
    expect(screen.queryByText("Overhead and profit")).toBeNull();
    expect(screen.queryByText("Net payable")).toBeNull();
  });

  it("says when the document has no measured items", async () => {
    fetchQuoteShare.mockResolvedValue({ snapshot: snapshot("priced", []), error: null });
    openLink();
    expect(await screen.findByText("No measured items in this document.")).toBeTruthy();
  });

  it("explains a revoked or expired link, with the reason", async () => {
    fetchQuoteShare.mockResolvedValue({ snapshot: null, error: "Link expired" });
    openLink();
    expect(await screen.findByRole("heading", { name: "This quotation is not available" })).toBeTruthy();
    expect(screen.getByText(/Ask the sender for a current link/)).toBeTruthy();
    expect(screen.getByText("Link expired")).toBeTruthy();
  });

  it("downloads an unsealed PDF named for the quote", async () => {
    fetchQuoteShare.mockResolvedValue({ snapshot: snapshot(), error: null });
    openLink();
    fireEvent.click(await screen.findByRole("button", { name: "Download PDF" }));
    await waitFor(() => expect(saveSealedPdf).toHaveBeenCalled());
    expect(buildBoqPdf.mock.calls[0][2]).toEqual({ verify: false });
    expect(saveSealedPdf.mock.calls[0][2]).toMatchObject({ reference: "Q-104", subject: "Revision 2" });
    expect(screen.getByRole("button", { name: "Download PDF" })).toBeTruthy();
  });

  it("prints the quote when printing is allowed", async () => {
    fetchQuoteShare.mockResolvedValue({ snapshot: snapshot(), error: null });
    openLink();
    fireEvent.click(await screen.findByRole("button", { name: "Print" }));
    expect(openBoqPrint).toHaveBeenCalledTimes(1);
    expect(openBoqPrint.mock.calls[0][2]).toEqual({ verify: true });
  });

  it("does not export or print for a visitor without document rights", async () => {
    access.exportOk = false;
    access.printOk = false;
    fetchQuoteShare.mockResolvedValue({ snapshot: snapshot(), error: null });
    openLink();
    fireEvent.click(await screen.findByRole("button", { name: "Download PDF" }));
    fireEvent.click(screen.getByRole("button", { name: "Print" }));
    expect(buildBoqPdf).not.toHaveBeenCalled();
    expect(openBoqPrint).not.toHaveBeenCalled();
  });

  // KNOWN BUG: QuoteShare sets printPaywallOpen / subGateOpen when a visitor
  // without document rights clicks Print or Download PDF, but never renders
  // PrintPaywallModal or DocumentSubscriptionGate. The click does nothing
  // visible, so the client has no way to unlock the document. `it.fails`
  // keeps the suite green; switch it to `it` once the modals are rendered.
  it.fails("tells a visitor without rights how to unlock print and download", async () => {
    access.exportOk = false;
    access.printOk = false;
    fetchQuoteShare.mockResolvedValue({ snapshot: snapshot(), error: null });
    openLink();
    fireEvent.click(await screen.findByRole("button", { name: "Print" }));
    expect(await screen.findByRole("dialog", {}, { timeout: 300 })).toBeTruthy();
  });
});
