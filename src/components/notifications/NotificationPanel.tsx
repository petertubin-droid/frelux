/**
 * The panel behind the bell.
 *
 * It is the list a visitor opens to answer "what did I miss", so it is built
 * around three honest states rather than one list: something is waiting, there
 * is nothing yet, and there is nothing because everything has been read. A
 * fourth state matters just as much: a category the visitor switched off is not
 * in the list and is not counted, and the switch that turns it back on is here
 * rather than buried in settings.
 *
 * Accessibility is part of the behaviour, not a coat of paint: the panel is a
 * dialog with a name, Escape closes it, focus moves to the close button when it
 * opens and returns to the bell when it closes, each row is a list item with its
 * own dismiss control, and the unread count is announced politely.
 */
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  BellOff,
  Calculator,
  CheckCheck,
  Info,
  MessagesSquare,
  Settings2,
  ShoppingBag,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import {
  NOTIFICATION_CATEGORIES,
  type NotificationCategory,
} from "@/lib/notifications/centre";
import { useNotifications } from "@/lib/notifications/centre-context";
import { absoluteTime, relativeTime } from "@/lib/notifications/format";
import { classNames } from "@/lib/utils";

const ICONS: Record<NotificationCategory, typeof BellOff> = {
  estimate: Calculator,
  message: MessagesSquare,
  marketplace: ShoppingBag,
  account: UserRound,
  system: Info,
};

export function NotificationPanel({
  onClose,
  id = "notification-panel",
}: {
  onClose: () => void;
  id?: string;
}) {
  const { t, language } = useLanguage();
  const {
    items,
    unread,
    prefs,
    markRead,
    markAllRead,
    dismiss,
    clearAll,
    setCategory,
    now,
  } = useNotifications();
  const closeRef = useRef<HTMLButtonElement | null>(null);
  // "Unread" is the list most people want after a while away; "All" is the
  // history. The choice lasts while the panel is open.
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const shown =
    filter === "unread" ? items.filter((item) => !item.readAt) : items;

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      id={id}
      role="dialog"
      aria-label={t("Notifications")}
      className="absolute end-0 top-12 z-50 w-[min(92vw,22rem)] overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold">{t("Notifications")}</h2>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={t("Close notifications")}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <div
        role="group"
        aria-label={t("Show")}
        className="flex items-center gap-1 border-b border-border px-4 py-2 text-xs"
      >
        {(["all", "unread"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className={classNames(
              "rounded-full px-3 py-1 font-medium transition",
              filter === value
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {value === "all" ? t("All") : t("Unread")}
            {value === "unread" && unread > 0 ? ` (${unread})` : ""}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2 text-xs">
        <button
          type="button"
          onClick={markAllRead}
          disabled={unread === 0}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
        >
          <CheckCheck className="h-3.5 w-3.5" aria-hidden />
          {t("Mark all as read")}
        </button>
        <button
          type="button"
          onClick={clearAll}
          disabled={items.length === 0}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden />
          {t("Clear all")}
        </button>
      </div>

      {items.length > 0 && shown.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <CheckCheck
            className="mx-auto h-6 w-6 text-muted-foreground"
            aria-hidden
          />
          <p className="mt-2 text-sm font-medium">{t("Nothing unread")}</p>
        </div>
      ) : items.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <BellOff
            className="mx-auto h-6 w-6 text-muted-foreground"
            aria-hidden
          />
          <p className="mt-2 text-sm font-medium">
            {t("No notifications yet")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t(
              "You are all caught up. New estimates, replies and account news land here.",
            )}
          </p>
        </div>
      ) : (
        <ul className="max-h-[22rem] divide-y divide-border overflow-y-auto">
          {shown.map((item) => {
            const Icon = ICONS[item.category] ?? Info;
            const unreadItem = !item.readAt;
            return (
              <li
                key={item.id}
                className={classNames(
                  "flex items-start gap-2 px-4 py-3",
                  unreadItem ? "bg-primary/5" : "",
                )}
              >
                <Icon
                  className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <p
                    className={classNames(
                      "truncate text-sm",
                      unreadItem ? "font-semibold" : "font-medium",
                    )}
                  >
                    {item.href ? (
                      <Link
                        to={item.href}
                        onClick={() => {
                          // Following the link is reading it, and it leaves
                          // the panel: close it and hand focus back to the bell.
                          markRead(item.id);
                          onClose();
                        }}
                        className="hover:underline"
                      >
                        {t(item.title)}
                      </Link>
                    ) : (
                      t(item.title)
                    )}
                  </p>
                  {item.body ? (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {item.body}
                    </p>
                  ) : null}
                  <p
                    className="mt-1 text-[11px] text-muted-foreground"
                    title={absoluteTime(item.createdAt, language)}
                  >
                    {unreadItem ? `${t("Unread")} · ` : ""}
                    {relativeTime(item.createdAt, language, now())}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {unreadItem ? (
                    <button
                      type="button"
                      onClick={() => markRead(item.id)}
                      aria-label={`${t("Mark as read")}: ${t(item.title)}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
                    >
                      <CheckCheck className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => dismiss(item.id)}
                    aria-label={`${t("Dismiss notification")}: ${t(item.title)}`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <fieldset className="border-t border-border px-4 py-3">
        <legend className="text-xs font-semibold text-muted-foreground">
          {t("Show notifications about")}
        </legend>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {NOTIFICATION_CATEGORIES.map((category) => (
            <label
              key={category}
              className="flex items-center gap-2 text-xs text-foreground"
            >
              <input
                type="checkbox"
                checked={prefs.categories[category] !== false}
                onChange={(event) =>
                  setCategory(category, event.target.checked)
                }
                className="h-3.5 w-3.5"
              />
              {t(CATEGORY_LABELS[category])}
            </label>
          ))}
        </div>
        <Link
          to="/settings/preferences#notifications"
          onClick={onClose}
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
        >
          <Settings2 className="h-3.5 w-3.5" aria-hidden />
          {t("Notification settings")}
        </Link>
      </fieldset>
    </div>
  );
}

const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  estimate: "Estimates",
  message: "Messages",
  marketplace: "Marketplace",
  account: "Account",
  system: "System",
};
