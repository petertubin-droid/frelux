// Site-wide batch S2: a client or lender checking a contractor's credit score.
// The real calculateCreditScore engine runs; only the two config fetches are
// mocked. Rules: on-time 0.4, accuracy 0.3, volume 0.3, reference 20 jobs,
// 5 points per dispute, Strong at 60, Excellent at 80, 1 decimal.

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/lib/auth", () => ({
  useAuth: vi.fn(() => ({ user: null, loading: false, isAdmin: false })),
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/analytics", () => ({ track: vi.fn() }));

const fetchProfiles = vi.hoisted(() => vi.fn());
const fetchRules = vi.hoisted(() => vi.fn());
vi.mock("@/lib/estimation/queries", () => ({
  fetchContractorCreditProfiles: fetchProfiles,
  fetchCalcRules: fetchRules,
}));

import ContractorCredit from "@/pages/ContractorCredit";
import { track } from "@/lib/analytics";

const rule = (rule_key: string, value: number) => ({
  id: rule_key,
  rule_key,
  calculator_type: "credit_score",
  rule_value: { value },
});
const RULES = [
  rule("on_time_weight", 0.4),
  rule("accuracy_weight", 0.3),
  rule("volume_weight", 0.3),
  rule("verified_jobs_reference", 20),
  rule("dispute_penalty_points", 5),
  rule("strong_threshold", 60),
  rule("excellent_threshold", 80),
  rule("rounding_decimals", 1),
];

const profile = (
  id: string,
  contractor_name: string,
  verified_jobs: number,
  on_time_jobs: number,
  dispute_count: number,
  avg_estimate_error_pct: number,
) => ({
  id,
  contractor_name,
  registration_number: null,
  verified_jobs,
  on_time_jobs,
  dispute_count,
  avg_estimate_error_pct,
  description: null,
  verification_reference: `REG-${id}`,
  effective_date: "2026-11-01",
  is_active: true,
  sort_order: 0,
  created_at: "",
  updated_at: "",
});
const PROFILES = [
  profile("a", "Adeyemi Builders", 10, 9, 1, 8),
  profile("b", "Kowalski Bau", 30, 30, 0, 2),
  profile("c", "New Start Ltd", 0, 0, 0, 0),
  profile("d", "Troubled Works", 2, 1, 10, 50),
];

function renderPage() {
  return render(
    <MemoryRouter>
      <ContractorCredit />
    </MemoryRouter>,
  );
}

async function pick(name: string) {
  const select = screen.getByRole("combobox", { name: /contractor/i });
  await waitFor(() => expect(select).not.toBeDisabled());
  const option = screen.getByRole("option", { name }) as HTMLOptionElement;
  fireEvent.change(select, { target: { value: option.value } });
}

beforeEach(() => {
  vi.clearAllMocks();
  fetchProfiles.mockResolvedValue({ data: PROFILES, error: null });
  fetchRules.mockResolvedValue({ data: RULES, error: null });
});

describe("Contractor Credit: checking a contractor", () => {
  it("scores a contractor to the hand calculation and shows the source", async () => {
    renderPage();
    await pick("Adeyemi Builders");
    // 0.4×90 + 0.3×92 + 0.3×50 = 78.6, minus 1 dispute × 5 = 73.6 → Strong.
    expect(await screen.findByText("73.6")).toBeInTheDocument();
    expect(screen.getByText("Strong")).toBeInTheDocument();
    expect(screen.getByText("90%")).toBeInTheDocument();
    expect(screen.getByText("92%")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText("−5")).toBeInTheDocument();
    expect(screen.getByText(/Verified from: REG-a/)).toBeInTheDocument();
    expect(track).toHaveBeenCalledWith("credit_score_checked");
  });

  it("switching contractor rescores; a full, clean history is Excellent", async () => {
    renderPage();
    await pick("Adeyemi Builders");
    await screen.findByText("73.6");
    await pick("Kowalski Bau");
    // 0.4×100 + 0.3×98 + 0.3×100 = 99.4 → Excellent.
    expect(await screen.findByText("99.4")).toBeInTheDocument();
    expect(screen.getByText("Excellent")).toBeInTheDocument();
    expect(screen.queryByText("73.6")).toBeNull();
  });

  it("no verified jobs is refused as insufficient history, never scored zero", async () => {
    renderPage();
    await pick("New Start Ltd");
    expect(
      await screen.findByText(/insufficient verified history/i),
    ).toBeInTheDocument();
    expect(screen.queryByText("out of 100")).toBeNull();
    expect(track).not.toHaveBeenCalled();
  });

  it("disputes can take the score to zero but not below", async () => {
    renderPage();
    await pick("Troubled Works");
    // base 20 + 15 + 3 = 38; 10 disputes × 5 = 50, capped at 38 → 0.
    expect(await screen.findByText("Building")).toBeInTheDocument();
    expect(screen.getByText("−38")).toBeInTheDocument();
  });

  it("a failed rules load is shown as an error, not as a broken profile", async () => {
    fetchRules.mockResolvedValue({
      data: [],
      error: { message: "network down" },
    });
    renderPage();
    expect(
      await screen.findByText("Network error. Check your connection and try again."),
    ).toBeInTheDocument();
    await pick("Adeyemi Builders");
    expect(screen.queryByText(/No valid 'on_time_weight'/)).toBeNull();
  });

  it("tells the visitor when no verified profiles exist yet", async () => {
    fetchProfiles.mockResolvedValue({ data: [], error: null });
    renderPage();
    expect(
      await screen.findByText(/No verified contractor profiles are published yet/),
    ).toBeInTheDocument();
  });
});
