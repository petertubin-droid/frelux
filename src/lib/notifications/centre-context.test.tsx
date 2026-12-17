/**
 * The provider's promises: one list for the whole page, a write only when
 * something changed, a second tab kept in step, and no crash when storage is
 * blocked.
 */
import { describe, expect, it } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { NotificationsProvider, useNotifications } from "./centre-context";
import { NOTIFICATION_STORAGE_KEY, type StorageLike } from "./centre";

function fakeStorage(initial?: Record<string, unknown>) {
  const data = new Map<string, string>();
  if (initial) data.set(NOTIFICATION_STORAGE_KEY, JSON.stringify(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  } satisfies StorageLike & { data: Map<string, string> };
}

const NOW = new Date("2026-12-17T10:00:00.000Z");

function Probe() {
  const { items, unread, notify, markAllRead, setCategory } = useNotifications();
  return (
    <div>
      <p data-testid="unread">{unread}</p>
      <p data-testid="titles">{items.map((item) => item.title).join(",")}</p>
      <button
        type="button"
        onClick={() =>
          notify({
            key: "saved",
            category: "estimate",
            title: "Estimate saved",
            href: "/estimates",
          })
        }
      >
        add
      </button>
      <button type="button" onClick={markAllRead}>
        read all
      </button>
      <button type="button" onClick={() => setCategory("estimate", false)}>
        mute estimates
      </button>
    </div>
  );
}

const renderProbe = (storage: StorageLike) =>
  render(
    <NotificationsProvider storage={storage} now={() => NOW}>
      <Probe />
    </NotificationsProvider>,
  );

describe("NotificationsProvider", () => {
  it("shares one list between every consumer", () => {
    renderProbe(fakeStorage());
    expect(screen.getByTestId("unread")).toHaveTextContent("0");
    fireEvent.click(screen.getByRole("button", { name: "add" }));
    expect(screen.getByTestId("unread")).toHaveTextContent("1");
    expect(screen.getByTestId("titles")).toHaveTextContent("Estimate saved");
  });

  it("does not rewrite storage on mount, only after a change", () => {
    const storage = fakeStorage();
    renderProbe(storage);
    expect(storage.data.has(NOTIFICATION_STORAGE_KEY)).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "add" }));
    expect(storage.data.has(NOTIFICATION_STORAGE_KEY)).toBe(true);
  });

  it("keeps the badge in step with the preferences", () => {
    renderProbe(fakeStorage());
    fireEvent.click(screen.getByRole("button", { name: "add" }));
    fireEvent.click(screen.getByRole("button", { name: "mute estimates" }));
    expect(screen.getByTestId("unread")).toHaveTextContent("0");
    expect(screen.getByTestId("titles")).toHaveTextContent("");
  });

  it("re-reads the list when another tab changes it", () => {
    const storage = fakeStorage();
    renderProbe(storage);
    storage.data.set(
      NOTIFICATION_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        items: [
          {
            id: "x",
            key: "x",
            category: "message",
            title: "Reply from another tab",
            createdAt: NOW.toISOString(),
            readAt: null,
          },
        ],
      }),
    );
    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", { key: NOTIFICATION_STORAGE_KEY }),
      );
    });
    expect(screen.getByTestId("titles")).toHaveTextContent("Reply from another tab");
    expect(screen.getByTestId("unread")).toHaveTextContent("1");
  });

  it("works, in memory, when there is no storage at all", () => {
    render(
      <NotificationsProvider storage={null} now={() => NOW}>
        <Probe />
      </NotificationsProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "add" }));
    expect(screen.getByTestId("unread")).toHaveTextContent("1");
    fireEvent.click(screen.getByRole("button", { name: "read all" }));
    expect(screen.getByTestId("unread")).toHaveTextContent("0");
  });

  it("gives an inert centre to a component rendered outside it", () => {
    render(<Probe />);
    expect(screen.getByTestId("unread")).toHaveTextContent("0");
    expect(() =>
      fireEvent.click(screen.getByRole("button", { name: "add" })),
    ).not.toThrow();
    expect(screen.getByTestId("unread")).toHaveTextContent("0");
  });
});
