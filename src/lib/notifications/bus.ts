/**
 * How anything on the site posts to the notification centre.
 *
 * Most of what a visitor should be told about happens outside React: a save
 * function in `queries.ts` finishes, a realtime event arrives. Those places
 * cannot reach the provider's hook, so they post a browser event instead and
 * the provider, mounted once at the root, records it. With no provider on the
 * page (a test, a prerender) the event simply has no listener: nothing breaks
 * and nothing is recorded.
 */
import { isNotificationCategory, type NotificationInput } from "./centre";

export const NOTIFICATION_EVENT = "frelux:notification";

/** Post one notification. Never throws: telling someone is not worth a crash. */
export function emitNotification(input: NotificationInput): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(
      new CustomEvent<NotificationInput>(NOTIFICATION_EVENT, { detail: input }),
    );
  } catch {
    /* an environment without CustomEvent records nothing */
  }
}

/** What the provider accepts off the event: a shape, not a trusted object. */
export function notificationFromEvent(event: Event): NotificationInput | null {
  const detail = (event as CustomEvent<unknown>).detail;
  if (!detail || typeof detail !== "object") return null;
  const source = detail as Record<string, unknown>;
  if (!isNotificationCategory(source.category)) return null;
  if (typeof source.title !== "string" || !source.title.trim()) return null;
  const text = (value: unknown) =>
    typeof value === "string" ? value : undefined;
  return {
    category: source.category,
    title: source.title,
    id: text(source.id),
    key: text(source.key),
    body: text(source.body),
    href: text(source.href),
    createdAt: text(source.createdAt),
  };
}
