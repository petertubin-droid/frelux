/**
 * What each part of the site says to the notification centre.
 *
 * Kept as plain functions so the wording, the link and the rules about when to
 * stay quiet are tested once, and the callers only decide that something
 * happened. Titles are English source strings: the panel passes them through
 * the site's translator, so they read in the visitor's language. Bodies carry
 * the visitor's own words (a project name, a message) and are never translated.
 */
import type { NotificationInput } from "./centre";

const BODY_LIMIT = 140;

function clip(text: unknown): string | undefined {
  if (typeof text !== "string") return undefined;
  const flat = text.replace(/\s+/g, " ").trim();
  if (!flat) return undefined;
  return flat.length > BODY_LIMIT ? `${flat.slice(0, BODY_LIMIT - 1)}…` : flat;
}

/** A project or estimate was saved, to the account or to this device. */
export function projectSavedNotification(input: {
  name: string;
  where: "account" | "device";
  id?: string | null;
}): NotificationInput {
  const name = clip(input.name);
  return {
    category: "estimate",
    // A second save of the same thing before it is read updates one line.
    key: `project-saved:${input.id || name || "untitled"}`,
    title:
      input.where === "account"
        ? "Saved to your projects"
        : "Saved on this device",
    body: name,
    href: "/my-projects",
  };
}

/** An estimate was kept in the advanced calculator's saved list. */
export function estimateSavedNotification(input: {
  title: string;
  id?: string | null;
}): NotificationInput {
  const title = clip(input.title);
  return {
    category: "estimate",
    key: `estimate-saved:${input.id || title || "untitled"}`,
    title: "Estimate saved",
    body: title,
  };
}

export interface IncomingMessage {
  conversation_id?: unknown;
  sender_id?: unknown;
  body?: unknown;
}

/**
 * A Pro Connect message arrived. Null when the visitor should not be told:
 *
 *   - they sent it;
 *   - the conversation is not theirs. An admin can read every conversation for
 *     moderation, and a moderator's bell is not the place for other people's
 *     messages;
 *   - they are looking at that conversation right now, so the reply is already
 *     on their screen.
 *
 * One line per conversation: a second message before the first is read
 * replaces it rather than stacking.
 */
export function messageNotification(
  message: IncomingMessage,
  context: {
    userId: string;
    myConversationIds: ReadonlySet<string>;
    pathname: string;
    hidden: boolean;
  },
): NotificationInput | null {
  const conversationId =
    typeof message.conversation_id === "string"
      ? message.conversation_id.trim()
      : "";
  if (!conversationId || !/^[A-Za-z0-9-]+$/.test(conversationId)) return null;
  if (message.sender_id === context.userId) return null;
  if (!context.myConversationIds.has(conversationId)) return null;
  const threadPath = `/messages/${conversationId}`;
  const viewing =
    context.pathname.replace(/\/+$/, "") === threadPath && !context.hidden;
  if (viewing) return null;
  return {
    category: "message",
    key: `message:${conversationId}`,
    title: "New message",
    body: clip(message.body),
    href: threadPath,
  };
}
