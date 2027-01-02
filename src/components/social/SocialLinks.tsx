import {
  CONFIGURED_SOCIAL_PROFILES,
  type ConfiguredSocialProfile,
} from "@/config/social-profiles";
import { SocialIcon } from "./SocialIcon";

/**
 * Icon links to FRELUX's social accounts. Only configured accounts render
 * (see src/config/social-profiles.ts), so an icon never points nowhere. Each
 * link names the platform and handle for screen readers, says it opens in a
 * new tab, and carries rel="me" so the platform can verify the site.
 */
export function SocialLinks({
  profiles = CONFIGURED_SOCIAL_PROFILES,
  tone = "onDark",
  className = "",
}: {
  profiles?: readonly ConfiguredSocialProfile[];
  tone?: "onDark" | "onLight";
  className?: string;
}) {
  if (profiles.length === 0) return null;
  const link =
    tone === "onDark"
      ? "text-white/75 hover:bg-white/10 hover:text-white focus-visible:ring-white/70 focus-visible:ring-offset-[#0B0B14]"
      : "text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-brand-purple focus-visible:ring-offset-background";
  return (
    <ul
      aria-label="FRELUX on social media"
      className={`flex flex-wrap items-center gap-1 ${className}`}
    >
      {profiles.map((p) => {
        const who = p.handle ? `${p.label} (${p.handle})` : p.label;
        return (
          <li key={p.platform}>
            <a
              href={p.url}
              target="_blank"
              rel="me noopener noreferrer"
              aria-label={`FRELUX on ${who}, opens in a new tab`}
              title={`FRELUX on ${who}`}
              data-social-link={p.platform}
              className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${link}`}
            >
              <SocialIcon platform={p.platform} className="h-[18px] w-[18px]" />
            </a>
          </li>
        );
      })}
    </ul>
  );
}
