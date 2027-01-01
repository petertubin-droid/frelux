/**
 * Behavioral & accessibility tests for AdminUsers last-visited visibility:
 * - Shows activity badges, relative visit times, and accessible <time> elements.
 * - Filters server-side by recent activity (today, 7d, 30d, inactive, never).
 * - Sorts server-side by newest signups, recently visited, or least recently visited.
 * - Supports rewarding a returning trusted user right from the same table row.
 */
import "@testing-library/jest-dom/vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const state = vi.hoisted(() => ({
  profiles: [] as Record<string, unknown>[],
  calls: [] as Array<{ method: string; args: unknown[] }>,
  upserts: [] as Record<string, unknown>[],
}));

vi.mock("@/lib/supabase", () => {
  function chain(table: string) {
    let upsertRow: Record<string, unknown> | null = null;
    const run = async () => {
      if (table === "user_paid_status") {
        if (upsertRow) {
          state.upserts.push(upsertRow);
          return { data: [{ user_id: upsertRow.user_id }], error: null };
        }
        return { data: [], error: null };
      }
      if (table === "pro_profiles") return { data: null, error: null };
      return {
        data: state.profiles,
        error: null,
        count: state.profiles.length,
      };
    };
    const c: Record<string, unknown> = {};
    for (const m of [
      "select",
      "eq",
      "in",
      "or",
      "gte",
      "lt",
      "is",
      "order",
      "range",
    ]) {
      c[m] = (...args: unknown[]) => {
        if (table === "profiles") {
          state.calls.push({ method: m, args });
        }
        return c;
      };
    }
    c.upsert = (row: Record<string, unknown>) => {
      upsertRow = row;
      return c;
    };
    c.maybeSingle = run;
    c.then = (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) =>
      run().then(ok, ko);
    return c;
  }
  return {
    supabase: {
      from: (table: string) => chain(table),
      functions: {
        invoke: async () => ({ data: { ok: true }, error: null }),
      },
    },
    getFunctionErrorMessage: async (e: { message?: string }) =>
      e?.message ?? "failed",
  };
});

import AdminUsers from "@/pages/admin/AdminUsers";

const renderPage = () =>
  render(
    <MemoryRouter>
      <AdminUsers />
    </MemoryRouter>,
  );

describe("AdminUsers last visited tracking & sorting", () => {
  beforeEach(() => {
    state.calls = [];
    state.upserts = [];
    const now = Date.now();
    state.profiles = [
      {
        id: "u-today",
        email: "loyal@example.com",
        full_name: "Chidi Loyal",
        phone: "+2348011111111",
        country_code: "NG",
        role: "user",
        account_type: "client",
        account_state: "active",
        last_visited_at: new Date(now - 2 * HOUR).toISOString(),
        created_at: new Date(now - 60 * DAY).toISOString(),
      },
      {
        id: "u-week",
        email: "weekly@example.com",
        full_name: "Amina Weekly",
        phone: "+2348022222222",
        country_code: "NG",
        role: "user",
        account_type: "pro_worker",
        account_state: "active",
        last_visited_at: new Date(now - 4 * DAY).toISOString(),
        created_at: new Date(now - 30 * DAY).toISOString(),
      },
      {
        id: "u-old",
        email: "quiet@example.com",
        full_name: "Tunde Away",
        phone: "+2348033333333",
        country_code: "NG",
        role: "user",
        account_type: "client",
        account_state: "active",
        last_visited_at: new Date(now - 45 * DAY).toISOString(),
        created_at: new Date(now - 90 * DAY).toISOString(),
      },
      {
        id: "u-never",
        email: "new@example.com",
        full_name: "Seyi Never",
        phone: "+2348044444444",
        country_code: "NG",
        role: "user",
        account_type: "client",
        account_state: "active",
        last_visited_at: null,
        created_at: new Date(now - DAY).toISOString(),
      },
    ];
  });

  it("displays activity tier badges and accessible last-visited timestamps", async () => {
    renderPage();

    expect(
      await screen.findByRole("columnheader", { name: /last visited/i }),
    ).toBeInTheDocument();

    const todayCell = screen.getByTestId("user-last-visited-u-today");
    expect(within(todayCell).getByText("Active today")).toBeInTheDocument();
    expect(within(todayCell).getByText("2h ago").tagName).toBe("TIME");
    expect(within(todayCell).getByText("2h ago")).toHaveAttribute(
      "dateTime",
      String(state.profiles[0].last_visited_at),
    );

    const weekCell = screen.getByTestId("user-last-visited-u-week");
    expect(within(weekCell).getByText("This week")).toBeInTheDocument();
    expect(within(weekCell).getByText("4d ago")).toBeInTheDocument();

    const oldCell = screen.getByTestId("user-last-visited-u-old");
    expect(within(oldCell).getByText("30+ days ago")).toBeInTheDocument();

    const neverCell = screen.getByTestId("user-last-visited-u-never");
    expect(within(neverCell).getByText("Not recorded")).toBeInTheDocument();
    expect(within(neverCell).getByText("Never recorded")).toBeInTheDocument();
  });

  it("filters server-side by activity tier and sorts by last visited", async () => {
    renderPage();
    await screen.findByText("Chidi Loyal");

    state.calls = [];
    fireEvent.change(screen.getByLabelText("Filter by recent activity"), {
      target: { value: "today" },
    });
    await waitFor(() =>
      expect(state.calls.some((c) => c.method === "gte" && c.args[0] === "last_visited_at")).toBe(true),
    );

    state.calls = [];
    fireEvent.change(screen.getByLabelText("Filter by recent activity"), {
      target: { value: "inactive" },
    });
    await waitFor(() =>
      expect(state.calls.some((c) => c.method === "lt" && c.args[0] === "last_visited_at")).toBe(true),
    );

    state.calls = [];
    fireEvent.change(screen.getByLabelText("Filter by recent activity"), {
      target: { value: "never" },
    });
    await waitFor(() =>
      expect(
        state.calls.some(
          (c) =>
            c.method === "is" &&
            c.args[0] === "last_visited_at" &&
            c.args[1] === null,
        ),
      ).toBe(true),
    );

    state.calls = [];
    fireEvent.change(screen.getByLabelText("Sort users"), {
      target: { value: "last_visited_desc" },
    });
    await waitFor(() =>
      expect(
        state.calls.some(
          (c) =>
            c.method === "order" &&
            c.args[0] === "last_visited_at" &&
            (c.args[1] as { ascending?: boolean; nullsFirst?: boolean })?.ascending === false &&
            (c.args[1] as { ascending?: boolean; nullsFirst?: boolean })?.nullsFirst === false,
        ),
      ).toBe(true),
    );

    state.calls = [];
    fireEvent.change(screen.getByLabelText("Sort users"), {
      target: { value: "last_visited_asc" },
    });
    await waitFor(() =>
      expect(
        state.calls.some(
          (c) =>
            c.method === "order" &&
            c.args[0] === "last_visited_at" &&
            (c.args[1] as { ascending?: boolean })?.ascending === true,
        ),
      ).toBe(true),
    );
  });

  it("lets an admin grant temporary premium access to a returning active user", async () => {
    renderPage();
    await screen.findByText("Chidi Loyal");

    const row = screen.getByTestId("user-last-visited-u-today").closest("tr")!;
    fireEvent.click(within(row).getByRole("button", { name: /grant/i }));
    fireEvent.change(within(row).getByLabelText("Subscription duration in days"), {
      target: { value: "7" },
    });
    fireEvent.click(within(row).getByRole("button", { name: /save/i }));

    await waitFor(() => expect(state.upserts).toHaveLength(1));
    expect(state.upserts[0].user_id).toBe("u-today");
    expect(state.upserts[0].is_paid).toBe(true);
    expect(typeof state.upserts[0].paid_until).toBe("string");
  });
});
