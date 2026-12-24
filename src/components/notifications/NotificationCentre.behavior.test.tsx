/**
 * Behavioural tests for the notification centre as a visitor meets it: a page
 * raises a notification, the bell counts it, the visitor opens the panel,
 * follows the link, tidies the list and comes back in another language.
 *
 * The unit suites cover the store's rules one at a time; these follow the
 * whole path through the provider, the bell, the panel and the router.
 */
import { describe, expect, it } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { NotificationBell } from "./NotificationBell";
import { NotificationCategoryPrefs } from "./NotificationCategoryPrefs";
import {
  NotificationsProvider,
  useNotifications,
} from "@/lib/notifications/centre-context";
import {
  NOTIFICATION_STORAGE_KEY,
  type StorageLike,
} from "@/lib/notifications/centre";
import { LanguageProvider, ensureLanguageLoaded } from "@/lib/i18n";

const NOW = new Date("2026-12-17T10:00:00.000Z");

function memoryStorage(initial?: unknown): StorageLike & {
  data: Map<string, string>;
} {
  const data = new Map<string, string>();
  if (initial) data.set(NOTIFICATION_STORAGE_KEY, JSON.stringify(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };
}

/** A stand-in for a calculator page: saving raises a notification. */
function SaveButton() {
  const { notify } = useNotifications();
  return (
    <button
      type="button"
      onClick={() =>
        notify({
          key: "estimate-saved:p1",
          category: "estimate",
          title: "Estimate saved",
          body: "Concrete takeoff saved to Duplex, Lekki.",
          href: "/projects/p1",
        })
      }
    >
      Save estimate
    </button>
  );
}

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function renderApp(storage: StorageLike, clock = () => NOW) {
  return render(
    <MemoryRouter initialEntries={["/concrete-takeoff"]}>
      <NotificationsProvider storage={storage} now={clock}>
        <NotificationBell />
        <NotificationCategoryPrefs />
        <Routes>
          <Route path="*" element={<SaveButton />} />
        </Routes>
        <Where />
      </NotificationsProvider>
    </MemoryRouter>,
  );
}

const bell = () => screen.getByRole("button", { name: /^Notifications/ });
const panel = () => screen.getByRole("dialog", { name: "Notifications" });

describe("Notification centre: a visitor's path through it", () => {
  it("counts a saved estimate once however often it is saved, and the link opens the project and settles the count", () => {
    const storage = memoryStorage();
    renderApp(storage);
    expect(bell().getAttribute("aria-label")).toBe("Notifications");

    const save = screen.getByRole("button", { name: "Save estimate" });
    fireEvent.click(save);
    fireEvent.click(save);
    fireEvent.click(save);
    expect(bell().getAttribute("aria-label")).toBe("Notifications (1 Unread)");

    fireEvent.click(bell());
    const rows = within(panel()).getAllByRole("listitem");
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain(
      "Concrete takeoff saved to Duplex, Lekki.",
    );

    fireEvent.click(
      within(panel()).getByRole("link", { name: "Estimate saved" }),
    );
    expect(screen.getByTestId("where").textContent).toBe("/projects/p1");
    expect(bell().getAttribute("aria-label")).toBe("Notifications");
    // Following a link leaves the panel: it closes and focus is back on the bell.
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(bell());
  });

  it("remembers the list across a reload, and saving after reading is a new notification", () => {
    const storage = memoryStorage();
    const first = renderApp(storage);
    fireEvent.click(screen.getByRole("button", { name: "Save estimate" }));
    fireEvent.click(bell());
    fireEvent.click(
      within(panel()).getByRole("button", { name: /Mark as read/ }),
    );
    first.unmount();

    renderApp(storage, () => new Date(NOW.getTime() + 60 * 60 * 1000));
    expect(bell().getAttribute("aria-label")).toBe("Notifications");
    fireEvent.click(screen.getByRole("button", { name: "Save estimate" }));
    expect(bell().getAttribute("aria-label")).toBe("Notifications (1 Unread)");
    fireEvent.click(bell());
    // The new one is on top, the read one an hour older below it.
    const rows = within(panel()).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain("Unread");
    expect(rows[1].textContent).not.toContain("Unread");
  });

  it("names the row each control acts on, so a screen reader can tell them apart", () => {
    const storage = memoryStorage({
      version: 1,
      items: [
        {
          id: "a",
          category: "estimate",
          title: "Estimate saved",
          createdAt: NOW.toISOString(),
        },
        {
          id: "b",
          category: "message",
          title: "New reply from Ade",
          createdAt: NOW.toISOString(),
        },
      ],
    });
    renderApp(storage);
    fireEvent.click(bell());
    fireEvent.click(
      within(panel()).getByRole("button", {
        name: "Dismiss notification: New reply from Ade",
      }),
    );
    expect(within(panel()).queryByText("New reply from Ade")).toBeNull();
    expect(
      within(panel()).getByRole("button", {
        name: "Mark as read: Estimate saved",
      }),
    ).toBeTruthy();
  });

  it("clears what is shown and keeps the history of a category that is switched off", () => {
    const storage = memoryStorage({
      version: 1,
      items: [
        {
          id: "a",
          category: "estimate",
          title: "Estimate saved",
          createdAt: NOW.toISOString(),
        },
        {
          id: "m",
          category: "marketplace",
          title: "Supplier replied with a quote",
          createdAt: NOW.toISOString(),
        },
      ],
    });
    renderApp(storage);
    fireEvent.click(bell());
    fireEvent.click(screen.getByRole("checkbox", { name: "Marketplace" }));
    expect(
      within(panel()).queryByText("Supplier replied with a quote"),
    ).toBeNull();

    fireEvent.click(within(panel()).getByRole("button", { name: /Clear all/ }));
    expect(within(panel()).getByText("No notifications yet")).toBeTruthy();

    fireEvent.click(screen.getByRole("checkbox", { name: "Marketplace" }));
    expect(
      within(panel()).getByText("Supplier replied with a quote"),
    ).toBeTruthy();
    expect(bell().getAttribute("aria-label")).toBe("Notifications (1 Unread)");
  });

  it("speaks the visitor's language: Arabic labels and an Arabic age", async () => {
    localStorage.setItem("frelux_lang", "ar");
    await ensureLanguageLoaded("ar");
    const storage = memoryStorage({
      version: 1,
      items: [
        {
          id: "a",
          category: "estimate",
          title: "Estimate saved",
          createdAt: new Date(NOW.getTime() - 2 * 60 * 60 * 1000).toISOString(),
        },
      ],
    });
    render(
      <MemoryRouter>
        <LanguageProvider>
          <NotificationsProvider storage={storage} now={() => NOW}>
            <NotificationBell />
          </NotificationsProvider>
        </LanguageProvider>
      </MemoryRouter>,
    );
    await act(async () => {});
    const arabicBell = screen.getByRole("button", { name: /^الإشعارات/ });
    fireEvent.click(arabicBell);
    const dialog = screen.getByRole("dialog", { name: "الإشعارات" });
    expect(
      within(dialog).getByRole("button", { name: /تجاهل الإشعار/ }),
    ).toBeTruthy();
    // Intl.RelativeTimeFormat("ar") writes the two hours, not an English string.
    expect(dialog.textContent).not.toMatch(/hours? ago/);
    expect(dialog.textContent).toMatch(/ساع/);
    localStorage.removeItem("frelux_lang");
  });
});
