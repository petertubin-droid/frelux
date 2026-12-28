// =========================================================
// RELEASE NOTICE BANNER
//
// Reads release_notices at runtime, so publishing a notice needs no deploy and
// no build. It shows itself for 24 hours from publication, can be dismissed by
// the reader, and disappears on its own when it expires even if the page was
// left open.
//
// Why a banner and not a changelog page: the changes worth announcing are the
// ones that alter something a user already saved, and those need to reach
// people who are not looking for them.
// =========================================================
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Megaphone, X } from "lucide-react";
import { useAuthSafe } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";
import { safeHref } from "@/lib/notifications/centre";
import {
  fetchNoticePreferences,
  fetchPublishedNotices,
} from "@/lib/site-notifications/client";
import {
  SITE_NOTICES_CHANGED_EVENT,
  showsInBanner,
  type PublishedNotice,
} from "@/lib/site-notifications/delivery";
import {
  DISMISS_KEY_PREFIX,
  visibleNotices,
  type ReleaseNotice,
} from "@/lib/notices/release-notice";

function isDismissed(id: string): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY_PREFIX + id) !== null;
  } catch {
    return false;
  }
}

type BannerNotice = ReleaseNotice & Pick<PublishedNotice, "href">;

export function ReleaseNoticeBanner() {
  const [notice, setNotice] = useState<BannerNotice | null>(null);
  const auth = useAuthSafe();
  const userId = auth?.user?.id ?? null;
  const authLoading = auth?.loading ?? false;

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    // Row security already limits the rows to this visitor's audience; the
    // admin's banner switch and the visitor's own price/feature settings
    // are applied here.
    const [rows, prefs] = await Promise.all([
      fetchPublishedNotices(10),
      fetchNoticePreferences(userId),
    ]);
    const now = new Date();
    const eligible = rows.filter((row) => showsInBanner(row, prefs));
    const [first] = visibleNotices(
      eligible.map((row) => ({
        ...row,
        body: row.body ?? "",
        category: row.category ?? null,
        expires_at: row.expires_at ?? "",
      })),
      now,
      isDismissed,
    );
    setNotice((first as BannerNotice | undefined) ?? null);
  }, [userId]);

  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    void (async () => {
      if (!cancelled) await load();
    })();
    // An admin publishing or ending a notice in this browser sees it at once.
    const onChanged = () => void load();
    window.addEventListener(SITE_NOTICES_CHANGED_EVENT, onChanged);
    // A notice can expire while a tab sits open, so re-check when the reader
    // comes back to it rather than leaving a finished notice on screen.
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(SITE_NOTICES_CHANGED_EVENT, onChanged);
    };
  }, [load, authLoading]);

  const dismiss = () => {
    if (!notice) return;
    try {
      window.localStorage.setItem(DISMISS_KEY_PREFIX + notice.id, "1");
    } catch {
      // Storage can be unavailable; the notice still hides for this session.
    }
    setNotice(null);
  };

  if (!notice) return null;
  const href = safeHref(notice.href ?? undefined);

  return (
    <div
      // A release note is not what the page is about; keep it out of snippets.
      data-nosnippet=""
      role="status"
      aria-live="polite"
      className="relative z-40 border-b border-border/60 bg-gradient-to-r from-brand-purple/10 via-brand-purple/5 to-transparent backdrop-blur-sm"
    >
      <div className="mx-auto flex max-w-7xl items-start gap-3 px-4 py-2.5 sm:items-center">
        <Megaphone
          className="mt-0.5 h-4 w-4 shrink-0 text-brand-purple sm:mt-0"
          aria-hidden="true"
        />
        <p className="min-w-0 flex-1 text-sm leading-snug text-foreground">
          <span className="font-semibold">{notice.title}</span>
          <span className="text-muted-foreground"> {notice.body}</span>
          {href && (
            <>
              {" "}
              <Link
                to={href}
                className="font-medium text-brand-purple underline-offset-2 hover:underline"
              >
                Find out more
              </Link>
            </>
          )}
        </p>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss this notice"
          className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default ReleaseNoticeBanner;
