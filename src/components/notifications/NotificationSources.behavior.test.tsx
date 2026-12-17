/**
 * Behavioural tests for what reaches the bell from the rest of the site:
 * a save finishing in code outside React, a Pro Connect reply arriving on a
 * page that is not the messages page, and the cases that must stay quiet.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";

type Handler = (payload: { new?: Record<string, unknown> }) => void;
const realtime = vi.hoisted(() => ({
  handlers: [] as Array<{ filter: Record<string, unknown>; handler: Handler }>,
  removed: 0,
  rpc: vi.fn(),
}));

vi.mock("@/lib/supabase", () => {
  const channel = {
    on(_type: string, filter: Record<string, unknown>, handler: Handler) {
      realtime.handlers.push({ filter, handler });
      return channel;
    },
    subscribe() {
      return channel;
    },
  };
  return {
    isSupabaseConfigured: true,
    supabase: {
      channel: () => channel,
      removeChannel: () => {
        realtime.removed += 1;
      },
      rpc: realtime.rpc,
      from: () => {
        const q = {
          select: () => q,
          eq: () => q,
          in: () => q,
          then: (resolve: (v: unknown) => void) =>
            resolve({ data: [], error: null }),
        };
        return q;
      },
    },
  };
});

const auth = vi.hoisted(() => ({
  user: { id: "me" } as { id: string } | null,
  broken: false,
}));
vi.mock("@/lib/auth", () => ({
  useAuthSafe: () => {
    if (auth.broken) throw new Error("auth unavailable");
    return { user: auth.user };
  },
}));

import { NotificationBell } from "./NotificationBell";
import SafeMessageNotifier, { MessageNotifier } from "./MessageNotifier";
import { NotificationsProvider } from "@/lib/notifications/centre-context";
import type { StorageLike } from "@/lib/notifications/centre";
import { emitNotification } from "@/lib/notifications/bus";
import { projectSavedNotification } from "@/lib/notifications/sources";

const CONVO = "c0ffee00-0000-4000-8000-000000000001";

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };
}

function GoTo({ to }: { to: string }) {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(to)}>
      go {to}
    </button>
  );
}

function renderSite(start = "/roofing-calculator") {
  return render(
    <MemoryRouter initialEntries={[start]}>
      <NotificationsProvider storage={memoryStorage()}>
        <MessageNotifier />
        <NotificationBell />
        <GoTo to={`/messages/${CONVO}`} />
        <Routes>
          <Route path="*" element={null} />
        </Routes>
      </NotificationsProvider>
    </MemoryRouter>,
  );
}

const bell = () => screen.getByRole("button", { name: /^Notifications/ });

async function deliver(message: Record<string, unknown>) {
  await act(async () => {
    for (const { handler } of realtime.handlers) handler({ new: message });
    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

beforeEach(() => {
  realtime.handlers = [];
  realtime.removed = 0;
  auth.user = { id: "me" };
  realtime.rpc.mockResolvedValue({
    data: [{ conversation: { id: CONVO } }],
    error: null,
  });
});
afterEach(() => vi.clearAllMocks());

describe("what reaches the bell", () => {
  it("a save finished outside React shows on the bell and opens My Projects", () => {
    renderSite();
    expect(bell()).toHaveAccessibleName("Notifications");
    act(() => {
      emitNotification(
        projectSavedNotification({
          name: "Duplex, Lekki",
          where: "account",
          id: "p1",
        }),
      );
    });
    expect(bell()).toHaveAccessibleName("Notifications (1 Unread)");
    fireEvent.click(bell());
    const panel = screen.getByRole("dialog", { name: "Notifications" });
    const link = within(panel).getByRole("link", {
      name: "Saved to your projects",
    });
    expect(link).toHaveAttribute("href", "/my-projects");
    expect(within(panel).getByText("Duplex, Lekki")).toBeInTheDocument();
  });

  it("a reply in my conversation arrives on any page, once per conversation", async () => {
    renderSite();
    expect(realtime.handlers[0].filter).toMatchObject({
      event: "INSERT",
      table: "pro_messages",
    });
    await deliver({
      conversation_id: CONVO,
      sender_id: "pro",
      body: "On my way",
    });
    await deliver({
      conversation_id: CONVO,
      sender_id: "pro",
      body: "Ten minutes out",
    });
    expect(bell()).toHaveAccessibleName("Notifications (1 Unread)");
    fireEvent.click(bell());
    const panel = screen.getByRole("dialog", { name: "Notifications" });
    expect(
      within(panel).getByRole("link", { name: "New message" }),
    ).toHaveAttribute("href", `/messages/${CONVO}`);
    expect(within(panel).getByText("Ten minutes out")).toBeInTheDocument();
  });

  it("stays quiet for my own message and for conversations that are not mine", async () => {
    renderSite();
    await deliver({ conversation_id: CONVO, sender_id: "me", body: "Thanks" });
    await deliver({
      conversation_id: "someone-elses",
      sender_id: "x",
      body: "private",
    });
    expect(bell()).toHaveAccessibleName("Notifications");
    // The unknown conversation was checked again before being refused.
    expect(realtime.rpc).toHaveBeenCalledTimes(2);
  });

  it("stays quiet while I am reading that conversation", async () => {
    renderSite();
    fireEvent.click(
      screen.getByRole("button", { name: `go /messages/${CONVO}` }),
    );
    await deliver({
      conversation_id: CONVO,
      sender_id: "pro",
      body: "Seen it?",
    });
    expect(bell()).toHaveAccessibleName("Notifications");
  });

  it("picks up a conversation started after the page loaded", async () => {
    realtime.rpc
      .mockResolvedValueOnce({ data: [], error: null })
      .mockResolvedValueOnce({
        data: [{ conversation: { id: CONVO } }],
        error: null,
      });
    renderSite();
    await deliver({ conversation_id: CONVO, sender_id: "pro", body: "Hello" });
    expect(bell()).toHaveAccessibleName("Notifications (1 Unread)");
  });

  it("does not listen at all for a signed-out visitor", () => {
    auth.user = null;
    renderSite();
    expect(realtime.handlers).toHaveLength(0);
  });

  it("stops listening when the visitor signs out", () => {
    const view = renderSite();
    view.unmount();
    expect(realtime.removed).toBe(1);
  });

  it("a listener that fails renders nothing and leaves the page standing", () => {
    auth.broken = true;
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <MemoryRouter>
        <p>page content</p>
        <SafeMessageNotifier />
      </MemoryRouter>,
    );
    const listening = realtime.handlers.length;
    spy.mockRestore();
    auth.broken = false;
    expect(screen.getByText("page content")).toBeInTheDocument();
    expect(listening).toBe(0);
  });
});
