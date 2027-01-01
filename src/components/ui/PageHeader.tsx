import { Link, useLocation } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import HeroTitle from "./HeroTitle";
import { resolveHeaderImage } from "@/config/page-header-images";
import { useHeaderImageOverrides } from "@/lib/header-image-overrides";
import { stripLocaleFromPathname } from "@/lib/i18n";
import PriceVerificationNotice from "@/components/pricing/PriceVerificationNotice";

export default function PageHeader({
  eyebrow,
  title,
  subtitle,
  backTo,
  backLabel,
  actions,
  breadcrumbs,
  image,
  variant = "standard",
  methodologyLink = false,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  backTo?: string;
  backLabel?: string;
  actions?: ReactNode;
  children?: ReactNode;
  breadcrumbs?: { label: string; path?: string }[];
  /** Optional blended photo behind the header. Same fade-to-surface
   *  technique as the homepage hero: the picture sits under the mesh
   *  and dissolves into the page background so there is no seam. */
  image?: string;
  /** Standard for content pages, compact for task-first tools, and wide for data views. */
  variant?: "standard" | "tool" | "data";
  /** Show a link to the calculator's disclosed methodology, when present. */
  methodologyLink?: boolean;
}) {
  // Config-driven backdrop (owner directive 2026-10-10): unless the
  // caller passes an explicit image, every header resolves a
  // niche-matched photo from src/config/page-header-images.ts so the
  // whole site gets the premium blended-photo treatment.
  const { pathname } = useLocation();
  // Admin overrides (Admin > Header Images) win over the code
  // registry; an explicit `image` prop wins over both.
  const overrides = useHeaderImageOverrides();
  const resolvedImage =
    image ?? resolveHeaderImage(stripLocaleFromPathname(pathname), overrides);
  const isTool = variant === "tool";
  const isData = variant === "data";
  // The drifting orbs, the light sweep and the pulsing dot never stop on
  // their own, and a browser keeps restyling and repainting them after the
  // header has scrolled away. On a working page such as Plan Studio that ran
  // under every drag on a phone (2026-12-25), so they are paused while the
  // header is off screen. Set straight on the element: no re-render.
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) root.dataset.motion = entry.isIntersecting ? "on" : "paused";
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={rootRef}
      data-header-variant={variant}
      className={`relative overflow-hidden rounded-b-[2rem] ${
        resolvedImage
          ? "bg-background shadow-[0_20px_46px_-38px_rgba(16,12,40,0.6)]"
          : "border-b border-border/80 bg-card shadow-[0_20px_46px_-38px_rgba(16,12,40,0.55)] dark:border-white/5 dark:bg-card"
      }`}
    >
      {/* Blended photo band: decorative, faded into the page surface so
          the transition below the header is invisible. */}
      {resolvedImage && (
        <>
          {/* Decorative band only: kept as a CSS background so it never wins
              the largest-contentful-paint slot from the page heading, and so
              it loads at background priority instead of competing with the
              fonts and scripts the first paint depends on. */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 h-full w-full bg-cover bg-center ${isTool ? "opacity-15 dark:opacity-10" : "opacity-25 dark:opacity-20"}`}
            style={{ backgroundImage: `url("${resolvedImage}")` }}
          />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background/25 via-background/55 to-background"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-background/50 via-transparent to-background/50"
            aria-hidden="true"
          />
        </>
      )}
      {/* Premium gradient mesh background */}
      <div
        className="calc-header-mesh pointer-events-none absolute inset-0"
        aria-hidden="true"
      />

      {/* Ambient accent orbs - slowly drifting so the header feels alive
          without pulling attention from the content. */}
      <div
        className="calc-orb animate-float-slow pointer-events-none absolute -right-20 -top-10 h-48 w-48 rounded-full bg-primary/10 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="animate-float-slower pointer-events-none absolute -left-24 top-8 h-40 w-40 rounded-full bg-accent-cyan/10 blur-3xl dark:bg-accent-cyan/8"
        aria-hidden="true"
      />

      {/* Top accent line: a static hairline with a slow light sweep
          travelling along it, like light running along the edge of glass */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        aria-hidden="true"
      >
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-primary/20 to-transparent" />
        <div className="hero-shimmer-line absolute inset-0" />
      </div>

      <div
        className={`relative mx-auto px-4 sm:px-6 ${
          isTool
            ? "max-w-6xl py-6 sm:py-8"
            : isData
              ? "max-w-7xl py-8 sm:py-10"
              : "max-w-5xl py-10 sm:py-14"
        }`}
      >
        {backTo && (
          <Link
            to={backTo}
            className="group mb-5 inline-flex min-h-8 items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-brand-purple dark:text-muted-foreground dark:hover:text-brand-purple-lighter"
          >
            <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
            {backLabel ?? "Back"}
          </Link>
        )}
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground dark:text-muted-foreground">
            {breadcrumbs.map((crumb, i) => (
              <span key={i} className="flex items-center gap-1.5">
                {i > 0 && (
                  <span className="text-muted-foreground/80 dark:text-muted-foreground">
                    /
                  </span>
                )}
                {crumb.path ? (
                  <Link
                    to={crumb.path}
                    className="inline-flex min-h-6 items-center transition-colors hover:text-brand-purple dark:hover:text-brand-purple-lighter"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="font-medium text-card-foreground dark:text-muted-foreground/80">
                    {crumb.label}
                  </span>
                )}
              </span>
            ))}
          </nav>
        )}
        {(isTool || isData) && <PriceVerificationNotice />}
        {eyebrow && (
          <p className="section-label mb-3 animate-fade-in-up">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
            {eyebrow}
          </p>
        )}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            {/* Premium title: Clash Display with a staggered word reveal */}
            <div className="flex flex-wrap items-center gap-3">
              <HeroTitle
                className={`${isTool ? "text-2xl sm:text-3xl" : "text-3xl sm:text-4xl"} text-foreground dark:text-primary-foreground`}
                title={title}
              />
              {methodologyLink && (
                <a
                  href={`${pathname}#calculation-methodology`}
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-primary/25 bg-primary/5 px-3 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  aria-label="Jump to calculation methodology"
                >
                  <span aria-hidden="true">ⓘ</span>
                  Methodology
                </a>
              )}
            </div>
            {/* Gradient underline, scaling in after the words settle */}
            <div
              className={`${isTool ? "mt-2 w-12" : "mt-3 w-16"} h-[3px] origin-left scale-x-0 animate-scale-in rounded-full bg-gradient-to-r from-brand-purple-light via-primary to-accent-cyan [animation-fill-mode:forwards] [animation-delay:400ms]`}
              aria-hidden="true"
            />
            {subtitle && (
              <p
                className={`${isTool ? "mt-2 max-w-3xl text-sm" : "mt-4 max-w-2xl text-base"} animate-fade-in-up text-muted-foreground text-balance dark:text-muted-foreground`}
                style={{ animationDelay: "0.3s" }}
              >
                {subtitle}
              </p>
            )}
          </div>
          {actions && (
            <div
              className="shrink-0 animate-fade-in-up"
              style={{ animationDelay: "0.45s" }}
            >
              {actions}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
