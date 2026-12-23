import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ImageIcon, RotateCcw, Search, Upload } from "lucide-react";
import { MediaPicker } from "@/components/admin/MediaPicker";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useLanguage } from "@/lib/i18n";
import { resetHeaderImageOverridesCache } from "@/lib/header-image-overrides";
import {
  AdminHeader,
  AdminCard,
  AdminButton,
  StateMessage,
} from "@/components/admin/AdminUi";
import {
  PAGE_CATALOG,
  HEADER_IMAGE_LIBRARY,
  resolveHeaderImage,
  type CatalogEntry,
} from "@/config/page-header-images";

// =========================================================
// ADMIN > HEADER IMAGES
// =========================================================
// Owner directive (2026-10-10): the page header backdrops must be
// configurable from the admin. Every user-facing page is listed
// here from the PAGE_CATALOG (config-driven, ~85 routes) in a
// paginated grid - never one overwhelming wall of cards. Admins
// can give any page an image from the library or a custom URL;
// resets fall back to the per-niche registry. Overrides persist
// in the header_image_overrides table (admin-only writes) and go
// live on the site immediately, no deploy needed.
// =========================================================

const PAGE_SIZE = 12;

type OverrideMap = Record<string, string>;

/**
 * The catalog route whose override a page inherits: the longest other
 * overridden route it sits under (/colors for /colors/compare). The live
 * header resolves the same way (`resolveHeaderImage`), so an admin who
 * changes /colors also changes /colors/compare.
 */
export function inheritedOverrideRoute(
  path: string,
  overrides: OverrideMap,
): string | null {
  if (overrides[path]) return null;
  let best: string | null = null;
  for (const [route, image] of Object.entries(overrides)) {
    if (!image || route === path) continue;
    if (path.startsWith(`${route}/`) && (!best || route.length > best.length))
      best = route;
  }
  return best;
}

/**
 * The admin reads the table itself. The site-wide loader swallows errors
 * (a header must never break a page) and caches for the session, so on a
 * failed or stale read it reported "0 custom" and every page as default.
 */
async function readOverrides(): Promise<OverrideMap> {
  if (!isSupabaseConfigured) return {};
  const { data, error } = await supabase
    .from("header_image_overrides")
    .select("route, image_url");
  if (error) throw error;
  const map: OverrideMap = {};
  for (const row of (data ?? []) as { route: string; image_url: string }[]) {
    if (row.route && row.image_url) map[row.route] = row.image_url;
  }
  return map;
}

function rowsCame(data: unknown): boolean {
  return Array.isArray(data) ? data.length > 0 : Boolean(data);
}

export default function AdminHeaderImages() {
  const { t } = useLanguage();
  const [overrides, setOverrides] = useState<OverrideMap>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const noticeTimer = useRef<number | undefined>(undefined);
  const savingRef = useRef(false);
  const [notice, setNotice] = useState("");

  // Grid state: search + pagination (page resets on search change)
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);

  // Card currently open for editing (catalog path), and the page
  // whose media picker is open (catalog path)
  const [editing, setEditing] = useState<string | null>(null);
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const aliveRef = useRef(true);
  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const map = await readOverrides();
      if (aliveRef.current) setOverrides(map);
    } catch {
      if (aliveRef.current)
        setLoadError(
          "Could not load the current header images, so the pages below may not show what visitors see. Nothing has been changed.",
        );
    } finally {
      if (aliveRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    load();
    return () => {
      aliveRef.current = false;
      window.clearTimeout(noticeTimer.current);
    };
  }, [load]);

  // Filtered catalog (title or path match), stable order.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PAGE_CATALOG;
    return PAGE_CATALOG.filter(
      (entry) =>
        entry.title.toLowerCase().includes(q) ||
        entry.path.toLowerCase().includes(q),
    );
  }, [query]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageEntries = filtered.slice(
    safePage * PAGE_SIZE,
    safePage * PAGE_SIZE + PAGE_SIZE,
  );

  // Compact page-number window (current ± 2)
  const pageNumbers = useMemo(() => {
    const out: number[] = [];
    for (
      let i = Math.max(0, safePage - 2);
      i <= Math.min(pageCount - 1, safePage + 2);
      i++
    ) {
      out.push(i);
    }
    return out;
  }, [safePage, pageCount]);

  function flash(message: string) {
    setNotice(message);
    setError("");
    // One timer: an earlier save's timer must not wipe a later message.
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(""), 4000);
  }

  async function saveOverride(route: string, imageUrl: string) {
    if (savingRef.current) return;
    if (overrides[route] === imageUrl) {
      setEditing(null);
      flash(`${route} already uses that image.`);
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      if (!isSupabaseConfigured) throw new Error("not configured");
      const { data, error: upsertError } = await supabase
        .from("header_image_overrides")
        .upsert({ route, image_url: imageUrl }, { onConflict: "route" })
        .select("route");
      if (upsertError) throw upsertError;
      if (!rowsCame(data)) {
        setError(
          `${route} was not saved. Your account may not be allowed to change header images.`,
        );
        return;
      }
      setOverrides((prev) => ({ ...prev, [route]: imageUrl }));
      resetHeaderImageOverridesCache();
      flash(`Saved: ${route} now uses a custom header image.`);
      setEditing(null);
      setPickerFor(null);
    } catch {
      setError("Could not save. Check your connection and try again.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function resetOverride(route: string) {
    if (
      !window.confirm(
        `Remove the custom header image for ${route} and go back to the default?`,
      )
    ) {
      return;
    }
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      if (!isSupabaseConfigured) throw new Error("not configured");
      const { data, error: deleteError } = await supabase
        .from("header_image_overrides")
        .delete()
        .eq("route", route)
        .select("route");
      if (deleteError) throw deleteError;
      if (!rowsCame(data)) {
        setError(
          `${route} was not reset. Your account may not be allowed to change header images.`,
        );
        return;
      }
      setOverrides((prev) => {
        const next = { ...prev };
        delete next[route];
        return next;
      });
      resetHeaderImageOverridesCache();
      flash(`Reset: ${route} is back to its niche default.`);
      setEditing(null);
      setPickerFor(null);
    } catch {
      setError("Could not reset. Check your connection and try again.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <div>
      <AdminHeader
        title={t("Header Images")}
        subtitle="Choose the background photo shown behind each page's header. Unlisted pages fall back to the niche default; changes go live instantly."
      />

      {loadError && (
        <div role="alert" className="mb-4">
          <StateMessage
            type="error"
            title={t("Couldn't load header images")}
            message={loadError}
            action={
              <AdminButton onClick={() => load()}>{t("Try again")}</AdminButton>
            }
          />
        </div>
      )}
      {error && (
        <div role="alert" className="mb-4">
        <StateMessage
          type="error"
          title={t("Couldn't save")}
          message={error}
          action={
            <AdminButton variant="link" onClick={() => setError("")}>
              {t("Dismiss")}
            </AdminButton>
          }
        />
        </div>
      )}
      {notice && (
        <div role="status" className="mb-4 rounded-lg border border-accent-green/30 bg-accent-green/10 p-3 text-sm text-accent-green">
          {notice}
        </div>
      )}

      <AdminCard>
        {/* Toolbar: search + count */}
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
              placeholder={t("Search pages (e.g. paint, learn, /colors)…")}
              aria-label={t("Search pages")}
              className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {filtered.length} page{filtered.length === 1 ? "" : "s"} ·{" "}
            {loadError ? "custom count unknown" : `${Object.keys(overrides).length} custom`}
          </p>
        </div>

        {loading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Loading pages…
          </p>
        ) : loadError ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Pages are hidden until the current images load, so a change
            cannot overwrite an image you cannot see.
          </p>
        ) : filtered.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No pages match "{query}".
          </p>
        ) : (
          <>
            {/* Paginated grid — never all ~85 cards at once */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {pageEntries.map((entry) => (
                <HeaderImageCard
                  key={entry.path}
                  entry={entry}
                  effectiveImage={resolveHeaderImage(entry.path, overrides)}
                  overridden={Boolean(overrides[entry.path])}
                  inheritsFrom={inheritedOverrideRoute(entry.path, overrides)}
                  editing={editing === entry.path}
                  saving={saving}
                  onEdit={() =>
                    setEditing(editing === entry.path ? null : entry.path)
                  }
                  onSelect={(imageUrl) => saveOverride(entry.path, imageUrl)}
                  onUpload={() => setPickerFor(entry.path)}
                  onReset={() => resetOverride(entry.path)}
                />
              ))}
            </div>

            {/* Pagination */}
            <nav
              aria-label={t("Pages")}
              className="mt-6 flex flex-col items-center justify-between gap-3 sm:flex-row"
            >
              <p className="text-xs text-muted-foreground">
                Showing {safePage * PAGE_SIZE + 1}–
                {Math.min(filtered.length, (safePage + 1) * PAGE_SIZE)} of{" "}
                {filtered.length}
              </p>
              <div className="flex items-center gap-1.5">
                <AdminButton
                  variant="secondary"
                  onClick={() => setPage(safePage - 1)}
                  disabled={safePage === 0}
                >
                  {t("Previous")}
                </AdminButton>
                {pageNumbers[0] > 0 && (
                  <span className="px-1 text-xs text-muted-foreground">…</span>
                )}
                {pageNumbers.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPage(n)}
                    aria-current={n === safePage ? "page" : undefined}
                    className={`h-8 w-8 rounded-lg text-xs font-semibold transition-colors ${
                      n === safePage
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    {n + 1}
                  </button>
                ))}
                {pageNumbers[pageNumbers.length - 1] < pageCount - 1 && (
                  <span className="px-1 text-xs text-muted-foreground">…</span>
                )}
                <AdminButton
                  variant="secondary"
                  onClick={() => setPage(safePage + 1)}
                  disabled={safePage >= pageCount - 1}
                >
                  {t("Next")}
                </AdminButton>
              </div>
            </nav>
          </>
        )}
      </AdminCard>

      {/* Device upload via the media library (file upload, not URLs) */}
      {pickerFor && (
        <MediaPicker
          open={Boolean(pickerFor)}
          defaultFolder="headers"
          onClose={() => setPickerFor(null)}
          onSelect={(url) => {
            const route = pickerFor;
            setPickerFor(null);
            if (route) saveOverride(route, url);
          }}
        />
      )}
    </div>
  );
}

function HeaderImageCard({
  entry,
  effectiveImage,
  overridden,
  inheritsFrom,
  editing,
  saving,
  onEdit,
  onSelect,
  onUpload,
  onReset,
}: {
  entry: CatalogEntry;
  effectiveImage: string;
  overridden: boolean;
  inheritsFrom: string | null;
  editing: boolean;
  saving: boolean;
  onEdit: () => void;
  onSelect: (imageUrl: string) => void;
  onUpload: () => void;
  onReset: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div
      className="flex flex-col overflow-hidden rounded-xl border border-border bg-background"
      role="group"
      aria-label={entry.title}
    >
      {/* Thumbnail with the same fade feel as the live header */}
      <div className="relative h-28 w-full overflow-hidden bg-muted">
        <img
          src={effectiveImage}
          alt="Header image preview"
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-background/10" />
        <span className="absolute left-2 top-2 rounded-full bg-background/80 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground backdrop-blur-sm">
          {entry.group}
        </span>
        {overridden && (
          <span className="absolute right-2 top-2 rounded-full bg-primary/90 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-primary-foreground">
            {t("Custom")}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <div>
          <p className="truncate text-sm font-semibold text-foreground">
            {entry.title}
          </p>
          <p className="truncate text-xs text-muted-foreground">{entry.path}</p>
          {inheritsFrom && (
            <p className="mt-1 text-xs text-muted-foreground">
              Uses the custom image set for {inheritsFrom}. Change it here to
              give this page its own.
            </p>
          )}
        </div>

        <div className="mt-auto flex items-center gap-2">
          <AdminButton
            onClick={onEdit}
            disabled={saving}
            aria-expanded={editing}
            aria-label={`Change ${entry.title}`}
          >
            <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
            {t("Change")}
          </AdminButton>
          {overridden && (
            <AdminButton
              variant="danger"
              onClick={onReset}
              disabled={saving}
              aria-label={`Reset ${entry.title}`}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {t("Reset")}
            </AdminButton>
          )}
        </div>

        {editing && (
          <div className="mt-1 rounded-lg border border-border bg-muted/40 p-2">
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              Pick an image:
            </p>
            <div className="grid max-h-44 grid-cols-2 sm:grid-cols-3 gap-1.5 overflow-y-auto">
              {HEADER_IMAGE_LIBRARY.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onSelect(option.src)}
                  disabled={saving}
                  title={option.label}
                  aria-pressed={effectiveImage === option.src}
                  className={`group relative overflow-hidden rounded-md border transition-transform hover:scale-[1.03] ${
                    effectiveImage === option.src
                      ? "border-primary ring-1 ring-primary/40"
                      : "border-border"
                  }`}
                >
                  <img
                    src={option.src}
                    alt={option.label}
                    loading="lazy"
                    className="h-10 w-full object-cover" decoding="async" />
                </button>
              ))}
            </div>
            <div className="mt-2">
              <AdminButton
                variant="secondary"
                onClick={onUpload}
                disabled={saving}
                className="w-full"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                {t("Upload your own image")}
              </AdminButton>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
