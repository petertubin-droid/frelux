import type { CSSProperties } from "react";
import type { SeasonalDecorConfig } from "@/lib/seasonal/seasonal-decor";
import { SPEED_SECONDS } from "@/lib/seasonal/seasonal-decor";
import { useSeasonalDecor } from "@/lib/seasonal/seasonal-store";
import LogoAccessory from "./LogoAccessory";
import "./seasonal.css";

/**
 * Seasonal dressing for the phone bottom navigation bar: the logo's accessory
 * (a Santa cap at Christmas) sits on the bar's corner, and in snowy seasons a
 * snow heap settles along its top edge with a few crystals drifting onto it.
 *
 * It is pure decoration: hidden from assistive technology, never catches a
 * tap, sits outside the bar's layout (the bar never changes size), stands
 * still for reduced-motion visitors and disappears when a visitor turns
 * decorations off.
 */

/**
 * Accessory size on the bar, in px. Big enough to read as the bar wearing a
 * cap on its top-left corner; it sits above the bar, so it still clears the
 * Home icon.
 */
export const NAV_ACCESSORY_EDGE = 56;

export default function BottomNavSeasonal({
  preview,
}: {
  /** Admin preview: show a draft look regardless of dates. */
  preview?: SeasonalDecorConfig;
}) {
  const decor = useSeasonalDecor(preview);
  const accessory = decor.navAccessory;
  const heap = decor.navSnowHeap;
  if (accessory === "none" && !heap) return null;
  const animated = decor.motion;
  const style: CSSProperties & Record<"--seasonal-speed", string> = {
    "--seasonal-speed": `${SPEED_SECONDS[decor.speed]}s`,
  };
  return (
    <span
      aria-hidden="true"
      data-testid="nav-seasonal"
      data-theme={decor.config.theme}
      data-animated={animated ? "true" : "false"}
      className={
        animated ? "nav-seasonal nav-seasonal-animated" : "nav-seasonal"
      }
      style={style}
    >
      {heap && <SnowHeap />}
      {accessory !== "none" && (
        <span
          className="nav-seasonal-cap"
          data-testid="nav-seasonal-accessory"
          data-accessory={accessory}
          style={{ width: NAV_ACCESSORY_EDGE, height: NAV_ACCESSORY_EDGE }}
        >
          <LogoAccessory
            accessory={accessory}
            edge={NAV_ACCESSORY_EDGE}
            animation={decor.animation}
            speed={decor.speed}
          />
        </span>
      )}
    </span>
  );
}

/** Crystals that drift down and land on the heap (animated visitors only). */
const LANDING = [
  { left: "18%", delay: "0s", size: 7 },
  { left: "47%", delay: "2.3s", size: 6 },
  { left: "76%", delay: "4.1s", size: 8 },
];

/** Glints on the heap's surface. */
const GLINTS = [
  { cx: 30, cy: 7 },
  { cx: 78, cy: 5 },
  { cx: 121, cy: 6 },
  { cx: 168, cy: 7 },
];

function SnowHeap() {
  return (
    <span className="nav-snow-heap" data-testid="nav-snow-heap">
      <svg
        viewBox="0 0 200 16"
        preserveAspectRatio="none"
        width="100%"
        height="100%"
        focusable="false"
        className="nav-snow-heap-drift"
      >
        <defs>
          <linearGradient id="frelux-nav-snow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#e0f2fe" />
          </linearGradient>
        </defs>
        <path
          d="M0 16 C6 11 12 8 22 9 C30 3 46 2 56 8 C66 4 80 2 92 8 C102 3 118 2 128 8 C138 4 154 3 164 8 C174 5 186 7 192 11 C196 13 198 15 200 16 Z"
          fill="url(#frelux-nav-snow)"
          stroke="#94a3b8"
          strokeWidth="0.9"
          vectorEffect="non-scaling-stroke"
        />
        {GLINTS.map((g, i) => (
          <circle
            key={i}
            cx={g.cx}
            cy={g.cy}
            r="1.1"
            fill="#ffffff"
            className="nav-snow-glint"
            style={{ animationDelay: `${i * 0.7}s` }}
          />
        ))}
      </svg>
      {LANDING.map((f, i) => (
        <span
          key={i}
          className="nav-snow-landing"
          style={{
            left: f.left,
            width: f.size,
            height: f.size,
            animationDelay: f.delay,
          }}
        >
          <svg viewBox="-10 -10 20 20" width="100%" height="100%">
            <path
              d="M0 -9V9M-7.8 -4.5L7.8 4.5M-7.8 4.5L7.8 -4.5M-2.5 -6.5L0 -4L2.5 -6.5M-2.5 6.5L0 4L2.5 6.5"
              stroke="#ffffff"
              strokeWidth="1.8"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </span>
      ))}
    </span>
  );
}
