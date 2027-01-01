import type { CSSProperties } from "react";
import { siteConfig } from "@/config/site";
import { classNames } from "@/lib/utils";
import { useBranding } from "@/lib/branding";
import { useTheme } from "@/lib/theme";
import { useSeasonalDecor } from "@/lib/seasonal/seasonal-store";
import {
  SPEED_SECONDS,
  type SeasonalDecorConfig,
} from "@/lib/seasonal/seasonal-decor";
import LogoAccessory from "@/components/seasonal/LogoAccessory";

/**
 * Brand lockup.
 *
 * The artwork is fixed: the rounded tile, the gradient and the monogram are the
 * logo files in /public/brand, and nothing here redraws them. What this file
 * owns is the presentation, and the presentation follows the rules a large
 * product lockup follows rather than a marketing badge:
 *
 * 1. The mark and the wordmark share one optical centre. The tile is a square,
 *    an all-caps wordmark is not, so each size pairs an explicit mark edge with
 *    an explicit cap height instead of leaving both at `text-xl` and hoping.
 * 2. One accent. The tile already carries the orange rule inside the artwork,
 *    so a second accent rule beside the wordmark was drawing the same signal
 *    twice within ten pixels. It is gone.
 * 3. The mark does not move. A logo that scales on hover reads as a button, so
 *    the hover state belongs to the link around it, not to the artwork.
 * 4. Type is legible at its actual size. The descriptor sat at 10px in a 70%
 *    tint, which is below the size where small caps stay readable and below the
 *    contrast a small label needs. It is 11px in the muted token now.
 * 5. One accessible name. The image is decorative because the text beside it
 *    already says the name, and the link that wraps the lockup supplies the
 *    label, so `decorative` drops the role rather than repeating the name twice.
 */

type LogoSize = "sm" | "md" | "lg";

/**
 * Formats that carry an alpha channel.
 *
 * A logo sits on whatever surface the page happens to use, so it has to be
 * transparent. JPEG cannot store transparency: an uploaded JPEG logo arrives
 * as a solid rectangle, which reads on screen as a white box with a visible
 * edge around the mark. Branding uploads in that format are ignored here and
 * the vector mark is used instead, so the header cannot regress to a boxed
 * image no matter what is uploaded.
 */
const TRANSPARENT_LOGO_PATTERN = /\.(svg|png|webp|avif)(?:$|[?#])/i;

export function usableBrandLogo(url?: string | null): string | null {
  if (!url) return null;
  return TRANSPARENT_LOGO_PATTERN.test(url) ? url : null;
}

interface LogoProps {
  className?: string;
  variant?: "full" | "mark";
  /** Set for dark surfaces; otherwise the theme decides. */
  light?: boolean;
  /** Pairing of mark edge and type scale. Defaults to the header size. */
  size?: LogoSize;
  /**
   * Drop the accessible name entirely. Use where a wrapping link already
   * carries the label, so the name is not announced twice.
   */
  decorative?: boolean;
  /**
   * For a logo that is the whole content of a link: the visible wordmark names
   * the link and this suffix (e.g. "home") is added for screen readers only.
   * The spoken name then starts with the words on screen, so a voice-control
   * user who says "click FRELUX" reaches it (WCAG 2.5.3, label in name).
   */
  linkSuffix?: string;
  /**
   * Render this seasonal look instead of the live one (admin preview). The
   * live look comes from Admin > Seasonal Decorations.
   */
  seasonalPreview?: SeasonalDecorConfig;
}

/**
 * Mark edge in pixels against the type that sits beside it.
 *
 * The artwork is now the mark itself, with no tile or canvas padding around
 * it, so this edge measures the monogram rather than a background square.
 * The wordmark cap height lands at roughly 0.72 of its font size, and a
 * transparent monogram sits slightly above that cap to hold its own weight,
 * so 22px pairs with an 18px wordmark and 20px with 16px.
 */
const SIZE_TOKENS: Record<
  LogoSize,
  { edge: number; gap: string; name: string; descriptor: string; rule: string }
> = {
  sm: {
    edge: 20,
    gap: "gap-2",
    name: "text-[15px] leading-[15px]",
    descriptor: "text-xs leading-[11px] tracking-[0.1em]",
    rule: "mt-[3px]",
  },
  md: {
    edge: 22,
    gap: "gap-2.5",
    name: "text-[17px] leading-[17px] sm:text-[18px] sm:leading-[18px]",
    descriptor: "text-xs leading-[11px] tracking-[0.13em]",
    rule: "mt-[4px]",
  },
  lg: {
    edge: 28,
    gap: "gap-3",
    name: "text-[21px] leading-[21px]",
    descriptor: "text-xs leading-[11px] tracking-[0.14em]",
    rule: "mt-[5px]",
  },
};

export default function Logo({
  className,
  variant = "full",
  light = false,
  size = "md",
  decorative = false,
  linkSuffix,
  seasonalPreview,
}: LogoProps) {
  const seasonal = useSeasonalDecor(seasonalPreview);
  const { branding } = useBranding();
  const { theme } = useTheme();
  const onDark = light || theme === "dark";
  const token = SIZE_TOKENS[size];

  const logoUrl = usableBrandLogo(
    theme === "dark" ? branding?.dark_logo_url : branding?.light_logo_url,
  );
  const displayName = branding?.website_name ?? siteConfig.name;
  const shortName =
    (branding?.website_name ?? siteConfig.shortName).split(" ")[0] ?? "FRELUX";
  // The long default tagline is meant for meta/SEO; the compact header lockup
  // keeps the short "Smart Calc" so it never changes shape when branding loads.
  const rawTagline = branding?.website_tagline;
  const tagline =
    !rawTagline || rawTagline === "Every Trade. Every Cost. One Platform."
      ? "Smart Calc"
      : rawTagline;
  const showSeasonal = seasonal.showLogoDecor;
  const descriptor =
    showSeasonal && seasonal.greeting ? seasonal.greeting : tagline;
  const wordmarkClass =
    showSeasonal && seasonal.wordmark !== "none"
      ? classNames(
          "seasonal-wordmark",
          `seasonal-wm-${seasonal.wordmark}`,
          seasonal.animation === "shimmer" && "seasonal-wm-shimmer",
        )
      : undefined;

  return (
    <span
      {...(linkSuffix !== undefined
        ? {}
        : decorative
          ? { "aria-hidden": true as const }
          : { role: "img", "aria-label": displayName })}
      className={classNames(
        "inline-flex select-none items-center",
        token.gap,
        className,
      )}
    >
      <span
        className="relative inline-flex shrink-0"
        data-seasonal={showSeasonal ? seasonal.config.theme : undefined}
      >
        {logoUrl ? (
          <img
            src={logoUrl}
            alt="FRELUX"
            aria-hidden="true"
            width={token.edge}
            height={token.edge}
            decoding="async"
            className="shrink-0 object-contain"
            style={{ height: token.edge, width: "auto" }}
            loading="lazy"
          />
        ) : (
          <LogoMark
            size={token.edge}
            className="shrink-0"
            variant={onDark ? "light" : "dark"}
          />
        )}
        {showSeasonal && (
          <LogoAccessory
            accessory={seasonal.accessory}
            edge={token.edge}
            animation={seasonal.animation}
            speed={seasonal.speed}
          />
        )}
      </span>
      {variant === "full" && (
        <span className="flex min-w-0 flex-col justify-center">
          <span
            className={classNames(
              "font-display font-bold tracking-[-0.02em]",
              onDark ? "text-white" : "text-brand-purple",
              token.name,
              wordmarkClass,
              onDark && wordmarkClass && "seasonal-on-dark",
            )}
            style={
              wordmarkClass
                ? ({
                    "--seasonal-speed": `${SPEED_SECONDS[seasonal.speed]}s`,
                  } as CSSProperties)
                : undefined
            }
          >
            {shortName}
          </span>
          <span
            className={classNames(
              "font-medium uppercase",
              onDark ? "text-white/65" : "text-muted-foreground",
              token.descriptor,
              token.rule,
              descriptor !== tagline && "max-w-[11rem] truncate",
            )}
          >
            {descriptor}
          </span>
        </span>
      )}
      {linkSuffix !== undefined && (
        <span className="sr-only">
          {variant === "full" ? ` ${linkSuffix}` : `${shortName} ${linkSuffix}`}
        </span>
      )}
    </span>
  );
}

export function LogoMark({
  className,
  variant = "auto",
  size = 32,
}: {
  className?: string;
  /** "light" is the white knock-out for dark surfaces. */
  variant?: "auto" | "light" | "dark";
  /** Rendered edge length in pixels. */
  size?: number;
}) {
  const { theme } = useTheme();
  // One transparent master: the artwork carries its own colour, so it needs no
  // knock-out variant and no tile behind it on either surface.
  const light = variant === "light" || (variant === "auto" && theme === "dark");
  return (
    <img
      src="/brand/frelux-mark.png"
      alt="FRELUX"
      aria-hidden="true"
      width={512}
      height={315}
      decoding="async"
      data-variant={light ? "light" : "dark"}
      className={classNames("object-contain", className)}
      style={{ height: size, width: "auto" }}
      loading="lazy"
    />
  );
}
