import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const conversations = vi.hoisted(() => ({
  list: [] as unknown[],
  byId: null as unknown,
  fail: false,
}));

// A stable object: a fresh identity on every render would re-run the page's
// load effect each time and leave it permanently loading.
const AUTH = {
  user: { id: "cust-1", email: "client@example.com" },
  profile: null,
  loading: false,
  isPaid: false,
};

vi.mock("@/lib/auth", () => ({
  useAuth: () => AUTH,
}));

vi.mock("@/lib/credits", () => ({
  getCreditWallet: vi.fn().mockResolvedValue({ balance: 40 }),
}));

vi.mock("@/lib/storage/files", () => ({
  uploadStoredFile: vi
    .fn()
    .mockResolvedValue({
      publicUrl: "https://example.com/file.pdf",
      error: null,
    }),
}));

vi.mock("@/lib/supabase", () => ({
  supabase: {
    channel: () => ({
      on: () => ({ subscribe: () => ({ unsubscribe: () => {} }) }),
    }),
    removeChannel: () => {},
  },
}));

vi.mock("@/lib/pro-connect", () => ({
  getMyConversations: vi.fn(async () => {
    if (conversations.fail) throw new Error("conversations down");
    return conversations.list;
  }),
  getConversationById: vi.fn(async () => conversations.byId),
  getMessages: vi.fn(async () => []),
  getMessagesChecked: vi.fn(async () => ({ ok: true, messages: [] })),
  sendMessage: vi.fn(),
  markMessagesRead: vi.fn(),
}));

import Messages from "@/pages/pro-connect/Messages";

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/messages" element={<Messages />} />
        <Route path="/messages/:conversationId" element={<Messages />} />
      </Routes>
    </MemoryRouter>,
  );

const convo = {
  id: "convo-1",
  customer_id: "cust-1",
  professional_id: "pro-1",
  project_ref: null,
  project_context: null,
  last_message_at: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  professional: {
    id: "pro-1",
    display_name: "Ada Obi",
    slug: "ada-obi",
    business_name: "Ada Builds",
  },
};

const convo2 = {
  id: "convo-2",
  customer_id: "cust-1",
  professional_id: "pro-2",
  project_ref: null,
  project_context: null,
  last_message_at: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  professional: {
    id: "pro-2",
    display_name: "Babajide Salami",
    slug: "babajide-salami",
    business_name: "Salami Masonry",
  },
};

describe("Pro Connect messages", () => {
  beforeEach(() => {
    conversations.list = [];
    conversations.byId = null;
    conversations.fail = false;
  });

  it("says the inbox could not load instead of 'No conversations yet', and retries", async () => {
    conversations.fail = true;
    renderAt("/messages");
    expect(
      await screen.findByText("Your conversations could not be loaded."),
    ).toBeInTheDocument();
    expect(screen.queryByText("No conversations yet.")).toBeNull();
    const { getMyConversations } = await import("@/lib/pro-connect");
    expect(getMyConversations).toHaveBeenCalledWith({ throwOnError: true });
    conversations.fail = false;
    conversations.list = [convo];
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() =>
      expect(screen.getAllByText("Ada Obi").length).toBeGreaterThan(0),
    );
    expect(
      screen.queryByText("Your conversations could not be loaded."),
    ).toBeNull();
  });

  it("still opens a linked conversation when the inbox list fails", async () => {
    conversations.fail = true;
    conversations.byId = convo;
    renderAt("/messages/convo-1");
    await waitFor(() =>
      expect(screen.getAllByText("Ada Obi").length).toBeGreaterThan(0),
    );
    expect(
      screen.queryByText("This conversation could not be opened"),
    ).toBeNull();
  });

  it("opens a linked conversation that the list did not return", async () => {
    conversations.byId = convo;
    renderAt("/messages/convo-1");

    // The thread names the professional it fetched directly.
    await waitFor(() =>
      expect(screen.getAllByText("Ada Obi").length).toBeGreaterThan(0),
    );
    expect(
      screen.queryByText("This conversation could not be opened"),
    ).toBeNull();
  });

  it("never leaves the page empty when the conversation cannot be read", async () => {
    renderAt("/messages/missing-1");

    await waitFor(() =>
      expect(
        screen.getByText("This conversation could not be opened"),
      ).toBeInTheDocument(),
    );
    // The empty conversation list also offers this link, hence the plural match.
    expect(screen.getAllByText("Browse professionals").length).toBeGreaterThan(
      0,
    );
  });

  it("asks for a conversation when none is addressed", async () => {
    conversations.list = [convo];
    renderAt("/messages");

    await waitFor(() =>
      expect(
        screen.getByText("Select a conversation to view messages"),
      ).toBeInTheDocument(),
    );
  });

  it("keeps the draft visible and reports an error when sending fails", async () => {
    conversations.list = [convo];
    const { sendMessage } = await import("@/lib/pro-connect");
    vi.mocked(sendMessage).mockResolvedValue({
      error: "Not enough FRELUX Credits. Sending costs 5 credits.",
    });
    renderAt("/messages/convo-1");

    const input = await screen.findByPlaceholderText("Type a message...");
    fireEvent.change(input, {
      target: { value: "Can you help with this job?" },
    });
    fireEvent.click(screen.getByRole("button", { name: /send/i }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Not enough FRELUX Credits",
      ),
    );
    expect(input).toHaveValue("Can you help with this job?");
  });

  describe("opening a conversation", () => {
    it("keeps the page still and scrolls the thread, not the window", async () => {
      conversations.list = [convo];
      const windowScroll = vi.fn();
      vi.stubGlobal("scrollTo", windowScroll);
      const bodyScroll = vi.fn();
      const original = Element.prototype.scrollTo;
      Element.prototype.scrollTo = bodyScroll as never;

      try {
        renderAt("/messages/convo-1");
        await screen.findByPlaceholderText("Type a message...");

        // The view is pinned to the top of the page, where the thread is.
        expect(windowScroll).toHaveBeenCalledWith({ top: 0, behavior: "auto" });
        // The thread scrolls itself. `scrollIntoView` used to bubble to the
        // document and leave the viewport on the footer.
        await waitFor(() => expect(bodyScroll).toHaveBeenCalled());
        expect(windowScroll).not.toHaveBeenCalledWith(
          expect.objectContaining({ behavior: "smooth" }),
        );
      } finally {
        Element.prototype.scrollTo = original;
        vi.unstubAllGlobals();
      }
    });
  });

  describe("desktop alerts", () => {
    it("are hidden when the browser has no Notification API", async () => {
      conversations.list = [convo];
      renderAt("/messages/convo-1");
      await screen.findByPlaceholderText("Type a message...");
      expect(
        screen.queryByRole("button", {
          name: /alert me when a reply arrives/i,
        }),
      ).not.toBeInTheDocument();
    });

    it("turn on only after permission is granted, and stay on", async () => {
      conversations.list = [convo];
      class FakeNotification {
        static permission = "default" as NotificationPermission;
        static requestPermission = vi.fn(
          async () => "granted" as NotificationPermission,
        );
      }
      vi.stubGlobal("Notification", FakeNotification);
      localStorage.removeItem("frelux:message-alerts");

      renderAt("/messages/convo-1");
      const toggle = await screen.findByRole("button", {
        name: /alert me when a reply arrives/i,
      });
      fireEvent.click(toggle);

      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: /turn off message alerts/i }),
        ).toBeInTheDocument(),
      );
      expect(localStorage.getItem("frelux:message-alerts")).toBe("on");
      expect(FakeNotification.requestPermission).toHaveBeenCalledTimes(1);
      vi.unstubAllGlobals();
    });

    it("stay off and explain when permission is refused", async () => {
      conversations.list = [convo];
      class FakeNotification {
        static permission = "default" as NotificationPermission;
        static requestPermission = vi.fn(
          async () => "denied" as NotificationPermission,
        );
      }
      vi.stubGlobal("Notification", FakeNotification);
      localStorage.removeItem("frelux:message-alerts");

      renderAt("/messages/convo-1");
      fireEvent.click(
        await screen.findByRole("button", {
          name: /alert me when a reply arrives/i,
        }),
      );

      await waitFor(() =>
        expect(screen.getByRole("alert")).toHaveTextContent(
          /blocked notifications/i,
        ),
      );
      expect(localStorage.getItem("frelux:message-alerts")).toBeNull();
      vi.unstubAllGlobals();
    });
  });

  describe("a message that was sent stays on screen", () => {
    const sent = {
      id: "msg-1",
      conversation_id: "convo-1",
      sender_id: "cust-1",
      body: "Hello there",
      created_at: "2026-11-28T07:15:46.000Z",
      is_read: false,
    };

    /**
     * Opens the thread with an ordinary successful first read, then sends, and
     * only then switches the read to `afterSend`. The first read has to succeed
     * for the thread to open at all; it is the read that follows the send that
     * the recording showed going wrong.
     */
    async function sendHello(afterSend: { ok: boolean; messages: unknown[] }) {
      conversations.list = [convo];
      const lib = await import("@/lib/pro-connect");
      vi.mocked(lib.getMessagesChecked).mockResolvedValue({
        ok: true,
        messages: [],
      });
      vi.mocked(lib.sendMessage).mockResolvedValue(sent);
      renderAt("/messages/convo-1");
      const input = await screen.findByPlaceholderText("Type a message...");
      vi.mocked(lib.getMessagesChecked).mockResolvedValue(afterSend as never);
      fireEvent.change(input, { target: { value: "Hello there" } });
      fireEvent.click(screen.getByRole("button", { name: /send/i }));
      return lib;
    }

    // The recording showed credits charged (59 to 54), the row saved in the
    // database, and a thread that still said "Start the conversation". The
    // send worked; the read that follows it came back empty and replaced the
    // list, erasing the message the sender had just seen appear.
    it("when the read after sending comes back empty", async () => {
      const lib = await sendHello({ ok: true, messages: [] });
      expect(await screen.findByText("Hello there")).toBeInTheDocument();
      await waitFor(() =>
        expect(
          vi.mocked(lib.getMessagesChecked).mock.calls.length,
        ).toBeGreaterThan(1),
      );
      expect(screen.getByText("Hello there")).toBeInTheDocument();
      expect(
        screen.queryByText("Start the conversation"),
      ).not.toBeInTheDocument();
    });

    it("when the read after sending fails outright", async () => {
      const lib = await sendHello({ ok: false, messages: [] });
      expect(await screen.findByText("Hello there")).toBeInTheDocument();
      await waitFor(() =>
        expect(
          vi.mocked(lib.getMessagesChecked).mock.calls.length,
        ).toBeGreaterThan(1),
      );
      expect(screen.getByText("Hello there")).toBeInTheDocument();
      // A failed read is reported, not disguised as an empty conversation.
      expect(screen.getByRole("alert")).toHaveTextContent(/could not refresh/i);
    });

    it("without duplicating it once the read does return it", async () => {
      const lib = await sendHello({ ok: true, messages: [sent] });
      await screen.findByText("Hello there");
      await waitFor(() =>
        expect(
          vi.mocked(lib.getMessagesChecked).mock.calls.length,
        ).toBeGreaterThan(1),
      );
      expect(screen.getAllByText("Hello there")).toHaveLength(1);
    });
  });

  it("filters conversation list by search query", async () => {
    conversations.list = [convo, convo2];
    renderAt("/messages");

    await waitFor(() => {
      expect(screen.getByText("Ada Obi")).toBeInTheDocument();
      expect(screen.getByText("Babajide Salami")).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText("Search conversations...");
    fireEvent.change(searchInput, { target: { value: "Ada" } });

    expect(screen.getByText("Ada Obi")).toBeInTheDocument();
    expect(screen.queryByText("Babajide Salami")).toBeNull();
  });

  it("populates message input when clicking a suggestion prompt", async () => {
    conversations.list = [convo];
    renderAt("/messages/convo-1");

    await screen.findByPlaceholderText("Type a message...");
    const promptBtn = await screen.findByRole("button", {
      name: "Can you provide a formal quotation for this project?",
    });
    fireEvent.click(promptBtn);

    const input = screen.getByPlaceholderText("Type a message...");
    expect(input).toHaveValue(
      "Can you provide a formal quotation for this project?",
    );
  });

  it("displays credit cost and wallet balance in active conversation", async () => {
    conversations.list = [convo];
    renderAt("/messages/convo-1");

    await waitFor(() => {
      expect(
        screen.getByText(/Each message costs 5 FRELUX Credits/i),
      ).toBeInTheDocument();
      expect(screen.getByText("40")).toBeInTheDocument();
    });
  });

  it("names the icon-only attachment buttons and removes a picked file (audit item 13)", async () => {
    conversations.list = [convo];
    const { container } = renderAt("/messages/convo-1");
    await screen.findByPlaceholderText("Type a message...");
    expect(
      screen.getByRole("button", { name: "Attach document or photo" }),
    ).toBeInTheDocument();
    const input = container.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    const file = new File(["%PDF"], "quote.pdf", { type: "application/pdf" });
    fireEvent.change(input, { target: { files: [file] } });
    const remove = await screen.findByRole("button", {
      name: "Remove attachment quote.pdf",
    });
    fireEvent.click(remove);
    await waitFor(() => expect(screen.queryByText("quote.pdf")).toBeNull());
  });
});
