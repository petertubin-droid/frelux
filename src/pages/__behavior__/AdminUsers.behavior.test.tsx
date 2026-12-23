import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, within, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

// Admin > User Management, driven as an operator uses it against an in-memory
// profiles / user_paid_status / pro_profiles store and admin-user-management
// edge function.

type Row = Record<string, unknown>;

const state = vi.hoisted(() => ({
  profiles: [] as Row[],
  paid: [] as Row[],
  proProfiles: new Map<string, Row>(),
  profileError: null as null | { message: string },
  paidError: null as null | { message: string },
  upsertError: null as null | { message: string },
  lastProfileQuery: null as null | {
    or?: string;
    eqs: Record<string, unknown>;
    range?: [number, number];
  },
  profileQueries: [] as {
    or?: string;
    eqs: Record<string, unknown>;
    range?: [number, number];
  }[],
  paidUpserts: [] as { payload: Row; options?: unknown }[],
  fnCalls: [] as { name: string; body: Record<string, unknown> }[],
  fnHandler: null as
    | null
    | ((body: Record<string, unknown>) => Promise<{
        data: Record<string, unknown> | null;
        error: unknown;
      }>),
  functionErrorMessage: "Edge function failed",
  totalOverride: null as number | null,
  proRead: null as null | ((userId: string) => Promise<unknown>),
}));

function makeProfile(over: Row = {}): Row {
  return {
    id: "u-1",
    full_name: "Ada Obi",
    email: "ada@example.com",
    phone: "+2348012345678",
    country_code: "NG",
    location: "Lekki, Lagos",
    nin_number: "12345678901",
    government_id_type: null,
    government_id_number: null,
    credential_suffix: null,
    credential_verified_at: null,
    role: "user",
    account_type: "client",
    account_state: "active",
    account_state_reason: null,
    created_at: "2026-10-01T10:00:00Z",
    ...over,
  };
}

function makePaid(over: Row = {}): Row {
  return {
    user_id: "u-1",
    is_paid: true,
    plan: "pro",
    paid_until: new Date(Date.now() + 20 * 86_400_000).toISOString(),
    payment_provider: "paystack",
    updated_at: "2026-12-01T10:00:00Z",
    ...over,
  };
}

function buildProfilesQuery() {
  const captured: {
    or?: string;
    eqs: Record<string, unknown>;
    range?: [number, number];
  } = { eqs: {} };
  const chain = {
    select: () => chain,
    or: (expr: string) => {
      captured.or = expr;
      return chain;
    },
    eq: (col: string, val: unknown) => {
      captured.eqs[col] = val;
      return chain;
    },
    order: () => chain,
    range: async (from: number, to: number) => {
      captured.range = [from, to];
      state.lastProfileQuery = captured;
      state.profileQueries.push(captured);
      if (state.profileError) {
        return { data: null, count: null, error: state.profileError };
      }
      let rows = [...state.profiles];
      if (captured.eqs.account_type) {
        rows = rows.filter((r) => r.account_type === captured.eqs.account_type);
      }
      if (captured.eqs.account_state) {
        rows = rows.filter(
          (r) => (r.account_state ?? "active") === captured.eqs.account_state,
        );
      }
      if (captured.eqs.country_code) {
        rows = rows.filter((r) => r.country_code === captured.eqs.country_code);
      }
      if (captured.or) {
        const match = /ilike\.%([^%]+)%/.exec(captured.or);
        const term = match?.[1]?.toLowerCase() ?? "";
        if (term) {
          rows = rows.filter((r) =>
            [
              r.email,
              r.full_name,
              r.phone,
              r.location,
              r.nin_number,
              r.government_id_number,
            ].some((v) => String(v ?? "").toLowerCase().includes(term)),
          );
        }
      }
      const total = state.totalOverride ?? rows.length;
      const sliced = rows.slice(from, to + 1);
      return { data: sliced, count: total, error: null };
    },
  };
  return chain;
}

vi.mock("@/lib/supabase", () => ({
  getFunctionErrorMessage: async () => state.functionErrorMessage,
  supabase: {
    from: (table: string) => {
      if (table === "profiles") return buildProfilesQuery();
      if (table === "user_paid_status") {
        return {
          select: () => ({
            in: async (_col: string, ids: string[]) => {
              if (state.paidError) return { data: null, error: state.paidError };
              return {
                data: state.paid.filter((p) => ids.includes(String(p.user_id))),
                error: null,
              };
            },
          }),
          upsert: async (payload: Row, options?: unknown) => {
            state.paidUpserts.push({ payload, options });
            if (state.upsertError) return { error: state.upsertError };
            const idx = state.paid.findIndex(
              (p) => p.user_id === payload.user_id,
            );
            if (idx >= 0) state.paid[idx] = { ...state.paid[idx], ...payload };
            else state.paid.push({ ...payload });
            return { error: null };
          },
        };
      }
      if (table === "pro_profiles") {
        return {
          select: () => ({
            eq: (_col: string, userId: string) => ({
              maybeSingle: async () =>
                state.proRead
                  ? state.proRead(userId)
                  : {
                      data: state.proProfiles.get(userId) ?? null,
                      error: null,
                    },
            }),
          }),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    },
    functions: {
      invoke: async (name: string, opts?: { body?: Record<string, unknown> }) => {
        const body = opts?.body ?? {};
        state.fnCalls.push({ name, body });
        if (state.fnHandler) return state.fnHandler(body);
        return { data: { ok: true }, error: null };
      },
    },
  },
}));

import AdminUsers from "@/pages/admin/AdminUsers";

function openPage() {
  return render(
    <MemoryRouter>
      <AdminUsers />
    </MemoryRouter>,
  );
}

function rowFor(email: string): HTMLElement {
  const cell = screen.getByText(email);
  return cell.closest("tr") as HTMLElement;
}

beforeEach(() => {
  vi.clearAllMocks();
  state.profiles = [
    makeProfile(),
    makeProfile({
      id: "u-2",
      full_name: "Sarah Jenkins",
      email: "sarah@example.com",
      phone: "+15125550199",
      country_code: "US",
      location: "Austin, Texas",
      nin_number: null,
      government_id_type: "drivers_license",
      government_id_number: "TX-DL-98213",
      account_type: "pro_worker",
      account_state: "suspended",
      account_state_reason: "Pending licence verification",
      created_at: "2026-09-15T10:00:00Z",
    }),
    makeProfile({
      id: "u-admin",
      full_name: "Site Admin",
      email: "admin@frelux.example",
      phone: null,
      country_code: null,
      location: null,
      nin_number: null,
      role: "admin",
      account_type: "client",
      account_state: "active",
      created_at: "2026-01-01T10:00:00Z",
    }),
  ];
  state.paid = [
    makePaid({ user_id: "u-1", plan: "pro" }),
    makePaid({
      user_id: "u-2",
      is_paid: true,
      plan: "basic",
      paid_until: "2025-01-01T00:00:00Z",
    }),
  ];
  state.proProfiles = new Map();
  state.profileError = null;
  state.paidError = null;
  state.upsertError = null;
  state.lastProfileQuery = null;
  state.profileQueries = [];
  state.paidUpserts = [];
  state.fnCalls = [];
  state.fnHandler = null;
  state.functionErrorMessage = "Edge function failed";
  state.totalOverride = null;
  state.proRead = null;
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Admin user management", () => {
  it("loads users with masked identity documents, country, subscription states, and protected admin controls", async () => {
    openPage();
    expect(screen.getByText("Fetching users.")).toBeInTheDocument();
    expect(await screen.findByText("ada@example.com")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();

    const adaRow = rowFor("ada@example.com");
    expect(within(adaRow).getByText("NIN: •••••••8901")).toBeInTheDocument();
    expect(within(adaRow).queryByText("12345678901")).not.toBeInTheDocument();
    expect(within(adaRow).getByText("Nigeria (NIMC)")).toBeInTheDocument();
    expect(within(adaRow).getByText("Active")).toBeInTheDocument();
    expect(within(adaRow).getByText("pro")).toBeInTheDocument();
    expect(within(adaRow).getByRole("button", { name: /Extend/i })).toBeInTheDocument();
    expect(within(adaRow).getByRole("button", { name: "Revoke" })).toBeInTheDocument();

    const sarahRow = rowFor("sarah@example.com");
    expect(within(sarahRow).getByText("DRIVERS LICENSE: •••••••8213")).toBeInTheDocument();
    expect(within(sarahRow).queryByText("TX-DL-98213")).not.toBeInTheDocument();
    expect(within(sarahRow).getByText("Expired")).toBeInTheDocument();
    expect(within(sarahRow).getByText("suspended")).toHaveAttribute(
      "title",
      "Pending licence verification",
    );
    expect(within(sarahRow).getByRole("button", { name: /Grant/i })).toBeInTheDocument();

    const adminRow = rowFor("admin@frelux.example");
    expect(within(adminRow).getByText("No phone")).toBeInTheDocument();
    expect(within(adminRow).getByText("No location")).toBeInTheDocument();
    expect(within(adminRow).getByText("—")).toBeInTheDocument();
    expect(within(adminRow).getByText("No ID recorded")).toBeInTheDocument();
    expect(within(adminRow).getByText("Free")).toBeInTheDocument();
    expect(within(adminRow).getByRole("button", { name: "Edit user" })).toBeDisabled();
    expect(within(adminRow).getByRole("button", { name: /Suspend Site Admin/i })).toBeDisabled();
    expect(within(adminRow).getByRole("button", { name: /Revoke Site Admin/i })).toBeDisabled();
    expect(within(adminRow).getByRole("button", { name: "Delete user" })).toBeDisabled();
  });

  it("shows an error screen when profiles fail, and still lists users as Free when paid statuses fail", async () => {
    state.profileError = { message: "permission denied for table profiles" };
    const { unmount } = openPage();
    expect(
      await screen.findByText("permission denied for table profiles"),
    ).toBeInTheDocument();
    unmount();

    state.profileError = null;
    state.paidError = { message: "RLS denied user_paid_status" };
    openPage();
    expect(await screen.findByText("ada@example.com")).toBeInTheDocument();
    expect(within(rowFor("ada@example.com")).getByText("Free")).toBeInTheDocument();
  });

  it("shows Pending NIN for Nigerian users without a NIN and Lifetime for paid users with no expiry", async () => {
    state.profiles = [
      makeProfile({ id: "u-ng-no-nin", email: "pending@example.com", nin_number: null }),
    ];
    state.paid = [
      makePaid({ user_id: "u-ng-no-nin", plan: "enterprise", paid_until: null }),
    ];
    openPage();
    const row = (await screen.findByText("pending@example.com")).closest("tr") as HTMLElement;
    expect(within(row).getByText("Pending NIN")).toBeInTheDocument();
    expect(within(row).getByText("Active")).toBeInTheDocument();
    expect(within(row).getByText("Lifetime")).toBeInTheDocument();
    expect(within(row).getByText("enterprise")).toBeInTheDocument();
  });

  it("sanitizes search characters and applies account type, state, and country filters from page 0", async () => {
    const user = userEvent.setup();
    state.totalOverride = 120;
    openPage();
    await screen.findByText("ada@example.com");

    // Advance to page 2 first so we verify filters reset to page 0.
    await user.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() => expect(state.lastProfileQuery?.range).toEqual([50, 99]));

    state.totalOverride = null;
    fireEvent.change(screen.getByLabelText("Search users"), { target: { value: "ada,%(test)." } });
    await waitFor(() => {
      expect(state.lastProfileQuery?.range).toEqual([0, 49]);
      expect(state.lastProfileQuery?.or).toContain("ada test");
      expect(state.lastProfileQuery?.or).not.toContain("%,(");
    });

    fireEvent.change(await screen.findByLabelText("Search users"), { target: { value: "" } });
    await user.selectOptions(await screen.findByLabelText("Filter by account type"), "pro");
    await waitFor(() =>
      expect(state.lastProfileQuery?.eqs.account_type).toBe("pro_worker"),
    );

    await user.selectOptions(await screen.findByLabelText("Filter by account state"), "suspended");
    await waitFor(() =>
      expect(state.lastProfileQuery?.eqs.account_state).toBe("suspended"),
    );

    await user.selectOptions(await screen.findByLabelText("Filter by country"), "US");
    await waitFor(() => {
      expect(state.lastProfileQuery?.eqs.country_code).toBe("US");
      expect(screen.getByText("sarah@example.com")).toBeInTheDocument();
      expect(screen.queryByText("ada@example.com")).not.toBeInTheDocument();
    });

    // Empty combination says so clearly.
    await user.selectOptions(await screen.findByLabelText("Filter by country"), "NG");
    expect(await screen.findByText("No users yet.")).toBeInTheDocument();
  });

  it("grants a lifetime subscription and handles failed subscription saves without dropping edit mode", async () => {
    const user = userEvent.setup();
    state.profiles = [makeProfile({ id: "u-free", email: "free@example.com" })];
    state.paid = [];
    state.upsertError = { message: "RLS policy rejected write" };

    openPage();
    const row = (await screen.findByText("free@example.com")).closest("tr") as HTMLElement;
    await user.click(within(row).getByRole("button", { name: /Grant/i }));

    await user.selectOptions(screen.getByLabelText("User subscription plan"), "premium");
    await user.selectOptions(screen.getByLabelText("Subscription duration in days"), "0");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByText("Failed to update subscription: RLS policy rejected write"),
    ).toBeInTheDocument();
    // Inline editor stays open so the operator can retry.
    expect(screen.getByLabelText("User subscription plan")).toHaveValue("premium");

    state.upsertError = null;
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(state.paidUpserts[1]).toMatchObject({
        payload: {
          user_id: "u-free",
          is_paid: true,
          plan: "premium",
          paid_until: null,
          payment_provider: "admin_grant",
        },
        options: { onConflict: "user_id" },
      });
    });
    expect(await screen.findByText("Lifetime")).toBeInTheDocument();
  });

  it("cancels inline subscription edits without writing and only revokes after confirmation", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.fn().mockReturnValueOnce(false);
    vi.stubGlobal("confirm", confirmSpy);
    openPage();
    await screen.findByText("ada@example.com");

    const adaRow = rowFor("ada@example.com");
    await user.click(within(adaRow).getByRole("button", { name: /Extend/i }));
    await user.click(within(adaRow).getByRole("button", { name: "Cancel" }));
    expect(state.paidUpserts).toHaveLength(0);

    await user.click(within(adaRow).getByRole("button", { name: "Revoke" }));
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(state.paidUpserts).toHaveLength(0);

    confirmSpy.mockReturnValueOnce(true);
    await user.click(within(adaRow).getByRole("button", { name: "Revoke" }));
    await waitFor(() => {
      expect(state.paidUpserts[0]?.payload).toMatchObject({
        user_id: "u-1",
        is_paid: false,
        plan: null,
        paid_until: null,
      });
    });
    expect(await within(rowFor("ada@example.com")).findByText("Free")).toBeInTheDocument();
  });

  it("invites a new user, switches to 11-digit sanitized NIN for Nigeria, and omits pro payload on invite", async () => {
    const user = userEvent.setup();
    openPage();
    await screen.findByText("ada@example.com");

    await user.click(screen.getByRole("button", { name: /Invite user/i }));
    const dialog = await screen.findByRole("dialog");

    await user.type(within(dialog).getByLabelText(/Email address/i), "new@example.com");
    await user.type(within(dialog).getByLabelText(/Full name/i), "Chidi Nwosu");
    await user.selectOptions(within(dialog).getByLabelText(/Registered country/i), "NG");
    await user.type(within(dialog).getByLabelText(/Mobile \/ Phone number/i), "+2348099887766");

    const ninInput = within(dialog).getByLabelText(/National Identification Number \(NIN\)/i);
    await user.type(ninInput, "12ab3456-7890123");
    expect(ninInput).toHaveValue("12345678901");

    await user.selectOptions(within(dialog).getByLabelText(/Account type/i), "pro_worker");
    await user.click(within(dialog).getByRole("button", { name: /Send invite/i }));

    await waitFor(() => expect(state.fnCalls).toHaveLength(1));
    expect(state.fnCalls[0]).toEqual({
      name: "admin-user-management",
      body: expect.objectContaining({
        action: "invite",
        email: "new@example.com",
        full_name: "Chidi Nwosu",
        country_code: "NG",
        phone: "+2348099887766",
        nin_number: "12345678901",
        account_type: "pro_worker",
        pro: undefined,
      }),
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("clears the credential verification stamp whenever the suffix changes during edit", async () => {
    const user = userEvent.setup();
    state.profiles = [
      makeProfile({
        id: "u-pro",
        email: "eng@example.com",
        account_type: "pro_worker",
        credential_suffix: "COREN R.12345",
        credential_verified_at: "2026-11-01T00:00:00Z",
      }),
    ];
    state.proProfiles.set("u-pro", {
      display_name: "Eng. Ada Obi",
      business_name: "Obi Structural",
      years_experience: 12,
      availability: "busy",
      is_listed: true,
    });

    openPage();
    await screen.findByText("eng@example.com");
    await user.click(screen.getByRole("button", { name: "Edit user" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText(/Email address/i)).toBeDisabled();
    const verified = within(dialog).getByRole("checkbox", { name: /Credential verified/i });
    expect(verified).toBeChecked();
    await waitFor(() =>
      expect(within(dialog).getByLabelText(/Business name/i)).toHaveValue("Obi Structural"),
    );

    const suffix = within(dialog).getByLabelText(/Professional credential suffix/i);
    await user.clear(suffix);
    await user.type(suffix, "FNSE");
    expect(verified).not.toBeChecked();

    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(state.fnCalls).toHaveLength(1));
    expect(state.fnCalls[0].body).toMatchObject({
      action: "update",
      userId: "u-pro",
      credential_suffix: "FNSE",
      credential_verified: false,
      pro: {
        display_name: "Eng. Ada Obi",
        business_name: "Obi Structural",
        years_experience: "12",
        availability: "busy",
        is_listed: true,
      },
    });
  });

  it("enforces a 3-character reason before suspending, allows restoring without a reason, and surfaces warnings", async () => {
    const user = userEvent.setup();
    state.fnHandler = async (body) => {
      if (body.action === "suspend") {
        return { data: { warning: "User session token revoked with delay." }, error: null };
      }
      return { data: { ok: true }, error: null };
    };

    openPage();
    await screen.findByText("ada@example.com");

    // Active user: Suspend requires >= 3 trimmed characters.
    await user.click(within(rowFor("ada@example.com")).getByRole("button", { name: /Suspend Ada Obi/i }));
    const suspendDialog = await screen.findByRole("dialog");
    const confirmSuspend = within(suspendDialog).getByRole("button", { name: "Confirm" });
    expect(confirmSuspend).toBeDisabled();
    await user.type(within(suspendDialog).getByLabelText(/Reason/i), "  ab  ");
    expect(confirmSuspend).toBeDisabled();
    await user.type(within(suspendDialog).getByLabelText(/Reason/i), "cd");
    expect(confirmSuspend).toBeEnabled();
    await user.click(confirmSuspend);

    await waitFor(() => {
      expect(state.fnCalls[0].body).toEqual({
        action: "suspend",
        userId: "u-1",
        reason: "  ab  cd",
      });
    });
    expect(
      await screen.findByText("User session token revoked with delay."),
    ).toBeInTheDocument();

    // Suspended user: Restore does not require a reason.
    await user.click(within(rowFor("sarah@example.com")).getByRole("button", { name: /Restore Sarah Jenkins/i }));
    const restoreDialog = await screen.findByRole("dialog");
    expect(within(restoreDialog).queryByLabelText(/Reason/i)).not.toBeInTheDocument();
    await user.click(within(restoreDialog).getByRole("button", { name: "Confirm" }));
    await waitFor(() => {
      expect(state.fnCalls[1].body).toEqual({
        action: "restore",
        userId: "u-2",
        reason: "",
      });
    });
  });

  it("shows the edge function error when a state change fails and keeps the modal open", async () => {
    const user = userEvent.setup();
    state.fnHandler = async () => ({
      data: null,
      error: new Error("non-2xx"),
    });
    state.functionErrorMessage = "Cannot revoke last active administrator";

    openPage();
    await screen.findByText("ada@example.com");
    await user.click(within(rowFor("ada@example.com")).getByRole("button", { name: /Revoke Ada Obi/i }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/Reason/i), "Fraud alert");
    await user.click(within(dialog).getByRole("button", { name: "Confirm" }));

    expect(
      await screen.findByText("Cannot revoke last active administrator"),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("deletes a user only after confirmation and steps back a page when removing the last row on page > 0", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.fn().mockReturnValueOnce(false);
    vi.stubGlobal("confirm", confirmSpy);
    // 51 profiles total -> page 1 has 1 row (index 50).
    state.profiles = Array.from({ length: 51 }, (_, i) =>
      makeProfile({
        id: `user-${i}`,
        full_name: `User ${i}`,
        email: `user${i}@example.com`,
      }),
    );
    state.paid = [];

    openPage();
    await screen.findByText("user0@example.com");
    await user.click(screen.getByRole("button", { name: "Next page" }));
    const loneRow = (await screen.findByText("user50@example.com")).closest("tr") as HTMLElement;

    // Cancel confirmation -> no invoke call.
    await user.click(within(loneRow).getByRole("button", { name: "Delete user" }));
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(state.fnCalls).toHaveLength(0);

    // Confirm deletion -> deletes user50 and steps back to page 0.
    confirmSpy.mockReturnValueOnce(true);
    state.fnHandler = async (body) => {
      if (body.action === "delete") {
        state.profiles = state.profiles.filter((p) => p.id !== body.userId);
      }
      return { data: { ok: true }, error: null };
    };
    await user.click(within(loneRow).getByRole("button", { name: "Delete user" }));
    await waitFor(() => {
      expect(state.fnCalls[0].body).toEqual({
        action: "delete",
        userId: "user-50",
      });
    });
    expect(await screen.findByText("user0@example.com")).toBeInTheDocument();
    expect(state.lastProfileQuery?.range).toEqual([0, 49]);
  });

  it("changes page size from pagination and resets to page 0", async () => {
    const user = userEvent.setup();
    state.totalOverride = 120;
    openPage();
    await screen.findByText("ada@example.com");

    await user.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() => expect(state.lastProfileQuery?.range).toEqual([50, 99]));

    await user.selectOptions(screen.getByLabelText("Rows per page"), "25");
    await waitFor(() => expect(state.lastProfileQuery?.range).toEqual([0, 24]));
  });

  it("keeps the search box and filters mounted while reloading and shows inline errors on later failures", async () => {
    const user = userEvent.setup();
    openPage();
    await screen.findByText("ada@example.com");

    const searchInput = screen.getByLabelText("Search users");
    await user.type(searchInput, "sarah");
    expect(screen.getByLabelText("Search users")).toBe(searchInput);
    expect(screen.queryByText("Fetching users.")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(state.lastProfileQuery?.or).toContain("sarah");
      expect(screen.getByText("sarah@example.com")).toBeInTheDocument();
    });

    state.profileError = { message: "temporary outage" };
    await user.selectOptions(screen.getByLabelText("Filter by country"), "US");
    expect(await screen.findByText("temporary outage")).toBeInTheDocument();
    expect(screen.getByLabelText("Search users")).toBe(searchInput);
  });

  it("shows the edge function error message when delete fails", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("confirm", vi.fn().mockReturnValue(true));
    state.fnHandler = async () => ({
      data: null,
      error: new Error("Edge Function returned a non-2xx status code"),
    });
    state.functionErrorMessage = "Cannot delete user with open escrow";

    openPage();
    await screen.findByText("ada@example.com");
    await user.click(
      within(rowFor("ada@example.com")).getByRole("button", { name: "Delete user" }),
    );
    expect(
      await screen.findByText("Cannot delete user with open escrow"),
    ).toBeInTheDocument();
  });

  it("ignores a late pro_profiles read after switching the edited user", async () => {
    const user = userEvent.setup();
    state.profiles = [
      makeProfile({ id: "u-a", full_name: "Alpha Pro", email: "alpha@example.com", account_type: "pro_worker" }),
      makeProfile({ id: "u-b", full_name: "Beta Pro", email: "beta@example.com", account_type: "pro_worker" }),
    ];
    state.paid = [];
    let releaseAlpha!: (value: unknown) => void;
    state.proProfiles.set("u-b", {
      display_name: "Beta Studio",
      business_name: "Beta Build Ltd",
      years_experience: 4,
      availability: "available",
      is_listed: true,
    });
    state.proRead = (userId: string) => {
      if (userId === "u-a") {
        return new Promise((resolve) => {
          releaseAlpha = resolve;
        });
      }
      return Promise.resolve({
        data: state.proProfiles.get(userId) ?? null,
        error: null,
      });
    };

    openPage();
    await screen.findByText("alpha@example.com");
    await user.click(within(rowFor("alpha@example.com")).getByRole("button", { name: "Edit user" }));
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Cancel" }));

    await user.click(within(rowFor("beta@example.com")).getByRole("button", { name: "Edit user" }));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() =>
      expect(within(dialog).getByLabelText(/Business name/i)).toHaveValue("Beta Build Ltd"),
    );

    await user.click(within(dialog).getByLabelText(/Business name/i));
    releaseAlpha({
      data: {
        display_name: "Alpha Old",
        business_name: "STALE ALPHA CO",
        years_experience: 99,
        availability: "unavailable",
        is_listed: false,
      },
      error: null,
    });
    await waitFor(() =>
      expect(within(dialog).getByLabelText(/Business name/i)).toHaveValue("Beta Build Ltd"),
    );
    expect(within(dialog).queryByDisplayValue("STALE ALPHA CO")).not.toBeInTheDocument();
  });
});
