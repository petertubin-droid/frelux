/**
 * Admin Overview: "Is FRELUX healthy?" A failed read must never read as healthy,
 * and a crashed request must not leave the page loading for ever.
 */
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Result = {
  count?: number | null;
  data?: unknown;
  error: null | { message: string };
};
const state = vi.hoisted(() => ({
  results: {} as Record<string, Result>,
  throwOn: null as string | null,
  ai: { aiEnabled: true } as null | { aiEnabled: boolean },
}));

vi.mock("@/lib/ai-access", () => ({
  fetchAiAccessConfig: vi.fn(async () => state.ai),
}));
vi.mock("@/lib/supabase", () => {
  const query = (table: string, head: boolean) => {
    const key = table === "estimation_prices" && !head ? "probe" : table;
    const settle = () => {
      if (state.throwOn === key)
        return Promise.reject(new Error("Failed to fetch"));
      return Promise.resolve(
        state.results[key] ?? { count: 0, data: [], error: null },
      );
    };
    const chain: Record<string, unknown> = {
      eq: () => chain,
      gte: () => chain,
      limit: () => chain,
      then: (ok: (v: unknown) => unknown, bad: (e: unknown) => unknown) =>
        settle().then(ok, bad),
    };
    return chain;
  };
  return {
    supabase: {
      from: (table: string) => ({
        select: (_cols: string, opts?: { head?: boolean }) =>
          query(table, Boolean(opts?.head)),
      }),
    },
  };
});

import AdminOverview from "@/pages/admin/AdminOverview";

function renderPage() {
  return render(
    <MemoryRouter>
      <AdminOverview />
    </MemoryRouter>,
  );
}

function errorsTile() {
  return screen
    .getByText(/Unresolved errors \(24h\)/)
    .closest("a") as HTMLElement;
}

describe("AdminOverview behaviour", () => {
  beforeEach(() => {
    state.throwOn = null;
    state.ai = { aiEnabled: true };
    state.results = {
      probe: { data: [{ id: "x" }], error: null },
      profiles: { count: 142, error: null },
      estimation_estimates: { count: 328, error: null },
      estimation_materials: { count: 85, error: null },
      estimation_prices: { count: 412, error: null },
      application_errors: { count: 0, error: null },
      analytics_events: { count: 1940, error: null },
    };
  });

  it("shows a healthy board with live counts", async () => {
    renderPage();
    expect(
      await screen.findByText("Connected and responding."),
    ).toBeInTheDocument();
    expect(screen.getByText("142")).toBeInTheDocument();
    expect(screen.getByText("1940")).toBeInTheDocument();
    expect(within(errorsTile()).getByText("0")).toBeInTheDocument();
    expect(
      within(errorsTile()).queryByText(/unknown/i),
    ).not.toBeInTheDocument();
  });

  it("does not show the error tile as healthy when its count fails", async () => {
    state.results.application_errors = {
      count: null,
      error: { message: "denied" },
    };
    renderPage();
    await screen.findByText("Connected and responding.");
    const tile = errorsTile();
    expect(within(tile).getByText("N/A")).toBeInTheDocument();
    expect(within(tile).getByText(/query failed/)).toBeInTheDocument();
    expect(within(tile).getByText(/unknown/i)).toBeInTheDocument();
    expect(within(tile).queryByText("Active")).not.toBeInTheDocument();
  });

  it("flags open errors when there are some", async () => {
    state.results.application_errors = { count: 3, error: null };
    renderPage();
    await screen.findByText("Connected and responding.");
    expect(within(errorsTile()).getByText("3")).toBeInTheDocument();
    expect(
      within(errorsTile()).queryByText(/unknown/i),
    ).not.toBeInTheDocument();
  });

  it("finishes loading with honest failures when a request throws", async () => {
    state.throwOn = "profiles";
    renderPage();
    expect(
      await screen.findByText("Unreachable right now: check System Health."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Loading summary…")).not.toBeInTheDocument();
    expect(
      screen.getByText("AI status could not be read."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Registered users: query failed/),
    ).toBeInTheDocument();
  });

  it("says AI status is unknown when it cannot be read", async () => {
    state.ai = null;
    renderPage();
    expect(
      await screen.findByText("AI status could not be read."),
    ).toBeInTheDocument();
  });

  it("labels the public tools tile without gluing the count to it", async () => {
    renderPage();
    await screen.findByText("Connected and responding.");
    expect(screen.getByText("Public tools")).toBeInTheDocument();
    expect(screen.queryByText(/^Public tools\d/)).not.toBeInTheDocument();
  });
});
