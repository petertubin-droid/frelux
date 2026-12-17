/**
 * Puts Pro Connect replies in the notification centre, on every page.
 *
 * The messages page only listens to the conversation that is open, so a reply
 * that arrives while the visitor is pricing a roof was invisible until they
 * went looking. This listens to every message the visitor is allowed to read,
 * keeps only the ones in their own conversations, and posts one line per
 * conversation to the bell. It renders nothing.
 */
import { Component, useEffect, useRef, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useAuthSafe } from "@/lib/auth";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { emitNotification } from "@/lib/notifications/bus";
import {
  messageNotification,
  type IncomingMessage,
} from "@/lib/notifications/sources";

/**
 * The conversations this visitor takes part in. The RPC answers that exactly;
 * the fallback asks the tables with the participant filter written out,
 * because the tables alone would also return what an admin may moderate.
 */
async function myConversationIds(userId: string): Promise<Set<string>> {
  const ids = new Set<string>();
  try {
    const { data, error } = await supabase.rpc("get_my_pro_conversations");
    if (!error && Array.isArray(data)) {
      for (const row of data as Array<{ conversation?: { id?: unknown } }>) {
        const id = row?.conversation?.id;
        if (typeof id === "string") ids.add(id);
      }
      return ids;
    }
  } catch {
    /* fall through to the tables */
  }
  try {
    const asCustomer = await supabase
      .from("pro_conversations")
      .select("id")
      .eq("customer_id", userId);
    for (const row of (asCustomer.data ?? []) as Array<{ id: string }>) {
      ids.add(row.id);
    }
    const profiles = await supabase
      .from("pro_profiles")
      .select("id")
      .eq("user_id", userId);
    const profileIds = ((profiles.data ?? []) as Array<{ id: string }>).map(
      (row) => row.id,
    );
    if (profileIds.length > 0) {
      const asPro = await supabase
        .from("pro_conversations")
        .select("id")
        .in("professional_id", profileIds);
      for (const row of (asPro.data ?? []) as Array<{ id: string }>) {
        ids.add(row.id);
      }
    }
  } catch {
    /* no list means no notifications, never someone else's */
  }
  return ids;
}

export function MessageNotifier() {
  const { user } = useAuthSafe();
  const userId = user?.id ?? null;
  const location = useLocation();
  const pathRef = useRef(location.pathname);
  pathRef.current = location.pathname;

  useEffect(() => {
    if (!userId || !isSupabaseConfigured) return;
    let cancelled = false;
    let known = new Set<string>();
    let loaded: Promise<void> = myConversationIds(userId).then((ids) => {
      known = ids;
    });

    const handle = async (message: IncomingMessage) => {
      await loaded;
      const id =
        typeof message.conversation_id === "string"
          ? message.conversation_id
          : "";
      // A conversation started after the page loaded: ask once more.
      if (id && !known.has(id) && message.sender_id !== userId) {
        loaded = myConversationIds(userId).then((ids) => {
          known = ids;
        });
        await loaded;
      }
      if (cancelled) return;
      const input = messageNotification(message, {
        userId,
        myConversationIds: known,
        pathname: pathRef.current,
        hidden:
          typeof document !== "undefined" &&
          document.visibilityState === "hidden",
      });
      if (input) emitNotification(input);
    };

    const channel = supabase
      .channel(`notifications:messages:${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "pro_messages" },
        (payload: { new?: IncomingMessage }) => {
          if (payload?.new) void handle(payload.new);
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [userId]);

  return null;
}

/**
 * The listener is a convenience: if it fails (auth missing, a realtime client
 * that throws), the site goes on without it. Rendering nothing is the right
 * failure, never the app's error screen.
 */
class QuietBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    if (import.meta.env.DEV)
      console.warn("[notifications] message listener off:", error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** What the app mounts: the listener, unable to take the page down with it. */
export default function SafeMessageNotifier() {
  return (
    <QuietBoundary>
      <MessageNotifier />
    </QuietBoundary>
  );
}
