/**
 * BOQ Generator behavioural tests (batch 70).
 *
 * Bugs pinned here:
 * 1. Editing a saved quote and saving again created a brand-new quote
 *    (new reference, revision trail lost) instead of revision v2.
 * 2. Clicking Save twice on an unchanged quote wrote a duplicate revision.
 * 3. Restore hid the revision history and the next save orphaned the quote.
 * 4. The professional-standard export added 5% preliminaries, 10% OH&P,
 *    5% retention and dropped VAT, so it printed a different total.
 * 5. A Naira estimate imported while the display currency was USD kept
 *    its Naira number under a dollar sign.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BoqGenerator from "../BoqGenerator";
import { setDisplayCurrencyState } from "@/lib/international/fx-display";
import { standardCommercialsFromQuote } from "@/lib/estimation/boq-standard-commercials";
import { generateBoq } from "@/lib/estimation/boq-engine";
import { assembleStandardBoq } from "@/lib/finance/boq-standard";

const authState = { user: { id: "u1" }, loading: false, isPaid: false, isAdmin: false };
vi.mock("@/lib/auth", () => ({ useAuth: vi.fn(() => authState) }));
vi.mock("@/lib/estimation/queries", async () => {
  const actual = await vi.importActual("@/lib/estimation/queries");
  return {
    ...actual,
    fetchEstimates: vi.fn(),
    fetchCalcRules: vi.fn(),
    saveBoqQuote: vi.fn(),
    updateBoqQuote: vi.fn(),
    saveBoqRevision: vi.fn(),
    fetchBoqRevisions: vi.fn(),
  };
});
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));
vi.mock("@/lib/seo", () => ({
  useFaqJsonLd: vi.fn(),
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(() => null),
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));

import {
  fetchEstimates,
  fetchCalcRules,
  saveBoqQuote,
  updateBoqQuote,
  saveBoqRevision,
  fetchBoqRevisions,
} from "@/lib/estimation/queries";

const rule = (key: string, rate: number) => ({
  id: key,
  rule_key: key,
  calculator_type: "boq",
  rule_value: { rate },
  rule_status: "verified_frelux",
  description: null,
  is_active: true,
  sort_order: 0,
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
});
const RULES = [rule("vat_rate", 7.5), rule("contingency_rate", 5)];

const estimate = {
  id: "e1",
  estimate_ref: "PNT-ABC123",
  user_id: "u1",
  client_hash: null,
  calculator_type: "paint",
  project_description: "Living room repaint",
  inputs: {},
  calculation_method: "room_based",
  calc_version_id: null,
  calculated_quantities: {},
  total_material_cost: 100000,
  currency: "NGN",
  labour_status: "not_included",
  warnings: [],
  recommendations: [],
  notes: null,
  status: "completed",
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

const revisionRows: Array<Record<string, unknown>> = [];

beforeEach(() => {
  vi.clearAllMocks();
  authState.isPaid = false;
  revisionRows.length = 0;
  setDisplayCurrencyState("NGN", { enabled: false, rates: {} });
  vi.mocked(fetchEstimates).mockResolvedValue({ data: [estimate], error: null } as never);
  vi.mocked(fetchCalcRules).mockResolvedValue({ data: RULES, error: null } as never);
  vi.mocked(saveBoqQuote).mockImplementation(
    async (q) => ({ data: { id: "q1", quote_ref: q.quote_ref, revision: 1 }, error: null }) as never,
  );
  vi.mocked(updateBoqQuote).mockResolvedValue({ error: null } as never);
  vi.mocked(saveBoqRevision).mockImplementation(async (rev) => {
    revisionRows.push({
      id: `rev-${rev.version}`,
      created_at: "2026-12-20T10:00:00Z",
      ...rev,
    });
    return { data: null, error: null } as never;
  });
  vi.mocked(fetchBoqRevisions).mockImplementation(
    async () => ({ data: [...revisionRows].reverse(), error: null }) as never,
  );
});

afterEach(() => {
  setDisplayCurrencyState("NGN", { enabled: false, rates: {} });
});

function renderPage() {
  return render(
    <MemoryRouter>
      <BoqGenerator />
    </MemoryRouter>,
  );
}

async function buildQuote() {
  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: /PNT-ABC123/i }));
  fireEvent.change(screen.getByLabelText(/Quote title \*/i), {
    target: { value: "Repaint job" },
  });
  fireEvent.change(screen.getByLabelText(/Client name \*/i), {
    target: { value: "Mrs Ada Obi" },
  });
  fireEvent.click(screen.getByRole("button", { name: /Generate Quote/i }));
  await screen.findByRole("button", { name: /Export PDF/i });
}

async function saveFirst() {
  fireEvent.click(screen.getByRole("button", { name: /^Save Quote$/i }));
  await screen.findByText(/saved to your BOQ history as revision v1/i);
}

describe("BoqGenerator: revisions keep one quote", () => {
  it("an edited, regenerated quote saves as revision v2 of the same reference", async () => {
    await buildQuote();
    await saveFirst();
    const firstRef = vi.mocked(saveBoqQuote).mock.calls[0][0].quote_ref as string;

    fireEvent.change(screen.getAllByLabelText(/^Qty$/i)[0], { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: /Generate Quote/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Save as revision v2/i }));

    await screen.findByText(/revision v2 saved/i);
    expect(saveBoqQuote).toHaveBeenCalledTimes(1);
    expect(updateBoqQuote).toHaveBeenCalledTimes(1);
    const [ref, patch] = vi.mocked(updateBoqQuote).mock.calls[0];
    expect(ref).toBe(firstRef);
    expect(patch).toMatchObject({
      revision: 2,
      totals: expect.objectContaining({ subtotal: 200000, grand_total: 225750 }),
    });
    expect(saveBoqRevision).toHaveBeenLastCalledWith(
      expect.objectContaining({ quote_id: "q1", version: 2, quote_ref: firstRef }),
    );
    expect(screen.getByRole("heading", { name: new RegExp(`Revision history.*${firstRef}`) })).toBeInTheDocument();
  });

  it("an unchanged saved quote cannot be saved again as a duplicate revision", async () => {
    await buildQuote();
    await saveFirst();
    const saved = screen.getByRole("button", { name: /Saved \(BOQ-.*\) · v1/ });
    expect(saved).toBeDisabled();
    fireEvent.click(saved);
    expect(updateBoqQuote).not.toHaveBeenCalled();
    expect(saveBoqRevision).toHaveBeenCalledTimes(1);
  });

  it("renaming the client of a saved quote is saved into the next revision", async () => {
    await buildQuote();
    await saveFirst();
    fireEvent.change(screen.getByLabelText(/Client name \*/i), { target: { value: "Mr Obi" } });
    fireEvent.click(screen.getByRole("button", { name: /Generate Quote/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Save as revision v2/i }));
    await waitFor(() => expect(updateBoqQuote).toHaveBeenCalled());
    expect(vi.mocked(updateBoqQuote).mock.calls[0][1]).toMatchObject({ client_name: "Mr Obi" });
  });

  it("restoring v1 keeps the history and saves as v3 of the same quote with a note", async () => {
    await buildQuote();
    await saveFirst();
    fireEvent.change(screen.getAllByLabelText(/^Qty$/i)[0], { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: /Generate Quote/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Save as revision v2/i }));
    await screen.findByText(/revision v2 saved/i);

    fireEvent.click(await screen.findByRole("button", { name: /^Restore$/i }));
    expect(screen.getByText(/Restored revision v1/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Revision history/i })).toBeInTheDocument();
    expect(screen.getAllByLabelText(/^Qty$/i)[0]).toHaveValue(1);

    fireEvent.click(screen.getByRole("button", { name: /Generate Quote/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Save as revision v3/i }));
    await screen.findByText(/revision v3 saved/i);
    expect(saveBoqQuote).toHaveBeenCalledTimes(1);
    expect(saveBoqRevision).toHaveBeenLastCalledWith(
      expect.objectContaining({
        version: 3,
        note: "Restored from revision v1, then edited",
        totals: expect.objectContaining({ grand_total: 112875 }),
      }),
    );
  });

  it("Start over forgets the saved quote so the next save is a new v1", async () => {
    await buildQuote();
    await saveFirst();
    fireEvent.click(screen.getByRole("button", { name: /Start over|Reset/i }));
    await buildQuoteAgain();
    expect(screen.getByRole("button", { name: /^Save Quote$/i })).toBeEnabled();
  });
});

async function buildQuoteAgain() {
  fireEvent.click(await screen.findByRole("button", { name: /PNT-ABC123/i }));
  fireEvent.change(screen.getByLabelText(/Quote title \*/i), { target: { value: "Second job" } });
  fireEvent.change(screen.getByLabelText(/Client name \*/i), { target: { value: "Ada" } });
  fireEvent.click(screen.getByRole("button", { name: /Generate Quote/i }));
  await screen.findByRole("button", { name: /Export PDF/i });
}

describe("BoqGenerator: line validation", () => {
  it("a negative quantity stops the quote with a named message", async () => {
    await buildQuote();
    fireEvent.change(screen.getAllByLabelText(/^Qty$/i)[0], { target: { value: "-3" } });
    fireEvent.click(screen.getByRole("button", { name: /Generate Quote/i }));
    expect(await screen.findByText(/Quote incomplete/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Quantity for 'Living room repaint' must be a positive number/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Export PDF/i })).not.toBeInTheDocument();
  });

  it("a manual line without a description is refused", async () => {
    await buildQuote();
    fireEvent.click(screen.getByRole("button", { name: /Add manual line/i }));
    fireEvent.click(screen.getByRole("button", { name: /Generate Quote/i }));
    expect(await screen.findByText(/Every line item needs a description/i)).toBeInTheDocument();
  });

  it("the volatility buffer adds its own line before VAT", async () => {
    await buildQuote();
    fireEvent.change(screen.getByLabelText(/Market volatility buffer/i), { target: { value: "10" } });
    fireEvent.click(screen.getByRole("button", { name: /Generate Quote/i }));
    // 100,000 + 5,000 contingency + 10,000 buffer = 115,000; VAT 8,625 → 123,625
    await waitFor(() => expect(screen.getAllByText("₦123,625").length).toBeGreaterThan(0));
  });
});

describe("BoqGenerator: professional-standard export matches the quote", () => {
  it("prints the quote's own grand total with no invented preliminaries, OH&P or retention", async () => {
    authState.isPaid = true;
    let html = "";
    const openSpy = vi.spyOn(window, "open").mockReturnValue({
      document: { write: (h: string) => (html += h), close: () => {} },
      print: () => {},
    } as unknown as Window);
    await buildQuote();
    fireEvent.click(screen.getByRole("button", { name: /Export (BESMM4|SMM7|NRM2|CSI MasterFormat|CESMM4|ICMS|Commercial) BOQ/i }));
    expect(openSpy).toHaveBeenCalled();
    expect(html).not.toMatch(/Preliminaries & Site Establishment \(/);
    expect(html).not.toMatch(/Overhead & Profit \(/);
    expect(html).not.toMatch(/Retention \(/);
    expect(html).toMatch(/Construction Contingency \(5%\)/);
    expect(html).toMatch(/Statutory Tax \(VAT\)/);
    expect(html).toMatch(/112,875(\.00)?/);
    openSpy.mockRestore();
  });

  it("standard totals equal the engine totals, including the buffer and market tax name", () => {
    const r = generateBoq({
      title: "T",
      client_name: "C",
      currency: "EUR",
      items: [
        { description: "Blockwork", quantity: 37, unit: "m2", unit_cost: 41.35, source_estimate_ref: "manual" },
        { description: "Plaster", quantity: 12.5, unit: "m2", unit_cost: 18.2, source_estimate_ref: "manual" },
      ],
      rules: [rule("vat_rate", 19), rule("contingency_rate", 7.5)] as never,
      volatility_buffer_pct: 4,
    });
    expect(r.ok).toBe(true);
    const c = standardCommercialsFromQuote(r.totals!, "DE");
    expect(c).toMatchObject({ preliminariesPercent: 0, overheadProfitPercent: 0, retentionPercent: 0 });
    const doc = assembleStandardBoq({
      metadata: {
        title: "T", projectRef: "R", clientName: "C", contractorName: "X", location: "L",
        marketCode: "DE", currency: "EUR", preparedBy: "X", date: "2026-12-20", revision: "Rev 1",
        standard: "NRM2",
      },
      commercials: c,
      sections: [
        {
          code: "A",
          title: "Works",
          subSections: [
            {
              code: "01",
              title: "Measured",
              items: r.totals && r.line_totals.map((l, i) => ({
                itemNumber: `A.${i + 1}`,
                description: l.item.description,
                quantity: l.item.quantity,
                unit: l.item.unit,
                materialRate: l.item.unit_cost,
                laborRate: 0,
                plantRate: 0,
                standardCode: "NRM2-A",
              })),
            },
          ],
        },
      ],
    } as never);
    expect(doc.summary.measuredWorksTotal).toBe(r.totals!.subtotal);
    expect(doc.summary.taxCategory).toBe("MwSt");
    expect(Math.abs(doc.summary.grossTotal - r.totals!.grand_total)).toBeLessThanOrEqual(0.01);
    expect(doc.summary.retentionAmount).toBe(0);
  });

  it("without a configured VAT rate the standard BOQ shows no tax", () => {
    const r = generateBoq({
      title: "T", client_name: "C", currency: "NGN",
      items: [{ description: "A", quantity: 1, unit: "job", unit_cost: 1000, source_estimate_ref: "m" }],
      rules: [],
    });
    const c = standardCommercialsFromQuote(r.totals!, "NG");
    expect(c.taxResult).toBeNull();
    expect(c.contingencyPercent).toBe(0);
  });
});

describe("BoqGenerator: imported estimate currency", () => {
  it("converts a Naira estimate into the dollar quote at the configured rate", async () => {
    setDisplayCurrencyState("USD", { enabled: true, rates: { USD: 0.00065 } });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /PNT-ABC123/i }));
    expect(screen.getAllByLabelText(/Unit cost/i)[0]).toHaveValue(65);
    expect(screen.getByRole("status")).toHaveTextContent(/priced in NGN; converted to USD/i);
  });

  it("refuses to relabel a Naira estimate as dollars when no rate is set", async () => {
    setDisplayCurrencyState("USD", { enabled: false, rates: {} });
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /PNT-ABC123/i }));
    expect(screen.queryAllByLabelText(/Unit cost/i)).toHaveLength(0);
    expect(screen.getByRole("status")).toHaveTextContent(/priced in NGN but this quote is in USD/i);
  });
});

describe("BoqGenerator: print access", () => {
  it("a free user's Export PDF opens the print-access dialog instead of doing nothing", async () => {
    const openSpy = vi.spyOn(window, "open");
    await buildQuote();
    fireEvent.click(screen.getByRole("button", { name: /Export PDF/i }));
    expect(await screen.findByRole("dialog", { name: /Document Print Access/i })).toBeInTheDocument();
    expect(openSpy).not.toHaveBeenCalled();
    openSpy.mockRestore();
  });
});

describe("BoqGenerator: Track My Build link", () => {
  it("once the bill is built, points the visitor on to tracking what they pay against it", async () => {
    renderPage();
    const box = await screen.findByTestId("track-my-build-link");
    const link = within(box).getByRole("link", { name: "Track My Build" });
    expect(link.getAttribute("href")).toBe("/track-my-build");
    expect(box.textContent).toMatch(/track what you actually pay against this bill, stage by stage/);
  });
});
