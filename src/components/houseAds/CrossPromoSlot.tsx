/**
 * Cross-site house promos: Heartsyncx (FRELUX's sister site) and external
 * partner promos, configured in Admin > Network Hub > House Promos.
 *
 * Formats: 'display' (single logo unit, default), 'card' (three tiles),
 * 'banner' (featured line + link row), 'native' (thumbnail + text),
 * 'interstitial' (one overlay per browser session).
 *
 * These are FRELUX's own promotions, not network ads, and say so:
 *  - every unit is labelled "Sponsored" and has a "Why this ad?" button
 *    that tells the visitor who is behind it (no copied AdChoices mark,
 *    no network styling, so nobody mistakes it for Google inventory);
 *  - destinations are real links (open in a new tab, rel="sponsored
 *    noopener noreferrer"), so they work with middle-click, keyboard and
 *    screen readers, and pass no ranking credit;
 *  - admin-typed addresses must be http(s); anything else is dropped;
 *  - paid subscribers, and viewers whose paid status is still loading,
 *    see none (the same rule as the ad networks, `adsAllowedForViewer`).
 * Clicks are tracked as cross_promo_click.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  Heart,
  Tag,
  Lock,
  TrendingUp,
  Crown,
  ExternalLink,
  X,
} from "lucide-react";
import { track } from "@/lib/analytics";
import { useAuthSafe } from "@/lib/auth";
import { adsAllowedForViewer } from "@/lib/ad-entitlement";
import { useLanguage } from "@/lib/i18n";
import {
  useHousePromoSettings,
  normalizeBaseUrl,
  safeHttpUrl,
  type HousePromoSettings,
} from "@/lib/house-promo";

const INTERSTITIAL_FLAG = "frelux_cross_promo_interstitial_shown";

/** Heartsyncx's real site identity, used by the single-image Display
 *  format: its own logo (not a per-feature icon) and the actual
 *  description from Heartsyncx's own index.html <meta name="description"> -
 *  one honest, site-level ad instead of a rotating grid of feature links. */
const HEARTSYNCX_SITE = {
  name: "Heartsyncx",
  logoPath: "/logo.png",
  description:
    "Evidence-based relationship advice: attachment styles, communication skills, mindful dating, self-love, and breakup recovery guides for connected hearts.",
};

interface Dest {
  label: string;
  path: string;
  blurb: string;
}

const DESTINATIONS: Dest[] = [
  {
    label: "Relationship articles",
    path: "/articles",
    blurb: "Honest, practical reads on love and communication",
  },
  {
    label: "AI Copilot",
    path: "/ai-copilot",
    blurb: "Personalized relationship insight, on demand",
  },
  {
    label: "LoveVault",
    path: "/lovevault",
    blurb: "A private journal for memories, letters and boundary scripts",
  },
  {
    label: "Trending",
    path: "/trending",
    blurb: "The pieces everyone is reading right now",
  },
  {
    label: "Premium",
    path: "/subscription",
    blurb: "Unlock premium articles and exclusive features",
  },
];

/* Per-destination creative assets for thumbnails. */
const DEST_CREATIVES: { icon: React.ElementType; gradient: string }[] = [
  { icon: Heart, gradient: "from-rose-500 to-pink-600" },
  { icon: Tag, gradient: "from-pink-500 to-fuchsia-600" },
  { icon: Lock, gradient: "from-fuchsia-500 to-purple-600" },
  { icon: TrendingUp, gradient: "from-red-500 to-rose-600" },
  { icon: Crown, gradient: "from-amber-500 to-rose-500" },
];

/** One entry in the promo rotation: a Heartsyncx destination (against
 *  FRELUX-configured base URL) or an external partner promo. */
export interface PromoItem {
  label: string;
  /** Sister items: site path. External items: full URL (also the key). */
  path: string;
  /** Full click URL. */
  url: string;
  domain: string;
  blurb: string;
  site: "sister" | "external";
  owner: string;
  creative: { icon: React.ElementType; gradient: string };
  /** Absolute logo/creative image URL for the single-image Display
   *  format. Falls back to the icon+gradient tile when absent. */
  logo?: string;
}

/** Creative used for external partner promos (no per-destination art). */
const EXTERNAL_CREATIVE = {
  icon: ExternalLink,
  gradient: "from-slate-500 to-slate-700",
};

/** Build the full rotation from settings. Sister destinations come
 *  first, enabled external partners after them. Exported for tests
 *  and FRELUX editor preview. */
export function buildPromoItems(settings: HousePromoSettings): PromoItem[] {
  const base = normalizeBaseUrl(settings.baseUrl);
  const domain = (() => {
    try {
      return new URL(base).host;
    } catch {
      return base;
    }
  })();
  const sister: PromoItem[] = DESTINATIONS.map((d, i) => ({
    label: d.label,
    path: d.path,
    url: `${base}${d.path}`,
    domain,
    blurb: d.blurb,
    site: "sister" as const,
    owner: "Heartsyncx",
    creative: DEST_CREATIVES[i % DEST_CREATIVES.length],
  }));
  const external: PromoItem[] = settings.externalPromos
    .filter((p) => p.enabled && p.label.trim() && safeHttpUrl(p.url))
    .map((p) => {
      const url = safeHttpUrl(p.url) as string;
      const host = new URL(url).host;
      return {
        label: p.label.trim(),
        path: url,
        url,
        domain: host,
        blurb: p.blurb.trim(),
        site: "external" as const,
        owner: p.owner_name.trim() || host,
        creative: EXTERNAL_CREATIVE,
      };
    });
  return [...sister, ...external];
}

/** Build the rotation for the single-image Display format: ONE
 *  site-level Heartsyncx item (real logo, real site description, links
 *  to the homepage) instead of the 5 per-feature destinations, plus
 *  every enabled external partner (each with its own logo when the
 *  admin/AI-assistant supplied one, otherwise a neutral tile).
 *  Exported for tests and FRELUX preview. */
export function buildDisplayPromoItems(
  settings: HousePromoSettings,
): PromoItem[] {
  const base = normalizeBaseUrl(settings.baseUrl);
  const domain = (() => {
    try {
      return new URL(base).host;
    } catch {
      return base;
    }
  })();
  const sisterSite: PromoItem = {
    label: HEARTSYNCX_SITE.name,
    path: "/",
    url: base,
    domain,
    blurb: HEARTSYNCX_SITE.description,
    site: "sister" as const,
    owner: "Heartsyncx",
    creative: DEST_CREATIVES[0],
    logo: `${base}${HEARTSYNCX_SITE.logoPath}`,
  };
  const external: PromoItem[] = settings.externalPromos
    .filter((p) => p.enabled && p.label.trim() && safeHttpUrl(p.url))
    .map((p) => {
      const url = safeHttpUrl(p.url) as string;
      const host = new URL(url).host;
      return {
        label: p.label.trim(),
        path: url,
        url,
        domain: host,
        blurb: p.blurb.trim() || `Sponsored partner: ${host}.`,
        site: "external" as const,
        owner: p.owner_name.trim() || host,
        creative: EXTERNAL_CREATIVE,
        logo: safeHttpUrl(p.logo_url) ?? undefined,
      };
    });
  return [sisterSite, ...external];
}

/* FRELUX's own theme, deliberately not network ad chrome. */
const UNIT = "rounded-lg border border-border bg-card text-card-foreground";
const HEADLINE = "text-primary";
const MUTED = "text-muted-foreground";

/** Safe index into the rotation for any slotIndex (negative, fractional, NaN). */
function pick<T>(items: T[], slotIndex: number): number {
  const n = items.length;
  const i = Number.isFinite(slotIndex) ? Math.trunc(slotIndex) : 0;
  return ((i % n) + n) % n;
}

function fill(text: string, vars: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m);
}

/** A promo destination: a real link to the advertised site. */
function PromoLink({
  dest,
  source,
  className = "",
  label,
  children,
}: {
  dest: PromoItem;
  source: string;
  className?: string;
  label?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={dest.url}
      target="_blank"
      rel="sponsored noopener noreferrer"
      aria-label={label}
      onClick={() =>
        track("cross_promo_click", {
          target_site: dest.site === "sister" ? "heartsyncx" : dest.domain,
          target_url: dest.url,
          promo_slot: source,
        })
      }
      className={`cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${className}`}
    >
      {children}
    </a>
  );
}

/** Who is behind the promo, in plain words. */
function useWhoText(dest: PromoItem): string {
  const { t } = useLanguage();
  return dest.site === "sister"
    ? t(
        "Heartsyncx is a sister site from the team behind FRELUX. This is our own promotion, not an ad from Google or another network.",
      )
    : fill(
        t(
          "Paid promotion by {owner}. FRELUX does not check or endorse the advertiser's site.",
        ),
        { owner: dest.owner },
      );
}

/** "Sponsored" label with a "Why this ad?" button that explains it. */
function SponsorLabel({ dest }: { dest: PromoItem }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const id = `promo-why-${useId().replace(/:/g, "")}`;
  const who = useWhoText(dest);
  return (
    <div className="px-4 pt-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className={`font-semibold uppercase tracking-wide ${MUTED}`}>
          {t("Sponsored")}
        </span>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((v) => !v)}
          className={`rounded px-1 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${MUTED}`}
        >
          {t("Why this ad?")}
        </button>
      </div>
      <p id={id} hidden={!open} className={`mt-1 ${MUTED}`}>
        {who}
      </p>
    </div>
  );
}

function Thumb({
  dest,
  className = "",
}: {
  dest: PromoItem;
  className?: string;
}) {
  const Icon = dest.creative.icon;
  return (
    <span
      aria-hidden="true"
      className={`relative flex items-center justify-center overflow-hidden rounded-md bg-gradient-to-br ${dest.creative.gradient} ${className}`}
    >
      <Icon className="h-7 w-7 text-white/90" />
    </span>
  );
}

/** Display: one destination, its logo, headline, description and CTA. */
function DisplayAd({
  slotIndex,
  source,
  items,
}: {
  slotIndex: number;
  source: string;
  items: PromoItem[];
}) {
  const { t } = useLanguage();
  const d = items[pick(items, slotIndex)];
  const [logoFailed, setLogoFailed] = useState(false);
  const showLogo = Boolean(d.logo) && !logoFailed;
  return (
    <aside
      aria-label={t("Sponsored")}
      data-cross-promo={source}
      className={`my-6 overflow-hidden ${UNIT}`}
    >
      <SponsorLabel dest={d} />
      <PromoLink
        dest={d}
        source={source}
        label={d.label}
        className={`mt-2 flex h-36 w-full items-center justify-center sm:h-44 ${
          showLogo ? "bg-muted" : `bg-gradient-to-br ${d.creative.gradient}`
        }`}
      >
        {showLogo ? (
          <img
            src={d.logo}
            alt={`${d.label} logo`}
            loading="lazy"
            decoding="async"
            onError={() => setLogoFailed(true)}
            className="max-h-16 w-auto max-w-[70%] object-contain sm:max-h-20"
          />
        ) : (
          <d.creative.icon
            aria-hidden="true"
            className="h-10 w-10 text-white/90"
          />
        )}
      </PromoLink>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border px-4 py-3">
        <div className="min-w-0 flex-1">
          <PromoLink
            dest={d}
            source={source}
            className={`block text-sm font-bold hover:underline sm:text-base ${HEADLINE}`}
          >
            {d.label}
          </PromoLink>
          <span className={`text-xs ${MUTED}`}>{d.domain}</span>
          <p className={`mt-0.5 line-clamp-2 text-xs ${MUTED}`}>{d.blurb}</p>
        </div>
        <Cta dest={d} source={source} />
      </div>
    </aside>
  );
}

function Cta({
  dest,
  source,
  big = false,
}: {
  dest: PromoItem;
  source: string;
  big?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <PromoLink
      dest={dest}
      source={source}
      label={fill(t("Visit {site}"), { site: dest.label })}
      className={`shrink-0 rounded-full bg-primary font-bold text-primary-foreground shadow-sm hover:opacity-90 ${
        big ? "px-6 py-2.5 text-sm" : "px-4 py-1.5 text-xs"
      }`}
    >
      {t("Visit site")}
    </PromoLink>
  );
}

/** Banner: featured destination plus a row of up to three more. */
function Banner({
  slotIndex,
  source,
  items,
}: {
  slotIndex: number;
  source: string;
  items: PromoItem[];
}) {
  const { t } = useLanguage();
  const at = pick(items, slotIndex);
  const featured = items[at];
  const links = items.filter((_, i) => i !== at).slice(0, 3);
  return (
    <aside
      aria-label={t("Sponsored")}
      data-cross-promo={source}
      className={`my-6 overflow-hidden ${UNIT}`}
    >
      <SponsorLabel dest={featured} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pb-3 pt-1.5">
        <div className="min-w-0 flex-1">
          <PromoLink
            dest={featured}
            source={source}
            className={`block text-sm font-bold hover:underline sm:text-base ${HEADLINE}`}
          >
            {featured.label}
          </PromoLink>
          <span className={`text-xs ${MUTED}`}>{featured.domain}</span>
          <p className={`mt-0.5 truncate text-xs ${MUTED}`}>{featured.blurb}</p>
        </div>
        <Cta dest={featured} source={source} />
      </div>
      {links.length > 0 && (
        <ul className="grid grid-cols-1 divide-y divide-border border-t border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {links.map((d) => (
            <li key={d.path}>
              <PromoLink
                dest={d}
                source={source}
                className="block px-4 py-2.5 hover:bg-muted"
              >
                <span
                  className={`block truncate text-xs font-bold ${HEADLINE}`}
                >
                  {d.label}
                </span>
                <span className={`block truncate text-xs ${MUTED}`}>
                  {d.domain}
                </span>
              </PromoLink>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

/** Native: thumbnail, headline, description, domain and "Read more". */
function NativeUnit({
  slotIndex,
  source,
  items,
}: {
  slotIndex: number;
  source: string;
  items: PromoItem[];
}) {
  const { t } = useLanguage();
  const d = items[pick(items, slotIndex)];
  return (
    <aside
      aria-label={t("Sponsored")}
      data-cross-promo={source}
      className={`my-6 overflow-hidden ${UNIT}`}
    >
      <SponsorLabel dest={d} />
      <div className="flex items-stretch gap-3 p-3">
        <PromoLink
          dest={d}
          source={source}
          label={d.label}
          className="shrink-0"
        >
          <Thumb dest={d} className="h-20 w-24 sm:h-[5.5rem] sm:w-28" />
        </PromoLink>
        <div className="flex min-w-0 flex-1 flex-col">
          <PromoLink
            dest={d}
            source={source}
            className={`line-clamp-2 text-sm font-bold leading-snug hover:underline ${HEADLINE}`}
          >
            {d.label}
          </PromoLink>
          <p className={`mt-1 line-clamp-2 text-xs leading-relaxed ${MUTED}`}>
            {d.blurb}
          </p>
          <div className="mt-auto flex items-center gap-2 pt-1">
            <span className={`truncate text-xs ${MUTED}`}>{d.domain}</span>
            <PromoLink
              dest={d}
              source={source}
              label={fill(t("Read more on {site}"), { site: d.domain })}
              className={`ml-auto text-xs font-bold hover:underline ${HEADLINE}`}
            >
              {t("Read more")}
            </PromoLink>
          </div>
        </div>
      </div>
    </aside>
  );
}

/** Card: three sponsored tiles, rotated by slot. */
function RecCard({
  slotIndex,
  source,
  items,
}: {
  slotIndex: number;
  source: string;
  items: PromoItem[];
}) {
  const { t } = useLanguage();
  const at = pick(items, slotIndex);
  const rotated = items
    .map((_, i) => items[(i + at) % items.length])
    .slice(0, 3);
  return (
    <aside
      aria-label={t("Sponsored")}
      data-cross-promo={source}
      className={`my-8 overflow-hidden ${UNIT}`}
    >
      <SponsorLabel dest={rotated[0]} />
      <ul className="mt-2 grid grid-cols-1 divide-y divide-border border-t border-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {rotated.map((d) => (
          <li key={d.path}>
            <PromoLink
              dest={d}
              source={source}
              className="flex items-stretch gap-3 p-3 hover:bg-muted"
            >
              <Thumb dest={d} className="h-14 w-20 shrink-0" />
              <span className="min-w-0">
                <span
                  className={`line-clamp-2 block text-xs font-bold leading-snug ${HEADLINE}`}
                >
                  {d.label}
                </span>
                <span className={`mt-1 block truncate text-xs ${MUTED}`}>
                  {d.domain}
                </span>
              </span>
            </PromoLink>
          </li>
        ))}
      </ul>
    </aside>
  );
}

/** One interstitial per page view, however many slots ask for it. */
let interstitialClaimed = false;
/** Test hook: forget that an interstitial was claimed this page view. */
export function __resetCrossPromoInterstitial(): void {
  interstitialClaimed = false;
}

/** Interstitial: a labelled dialog, once per browser session, after 5 s. */
function Interstitial({
  source,
  items,
}: {
  source: string;
  items: PromoItem[];
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const featured = items[0];
  useEffect(() => {
    if (interstitialClaimed) return;
    try {
      if (sessionStorage.getItem(INTERSTITIAL_FLAG) === "1") return;
    } catch {
      /* storage unavailable: the page-view guard still limits it to one */
    }
    interstitialClaimed = true;
    const timer = setTimeout(() => {
      setOpen(true);
      try {
        sessionStorage.setItem(INTERSTITIAL_FLAG, "1");
      } catch {
        /* ignore */
      }
    }, 5000);
    return () => {
      clearTimeout(timer);
      interstitialClaimed = false;
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [open]);
  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`w-full max-w-md shadow-2xl ${UNIT}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div className="min-w-0 flex-1">
            <SponsorLabel dest={featured} />
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label={t("Close ad")}
            onClick={() => setOpen(false)}
            className={`m-1 rounded-full p-1 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${MUTED}`}
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4">
          <h2
            id={titleId}
            className={`text-lg font-bold leading-snug ${HEADLINE}`}
          >
            {featured.label}
          </h2>
          <span className={`text-xs ${MUTED}`}>{featured.domain}</span>
          <p className={`mt-2 text-sm leading-relaxed ${MUTED}`}>
            {featured.blurb}
          </p>
          <div className="mt-4">
            <Cta big dest={featured} source={source} />
          </div>
          {items.length > 1 && (
            <ul className="mt-4 space-y-1.5 border-t border-border pt-3">
              {items.slice(1, 4).map((d) => (
                <li key={d.path}>
                  <PromoLink
                    dest={d}
                    source={source}
                    className="group flex w-full items-center justify-between gap-2"
                  >
                    <span className="min-w-0">
                      <span
                        className={`block truncate text-xs font-bold group-hover:underline ${HEADLINE}`}
                      >
                        {d.label}
                      </span>
                      <span className={`block truncate text-xs ${MUTED}`}>
                        {d.domain}
                      </span>
                    </span>
                    <ExternalLink
                      aria-hidden="true"
                      className={`h-3 w-3 shrink-0 ${MUTED}`}
                    />
                  </PromoLink>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function CrossPromoSlot({
  slotIndex = 0,
  source = "unknown",
}: {
  /** Used for destination rotation so slots on the same page differ. */
  slotIndex?: number;
  source?: string;
}) {
  const settings = useHousePromoSettings();
  const { isPaid, loading } = useAuthSafe();
  if (!settings.enabled) return null;
  // Same rule as the ad networks: paid means no ads of any kind, and
  // "not known yet" means none rather than a flash for a subscriber.
  if (!adsAllowedForViewer({ isPaid, loading })) return null;
  if (settings.format === "display") {
    const displayItems = buildDisplayPromoItems(settings);
    return displayItems.length ? (
      <DisplayAd slotIndex={slotIndex} source={source} items={displayItems} />
    ) : null;
  }
  const items = buildPromoItems(settings);
  if (!items.length) return null;
  if (settings.format === "interstitial")
    return <Interstitial source={source} items={items} />;
  if (settings.format === "banner")
    return <Banner slotIndex={slotIndex} source={source} items={items} />;
  if (settings.format === "native")
    return <NativeUnit slotIndex={slotIndex} source={source} items={items} />;
  return <RecCard slotIndex={slotIndex} source={source} items={items} />;
}
