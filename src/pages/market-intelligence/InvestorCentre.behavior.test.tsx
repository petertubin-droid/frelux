import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  auth: { user: null as { id: string } | null, isAdmin: false, loading: false },
  rpc: vi.fn(),
  maybeSingle: vi.fn(),
  docsLimit: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  useAuth: () => mocks.auth,
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: mocks.rpc,
    from: (table: string) => {
      if (table === "mi_investor_access") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: mocks.maybeSingle,
            }),
          }),
        };
      }
      return {
        select: () => ({
          order: () => ({
            limit: mocks.docsLimit,
          }),
        }),
      };
    },
  },
}));

import InvestorCentre from "./InvestorCentre";

describe("InvestorCentre behavioral", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth = { user: null, isAdmin: false, loading: false };
    mocks.maybeSingle.mockResolvedValue({ data: null, error: null });
    mocks.rpc.mockResolvedValue({
      data: {
        tracked_visitors_30d: 120,
        tracked_events_30d: 900,
        calculator_completions_30d: 45,
        registered_users: 500,
        new_users_30d: 32,
        purchases_30d: 4,
        revenue_30d_kobo: 250000,
        generated_at: "2025-02-01T12:00:00Z",
      },
      error: null,
    });
    mocks.docsLimit.mockResolvedValue({
      data: [
        {
          id: "d1",
          title: "Q1 Investor Update",
          period: "Q1 2025",
          doc_type: "Report",
          url: "https://example.com/q1.pdf",
          created_at: "2025-02-01T00:00:00Z",
        },
      ],
      error: null,
    });
  });

  it("blocks signed-out visitors and does NOT call investor RPC before authorization", async () => {
    render(
      <MemoryRouter>
        <InvestorCentre />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Investor Centre is private")).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.docsLimit).not.toHaveBeenCalled();
  });

  it("fails closed to private state if access check rejects", async () => {
    mocks.auth = { user: { id: "u1" }, isAdmin: false, loading: false };
    mocks.maybeSingle.mockRejectedValueOnce(new Error("Access check failed"));

    render(
      <MemoryRouter>
        <InvestorCentre />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Investor Centre is private")).toBeInTheDocument();
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("loads metrics and documents for authorised admin users", async () => {
    mocks.auth = { user: { id: "admin-1" }, isAdmin: true, loading: false };

    render(
      <MemoryRouter>
        <InvestorCentre />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /FRELUX operating snapshot/i })).toBeInTheDocument();
    });
    expect(mocks.rpc).toHaveBeenCalledWith("mi_investor_snapshot");
    expect(screen.getByText("Q1 Investor Update")).toBeInTheDocument();
    expect(screen.getByText("₦2,500")).toBeInTheDocument();
    expect(document.querySelector('meta[name="robots"]')?.getAttribute("content")).toContain("noindex");
  });
});
