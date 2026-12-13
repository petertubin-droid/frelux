import VisualCard from "./VisualCard";

/**
 * Long section through the pool: the water from the shallow end to the deep
 * end, the shell under it, the coping and the ground line. Depths are drawn
 * exaggerated against the length so a 10 m pool with a 1 m fall still reads,
 * and the caption says so with the exaggeration actually used.
 */
export default function PoolSection({
  lengthM,
  shallowM,
  deepM,
  freeboardM,
  wallMm,
  floorMm,
  volumeM3,
}: {
  lengthM: number;
  shallowM: number;
  deepM: number;
  freeboardM: number;
  wallMm: number;
  floorMm: number;
  volumeM3: number | null;
}) {
  const ok =
    [lengthM, shallowM, deepM].every((n) => Number.isFinite(n) && n > 0) &&
    deepM >= shallowM;
  if (!ok) return null;
  const fb = Number.isFinite(freeboardM) && freeboardM >= 0 ? freeboardM : 0;
  const wall = (Number.isFinite(wallMm) && wallMm > 0 ? wallMm : 200) / 1000;
  const floor = (Number.isFinite(floorMm) && floorMm > 0 ? floorMm : 200) / 1000;

  const W = 640;
  const H = 260;
  const padX = 48;
  const top = 46;
  const sx = (W - 2 * padX) / (lengthM + 2 * wall);
  const totalDepth = deepM + fb + floor;
  const sy = Math.min(sx * 4, (H - top - 40) / totalDepth);
  const exaggeration = Math.round((sy / sx) * 10) / 10;
  const x0 = padX + wall * sx;
  const x1 = x0 + lengthM * sx;
  const ground = top;
  const water = ground + fb * sy;
  const yS = ground + (fb + shallowM) * sy;
  const yD = ground + (fb + deepM) * sy;
  const slope = (deepM - shallowM) / lengthM;
  const steep = slope > 1 / 15;

  return (
    <VisualCard
      title="Pool long section"
      legend={[
        { label: "Length", value: `${lengthM} m` },
        { label: "Shallow end", value: `${shallowM} m` },
        { label: "Deep end", value: `${deepM} m` },
        ...(volumeM3 !== null ? [{ label: "Water", value: `${volumeM3} m³` }] : []),
        { label: "Floor fall", value: slope > 0 ? `1:${Math.round(1 / slope)}` : "level" },
      ]}
      testId="pool-section"
      caption={`Drawn to scale along the length, depths exaggerated ×${exaggeration} so the fall is visible. Floor falls 1:${slope > 0 ? Math.round(1 / slope) : "∞"}${steep ? ", steeper than the 1:15 often allowed where people stand" : ""}.`}
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Section of a ${lengthM} m pool, ${shallowM} m deep at the shallow end and ${deepM} m at the deep end`}
        className="h-auto w-full"
      >
        <line x1={8} y1={ground} x2={W - 8} y2={ground} className="stroke-muted-foreground" strokeWidth={1.5} strokeDasharray="6 4" />
        <text x={10} y={ground - 8} className="fill-muted-foreground" fontSize={15}>Ground / coping</text>
        {/* shell */}
        <polygon
          points={`${x0 - wall * sx},${ground} ${x0},${ground} ${x0},${yS} ${x1},${yD} ${x1},${ground} ${x1 + wall * sx},${ground} ${x1 + wall * sx},${yD + floor * sy} ${x0 - wall * sx},${yS + floor * sy}`}
          className="fill-muted-foreground/40"
        />
        {/* water */}
        <polygon
          points={`${x0},${water} ${x1},${water} ${x1},${yD} ${x0},${yS}`}
          fill="hsl(199 89% 48% / 0.35)"
          stroke="hsl(199 89% 40%)"
          strokeWidth={1.5}
        />
        <text x={x0 + 6} y={(water + yS) / 2 + 4} fontSize={16} className="fill-foreground">{shallowM} m</text>
        <text x={x1 - 6} y={(water + yD) / 2 + 4} fontSize={16} textAnchor="end" className="fill-foreground">{deepM} m</text>
        <text x={(x0 + x1) / 2} y={H - 12} fontSize={16} textAnchor="middle" className="fill-foreground">
          {lengthM} m{volumeM3 !== null ? ` · ${volumeM3} m³ of water` : ""}
        </text>
        <line x1={x0} y1={H - 26} x2={x1} y2={H - 26} className="stroke-foreground" strokeWidth={1} />
      </svg>
      {steep ? (
        <p data-testid="pool-steep" className="px-3 pb-2 text-xs font-semibold text-amber-700 dark:text-amber-400">
          Steep floor for a standing area
        </p>
      ) : null}
    </VisualCard>
  );
}
