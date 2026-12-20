import { useEffect, useRef } from "react";
import type {
  AnimationSpeed,
  EffectScope,
  ParticleEffect,
} from "@/lib/seasonal/seasonal-decor";
import { MAX_PARTICLES, PARTICLE_SPEED } from "@/lib/seasonal/seasonal-decor";
import "./seasonal.css";

/**
 * Falling particles (snow, confetti, ...) drawn on one canvas.
 *
 * Comfort and cost: the canvas ignores the pointer, sits under the header
 * chrome and dialogs, pauses while the tab is hidden, caps the frame rate at
 * ~30fps and never draws more than MAX_PARTICLES. Nothing renders when the
 * count is zero, which is what reduced-motion and dismissed visitors get.
 */

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  hue: number;
  rot: number;
  /** Radians per frame; snow crystals turn slowly in either direction. */
  spin: number;
}

const CONFETTI = [
  "#ef4444",
  "#f59e0b",
  "#22c55e",
  "#3b82f6",
  "#a855f7",
  "#f97316",
];
const LEAVES = ["#ea580c", "#c2410c", "#d97706", "#b45309"];

export const HEADER_BAND_PX = 140;

/** Smallest and largest snow crystal radius, in CSS px. */
export const SNOW_MIN_R = 3.5;
export const SNOW_MAX_R = 8;

export function makeFlakes(
  count: number,
  w: number,
  h: number,
  rand = Math.random,
  kind: ParticleEffect = "none",
): Flake[] {
  const n = Math.max(0, Math.min(MAX_PARTICLES, Math.floor(count)));
  return Array.from({ length: n }, () => {
    if (kind === "snow") {
      // Real ❄ crystals, big enough to read as snowflakes rather than dots.
      // Bigger crystals are "closer": they fall a little faster (parallax).
      const depth = rand();
      const r = SNOW_MIN_R + depth * (SNOW_MAX_R - SNOW_MIN_R);
      return {
        x: rand() * w,
        y: rand() * h,
        r,
        vy: 0.3 + depth * 0.55 + rand() * 0.15,
        vx: (rand() - 0.5) * 0.3,
        phase: rand() * Math.PI * 2,
        hue: Math.floor(rand() * 6),
        rot: rand() * (Math.PI / 3),
        spin: (rand() - 0.5) * 0.03,
      };
    }
    return {
      x: rand() * w,
      y: rand() * h,
      r: 1.2 + rand() * 2.6,
      vy: 0.35 + rand() * 0.75,
      vx: (rand() - 0.5) * 0.3,
      phase: rand() * Math.PI * 2,
      hue: Math.floor(rand() * 6),
      rot: rand() * Math.PI,
      spin: 0.02,
    };
  });
}

/**
 * Trace a six-armed snow crystal (the ❄ shape) centred on the origin: each
 * arm carries two pairs of side branches, like a real dendrite. Drawn as
 * strokes so it stays crisp at any size and needs no emoji font, which
 * renders differently (or not at all) across phones and countries.
 */
export function traceSnowflake(
  ctx: Pick<CanvasRenderingContext2D, "moveTo" | "lineTo">,
  r: number,
) {
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    // Main arm.
    ctx.moveTo(0, 0);
    ctx.lineTo(cos * r, sin * r);
    // Two branch pairs at 45% and 72% of the arm, angled 60° outwards.
    for (const [at, len] of [
      [0.45, 0.34],
      [0.72, 0.24],
    ] as const) {
      const bx = cos * r * at;
      const by = sin * r * at;
      for (const side of [-1, 1]) {
        const b = a + (side * Math.PI) / 3;
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(b) * r * len, by + Math.sin(b) * r * len);
      }
    }
  }
}

/** Pre-rendered crystals, one per half-pixel radius, so a frame is blits. */
const spriteCache = new Map<number, HTMLCanvasElement | null>();

function snowSprite(r: number, dpr: number): HTMLCanvasElement | null {
  const key = Math.round(r * 2) / 2 + dpr * 1000;
  if (spriteCache.has(key)) return spriteCache.get(key) ?? null;
  let sprite: HTMLCanvasElement | null = null;
  try {
    const pad = 3;
    const size = Math.ceil((r + pad) * 2 * dpr);
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const g = c.getContext?.("2d");
    if (g) {
      g.scale(dpr, dpr);
      g.translate(size / dpr / 2, size / dpr / 2);
      paintSnowflake(g, r);
      sprite = c;
    }
  } catch {
    sprite = null;
  }
  spriteCache.set(key, sprite);
  return sprite;
}

/**
 * White crystal with a soft slate halo so it reads on the white light theme
 * as well as on the dark theme and photos.
 */
function paintSnowflake(ctx: CanvasRenderingContext2D, r: number) {
  ctx.strokeStyle = "#ffffff";
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(1, r * 0.17);
  ctx.shadowColor = "rgba(71,85,105,0.55)";
  ctx.shadowBlur = 2;
  ctx.beginPath();
  traceSnowflake(ctx, r);
  ctx.stroke();
}

/** Advance one frame; flakes leaving the band re-enter from the top. */
export function stepFlakes(
  flakes: Flake[],
  w: number,
  h: number,
  speed: number,
  t: number,
) {
  for (const f of flakes) {
    f.y += f.vy * speed;
    f.x += f.vx * speed + Math.sin(t / 900 + f.phase) * 0.25;
    f.rot += f.spin * speed;
    if (f.y - f.r > h) {
      f.y = -f.r * 2;
      f.x = Math.random() * w;
    }
    if (f.x < -10) f.x = w + 10;
    else if (f.x > w + 10) f.x = -10;
  }
}

function draw(
  ctx: CanvasRenderingContext2D,
  flakes: Flake[],
  kind: ParticleEffect,
  h: number,
  fadeBand: boolean,
  dpr = 1,
) {
  for (const f of flakes) {
    // In header mode the flakes fade out as they reach the content below.
    const alpha = fadeBand ? Math.max(0, 1 - f.y / h) : 1;
    if (alpha <= 0) continue;
    ctx.save();
    ctx.globalAlpha =
      alpha *
      (kind === "snow"
        ? // Nearer (bigger) crystals are a touch more solid.
          0.7 + ((f.r - SNOW_MIN_R) / (SNOW_MAX_R - SNOW_MIN_R)) * 0.25
        : 0.75);
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rot);
    switch (kind) {
      case "snow": {
        const sprite = snowSprite(f.r, dpr);
        if (sprite) {
          const d = sprite.width / dpr;
          ctx.drawImage(sprite, -d / 2, -d / 2, d, d);
        } else {
          paintSnowflake(ctx, f.r);
        }
        break;
      }
      case "confetti":
        ctx.fillStyle = CONFETTI[f.hue % CONFETTI.length];
        ctx.fillRect(-f.r, -f.r / 2, f.r * 2, f.r);
        break;
      case "sparkles":
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          ctx.lineTo(Math.cos(a) * f.r * 1.6, Math.sin(a) * f.r * 1.6);
          ctx.lineTo(
            Math.cos(a + Math.PI / 4) * f.r * 0.5,
            Math.sin(a + Math.PI / 4) * f.r * 0.5,
          );
        }
        ctx.closePath();
        ctx.fill();
        break;
      case "hearts": {
        const s = f.r * 0.9;
        ctx.fillStyle = "#f43f5e";
        ctx.beginPath();
        ctx.moveTo(0, s);
        ctx.bezierCurveTo(-s * 2, -s * 0.5, -s * 0.6, -s * 2, 0, -s * 0.6);
        ctx.bezierCurveTo(s * 0.6, -s * 2, s * 2, -s * 0.5, 0, s);
        ctx.fill();
        break;
      }
      case "leaves":
        ctx.fillStyle = LEAVES[f.hue % LEAVES.length];
        ctx.beginPath();
        ctx.ellipse(0, 0, f.r * 1.8, f.r * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      default:
        break;
    }
    ctx.restore();
  }
}

export default function SeasonalParticles({
  kind,
  count,
  speed,
  scope,
  contained = false,
}: {
  kind: ParticleEffect;
  count: number;
  speed: AnimationSpeed;
  scope: EffectScope;
  /** Fill the parent instead of the viewport (admin preview). */
  contained?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const active = kind !== "none" && count > 0;

  useEffect(() => {
    const canvas = ref.current;
    if (!active || !canvas) return;
    const ctx = canvas.getContext?.("2d");
    if (!ctx) return;
    let w = 0;
    let h = 0;
    let flakes: Flake[] = [];
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = () => {
      const box = contained
        ? canvas.parentElement?.getBoundingClientRect()
        : null;
      w = box?.width ?? window.innerWidth;
      h =
        box?.height ??
        (scope === "header" ? HEADER_BAND_PX : window.innerHeight);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      flakes = makeFlakes(count, w, h, Math.random, kind);
    };
    size();
    let raf = 0;
    let last = 0;
    const tick = (t: number) => {
      raf = window.requestAnimationFrame(tick);
      if (t - last < 33) return; // ~30fps is plenty for snow
      last = t;
      ctx.clearRect(0, 0, w, h);
      stepFlakes(flakes, w, h, PARTICLE_SPEED[speed], t);
      draw(ctx, flakes, kind, h, scope === "header" && !contained, dpr);
    };
    const start = () => {
      if (!raf) raf = window.requestAnimationFrame(tick);
    };
    const stop = () => {
      window.cancelAnimationFrame(raf);
      raf = 0;
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    window.addEventListener("resize", size);
    document.addEventListener("visibilitychange", onVisibility);
    start();
    return () => {
      stop();
      window.removeEventListener("resize", size);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [active, kind, count, speed, scope, contained]);

  if (!active) return null;
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      data-testid="seasonal-particles"
      data-kind={kind}
      data-count={count}
      data-scope={scope}
      className={
        contained
          ? "pointer-events-none absolute inset-0 h-full w-full"
          : "seasonal-particles"
      }
    />
  );
}
