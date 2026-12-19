/**
 * Syncs persistent server notifications (`user_notifications`) and live
 * `release_notices` into the header notification bell so alerts sent while
 * the user's browser was closed appear as soon as they return.
 */
import { Component, useEffect, type ReactNode } from "react";
import { useAuthSafe } from "@/lib/auth";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { emitNotification } from "@/lib/notifications/bus";
import {
  isNotificationCategory,
  type NotificationCategory,
} from "@/lib/notifications/centre";

interface ServerNotificationRow {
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

function toLocalNotification(row: ServerNotificationRow) {
  if (!row?.id || !row?.title) return null;
  const category: NotificationCategory = isNotificationCategory(row.category)
    ? row.category
    : "system";
  return {
    id: `srv:${row.id}`,
    key: row.dedupe_key ? `srv:${row.dedupe_key}` : `srv:${row.id}`,
    category,
    title: row.title,
    body: row.body ?? undefined,
    href: row.href ?? undefined,
    createdAt: row.created_at ?? undefined,
  };
}

export function ServerNotificationSync() {
  const { user } = useAuthSafe();
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId || !isSupabaseConfigured) return;
    let cancelled = false;

    const loadRecent = async () => {
      try {
        const { data, error } = await supabase
          .from("user_notifications")
          .select(
            "id, category, dedupe_key, title, body, href, read_at, created_at",
          )
          .eq("user_id", userId)
          .is("read_at", null)
          .order("created_at", { ascending: false })
          .limit(30);

        if (!cancelled && !error && Array.isArray(data)) {
          for (const row of [...data].reverse() as ServerNotificationRow[]) {
            const item = toLocalNotification(row);
            if (item) emitNotification(item);
          }
        }
      } catch {
        /* non-fatal if migration not applied yet */
      }

      try {
        const nowIso = new Date().toISOString();
        const { data: notices, error: noticeError } = await supabase
          .from("release_notices")
          .select("id, notice_key, title, body, published_at")
          .eq("is_active", true)
          .lte("published_at", nowIso)
          .gt("expires_at", nowIso)
          .order("published_at", { ascending: false })
          .limit(5);

        if (!cancelled && !noticeError && Array.isArray(notices)) {
          for (const notice of [...notices].reverse() as Array<{
            id: string;
            notice_key: string | null;
            title: string;
            body: string;
            published_at: string;
          }>) {
            emitNotification({
              id: `release:${notice.notice_key || notice.id}`,
              key: `release:${notice.notice_key || notice.id}`,
              category: "system",
              title: notice.title,
              body: notice.body,
              createdAt: notice.published_at,
            });
          }
        }
      } catch {
        /* non-fatal */
      }
    };

    void loadRecent();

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
          const item = toLocalNotification(
            payload.new as unknown as ServerNotificationRow,
          );
          if (item) emitNotification(item);
        },
      )
      .subscribe();

    const onSyncAction = (event: Event) => {
      const detail = (
        event as CustomEvent<
          | { type: "read"; id: string }
          | { type: "read_all" }
          | { type: "dismiss"; id: string }
          | { type: "clear_all" }
        >
      ).detail;
      if (!detail) return;
      const nowIso = new Date().toISOString();
      // A Supabase query is lazy: it is only sent when something calls
      // .then() on it. `void query` alone never reached the server, so a
      // notice read or cleared here came back unread on the next visit.
      const send = (query: PromiseLike<unknown>) => {
        query.then(
          () => undefined,
          () => undefined,
        );
      };
      if (detail.type === "read" && detail.id.startsWith("srv:")) {
        const rowId = detail.id.slice(4);
        send(
          supabase
            .from("user_notifications")
            .update({ read_at: nowIso })
            .eq("id", rowId)
            .eq("user_id", userId),
        );
      } else if (detail.type === "read_all") {
        send(
          supabase
            .from("user_notifications")
            .update({ read_at: nowIso })
            .eq("user_id", userId)
            .is("read_at", null),
        );
      } else if (detail.type === "dismiss" && detail.id.startsWith("srv:")) {
        const rowId = detail.id.slice(4);
        send(
          supabase
            .from("user_notifications")
            .delete()
            .eq("id", rowId)
            .eq("user_id", userId),
        );
      } else if (detail.type === "clear_all") {
        send(
          supabase.from("user_notifications").delete().eq("user_id", userId),
        );
      }
    };

    window.addEventListener("frelux:notification-sync", onSyncAction);

    return () => {
      cancelled = true;
      window.removeEventListener("frelux:notification-sync", onSyncAction);
      supabase.removeChannel(channel);
    };
  }, [userId]);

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
