/**
 * FRELUX's official social accounts: the one place they are set.
 *
 * Everything that points at a social account reads this list: the footer
 * icons, the Organization `sameAs` in the site-wide JSON-LD (index.html and
 * the editorial publisher node) and the `twitter:site` card tag. A platform
 * with `url: null` is not configured, so no icon, link or schema entry is
 * shown for it. To add an account, set its URL here (and its handle, where
 * the platform uses one); the footer and schema pick it up, and
 * `social-profiles.test.ts` checks index.html has been updated to match.
 */

export type SocialPlatform =
  "x" | "youtube" | "facebook" | "instagram" | "linkedin" | "tiktok";

export interface SocialProfile {
  platform: SocialPlatform;
  /** The platform's own name, as visitors know it. */
  label: string;
  /** The account handle, e.g. "@freluxtools", where the platform has one. */
  handle: string | null;
  /** Full https profile URL, or null when FRELUX has no account there. */
  url: string | null;
}

/** Display order: the order icons appear in and `sameAs` is written in. */
export const SOCIAL_ACCOUNTS: readonly SocialProfile[] = [
  {
    platform: "x",
    label: "X",
    handle: "@freluxtools",
    url: "https://x.com/freluxtools",
  },
  {
    platform: "youtube",
    label: "YouTube",
    handle: "@freluxtools",
    url: "https://www.youtube.com/@freluxtools",
  },
  { platform: "facebook", label: "Facebook", handle: null, url: null },
  {
    platform: "instagram",
    label: "Instagram",
    handle: "@freluxtools",
    url: "https://www.instagram.com/freluxtools/",
  },
  { platform: "linkedin", label: "LinkedIn", handle: null, url: null },
  { platform: "tiktok", label: "TikTok", handle: null, url: null },
];

export type ConfiguredSocialProfile = SocialProfile & { url: string };

const isConfigured = (p: SocialProfile): p is ConfiguredSocialProfile =>
  typeof p.url === "string" && /^https:\/\/\S+$/.test(p.url);

/** Only the accounts that exist, in display order. */
export const CONFIGURED_SOCIAL_PROFILES: readonly ConfiguredSocialProfile[] =
  SOCIAL_ACCOUNTS.filter(isConfigured);

/** Organization `sameAs` URLs. */
export const SOCIAL_SAME_AS: readonly string[] = CONFIGURED_SOCIAL_PROFILES.map(
  (p) => p.url,
);

/** X handle for `twitter:site` / `twitter:creator`, or null when unset. */
export const X_HANDLE: string | null =
  CONFIGURED_SOCIAL_PROFILES.find((p) => p.platform === "x")?.handle ?? null;
