/**
 * Account deletion, as Google Play requires it: a public web page that names
 * the app, gives the steps, says what is deleted and kept, and works without
 * signing in; plus a way to start it from inside the app (My Profile).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

const auth = vi.hoisted(() => ({ user: null as null | { email: string } }));
vi.mock("@/lib/auth", () => ({
  useAuthSafe: () => ({ user: auth.user, loading: false }),
}));

const insert = vi.hoisted(() =>
  vi.fn((_row: Record<string, unknown>) => Promise.resolve({ error: null as unknown })),
);
vi.mock("@/lib/supabase-lazy", () => ({
  getSupabase: vi.fn(async () => ({ from: () => ({ insert }) })),
}));

import DataRequest from "@/pages/legal/DataRequest";

function open(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <DataRequest />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  auth.user = null;
  insert.mockClear();
});

describe("account deletion page", () => {
  it("names the app, gives the steps and says what is deleted and kept", () => {
    open("/data-request");
    const section = screen.getByRole("region", { name: "Delete your FRELUX account" });
    expect(section).toHaveAttribute("id", "delete-account");
    expect(section).toHaveTextContent(/FRELUX Android app/);
    expect(section).toHaveTextContent(/Delete it yourself, immediately/);
    expect(section).toHaveTextContent(/Can't sign in\?/);
    expect(within(section).getAllByRole("listitem")).toHaveLength(3);
    expect(section).toHaveTextContent(/What we delete:.*saved projects/);
    expect(section).toHaveTextContent(/What we keep:.*required by law/);
  });

  it("a deletion link opens the form on a deletion request", () => {
    open("/data-request?type=deletion#delete-account");
    expect(screen.getByLabelText("Request type")).toHaveValue(
      "Deletion: delete my personal data",
    );
  });

  it("the plain page still opens on an access request", () => {
    open("/data-request");
    expect(screen.getByLabelText("Request type")).toHaveValue(
      "Access: send me a copy of my personal data",
    );
  });

  it("a signed-out visitor can send a deletion request", async () => {
    const user = userEvent.setup();
    open("/data-request#delete-account");
    await user.type(screen.getByLabelText("Email"), "builder@example.com");
    await user.click(screen.getByRole("button", { name: "Submit request" }));
    await waitFor(() => expect(insert).toHaveBeenCalledTimes(1));
    expect(insert.mock.calls[0][0]).toMatchObject({
      email: "builder@example.com",
      request_type: "Deletion: delete my personal data",
    });
    expect(await screen.findByRole("status")).toHaveTextContent("Request received");
  });

  it("a signed-in visitor finds their email already filled in", () => {
    auth.user = { email: "me@example.com" };
    open("/data-request?type=deletion");
    expect(screen.getByLabelText("Email")).toHaveValue("me@example.com");
  });
});
