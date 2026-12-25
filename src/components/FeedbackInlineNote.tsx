import { Link } from "react-router-dom";
import { useLanguage } from "@/lib/i18n";

/**
 * The feedback invitation as a single line that sits in the page, for pages
 * where the floating card (FeedbackBanner) would lie on top of working
 * controls. Plan Studio uses it: the floating card covered the bottom of the
 * tool rail on a laptop and the board on a phone.
 */
export default function FeedbackInlineNote() {
  const { t } = useLanguage();
  return (
    <aside
      aria-label={t("Give feedback on FRELUX")}
      data-feedback-inline
      className="my-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-xl border border-border bg-card px-4 py-2 text-xs text-muted-foreground"
    >
      <span>{t("Help us improve FRELUX")}</span>
      <Link
        to="/feedback"
        className="inline-flex min-h-8 items-center px-1 font-medium text-brand-purple underline-offset-4 hover:underline dark:text-brand-purple-lighter"
      >
        {t("Give feedback")}
      </Link>
    </aside>
  );
}
