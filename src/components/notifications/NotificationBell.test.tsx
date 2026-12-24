/**
 * What the bell and its panel promise a visitor.
 *
 * The count is the promise: if the badge says two, two things are waiting, and
 * they are waiting in a category the visitor still wants. Everything else here
 * is the same promise kept under pressure: a switched-off category that still
 * badged would be a lie, a row that cannot be dismissed is a trap, a panel that
 * cannot be closed by keyboard is a dead end, and a link read back out of
 * storage must not be able to point somewhere the site never chose.
 */
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { NotificationBell } from "./NotificationBell";
import { NotificationCategoryPrefs } from "./NotificationCategoryPrefs";
import { NotificationsProvider } from "@/lib/notifications/centre-context";
import {
  NOTIFICATION_STORAGE_KEY,
  type StorageLike,
} from "@/lib/notifications/centre";

function fakeStorage(initial?: Record<string, unknown>): StorageLike & {
  data: Map<string, string>;
} {
  const data = new Map<string, string>();
  if (initial) {
    data.set(NOTIFICATION_STORAGE_KEY, JSON.stringify(initial));
  }
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

const NOW = "2026-12-17T10:00:00.000Z";

function stored(
  items: Array<Record<string, unknown>>,
  prefs?: Record<string, unknown>,
) {
  return { version: 1, items, prefs };
}

function item(over: Record<string, unknown> = {}) {
  return {
    id: "n1",
    key: "n1",
    category: "estimate",
    title: "Estimate saved",
    body: "Concrete takeoff saved to your project.",
    createdAt: NOW,
    readAt: null,
    ...over,
  };
}

function renderBell(storage: StorageLike) {
  return render(
    <MemoryRouter>
      <NotificationsProvider storage={storage} now={() => new Date(NOW)}>
        <NotificationBell />
        <NotificationCategoryPrefs />
      </NotificationsProvider>
    </MemoryRouter>,
  );
}

const bell = () => screen.getByRole("button", { name: /^Notifications/ });

describe("the bell", () => {
  it("carries a plain label and no badge when nothing is waiting", () => {
    renderBell(fakeStorage());
    expect(bell()).toHaveAccessibleName("Notifications");
    expect(bell()).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("2")).toBeNull();
  });

  it("puts the count in the accessible name, not only in the dot", () => {
    renderBell(
      fakeStorage(
        stored([
          item(),
          item({
            id: "n2",
            key: "n2",
            title: "New reply",
            category: "message",
          }),
        ]),
      ),
    );
    expect(bell()).toHaveAccessibleName("Notifications (2 Unread)");
    expect(bell()).toHaveTextContent("2");
  });

  it("caps the visible number at 9+ while the name keeps the real count", () => {
    const items = Array.from({ length: 12 }, (_, index) =>
      item({ id: `n${index}`, key: `k${index}`, title: `Item ${index}` }),
    );
    renderBell(fakeStorage(stored(items)));
    expect(bell()).toHaveTextContent("9+");
    expect(bell()).toHaveAccessibleName("Notifications (12 Unread)");
  });

  it("counts only what the visitor still wants to see", () => {
    renderBell(
      fakeStorage(
        stored([item({ id: "m1", key: "m1", category: "marketplace" })], {
          categories: { marketplace: false },
        }),
      ),
    );
    expect(bell()).toHaveAccessibleName("Notifications");
  });
});

describe("the panel", () => {
  it("opens and closes from the bell", () => {
    renderBell(fakeStorage(stored([item()])));
    fireEvent.click(bell());
    expect(bell()).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("dialog", { name: "Notifications" }),
    ).toBeInTheDocument();
    fireEvent.click(bell());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes on Escape and hands focus back to the bell", () => {
    renderBell(fakeStorage(stored([item()])));
    fireEvent.click(bell());
    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByRole("button", { name: "Close notifications" }),
    ).toHaveFocus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(bell()).toHaveFocus();
  });

  it("closes when the visitor clicks outside it", () => {
    renderBell(fakeStorage(stored([item()])));
    fireEvent.click(bell());
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says what is waiting, with the category and the age", () => {
    renderBell(fakeStorage(stored([item()])));
    fireEvent.click(bell());
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Estimate saved")).toBeInTheDocument();
    expect(
      within(dialog).getByText("Concrete takeoff saved to your project."),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/Unread ·/)).toBeInTheDocument();
  });

  it("offers an honest empty state rather than a blank box", () => {
    renderBell(fakeStorage());
    fireEvent.click(bell());
    expect(screen.getByText("No notifications yet")).toBeInTheDocument();
  });

  it("marks everything read in one press and clears the badge", () => {
    renderBell(
      fakeStorage(
        stored([
          item(),
          item({ id: "n2", key: "n2", title: "Second", category: "system" }),
        ]),
      ),
    );
    fireEvent.click(bell());
    fireEvent.click(screen.getByRole("button", { name: "Mark all as read" }));
    expect(bell()).toHaveAccessibleName("Notifications");
    expect(screen.queryByText(/Unread ·/)).toBeNull();
  });

  it("dismisses one row and clears them all", () => {
    renderBell(
      fakeStorage(
        stored([
          item(),
          item({ id: "n2", key: "n2", title: "Second", category: "system" }),
        ]),
      ),
    );
    fireEvent.click(bell());
    // Dismiss the row itself, not "the first dismiss button": the list is
    // ordered, and a test that leans on order tests the order.
    const dialog = screen.getByRole("dialog");
    const row = within(dialog).getByText("Second").closest("li");
    expect(row).not.toBeNull();
    fireEvent.click(
      within(row as HTMLElement).getByRole("button", {
        name: "Dismiss notification: Second",
      }),
    );
    expect(within(dialog).queryByText("Second")).toBeNull();
    expect(within(dialog).getByText("Estimate saved")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(screen.getByText("No notifications yet")).toBeInTheDocument();
  });

  it("keeps the category switches out of the bell panel", () => {
    renderBell(fakeStorage(stored([item()])));
    fireEvent.click(bell());
    const dialog = screen.getByRole("dialog", { name: "Notifications" });
    expect(within(dialog).queryByRole("checkbox")).toBeNull();
    expect(within(dialog).queryByText("Show notifications about")).toBeNull();
    expect(
      within(dialog).getByRole("link", { name: "Notification settings" }),
    ).toHaveAttribute("href", "/settings/preferences#notifications");
  });

  it("switches a category off in settings and takes it out of the list and the badge", () => {
    renderBell(
      fakeStorage(
        stored([
          item(),
          item({
            id: "m1",
            key: "m1",
            category: "marketplace",
            title: "New enquiry",
          }),
        ]),
      ),
    );
    fireEvent.click(bell());
    expect(bell()).toHaveAccessibleName("Notifications (2 Unread)");
    fireEvent.click(screen.getByRole("checkbox", { name: "Marketplace" }));
    expect(bell()).toHaveAccessibleName("Notifications (1 Unread)");
    expect(screen.queryByText("New enquiry")).toBeNull();
    // The history is kept, so switching it back on brings it straight back.
    fireEvent.click(screen.getByRole("checkbox", { name: "Marketplace" }));
    expect(screen.getByText("New enquiry")).toBeInTheDocument();
  });

  it("renders an internal link and never a hostile one from storage", () => {
    renderBell(
      fakeStorage(
        stored([
          item({ id: "ok", key: "ok", href: "/estimates" }),
          item({
            id: "bad",
            key: "bad",
            title: "Suspicious",
            href: "javascript:alert(1)",
          }),
        ]),
      ),
    );
    fireEvent.click(bell());
    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByRole("link", { name: "Estimate saved" }),
    ).toHaveAttribute("href", "/estimates");
    expect(
      within(dialog).queryByRole("link", { name: "Suspicious" }),
    ).toBeNull();
    expect(within(dialog).getByText("Suspicious")).toBeInTheDocument();
  });

  it("keeps a read notification listed, without the unread marker", () => {
    renderBell(
      fakeStorage(stored([item({ readAt: "2026-12-17T09:59:00.000Z" })])),
    );
    fireEvent.click(bell());
    expect(screen.getByText("Estimate saved")).toBeInTheDocument();
    expect(screen.queryByText(/Unread ·/)).toBeNull();
    expect(bell()).toHaveAccessibleName("Notifications");
  });
});

describe("storage", () => {
  it("writes the change so the next visit remembers it", () => {
    const storage = fakeStorage(stored([item()]));
    renderBell(storage);
    fireEvent.click(bell());
    fireEvent.click(screen.getByRole("button", { name: "Mark all as read" }));
    const written = JSON.parse(
      storage.data.get(NOTIFICATION_STORAGE_KEY) ?? "{}",
    );
    expect(written.items[0].readAt).toBe(NOW);
  });

  it("keeps working when storage refuses to write", () => {
    const storage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    };
    renderBell(storage);
    expect(bell()).toHaveAccessibleName("Notifications");
    fireEvent.click(bell());
    expect(screen.getByText("No notifications yet")).toBeInTheDocument();
  });
});
