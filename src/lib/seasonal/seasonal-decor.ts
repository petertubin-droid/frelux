/**
 * Seasonal decorations for the FRELUX name and the public site.
 *
 * An admin chooses a theme (Christmas, New Year, ...), what the logo wears, how
 * the wordmark is styled, an animation, and an optional falling-particle effect
 * such as snow. The settings live in `site_settings.seasonal_decor` (jsonb) and
 * every value read from the database passes through `normalizeSeasonalDecor`
 * so a hand-edited or partial row can never break the header.
 *
 * Comfort rules, enforced here rather than left to the admin:
 * - Reduced motion: when the visitor's system asks for less motion, nothing
 *   animates and no particles fall. The static logo decoration stays.
 * - Visitors can switch the effects off for themselves (stored locally).
 * - Particle counts are capped, and halved on small screens and for
 *   data-saver visitors, so the page never feels busy or slow.
 * - Effects sit behind content (pointer-events: none) so nothing can be
 *   clicked by mistake or block a calculator field.
 */

export type SeasonalTheme =
  | "christmas"
  | "new-year"
  | "valentine"
  | "easter"
  | "ramadan-eid"
  | "independence"
  | "harvest"
  | "custom";

export type LogoAccessory =
  | "none"
  | "santa-hat"
  | "snowcap"
  | "holly"
  | "string-lights"
  | "party-hat"
  | "heart"
  | "crescent"
  | "flag-ribbon"
  | "leaf";

export type WordmarkStyle =
  | "none"
  | "frost"
  | "candy-cane"
  | "gold"
  | "festive-glow"
  | "rose"
  | "green-white";

export type SeasonalAnimation =
  "none" | "sway" | "twinkle" | "shimmer" | "bounce" | "pulse";

export type AnimationSpeed = "slow" | "normal" | "fast";

export type ParticleEffect =
  "none" | "snow" | "confetti" | "sparkles" | "hearts" | "leaves";

export type ParticleDensity = "light" | "medium" | "heavy";

/** Where the particles fall. Header-only is the calmest and the default. */
export type EffectScope = "header" | "page";

export interface SeasonalSchedule {
  /** "always" shows while enabled; "dates" only between start and end. */
  mode: "always" | "dates";
  /** Month-day "MM-DD", repeats every year. */
  start: string;
  /** Month-day "MM-DD", may be earlier than start to span the new year. */
  end: string;
}

export interface SeasonalDecorConfig {
  enabled: boolean;
  theme: SeasonalTheme;
  schedule: SeasonalSchedule;
  accessory: LogoAccessory;
  wordmark: WordmarkStyle;
  animation: SeasonalAnimation;
  speed: AnimationSpeed;
  particles: ParticleEffect;
  density: ParticleDensity;
  scope: EffectScope;
  /** Show the visitor-facing "turn off decorations" control. */
  allowVisitorDismiss: boolean;
  /** Optional short greeting under the logo tagline, e.g. "Merry Christmas". */
  greeting: string;
  /**
   * Dress the phone bottom navigation bar too: the logo accessory sits on its
   * corner, and a snow heap settles along its top edge in snowy seasons.
   */
  bottomNavDecor: boolean;
}

export const THEMES: readonly SeasonalTheme[] = [
  "christmas",
  "new-year",
  "valentine",
  "easter",
  "ramadan-eid",
  "independence",
  "harvest",
  "custom",
];
export const ACCESSORIES: readonly LogoAccessory[] = [
  "none",
  "santa-hat",
  "snowcap",
  "holly",
  "string-lights",
  "party-hat",
  "heart",
  "crescent",
  "flag-ribbon",
  "leaf",
];
export const WORDMARKS: readonly WordmarkStyle[] = [
  "none",
  "frost",
  "candy-cane",
  "gold",
  "festive-glow",
  "rose",
  "green-white",
];
export const ANIMATIONS: readonly SeasonalAnimation[] = [
  "none",
  "sway",
  "twinkle",
  "shimmer",
  "bounce",
  "pulse",
];
export const SPEEDS: readonly AnimationSpeed[] = ["slow", "normal", "fast"];
export const PARTICLES: readonly ParticleEffect[] = [
  "none",
  "snow",
  "confetti",
  "sparkles",
  "hearts",
  "leaves",
];
export const DENSITIES: readonly ParticleDensity[] = [
  "light",
  "medium",
  "heavy",
];
export const SCOPES: readonly EffectScope[] = ["header", "page"];

export const THEME_LABELS: Record<SeasonalTheme, string> = {
  christmas: "Christmas",
  "new-year": "New Year",
  valentine: "Valentine's Day",
  easter: "Easter",
  "ramadan-eid": "Ramadan & Eid",
  independence: "Independence Day",
  harvest: "Harvest / Thanksgiving",
  custom: "Custom",
};
export const ACCESSORY_LABELS: Record<LogoAccessory, string> = {
  none: "None",
  "santa-hat": "Santa hat",
  snowcap: "Snow cap",
  holly: "Holly sprig",
  "string-lights": "String lights",
  "party-hat": "Party hat",
  heart: "Heart",
  crescent: "Crescent & star",
  "flag-ribbon": "Green-white ribbon",
  leaf: "Autumn leaf",
};
export const WORDMARK_LABELS: Record<WordmarkStyle, string> = {
  none: "Normal",
  frost: "Frosted",
  "candy-cane": "Candy cane (red & white)",
  gold: "Gold",
  "festive-glow": "Festive glow",
  rose: "Rose",
  "green-white": "Green & white",
};
export const ANIMATION_LABELS: Record<SeasonalAnimation, string> = {
  none: "No animation",
  sway: "Gentle sway",
  twinkle: "Twinkle",
  shimmer: "Shimmer",
  bounce: "Soft bounce",
  pulse: "Pulse",
};
export const PARTICLE_LABELS: Record<ParticleEffect, string> = {
  none: "None",
  snow: "Snowfall",
  confetti: "Confetti",
  sparkles: "Sparkles",
  hearts: "Floating hearts",
  leaves: "Falling leaves",
};

export const DEFAULT_SEASONAL_DECOR: SeasonalDecorConfig = {
  enabled: false,
  theme: "christmas",
  schedule: { mode: "dates", start: "12-01", end: "01-06" },
  accessory: "santa-hat",
  wordmark: "none",
  animation: "sway",
  speed: "slow",
  particles: "snow",
  density: "light",
  scope: "header",
  allowVisitorDismiss: true,
  greeting: "",
  bottomNavDecor: true,
};

/** One-click starting points. Applying a preset keeps `enabled` unchanged. */
export const SEASONAL_PRESETS: Record<
  Exclude<SeasonalTheme, "custom">,
  Omit<SeasonalDecorConfig, "enabled" | "allowVisitorDismiss" | "bottomNavDecor">
> = {
  christmas: {
    theme: "christmas",
    schedule: { mode: "dates", start: "12-01", end: "01-06" },
    accessory: "santa-hat",
    wordmark: "none",
    animation: "sway",
    speed: "slow",
    particles: "snow",
    density: "light",
    scope: "header",
    greeting: "Merry Christmas",
  },
  "new-year": {
    theme: "new-year",
    schedule: { mode: "dates", start: "12-31", end: "01-07" },
    accessory: "party-hat",
    wordmark: "gold",
    animation: "shimmer",
    speed: "normal",
    particles: "confetti",
    density: "light",
    scope: "header",
    greeting: "Happy New Year",
  },
  valentine: {
    theme: "valentine",
    schedule: { mode: "dates", start: "02-10", end: "02-15" },
    accessory: "heart",
    wordmark: "rose",
    animation: "pulse",
    speed: "slow",
    particles: "hearts",
    density: "light",
    scope: "header",
    greeting: "Happy Valentine's",
  },
  easter: {
    theme: "easter",
    schedule: { mode: "always", start: "03-20", end: "04-25" },
    accessory: "leaf",
    wordmark: "none",
    animation: "bounce",
    speed: "slow",
    particles: "sparkles",
    density: "light",
    scope: "header",
    greeting: "Happy Easter",
  },
  "ramadan-eid": {
    theme: "ramadan-eid",
    schedule: { mode: "always", start: "03-01", end: "04-10" },
    accessory: "crescent",
    wordmark: "gold",
    animation: "twinkle",
    speed: "slow",
    particles: "sparkles",
    density: "light",
    scope: "header",
    greeting: "Eid Mubarak",
  },
  independence: {
    theme: "independence",
    schedule: { mode: "dates", start: "09-28", end: "10-03" },
    accessory: "flag-ribbon",
    wordmark: "green-white",
    animation: "sway",
    speed: "slow",
    particles: "confetti",
    density: "light",
    scope: "header",
    greeting: "Happy Independence Day",
  },
  harvest: {
    theme: "harvest",
    schedule: { mode: "always", start: "11-01", end: "11-30" },
    accessory: "leaf",
    wordmark: "gold",
    animation: "sway",
    speed: "slow",
    particles: "leaves",
    density: "light",
    scope: "header",
    greeting: "",
  },
};

export function applySeasonalPreset(
  current: SeasonalDecorConfig,
  theme: SeasonalTheme,
): SeasonalDecorConfig {
  if (theme === "custom") return { ...current, theme: "custom" };
  return {
    ...current,
    ...SEASONAL_PRESETS[theme],
    schedule: { ...SEASONAL_PRESETS[theme].schedule },
  };
}

function pick<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return typeof value === "string" &&
    (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** True for a real "MM-DD" (29 February allowed). */
export function isValidMonthDay(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const m = /^(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const month = Number(m[1]);
  const day = Number(m[2]);
  return month >= 1 && month <= 12 && day >= 1 && day <= MONTH_DAYS[month - 1];
}

export const GREETING_MAX_LENGTH = 40;

/** Strip control characters and markup-like input, cap the length. */
export function sanitizeGreeting(value: unknown): string {
  if (typeof value !== "string") return "";
  return (
    value
      // eslint-disable-next-line no-control-regex -- stripping control chars is the point
      .replace(/[\u0000-\u001f\u007f<>]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, GREETING_MAX_LENGTH)
  );
}

/** Make any stored value safe to render. Unknown keys are dropped. */
export function normalizeSeasonalDecor(raw: unknown): SeasonalDecorConfig {
  const d = DEFAULT_SEASONAL_DECOR;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...d, schedule: { ...d.schedule } };
  }
  const r = raw as Record<string, unknown>;
  const s =
    r.schedule && typeof r.schedule === "object"
      ? (r.schedule as Record<string, unknown>)
      : {};
  return {
    enabled: r.enabled === true,
    theme: pick(r.theme, THEMES, d.theme),
    schedule: {
      mode: pick(s.mode, ["always", "dates"] as const, d.schedule.mode),
      start: isValidMonthDay(s.start) ? s.start : d.schedule.start,
      end: isValidMonthDay(s.end) ? s.end : d.schedule.end,
    },
    accessory: pick(r.accessory, ACCESSORIES, d.accessory),
    wordmark: pick(r.wordmark, WORDMARKS, d.wordmark),
    animation: pick(r.animation, ANIMATIONS, d.animation),
    speed: pick(r.speed, SPEEDS, d.speed),
    particles: pick(r.particles, PARTICLES, d.particles),
    density: pick(r.density, DENSITIES, d.density),
    scope: pick(r.scope, SCOPES, d.scope),
    allowVisitorDismiss: r.allowVisitorDismiss !== false,
    greeting: sanitizeGreeting(r.greeting),
    // Rows saved before this setting existed get the decorated bar.
    bottomNavDecor: r.bottomNavDecor !== false,
  };
}

function monthDayKey(date: Date): number {
  return (date.getMonth() + 1) * 100 + date.getDate();
}

function parseKey(md: string): number {
  const [m, d] = md.split("-").map(Number);
  return m * 100 + d;
}

/**
 * Whether `date` falls inside the yearly window, inclusive on both ends.
 * A window whose end is before its start (e.g. 12-01 to 01-06) spans the
 * new year. Uses the visitor's local calendar date.
 */
export function isWithinSeasonWindow(
  schedule: SeasonalSchedule,
  date: Date,
): boolean {
  if (schedule.mode === "always") return true;
  const now = monthDayKey(date);
  const start = parseKey(schedule.start);
  const end = parseKey(schedule.end);
  if (start <= end) return now >= start && now <= end;
  return now >= start || now <= end;
}

/** Decorations are visible for this date (ignores visitor preferences). */
export function isSeasonActive(
  config: SeasonalDecorConfig,
  date: Date = new Date(),
): boolean {
  return config.enabled && isWithinSeasonWindow(config.schedule, date);
}

export interface VisitorEnvironment {
  reducedMotion: boolean;
  smallScreen: boolean;
  saveData: boolean;
  /** The visitor switched decorations off. */
  dismissed: boolean;
}

export interface ResolvedSeasonalDecor {
  /** Show the static logo decoration and wordmark style. */
  showLogoDecor: boolean;
  accessory: LogoAccessory;
  wordmark: WordmarkStyle;
  greeting: string;
  /** Animation to actually run ("none" under reduced motion). */
  animation: SeasonalAnimation;
  speed: AnimationSpeed;
  particles: ParticleEffect;
  particleCount: number;
  scope: EffectScope;
  canDismiss: boolean;
  /** Anything may move (false under reduced motion or when dismissed). */
  motion: boolean;
  /** Accessory worn by the corner of the phone bottom navigation bar. */
  navAccessory: LogoAccessory;
  /** Show a snow heap along the top edge of the phone bottom bar. */
  navSnowHeap: boolean;
}

/**
 * Seasons that bring snow. The heap is shown for snowfall and for the snow
 * cap accessory, never for confetti or hearts, so a Valentine's look stays
 * snow-free.
 */
export function isSnowySeason(
  config: Pick<SeasonalDecorConfig, "particles" | "accessory">,
): boolean {
  return config.particles === "snow" || config.accessory === "snowcap";
}

const BASE_COUNTS: Record<ParticleDensity, number> = {
  light: 24,
  medium: 48,
  heavy: 80,
};

/** Hard ceiling so no setting can make the page feel busy. */
export const MAX_PARTICLES = 80;

export function particleCountFor(
  density: ParticleDensity,
  scope: EffectScope,
  env: Pick<VisitorEnvironment, "smallScreen" | "saveData">,
): number {
  let n = BASE_COUNTS[density];
  if (scope === "header") n = Math.round(n * 0.5);
  if (env.smallScreen) n = Math.round(n * 0.5);
  if (env.saveData) n = Math.round(n * 0.5);
  return Math.max(0, Math.min(MAX_PARTICLES, n));
}

export const INACTIVE_DECOR: ResolvedSeasonalDecor = {
  showLogoDecor: false,
  accessory: "none",
  wordmark: "none",
  greeting: "",
  animation: "none",
  speed: "normal",
  particles: "none",
  particleCount: 0,
  scope: "header",
  canDismiss: false,
  motion: false,
  navAccessory: "none",
  navSnowHeap: false,
};

/** Combine the admin settings, the date and the visitor's preferences. */
export function resolveSeasonalDecor(
  config: SeasonalDecorConfig,
  env: VisitorEnvironment,
  date: Date = new Date(),
): ResolvedSeasonalDecor {
  if (!isSeasonActive(config, date)) return INACTIVE_DECOR;
  const dismissed = config.allowVisitorDismiss && env.dismissed;
  const moving = !env.reducedMotion && !dismissed;
  const particles = moving ? config.particles : "none";
  return {
    // A visitor who turns decorations off gets the plain brand back.
    showLogoDecor: !dismissed,
    accessory: dismissed ? "none" : config.accessory,
    wordmark: dismissed ? "none" : config.wordmark,
    greeting: dismissed ? "" : config.greeting,
    animation: moving ? config.animation : "none",
    speed: config.speed,
    particles,
    particleCount:
      particles === "none"
        ? 0
        : particleCountFor(config.density, config.scope, env),
    scope: config.scope,
    canDismiss: config.allowVisitorDismiss,
    motion: moving,
    // The bar is decoration too: a visitor who switched decorations off gets
    // the plain bar back. Reduced motion keeps it, standing still.
    navAccessory:
      config.bottomNavDecor && !dismissed ? config.accessory : "none",
    navSnowHeap: config.bottomNavDecor && !dismissed && isSnowySeason(config),
  };
}

export const SPEED_SECONDS: Record<AnimationSpeed, number> = {
  slow: 4,
  normal: 2.6,
  fast: 1.6,
};

/** Particle fall speed multiplier per speed setting. */
export const PARTICLE_SPEED: Record<AnimationSpeed, number> = {
  slow: 0.6,
  normal: 1,
  fast: 1.5,
};
