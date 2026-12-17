/**
 * The bell in the header.
 *
 * Its whole job is to answer "is anything waiting for me" in one glance and one
 * key press, so it carries the count in its accessible name rather than only in
 * a coloured dot: a badge that a screen reader cannot see is not a count. The
 * number is capped at 9+ so a long-neglected list cannot stretch the header.
 *
 * The panel closes on Escape (its own handler), on a click outside, and on the
 * bell itself, and focus goes back to the bell when it closes so keyboard users
 * are not dropped at the top of the page.
 */
import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { useNotifications } from "@/lib/notifications/centre-context";
import { NotificationPanel } from "./NotificationPanel";
import { classNames } from "@/lib/utils";

export function NotificationBell({ className }: { className?: string }) {
  const { t } = useLanguage();
  const { unread } = useNotifications();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      const container = containerRef.current;
      if (!container) return;
      if (event.target instanceof Node && container.contains(event.target)) {
        return;
      }
      setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, [open]);

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  const label = unread
    ? `${t("Notifications")} (${unread} ${t("Unread")})`
    : t("Notifications");

  return (
    <div ref={containerRef} className={classNames("relative", className)}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-label={label}
        aria-expanded={open}
        aria-controls="notification-panel"
        aria-haspopup="dialog"
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground ring-1 ring-transparent transition-all hover:bg-muted hover:text-card-foreground hover:ring-border/60 active:scale-95 dark:hover:bg-white/5 dark:hover:ring-white/15"
      >
        <Bell className="h-[18px] w-[18px]" aria-hidden />
        {unread > 0 ? (
          <span
            aria-hidden
            className="absolute -right-0.5 -top-0.5 inline-flex min-w-[1.1rem] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-4 text-destructive-foreground"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>
      {open ? <NotificationPanel onClose={close} /> : null}
      <span aria-live="polite" className="sr-only">
        {unread ? `${unread} ${t("Unread")}` : ""}
      </span>
    </div>
  );
}

export default NotificationBell;
