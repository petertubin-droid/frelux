/**
 * Behaviour of the "accept our Terms" prompt for signed-in users.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const signOut = vi.fn();
const authState: {
  user: { id: string; email?: string; created_at?: string } | null;
  loading: boolean;
} = { user: null, loading: false };
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({
    user: authState.user,
    loading: authState.loading,
    signOut,
  }),
}));

type Result = {
  data: unknown;
  error: { code?: string; message?: string } | null;
};
const db: {
  select: Result;
  upsert: Result;
  upserts: unknown[];
  selectThrows: boolean;
} = {
  select: { data: null, error: null },
  upsert: { data: null, error: null },
  upserts: [],
  selectThrows: false,
};
vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: () => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        maybeSingle: async () => {
          if (db.selectThrows) throw new Error("offline");
          return db.select;
        },
        upsert: async (row: unknown) => {
          db.upserts.push(row);
          return db.upsert;
        },
      };
      return chain;
    },
  },
}));

import TermsAcceptanceGate from "./TermsAcceptanceGate";
import { TERMS_VERSION, rememberPendingAcceptance } from "@/lib/legal/terms";

async function renderAt(path = "/dashboard") {
  await act(async () => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <TermsAcceptanceGate />
      </MemoryRouter>,
    );
  });
}

const dialog = () => screen.queryByRole("dialog");

beforeEach(() => {
  localStorage.clear();
  signOut.mockReset();
  authState.user = {
    id: "u1",
    email: "ada@example.com",
    created_at: "2026-01-01T00:00:00Z",
  };
  authState.loading = false;
  db.select = { data: null, error: null };
  db.upsert = { data: null, error: null };
  db.upserts = [];
  db.selectThrows = false;
});

describe("TermsAcceptanceGate", () => {
  it("shows nothing to a signed-out visitor", async () => {
    authState.user = null;
    await renderAt();
    expect(dialog()).toBeNull();
  });

  it("shows nothing to a user who already accepted this version", async () => {
    db.select = { data: { terms_version: TERMS_VERSION }, error: null };
    await renderAt();
    expect(dialog()).toBeNull();
  });

  it("asks an existing user to accept the updated terms", async () => {
    await renderAt();
    expect(
      await screen.findByRole("dialog", { name: /we've updated our terms/i }),
    ).toBeInTheDocument();
    for (const l of screen.getAllByRole("link", {
      name: /^terms of service$/i,
    }))
      expect(l).toHaveAttribute("href", "/terms");
    expect(
      screen.getAllByRole("link", { name: /privacy policy/i })[0],
    ).toHaveAttribute("href", "/privacy-policy");
  });

  it("greets a brand-new account with first-time wording", async () => {
    authState.user = {
      id: "u1",
      email: "a@b.co",
      created_at: "2027-03-01T00:00:00Z",
    };
    await renderAt();
    expect(
      await screen.findByRole("dialog", {
        name: /review and accept our terms/i,
      }),
    ).toBeInTheDocument();
  });

  it("won't accept without the box ticked", async () => {
    await renderAt();
    fireEvent.click(
      await screen.findByRole("button", { name: /accept and continue/i }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(/tick the box/i);
    expect(db.upserts).toHaveLength(0);
    expect(dialog()).not.toBeNull();
  });

  it("saves the acceptance with its version and closes", async () => {
    await renderAt();
    fireEvent.click(await screen.findByRole("checkbox"));
    fireEvent.click(
      screen.getByRole("button", { name: /accept and continue/i }),
    );
    await waitFor(() => expect(dialog()).toBeNull());
    expect(db.upserts).toEqual([
      expect.objectContaining({ user_id: "u1", terms_version: TERMS_VERSION }),
    ]);
  });

  it("stays open and explains when saving fails", async () => {
    db.upsert = { data: null, error: { code: "500", message: "boom" } };
    await renderAt();
    fireEvent.click(await screen.findByRole("checkbox"));
    fireEvent.click(
      screen.getByRole("button", { name: /accept and continue/i }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /couldn't be saved/i,
    );
    expect(dialog()).not.toBeNull();
  });

  it("lets the user sign out instead", async () => {
    await renderAt();
    fireEvent.click(await screen.findByRole("button", { name: /sign out/i }));
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it("never covers the terms or privacy pages themselves", async () => {
    await renderAt("/terms");
    expect(dialog()).toBeNull();
  });

  it("does not lock the user out when the check itself fails", async () => {
    db.selectThrows = true;
    await renderAt();
    expect(dialog()).toBeNull();
  });

  it("saves a tick from the email sign-up form on first sign-in, without asking again", async () => {
    rememberPendingAcceptance("Ada@Example.com");
    await renderAt();
    await waitFor(() => expect(db.upserts).toHaveLength(1));
    expect(dialog()).toBeNull();
  });

  it("still works before the database table is deployed", async () => {
    db.select = {
      data: null,
      error: {
        code: "PGRST205",
        message:
          "Could not find the table 'public.terms_acceptances' in the schema cache",
      },
    };
    db.upsert = db.select;
    await renderAt();
    fireEvent.click(await screen.findByRole("checkbox"));
    fireEvent.click(
      screen.getByRole("button", { name: /accept and continue/i }),
    );
    await waitFor(() => expect(dialog()).toBeNull());
  });
});
