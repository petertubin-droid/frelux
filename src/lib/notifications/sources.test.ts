import { describe, expect, it } from "vitest";
import {
  estimateSavedNotification,
  messageNotification,
  projectSavedNotification,
} from "./sources";
import { addNotification, emptyCentre, unreadCount } from "./centre";
import {
  NOTIFICATION_EVENT,
  emitNotification,
  notificationFromEvent,
} from "./bus";

const ME = "user-1";
const CONVO = "1b4e28ba-2fa1-11d2-883f-0016d3cca427";
const mine = new Set([CONVO]);
const context = (
  overrides: Partial<Parameters<typeof messageNotification>[1]> = {},
) => ({
  userId: ME,
  myConversationIds: mine,
  pathname: "/estimate",
  hidden: false,
  ...overrides,
});

describe("message notifications", () => {
  it("tells the visitor about a reply in their own conversation, linked to it", () => {
    const input = messageNotification(
      {
        conversation_id: CONVO,
        sender_id: "pro-9",
        body: "  Can do Friday.\n Is 8am ok? ",
      },
      context(),
    );
    expect(input).toEqual({
      category: "message",
      key: `message:${CONVO}`,
      title: "New message",
      body: "Can do Friday. Is 8am ok?",
      href: `/messages/${CONVO}`,
    });
  });

  it("stays quiet for the visitor's own message", () => {
    expect(
      messageNotification({ conversation_id: CONVO, sender_id: ME }, context()),
    ).toBeNull();
  });

  it("stays quiet for a conversation that is not theirs (an admin reading for moderation)", () => {
    expect(
      messageNotification(
        { conversation_id: "other-convo", sender_id: "x" },
        context(),
      ),
    ).toBeNull();
  });

  it("stays quiet while that conversation is on screen, but not when the tab is hidden", () => {
    const message = { conversation_id: CONVO, sender_id: "pro-9", body: "hi" };
    expect(
      messageNotification(message, context({ pathname: `/messages/${CONVO}` })),
    ).toBeNull();
    expect(
      messageNotification(
        message,
        context({ pathname: `/messages/${CONVO}/` }),
      ),
    ).toBeNull();
    expect(
      messageNotification(
        message,
        context({ pathname: `/messages/${CONVO}`, hidden: true }),
      ),
    ).not.toBeNull();
    // A different conversation open still counts.
    expect(
      messageNotification(message, context({ pathname: "/messages/abc" })),
    ).not.toBeNull();
  });

  it("refuses an id that could not be a link", () => {
    for (const bad of ["", "  ", "../admin", "a b", 42, null, "x?y=1"]) {
      expect(
        messageNotification(
          { conversation_id: bad, sender_id: "p" },
          context({ myConversationIds: new Set([String(bad)]) }),
        ),
      ).toBeNull();
    }
  });

  it("clips a long message and keeps one line per conversation", () => {
    const long = "word ".repeat(80);
    const input = messageNotification(
      { conversation_id: CONVO, sender_id: "p", body: long },
      context(),
    )!;
    expect(input.body!.length).toBeLessThanOrEqual(140);
    expect(input.body!.endsWith("…")).toBe(true);
    let centre = addNotification(emptyCentre(), input);
    centre = addNotification(centre, { ...input, body: "second" });
    expect(unreadCount(centre)).toBe(1);
    expect(centre.items[0].body).toBe("second");
  });

  it("has no body for an empty message rather than an empty line", () => {
    const input = messageNotification(
      { conversation_id: CONVO, sender_id: "p", body: "   " },
      context(),
    )!;
    expect(input.body).toBeUndefined();
  });
});

describe("save notifications", () => {
  it("says where a project went and links to My Projects", () => {
    expect(
      projectSavedNotification({
        name: "Duplex, Lekki",
        where: "account",
        id: "p1",
      }),
    ).toEqual({
      category: "estimate",
      key: "project-saved:p1",
      title: "Saved to your projects",
      body: "Duplex, Lekki",
      href: "/my-projects",
    });
    expect(
      projectSavedNotification({ name: "Fence", where: "device" }).title,
    ).toBe("Saved on this device");
  });

  it("collapses repeat saves of the same device project into one line", () => {
    const one = projectSavedNotification({ name: "Fence", where: "device" });
    let centre = addNotification(emptyCentre(), one);
    centre = addNotification(centre, one);
    expect(unreadCount(centre)).toBe(1);
  });

  it("records an advanced estimate save", () => {
    expect(
      estimateSavedNotification({ title: "Roof, 3 bed", id: "e1" }),
    ).toMatchObject({
      category: "estimate",
      key: "estimate-saved:e1",
      title: "Estimate saved",
      body: "Roof, 3 bed",
    });
  });
});

describe("the event that carries a notification", () => {
  it("round-trips a notification through the window", () => {
    const received: unknown[] = [];
    const listener = (event: Event) =>
      received.push(notificationFromEvent(event));
    window.addEventListener(NOTIFICATION_EVENT, listener);
    emitNotification({ category: "system", title: "Hello", href: "/x" });
    window.removeEventListener(NOTIFICATION_EVENT, listener);
    expect(received).toEqual([
      expect.objectContaining({
        category: "system",
        title: "Hello",
        href: "/x",
      }),
    ]);
  });

  it("drops a malformed event instead of recording it", () => {
    const bad = (detail: unknown) =>
      notificationFromEvent(new CustomEvent(NOTIFICATION_EVENT, { detail }));
    expect(bad(null)).toBeNull();
    expect(bad("text")).toBeNull();
    expect(bad({ category: "spam", title: "x" })).toBeNull();
    expect(bad({ category: "system", title: "  " })).toBeNull();
    expect(bad({ category: "system", title: "ok", href: 5 })).toEqual(
      expect.objectContaining({ title: "ok", href: undefined }),
    );
  });
});
