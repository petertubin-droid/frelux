import type { CSSProperties, ReactElement } from "react";
import type {
  AnimationSpeed,
  LogoAccessory as Accessory,
  SeasonalAnimation,
} from "@/lib/seasonal/seasonal-decor";
import { SPEED_SECONDS } from "@/lib/seasonal/seasonal-decor";
import "./seasonal.css";

/**
 * Small seasonal artwork worn by the FRELUX mark. It is purely decorative,
 * sits outside the layout flow (so the header never changes size) and only
 * the accessory moves, never the mark itself.
 */
export default function LogoAccessory({
  accessory,
  edge,
  animation,
  speed,
}: {
  accessory: Accessory;
  /** Rendered height of the mark, in px. */
  edge: number;
  animation: SeasonalAnimation;
  speed: AnimationSpeed;
}) {
  if (accessory === "none") return null;
  const size = Math.round(edge * 0.85);
  const placement = PLACEMENT[accessory];
  const style: CSSProperties & Record<"--seasonal-speed", string> = {
    position: "absolute",
    width: placement.wide ? Math.round(edge * 1.7) : size,
    height: size,
    pointerEvents: "none",
    "--seasonal-speed": `${SPEED_SECONDS[speed]}s`,
    ...placement.style(edge),
  };
  return (
    <span
      aria-hidden="true"
      data-testid="seasonal-accessory"
      data-accessory={accessory}
      data-animation={animation}
      className={
        animation === "none"
          ? "seasonal-accessory"
          : `seasonal-accessory seasonal-anim-${animation}`
      }
      style={style}
    >
      {ART[accessory]}
    </span>
  );
}

const PLACEMENT: Record<
  Exclude<Accessory, "none">,
  { wide?: boolean; style: (edge: number) => CSSProperties }
> = {
  "santa-hat": { style: (e) => ({ top: -e * 0.55, left: -e * 0.22 }) },
  snowcap: { wide: true, style: (e) => ({ top: -e * 0.42, left: -e * 0.05 }) },
  holly: { style: (e) => ({ top: -e * 0.35, right: -e * 0.35 }) },
  "string-lights": {
    wide: true,
    style: (e) => ({ bottom: -e * 0.55, left: -e * 0.05 }),
  },
  "party-hat": { style: (e) => ({ top: -e * 0.62, left: -e * 0.1 }) },
  heart: { style: (e) => ({ top: -e * 0.38, right: -e * 0.38 }) },
  crescent: { style: (e) => ({ top: -e * 0.4, right: -e * 0.4 }) },
  "flag-ribbon": { style: (e) => ({ top: -e * 0.38, right: -e * 0.4 }) },
  leaf: { style: (e) => ({ top: -e * 0.38, right: -e * 0.35 }) },
};

const svg = { width: "100%", height: "100%", display: "block" } as const;

const ART: Record<Exclude<Accessory, "none">, ReactElement> = {
  "santa-hat": (
    <svg viewBox="0 0 32 32" style={svg}>
      <path
        d="M4 24 C8 10 16 4 24 6 C27 7 29 11 28 15 L22 12 C18 14 14 19 12 24 Z"
        fill="#dc2626"
      />
      <rect
        x="2"
        y="22"
        width="16"
        height="6"
        rx="3"
        fill="#f8fafc"
        stroke="#e2e8f0"
        strokeWidth="0.6"
      />
      <circle
        cx="28"
        cy="16"
        r="3.4"
        fill="#f8fafc"
        stroke="#e2e8f0"
        strokeWidth="0.6"
      />
    </svg>
  ),
  snowcap: (
    <svg viewBox="0 0 54 32" style={svg}>
      <path
        d="M2 26 C6 14 14 12 20 15 C24 8 34 8 38 14 C44 11 52 15 52 26 Z"
        fill="#f8fafc"
        stroke="#cbd5e1"
        strokeWidth="0.8"
      />
      <circle cx="12" cy="27" r="2" fill="#f8fafc" />
      <circle cx="30" cy="28" r="2.4" fill="#f8fafc" />
      <circle cx="45" cy="27" r="1.8" fill="#f8fafc" />
    </svg>
  ),
  holly: (
    <svg viewBox="0 0 32 32" style={svg}>
      <path
        d="M16 18 C10 8 2 12 4 16 C7 15 9 18 8 21 C12 19 14 20 16 18 Z"
        fill="#15803d"
      />
      <path
        d="M16 18 C22 8 30 12 28 16 C25 15 23 18 24 21 C20 19 18 20 16 18 Z"
        fill="#16a34a"
      />
      <circle cx="13.5" cy="19.5" r="3" fill="#dc2626" />
      <circle cx="18.5" cy="19.5" r="3" fill="#b91c1c" />
      <circle cx="16" cy="15.5" r="3" fill="#ef4444" />
    </svg>
  ),
  "string-lights": (
    <svg viewBox="0 0 54 20" style={svg}>
      <path
        d="M1 4 Q14 14 27 6 T53 5"
        fill="none"
        stroke="#334155"
        strokeWidth="1"
      />
      <ellipse cx="7" cy="9" rx="2.4" ry="3.4" fill="#ef4444" />
      <ellipse cx="17" cy="11" rx="2.4" ry="3.4" fill="#facc15" />
      <ellipse cx="27" cy="8" rx="2.4" ry="3.4" fill="#22c55e" />
      <ellipse cx="37" cy="7" rx="2.4" ry="3.4" fill="#3b82f6" />
      <ellipse cx="47" cy="8" rx="2.4" ry="3.4" fill="#f97316" />
    </svg>
  ),
  "party-hat": (
    <svg viewBox="0 0 32 32" style={svg}>
      <path d="M8 28 L16 3 L24 28 Z" fill="#7c3aed" />
      <path
        d="M11 19 L21 19 M10 24 L22 24 M13 12 L19 12"
        stroke="#facc15"
        strokeWidth="2"
      />
      <circle cx="16" cy="3.5" r="3" fill="#f97316" />
    </svg>
  ),
  heart: (
    <svg viewBox="0 0 32 32" style={svg}>
      <path
        d="M16 28 C4 19 2 13 5 8 C8 4 13 5 16 10 C19 5 24 4 27 8 C30 13 28 19 16 28 Z"
        fill="#e11d48"
      />
    </svg>
  ),
  crescent: (
    <svg viewBox="0 0 32 32" style={svg}>
      <path d="M20 4 A12 12 0 1 0 28 24 A10 10 0 1 1 20 4 Z" fill="#f59e0b" />
      <path
        d="M24 9 l1.2 2.6 2.8 .3 -2.1 1.9 .6 2.8 -2.5 -1.4 -2.5 1.4 .6 -2.8 -2.1 -1.9 2.8 -.3 Z"
        fill="#fde68a"
      />
    </svg>
  ),
  "flag-ribbon": (
    <svg viewBox="0 0 32 32" style={svg}>
      <path d="M16 14 L8 30 L12 29 L14 32 L18 18 Z" fill="#008751" />
      <path d="M16 14 L24 30 L20 29 L18 32 L14 18 Z" fill="#00a05e" />
      <circle cx="16" cy="11" r="8" fill="#008751" />
      <circle cx="16" cy="11" r="5" fill="#ffffff" />
      <circle cx="16" cy="11" r="2" fill="#008751" />
    </svg>
  ),
  leaf: (
    <svg viewBox="0 0 32 32" style={svg}>
      <path d="M6 26 C4 14 12 4 28 4 C28 18 20 28 6 26 Z" fill="#ea580c" />
      <path
        d="M6 26 C12 20 18 14 24 8"
        stroke="#9a3412"
        strokeWidth="1.4"
        fill="none"
      />
    </svg>
  ),
};
