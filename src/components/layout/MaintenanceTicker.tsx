import NoticeBanner from "@/components/layout/NoticeBanner";
import type { NoticeKind } from "@/config/site-notices";

/**
 * The maintenance ticker, kept as the name the site already calls.
 *
 * The strip grew voices (update, price, information, holiday, Christmas), so the
 * rendering lives in NoticeBanner. This wrapper keeps every existing caller and
 * test working with the maintenance voice as the default.
 */
export default function MaintenanceTicker({
  message,
  inline = false,
  kind = "maintenance",
  title = null,
}: {
  message: string;
  /** Inside the admin preview the strip must sit still in the card, not pin. */
  inline?: boolean;
  kind?: NoticeKind;
  title?: string | null;
}) {
  return (
    <NoticeBanner message={message} kind={kind} title={title} inline={inline} />
  );
}
