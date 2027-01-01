import { lazy, Suspense, useState } from "react";
import { shouldShowBanner } from "@/lib/cookie-consent";

const CookieBanner = lazy(() =>
  import("@/components/ui/CookieBanner").then((m) => ({
    default: m.CookieBanner,
  })),
);
const FeedbackBanner = lazy(() => import("@/components/FeedbackBanner"));

/**
 * The floating prompts a visitor can meet on arrival, shown one at a time:
 *
 *   1. the welcome screen (first homepage visit only, owned by App),
 *   2. the cookie consent banner, once the welcome screen has gone,
 *   3. the feedback invitation, once no consent prompt is open.
 *
 * All three used to be able to appear together, so a newcomer met a stack of
 * overlays. App renders this after the routes, so in reading order (screen
 * readers, Tab) the page content comes first and the prompts follow it; they
 * are position: fixed, so their place on screen does not change.
 */
export default function FirstVisitPrompts({
  entryOpen,
}: {
  /** The welcome screen is on screen. */
  entryOpen: boolean;
}) {
  // Start from stored consent so a newcomer's feedback invitation never
  // flashes up before the cookie banner has had its first check.
  const [cookieOpen, setCookieOpen] = useState(() => shouldShowBanner());

  if (entryOpen) return null;
  return (
    <>
      <Suspense fallback={null}>
        <CookieBanner onOpenChange={setCookieOpen} />
      </Suspense>
      {cookieOpen ? null : (
        <Suspense fallback={null}>
          <FeedbackBanner />
        </Suspense>
      )}
    </>
  );
}
