/**
 * My Profile → Delete your account: deletion happens the moment the person
 * confirms, then they are signed out and sent home.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

const h = vi.hoisted(() => ({
  invoke: vi.fn(),
  signOut: vi.fn(async () => undefined),
}));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ signOut: h.signOut }) }));
vi.mock("@/lib/supabase", () => ({
  supabase: { functions: { invoke: h.invoke } },
  getFunctionErrorMessage: async (e: { message?: string }) =>
    e?.message ?? "error",
}));
vi.mock("@/lib/i18n", () => ({ useLanguage: () => ({ t: (s: string) => s }) }));

import { DeleteAccountSection } from "./DeleteAccountSection";

function Where() {
  const l = useLocation();
  return <p data-testid="where">{l.pathname + l.search}</p>;
}

function renderIt() {
  return render(
    <MemoryRouter initialEntries={["/profile"]}>
      <Routes>
        <Route path="/profile" element={<DeleteAccountSection />} />
        <Route path="/" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function openConfirm(user: ReturnType<typeof userEvent.setup>) {
  renderIt();
  await user.click(screen.getByRole("button", { name: "Delete my account" }));
}

beforeEach(() => {
  h.invoke.mockReset();
  h.signOut.mockClear();
});

describe("Delete your account (My Profile)", () => {
  it("says deletion is immediate and does nothing until asked", () => {
    renderIt();
    expect(
      screen.getByText(/immediately\. This can't be undone/),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Type DELETE to confirm")).toBeNull();
    expect(h.invoke).not.toHaveBeenCalled();
  });

  it("the final button stays off until DELETE is typed", async () => {
    const user = userEvent.setup();
    await openConfirm(user);
    const go = screen.getByRole("button", {
      name: "Delete my account permanently",
    });
    expect(go).toBeDisabled();
    await user.type(screen.getByLabelText("Type DELETE to confirm"), "DELET");
    expect(go).toBeDisabled();
    await user.type(screen.getByLabelText("Type DELETE to confirm"), "e");
    expect(go).toBeEnabled();
  });

  it("confirming deletes at once, signs out and goes home", async () => {
    h.invoke.mockResolvedValue({
      data: { ok: true, mode: "deleted" },
      error: null,
    });
    const user = userEvent.setup();
    await openConfirm(user);
    await user.type(screen.getByLabelText("Type DELETE to confirm"), "DELETE");
    await user.click(
      screen.getByRole("button", { name: "Delete my account permanently" }),
    );
    expect(h.invoke).toHaveBeenCalledWith("client-identity", {
      body: { action: "account_delete", confirm: "DELETE" },
    });
    await waitFor(() => expect(h.signOut).toHaveBeenCalled());
    expect(await screen.findByTestId("where")).toHaveTextContent(
      "/?account=deleted",
    );
  });

  it("a double tap sends one request", async () => {
    let done!: (v: unknown) => void;
    h.invoke.mockReturnValue(new Promise((r) => (done = r)));
    const user = userEvent.setup();
    await openConfirm(user);
    await user.type(screen.getByLabelText("Type DELETE to confirm"), "DELETE");
    const go = screen.getByRole("button", {
      name: "Delete my account permanently",
    });
    await user.click(go);
    await user.click(screen.getByRole("button", { name: "Deleting…" }));
    expect(h.invoke).toHaveBeenCalledTimes(1);
    done({ data: { ok: true }, error: null });
    await waitFor(() => expect(h.signOut).toHaveBeenCalled());
  });

  it("a failure says so, keeps them signed in and lets them retry", async () => {
    h.invoke.mockResolvedValueOnce({
      data: null,
      error: { message: "Your session has expired. Sign in again." },
    });
    const user = userEvent.setup();
    await openConfirm(user);
    await user.type(screen.getByLabelText("Type DELETE to confirm"), "DELETE");
    await user.click(
      screen.getByRole("button", { name: "Delete my account permanently" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "session has expired",
    );
    expect(h.signOut).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Delete my account permanently" }),
    ).toBeEnabled();
  });

  it("an answer without ok is not treated as deleted", async () => {
    h.invoke.mockResolvedValue({ data: {}, error: null });
    const user = userEvent.setup();
    await openConfirm(user);
    await user.type(screen.getByLabelText("Type DELETE to confirm"), "DELETE");
    await user.click(
      screen.getByRole("button", { name: "Delete my account permanently" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "could not be deleted",
    );
    expect(h.signOut).not.toHaveBeenCalled();
  });

  it("Cancel closes the confirmation without deleting", async () => {
    const user = userEvent.setup();
    await openConfirm(user);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByLabelText("Type DELETE to confirm")).toBeNull();
    expect(h.invoke).not.toHaveBeenCalled();
  });
});
