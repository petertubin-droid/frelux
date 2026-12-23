/**
 * Keeps the bell in step with the server inbox (`user_notifications`) and the
 * live release notices.
 *
 * What it guarantees, each covered by a behaviour test:
 *
 *   - A notice sent while the browser was closed is in the bell on the next
 *     visit, and one that arrives during the visit appears at once (realtime).
 *   - Reading or dismissing a server notice tells the server about exactly the
 *     rows behind that line, so it stays read or gone on every device.
 *   - A notice read or deleted on another device settles here too: live, and
 *     again whenever the tab comes back into view or back online, because a
 *     realtime socket that slept through a laptop lid misses events.
 *   - Messages are one line per conversation, the same line the page's own
 *     message listener writes, so a reply is never announced twice. Opening the
 *     conversation reads it.
 *   - The list lives in the browser, so when someone else signs in on the same
 *     machine, the previous account's notices are removed before theirs load.
 */
import {
  Component,
  useCallback,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import { useAuthSafe } from "@/lib/auth";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import {
  NOTIFICATION_SYNC_EVENT,
  emitNotification,
  type NotificationSyncDetail,
} from "@/lib/notifications/bus";
import {
  isNotificationCategory,
  safeHref,
  type NotificationCategory,
  type NotificationInput,
} from "@/lib/notifications/centre";
import { useNotifications } from "@/lib/notifications/centre-context";

export interface ServerNotificationRow {
  id: string;
  user_id?: string;
  category?: string | null;
  dedupe_key?: string | null;
  title?: string | null;
  body?: string | null;
  href?: string | null;
  read_at?: string | null;
  created_at?: string | null;
}

/** How many unread rows are fetched on a visit. */
export const INBOX_FETCH_LIMIT = 50;
/** A tab that flickers in and out of view does not refetch every time. */
export const RESYNC_MIN_INTERVAL_MS = 15_000;

const MESSAGE_PATH = /^\/messages\/([A-Za-z0-9-]+)\/?$/;

/** The conversation a message notice opens, if it is one. */
export function conversationOf(href: string | null | undefined): string | null {
  const safe = safeHref(href ?? undefined);
  const match = safe ? MESSAGE_PATH.exec(safe) : null;
  return match ? match[1] : null;
}

/** A server row as a line in the bell, or null when it cannot be shown. */
export function toLocalNotification(
  row: ServerNotificationRow,
  owner: string,
): NotificationInput | null {
  if (!row?.id || typeof row.title !== "string" || !row.title.trim()) {
    return null;
  }
  const category: NotificationCategory = isNotificationCategory(row.category)
    ? row.category
    : "system";
  const conversation = category === "message" ? conversationOf(row.href) : null;
  return {
    id: `srv:${row.id}`,
    // One line per conversation, shared with the page's message listener.
    key: conversation
      ? `message:${conversation}`
      : row.dedupe_key
        ? `srv:${row.dedupe_key}`
        : `srv:${row.id}`,
    category,
    title: row.title,
    body: row.body ?? undefined,
    href: row.href ?? undefined,
    createdAt: row.created_at ?? undefined,
    sourceIds: [row.id],
    owner,
  };
}

const pageVisible = () =>
  typeof document === "undefined" || document.visibilityState !== "hidden";

/** Supabase queries are lazy: nothing is sent until something awaits them. */
function send(query: PromiseLike<unknown>) {
  query.then(
    () => undefined,
    () => undefined,
  );
}

export function ServerNotificationSync() {
  const { user, loading } = useAuthSafe();
  const userId = user?.id ?? null;
  const { centre, setOwner, applyServerState, markReadForHref } =
    useNotifications();
  const location = useLocation();
  const pathRef = useRef(location.pathname);
  pathRef.current = location.pathname;
  const centreRef = useRef(centre);
  centreRef.current = centre;

  // Whose list this is. Waits for auth to settle: a page load starts signed
  // out for a moment, and clearing on that moment would wipe the history.
  useEffect(() => {
    if (loading) return;
    setOwner(userId);
  }, [loading, userId, setOwner]);

  // Opening a page a notice points to reads it.
  useEffect(() => {
    markReadForHref(location.pathname);
  }, [location.pathname, markReadForHref]);

  /** Read or deleted elsewhere: ask about exactly the rows still unread here. */
  const reconcile = useCallback(
    async (owner: string) => {
      const ids = new Set<string>();
      for (const item of centreRef.current.items) {
        if (item.readAt || item.owner !== owner) continue;
        for (const id of item.sourceIds ?? []) ids.add(id);
      }
      if (ids.size === 0) return;
      const asked = [...ids].slice(0, 200);
      try {
        const { data, error } = await supabase
          .from("user_notifications")
          .select("id, read_at")
          .eq("user_id", owner)
          .in("id", asked);
        if (error || !Array.isArray(data)) return;
        const rows = data as Array<{ id: string; read_at: string | null }>;
        const found = new Set(rows.map((row) => row.id));
        applyServerState({
          read: rows.filter((row) => row.read_at).map((row) => row.id),
          gone: asked.filter((id) => !found.has(id)),
        });
      } catch {
        /* the next visit tries again */
      }
    },
    [applyServerState],
  );

  useEffect(() => {
    if (loading || !userId || !isSupabaseConfigured) return;
    let cancelled = false;
    let lastSync = 0;

    const deliver = (row: ServerNotificationRow) => {
      const item = toLocalNotification(row, userId);
      if (!item) return;
      // A reply to the conversation on screen is already being read.
      const conversation = conversationOf(row.href);
      if (
        conversation &&
        pageVisible() &&
        pathRef.current.replace(/\/+$/, "") === `/messages/${conversation}`
      ) {
        send(
          supabase
            .from("user_notifications")
            .update({ read_at: new Date().toISOString() })
            .eq("id", row.id)
            .eq("user_id", userId),
        );
        return;
      }
      emitNotification(item);
    };

    const loadInbox = async () => {
      try {
        const { data, error } = await supabase
          .from("user_notifications")
          .select(
            "id, category, dedupe_key, title, body, href, read_at, created_at",
          )
          .eq("user_id", userId)
          .is("read_at", null)
          .order("created_at", { ascending: false })
          .limit(INBOX_FETCH_LIMIT);
        if (!cancelled && !error && Array.isArray(data)) {
          // Oldest first, so the newest of a conversation names the line.
          for (const row of [...data].reverse() as ServerNotificationRow[]) {
            deliver(row);
          }
        }
      } catch {
        /* the inbox table may not exist yet on this database */
      }
    };

    const loadReleaseNotices = async () => {
      try {
        const nowIso = new Date().toISOString();
        const { data, error } = await supabase
          .from("release_notices")
          .select("id, notice_key, title, body, published_at")
          .eq("is_active", true)
          .lte("published_at", nowIso)
          .gt("expires_at", nowIso)
          .order("published_at", { ascending: false })
          .limit(5);
        if (cancelled || error || !Array.isArray(data)) return;
        for (const notice of [...data].reverse() as Array<{
          id: string;
          notice_key: string | null;
          title: string;
          body: string;
          published_at: string;
        }>) {
          const key = `release:${notice.notice_key || notice.id}`;
          emitNotification({
            id: key,
            key,
            category: "system",
            title: notice.title,
            body: notice.body,
            createdAt: notice.published_at,
            owner: null,
          });
        }
      } catch {
        /* non-fatal */
      }
    };

    const sync = async (force = false) => {
      const at = Date.now();
      if (!force && at - lastSync < RESYNC_MIN_INTERVAL_MS) return;
      lastSync = at;
      await reconcile(userId);
      if (cancelled) return;
      await loadInbox();
      if (cancelled) return;
      await loadReleaseNotices();
    };

    void sync(true);

    const channel = supabase
      .channel(`notifications:inbox:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "user_notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload: { new?: Record<string, unknown> }) => {
          if (cancelled || !payload?.new) return;
          deliver(payload.new as unknown as ServerNotificationRow);
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "user_notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload: { new?: Record<string, unknown> }) => {
          const row = payload?.new as ServerNotificationRow | undefined;
          if (cancelled || !row?.id || !row.read_at) return;
          applyServerState({ read: [row.id] });
        },
      )
      .subscribe();

    const onSyncAction = (event: Event) => {
      const detail = (event as CustomEvent<NotificationSyncDetail>).detail;
      if (!detail || !Array.isArray(detail.ids) || detail.ids.length === 0) {
        return;
      }
      const ids = detail.ids
        .filter((id) => typeof id === "string")
        .slice(0, 200);
      if (detail.type === "read") {
        send(
          supabase
            .from("user_notifications")
            .update({ read_at: new Date().toISOString() })
            .eq("user_id", userId)
            .in("id", ids)
            .is("read_at", null),
        );
      } else if (detail.type === "dismiss") {
        send(
          supabase
            .from("user_notifications")
            .delete()
            .eq("user_id", userId)
            .in("id", ids),
        );
      }
    };

    const onVisible = () => {
      if (pageVisible()) void sync();
    };
    const onOnline = () => void sync(true);

    window.addEventListener(NOTIFICATION_SYNC_EVENT, onSyncAction);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);

    return () => {
      cancelled = true;
      window.removeEventListener(NOTIFICATION_SYNC_EVENT, onSyncAction);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
      supabase.removeChannel(channel);
    };
  }, [loading, userId, reconcile, applyServerState]);

  return null;
}

class SyncBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function SafeServerNotificationSync() {
  return (
    <SyncBoundary>
      <ServerNotificationSync />
    </SyncBoundary>
  );
}
