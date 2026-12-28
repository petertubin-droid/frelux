import { useEffect, useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import {
  countWords,
  noticeKindConfig,
  type NoticeKind,
} from "@/config/site-notices";
import { NOTICE_ICONS } from "@/components/layout/notice-icons";

/**
 * The site-wide notice strip.
 *
 * One surface, several voices: red for maintenance, green for an update, blue for
 * a material price refresh, plain for information, festive for a holiday and
 * green-and-red for Christmas. The tone comes from the kind the administrator
 * published, never from guesswork about the copy.
 *
 * Deliberate choices:
 * - It occupies real height (sticky, not fixed), so it never covers content and
 *   never causes a layout shift when it appears.
 * - It renders nothing without a message, so a blank setting is silent.
 * - Assistive tech reads the sentence once, in full, through a live region; the
 *   duplicated marquee copy is aria-hidden because it exists only to loop.
 * - Reduced-motion visitors get the same sentence statically, and the Christmas
 *   snow is not drawn at all.
 * - A notice can carry up to 5000 words. The strip scrolls its opening line so it
 *   stays readable, and anything longer opens in a panel on request instead of
 *   forcing a five minute crawl across the screen.
 */
export default function NoticeBanner({
  message,
  kind = "maintenance",
  title = null,
  inline = false,
  automatic = false,
}: {
  message: string;
  kind?: NoticeKind;
  title?: string | null;
  /** Inside the admin preview the strip must sit still in the card, not pin. */
  inline?: boolean;
  /** True when a price scan wrote this line rather than an administrator. */
  automatic?: boolean;
}) {
  const { t } = useLanguage();
  const text = message.replace(/\s+/g, " ").trim();
  const config = noticeKindConfig(kind);
  const Icon = NOTICE_ICONS[config.id];
  const [reducedMotion, setReducedMotion] = useState(false);
  const [open, setOpen] = useState(false);
  const panelId = useId();

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(query.matches);
    const onChange = (event: MediaQueryListEvent) =>
      setReducedMotion(event.matches);
    query.addEventListener?.("change", onChange);
    return () => query.removeEventListener?.("change", onChange);
  }, []);

  if (!text) return null;

  // The strip carries the opening of a long notice; the panel carries all of it.
  // 240 characters is what a scrolling line can present before a reader gives up.
  const long = countWords(text) > 45 || text.length > 240;
  const stripText = long ? `${text.slice(0, 220).trimEnd()}…` : text;

  // Reading speed stays constant as the sentence grows, so a long announcement
  // is not a blur and a short one is not a crawl.
  const duration = Math.min(60, Math.max(14, stripText.length * 0.14));
  const heading = (title ?? "").trim();

  return (
    <div
      data-testid="maintenance-ticker"
      // Keeps a seasonal or maintenance notice out of search snippets; the
      // strip is the first text on the page, so Google would quote it.
      data-nosnippet=""
      data-notice-kind={config.id}
      data-notice-automatic={automatic ? "true" : undefined}
      className={`maintenance-ticker notice-banner relative w-full overflow-hidden border-y ${config.strip} ${
        inline
          ? ""
          : "sticky top-14 z-30 shadow-[0_12px_28px_-22px_rgba(15,23,42,0.9)] lg:top-16"
      }`}
    >
      {config.id === "christmas" && !reducedMotion ? (
        <span aria-hidden="true" className="notice-snow" />
      ) : null}

      <div className="flex h-8 w-full items-stretch">
        <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {t(config.tabLabel)}: {heading ? `${heading}. ` : ""}
          {text}
        </span>

        <span
          aria-hidden="true"
          className={`flex shrink-0 items-center gap-1.5 border-r px-2.5 text-xs font-bold uppercase tracking-[0.12em] sm:px-3 ${config.tab}`}
        >
          <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
          <span className="hidden sm:inline">{t(config.tabLabel)}</span>
          {config.emoji ? <span className="text-sm leading-none">{config.emoji}</span> : null}
        </span>

        <div aria-hidden="true" className="relative flex-1 overflow-hidden">
          {reducedMotion ? (
            <p className="h-8 truncate px-3 text-xs font-semibold leading-8">
              {heading ? `${heading}: ` : ""}
              {stripText}
            </p>
          ) : (
            <div
              className="maintenance-ticker-track flex h-8 w-max items-center will-change-transform"
              style={{ animationDuration: `${duration}s` }}
            >
              {/* Two identical copies: the track translates exactly one copy's
                  width, so the loop has no gap and no jump. */}
              <span className="whitespace-nowrap pr-24 text-xs font-semibold">
                {heading ? `${heading}: ` : ""}
                {stripText}
              </span>
              <span className="whitespace-nowrap pr-24 text-xs font-semibold">
                {heading ? `${heading}: ` : ""}
                {stripText}
              </span>
            </div>
          )}
        </div>

        {long ? (
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls={panelId}
            className="flex shrink-0 items-center gap-1 border-l border-white/20 bg-black/20 px-2.5 text-xs font-semibold hover:bg-black/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            {open ? t("Close") : t("Read the full notice")}
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`}
            />
          </button>
        ) : null}
      </div>

      {long && open ? (
        <div
          id={panelId}
          className="max-h-72 overflow-y-auto border-t border-white/20 bg-black/15 px-4 py-3 text-sm leading-6"
        >
          {heading ? <p className="font-semibold">{heading}</p> : null}
          {text.split(/\n{2,}/).map((paragraph, index) => (
            <p key={index} className={index === 0 && !heading ? "" : "mt-2"}>
              {paragraph}
            </p>
          ))}
        </div>
      ) : null}
    </div>
  );
}
