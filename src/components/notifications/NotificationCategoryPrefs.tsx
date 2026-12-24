/**
 * Which kinds of notification the header bell lists and counts.
 *
 * Lives on the Notifications settings page, not in the bell panel: the panel
 * is for reading what arrived, and settings is where the visitor decides what
 * should arrive. Switching a kind off hides it and leaves it out of the unread
 * badge; the history is kept, so switching it back on brings it straight back.
 */
import { useLanguage } from "@/lib/i18n";
import {
  NOTIFICATION_CATEGORIES,
  type NotificationCategory,
} from "@/lib/notifications/centre";
import { useNotifications } from "@/lib/notifications/centre-context";

const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  estimate: "Estimates",
  message: "Messages",
  marketplace: "Marketplace",
  account: "Account",
  system: "System",
};

export function NotificationCategoryPrefs({
  className,
}: {
  className?: string;
}) {
  const { t } = useLanguage();
  const { prefs, setCategory } = useNotifications();
  return (
    <fieldset
      className={
        className ??
        "rounded-xl border border-border bg-card p-5 dark:border-white/5 dark:bg-card"
      }
    >
      <legend className="sr-only">{t("Show notifications about")}</legend>
      <h3
        aria-hidden="true"
        className="text-sm font-semibold text-foreground dark:text-primary-foreground"
      >
        {t("Show notifications about")}
      </h3>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {t(
          "Choose what the bell in the header lists and counts on this device.",
        )}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {NOTIFICATION_CATEGORIES.map((category) => (
          <label
            key={category}
            className="flex items-center gap-2 text-sm text-foreground"
          >
            <input
              type="checkbox"
              checked={prefs.categories[category] !== false}
              onChange={(event) => setCategory(category, event.target.checked)}
              className="h-4 w-4"
            />
            {t(CATEGORY_LABELS[category])}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
