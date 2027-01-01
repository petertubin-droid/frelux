/**
 * The one "Skip to main content" link on every page (audit item 21).
 *
 * It is the first thing in the page, before any banner or navigation, and
 * there is only one of it: the public layout used to add a second. Pages
 * outside the public layout (sign-in, admin, errors) have no #main-content,
 * so the link falls back to the page's <main> or its first heading, and it
 * always lands somewhere.
 */
import type { MouseEvent } from "react";
import { useLanguage } from "@/lib/i18n";

export function findSkipTarget(doc: Document = document): HTMLElement | null {
  return (
    doc.getElementById("main-content") ??
    doc.querySelector<HTMLElement>("main, [role='main']") ??
    doc.querySelector<HTMLElement>("h1")
  );
}

export default function SkipToContent() {
  const { t } = useLanguage();
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    const target = findSkipTarget();
    if (!target) return;
    event.preventDefault();
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
    target.scrollIntoView?.({ block: "start" });
  };
  return (
    <a
      href="#main-content"
      onClick={onClick}
      data-skip-link="true"
      className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[9999] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground focus:text-sm"
    >
      {t("Skip to main content")}
    </a>
  );
}
