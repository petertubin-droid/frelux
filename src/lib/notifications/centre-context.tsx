/**
 * One centre for the whole page.
 *
 * The provider owns the document and every change to it, so the header badge,
 * the panel and any page that raises a notification are all reading the same
 * list. Two details matter beyond that:
 *
 *   - a second tab writes to the same storage, so the `storage` event is
 *     subscribed to and the list is re-read when another tab changes it. Without
 *     this, reading a notification in one tab leaves a stale badge in the other;
 *   - storage that is blocked or full is not an error the visitor sees. The
 *     centre keeps working in memory for the visit; it simply does not persist.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  NOTIFICATION_STORAGE_KEY,
  addNotification,
  applyServerState as applyServerStateIn,
  keepOwner,
  sourceIdsOf,
  unreadIdsForHref,
  clearAll as clearAllIn,
  dismissNotification,
  loadCentre,
  markAllRead as markAllReadIn,
  markRead as markReadIn,
  saveCentre,
  setCategoryEnabled,
  setDesktopAlerts,
  unreadCount,
  visibleItems,
  type AppNotification,
  type NotificationCategory,
  type NotificationCentre,
  type NotificationInput,
  type NotificationPrefs,
  type StorageLike,
} from "./centre";
import {
  NOTIFICATION_EVENT,
  NOTIFICATION_SYNC_EVENT,
  notificationFromEvent,
} from "./bus";

export interface NotificationsValue {
  centre: NotificationCentre;
  items: AppNotification[];
  unread: number;
  prefs: NotificationPrefs;
  notify: (input: NotificationInput) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  dismiss: (id: string) => void;
  clearAll: () => void;
  setCategory: (category: NotificationCategory, enabled: boolean) => void;
  setAlerts: (enabled: boolean) => void;
  /**
   * Who is signed in. Lines recorded for anyone else are removed, and new
   * lines are recorded for this account. Null is a signed-out visitor.
   */
  setOwner: (owner: string | null) => void;
  /** The server says these rows were read elsewhere, or no longer exist. */
  applyServerState: (state: { read?: string[]; gone?: string[] }) => void;
  /** The visitor opened this page: unread lines that point here are read. */
  markReadForHref: (href: string) => void;
  /** The clock ages are read against: the provider's, so a test can fix it. */
  now: () => Date;
}

const NotificationsContext = createContext<NotificationsValue | null>(null);

function browserStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    // Private mode, a blocked cookie policy or a sandboxed frame.
    return null;
  }
}

export function NotificationsProvider({
  children,
  storage,
  now,
}: {
  children: ReactNode;
  /** Test seam: a fake store. Absent means the browser's localStorage. */
  storage?: StorageLike | null;
  /** Test seam: the clock the ages are measured against. */
  now?: () => Date;
}) {
  const store = useMemo(
    () => (storage === undefined ? browserStorage() : storage),
    [storage],
  );
  const clock = useCallback(() => (now ? now() : new Date()), [now]);
  const [centre, setCentre] = useState<NotificationCentre>(() =>
    loadCentre(store, clock()),
  );
  const written = useRef(false);
  // The latest list, for the server ids behind a click. Updated on every
  // change so a handler never reads the list as it was one render ago.
  const centreRef = useRef(centre);
  centreRef.current = centre;
  const ownerRef = useRef<string | null>(null);

  useEffect(() => {
    // The first render is the value that came out of storage; writing it back
    // immediately would only churn the disk on every page load.
    if (!written.current) {
      written.current = true;
      return;
    }
    saveCentre(store, centre);
  }, [centre, store]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== NOTIFICATION_STORAGE_KEY) return;
      setCentre(loadCentre(store, clock()));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [store, clock]);

  const notify = useCallback(
    (input: NotificationInput) => {
      const owner = input.owner === undefined ? ownerRef.current : input.owner;
      setCentre((current) =>
        addNotification(
          current,
          { ...input, owner: owner ?? undefined },
          clock(),
        ),
      );
    },
    [clock],
  );

  // Code outside React (a save function, a realtime listener) posts here.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onNotification = (event: Event) => {
      const input = notificationFromEvent(event);
      if (input) notify(input);
    };
    window.addEventListener(NOTIFICATION_EVENT, onNotification);
    return () => window.removeEventListener(NOTIFICATION_EVENT, onNotification);
  }, [notify]);
  // Tell the server which of its rows changed. Only lines that came from the
  // server have rows; the ids are worked out from the list as it is now, so
  // "Mark all as read" reaches exactly the rows the visitor could see.
  const emitSync = useCallback(
    (type: "read" | "dismiss", lineIds: Iterable<string>) => {
      if (typeof window === "undefined") return;
      const ids = sourceIdsOf(centreRef.current, lineIds);
      if (ids.length === 0) return;
      try {
        window.dispatchEvent(
          new CustomEvent(NOTIFICATION_SYNC_EVENT, { detail: { type, ids } }),
        );
      } catch {
        /* ignore in restricted environments */
      }
    },
    [],
  );

  const markRead = useCallback(
    (id: string) => {
      emitSync("read", [id]);
      setCentre((current) => markReadIn(current, id, clock()));
    },
    [clock, emitSync],
  );
  const markAllRead = useCallback(() => {
    const pending = visibleItems(centreRef.current)
      .filter((item) => !item.readAt)
      .map((item) => item.id);
    emitSync("read", pending);
    setCentre((current) => markAllReadIn(current, clock()));
  }, [clock, emitSync]);
  const dismiss = useCallback(
    (id: string) => {
      emitSync("dismiss", [id]);
      setCentre((current) => dismissNotification(current, id, clock()));
    },
    [clock, emitSync],
  );
  const clearAll = useCallback(() => {
    emitSync(
      "dismiss",
      visibleItems(centreRef.current).map((item) => item.id),
    );
    setCentre((current) => clearAllIn(current, clock()));
  }, [clock, emitSync]);
  const setOwner = useCallback((owner: string | null) => {
    ownerRef.current = owner;
    setCentre((current) => keepOwner(current, owner));
  }, []);
  const applyServerState = useCallback(
    (state: { read?: string[]; gone?: string[] }) => {
      setCentre((current) => applyServerStateIn(current, state, clock()));
    },
    [clock],
  );
  const markReadForHref = useCallback(
    (href: string) => {
      const ids = unreadIdsForHref(centreRef.current, href);
      if (ids.length === 0) return;
      emitSync("read", ids);
      setCentre((current) =>
        ids.reduce((next, id) => markReadIn(next, id, clock()), current),
      );
    },
    [clock, emitSync],
  );
  const setCategory = useCallback(
    (category: NotificationCategory, enabled: boolean) => {
      setCentre((current) => setCategoryEnabled(current, category, enabled));
    },
    [],
  );
  const setAlerts = useCallback((enabled: boolean) => {
    setCentre((current) => setDesktopAlerts(current, enabled));
  }, []);

  const value = useMemo<NotificationsValue>(
    () => ({
      centre,
      items: visibleItems(centre),
      unread: unreadCount(centre),
      prefs: centre.prefs,
      notify,
      markRead,
      markAllRead,
      dismiss,
      clearAll,
      setCategory,
      setAlerts,
      setOwner,
      applyServerState,
      markReadForHref,
      now: clock,
    }),
    [
      centre,
      clock,
      notify,
      markRead,
      markAllRead,
      dismiss,
      clearAll,
      setCategory,
      setAlerts,
      setOwner,
      applyServerState,
      markReadForHref,
    ],
  );

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
}

/**
 * The centre, for anything inside the provider.
 *
 * Outside it, this returns a working but inert centre rather than throwing: a
 * page can render in a test or a story without the provider and still show its
 * own content, it just has nowhere to record a notification.
 */
export function useNotifications(): NotificationsValue {
  const value = useContext(NotificationsContext);
  if (value) return value;
  const empty: NotificationCentre = {
    version: 1,
    items: [],
    dismissed: {},
    prefs: {
      categories: {
        estimate: true,
        message: true,
        marketplace: true,
        account: true,
        system: true,
      },
      desktopAlerts: false,
    },
  };
  return {
    now: () => new Date(),
    centre: empty,
    items: [],
    unread: 0,
    prefs: empty.prefs,
    setOwner: () => {},
    applyServerState: () => {},
    markReadForHref: () => {},
    notify: () => {},
    markRead: () => {},
    markAllRead: () => {},
    dismiss: () => {},
    clearAll: () => {},
    setCategory: () => {},
    setAlerts: () => {},
  };
}
