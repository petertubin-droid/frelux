/**
 * Behaviour: Regulatory compliance & standards (/contractor/compliance).
 *
 * The page and the real checklist builder (`@/lib/regulatory/compliance-checklist`)
 * run. Only the Supabase client stands in, as in-memory registry tables
 * that apply the market filter, so assertions are on the standards a
 * contractor would read for a market and scope.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  fail: new Set<string>(),
  delays: {} as Record<string, number>,
  reads: [] as string[],
}));

vi.mock("@/lib/supabase", () => {
  const from = (table: string) => {
    const filters: Array<[string, unknown]> = [];
    const run = async () => {
      const market = filters.find(([k]) => k === "market_code")?.[1];
      db.reads.push(`${table}:${String(market ?? "")}`);
      const wait = market ? db.delays[String(market)] : 0;
      if (wait) await new Promise((r) => setTimeout(r, wait));
      if (db.fail.has(table)) return { data: null, error: { message: "down" } };
      const rows = (db.tables[table] ?? []).filter((r) =>
        filters.every(([k, v]) => r[k] === v),
      );
      return { data: rows, error: null };
    };
    const q = {
      select: () => q,
      eq: (k: string, v: unknown) => {
        filters.push([k, v]);
        return q;
      },
      order: () => q,
      maybeSingle: async () => {
        const { data, error } = await run();
        return { data: data?.[0] ?? null, error };
      },
      then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) =>
        run().then(ok, bad),
    };
    return q;
  };
  return { supabase: { from } };
});

const marketState = { code: "NG" };
vi.mock("@/lib/international/market-context", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/international/market-context")>();
  return {
    ...actual,
    useMarket: () => ({ ...actual.useMarket(), marketCode: marketState.code }),
  };
});

import ComplianceStandards from "@/pages/contractor/ComplianceStandards";

const std = (over: Row): Row => ({
  id: String(over.ref),
  domain: "structural",
  authority: "Standards body",
  evidence_type: "national_standard",
  coverage_spec: null,
  notes: "",
  confidence: "high",
  evidence_url: null,
  verified_date: "2026-10-11",
  ...over,
});

beforeEach(() => {
  marketState.code = "NG";
  db.fail.clear();
  db.delays = {};
  db.reads = [];
  db.tables = {
    construction_standards: [
      std({
        market_code: "NG",
        ref: "ncb-2006",
        title: "National Building Code 2006",
        authority: "Federal Ministry of Works",
        applies_to: { engines: ["structural"] },
        evidence_url: "https://example.org/ncb",
      }),
      std({
        market_code: "NG",
        domain: "electrical",
        ref: "nesis",
        title: "Nigerian Electricity Supply and Installation Standards",
        authority: "NEMSA",
        confidence: "medium",
        applies_to: { engines: ["electrical"] },
      }),
      std({
        market_code: "GB",
        domain: "plumbing",
        ref: "bs-en-1401",
        title: "UPVC drainage pipe standard",
        authority: "BSI",
        coverage_spec: "BS EN 1401-1",
        applies_to: { engines: ["plumbing"] },
      }),
    ],
    compliance_reviews: [
      {
        id: "r1",
        market_code: "NG",
        domain: "structural",
        ref: "ncb-2006",
        review_status: "approved",
        reviewer_name: "Eng. A. Bello",
        reviewed_at: "2026-10-15T10:00:00Z",
      },
    ],
    worker_safety_settings: [
      {
        id: 1,
        hide_phone_until_escrow: true,
        require_client_identity: false,
        auto_release_hours: 72,
        min_work_proof_photos: 3,
      },
    ],
  };
});

const items = () => screen.queryAllByTestId("cl-item");
const market = () => screen.getByLabelText("Market") as HTMLSelectElement;

describe("Compliance standards, as a contractor uses it", () => {
  it("cites the registry for the visitor's market, with review status and unknowns", async () => {
    render(<ComplianceStandards />);
    await waitFor(() => expect(items()).toHaveLength(2));
    expect(market().value).toBe("NG");
    expect(screen.getByRole("option", { name: "Nigeria (NG)" })).toBeInTheDocument();
    const [electrical, structural] = items();
    expect(within(structural).getByText(/ncb-2006 — National Building Code 2006 \(Federal Ministry of Works, verified 2026-10-11\)/)).toBeInTheDocument();
    expect(within(structural).getByText("verified")).toBeInTheDocument();
    expect(within(structural).getByText("expert-reviewed by Eng. A. Bello")).toBeInTheDocument();
    expect(within(structural).getByRole("link", { name: "evidence" })).toHaveAttribute("href", "https://example.org/ncb");
    expect(within(electrical).getByText("pending verification")).toBeInTheDocument();
    expect(within(electrical).getByText("not yet submitted for expert review")).toBeInTheDocument();
    expect(screen.getByText(/No standard is on file for: plumbing\./)).toBeInTheDocument();
    expect(screen.getByText("2 cited standards")).toBeInTheDocument();
    expect(screen.getByText(/does not certify compliance/i)).toBeInTheDocument();
    // The live worker-safety rules are stated, and a rule switched off is not.
    expect(screen.getByText(/hidden until payment is held in escrow/i)).toBeInTheDocument();
    expect(screen.queryByText(/verify their identity/i)).toBeNull();
    expect(screen.getByText(/at least/)).toHaveTextContent("at least 3 photos");
  });

  it("a visitor in Britain opens on GB, not Nigeria", async () => {
    marketState.code = "GB";
    render(<ComplianceStandards />);
    await waitFor(() => expect(items()).toHaveLength(1));
    expect(market().value).toBe("GB");
    expect(screen.getByText("1 cited standard")).toBeInTheDocument();
    expect(screen.getByText("Coverage: BS EN 1401-1")).toBeInTheDocument();
    expect(db.reads).not.toContain("construction_standards:NG");
  });

  it("an untracked market falls back to Nigeria", async () => {
    marketState.code = "XX";
    render(<ComplianceStandards />);
    await waitFor(() => expect(items()).toHaveLength(2));
    expect(market().value).toBe("NG");
  });

  it("toggling a scope re-reads it; clearing every scope asks for one instead of listing everything", async () => {
    const user = userEvent.setup();
    render(<ComplianceStandards />);
    await waitFor(() => expect(items()).toHaveLength(2));
    await user.click(screen.getByRole("button", { name: "electrical" }));
    await waitFor(() => expect(items()).toHaveLength(1));
    expect(screen.getByRole("button", { name: "electrical" })).toHaveAttribute("aria-pressed", "false");
    await user.click(screen.getByRole("button", { name: "structural" }));
    await user.click(screen.getByRole("button", { name: "plumbing" }));
    expect(await screen.findByText(/pick at least one project scope/i)).toBeInTheDocument();
    expect(items()).toHaveLength(0);
    expect(screen.queryByText(/cited standard/)).toBeNull();
  });

  it("a market with nothing on file says so by name", async () => {
    const user = userEvent.setup();
    render(<ComplianceStandards />);
    await waitFor(() => expect(items()).toHaveLength(2));
    await user.selectOptions(market(), "KE");
    expect(await screen.findByText(/No standard is on file in the registry for Kenya \(KE\)/)).toBeInTheDocument();
    expect(items()).toHaveLength(0);
  });

  it("a slow answer for the market just left cannot replace the new one", async () => {
    const user = userEvent.setup();
    db.delays = { NG: 150 };
    render(<ComplianceStandards />);
    await user.selectOptions(market(), "GB");
    await waitFor(() => expect(items()).toHaveLength(1));
    await new Promise((r) => setTimeout(r, 250));
    expect(items()).toHaveLength(1);
    expect(screen.getAllByText(/UPVC drainage pipe standard/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/National Building Code 2006/)).toBeNull();
  });

  it("an unreachable registry shows no checklist, and Try again recovers", async () => {
    const user = userEvent.setup();
    db.fail.add("construction_standards");
    render(<ComplianceStandards />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/could not be reached/);
    expect(items()).toHaveLength(0);
    db.fail.clear();
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(items()).toHaveLength(2));
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
