import VisualCard from "./VisualCard";

export interface ProfileLayer {
  thicknessM: number;
  type: "clay" | "sand";
}

/**
 * The ground as entered: the borehole layers, the water table, the footing at
 * its founding depth and the pile down to its toe, with the computed
 * allowables written beside them. Depths are to scale; widths are not.
 */
export default function SoilProfile({
  layers,
  waterTableM,
  footing,
  pile,
}: {
  layers: ProfileLayer[];
  waterTableM?: number;
  footing?: { widthM: number; depthM: number; allowableKPa: number | null };
  pile?: {
    lengthM: number;
    shaftKN: number | null;
    baseKN: number | null;
    allowableKN: number | null;
  };
}) {
  const valid = layers.filter((l) => Number.isFinite(l.thicknessM) && l.thicknessM > 0);
  const logDepth = valid.reduce((s, l) => s + l.thicknessM, 0);
  const depth = Math.max(
    logDepth,
    pile && Number.isFinite(pile.lengthM) ? pile.lengthM + 1 : 0,
    footing && Number.isFinite(footing.depthM) ? footing.depthM + (footing.widthM || 1) * 2 : 0,
  );
  if (!(depth > 0)) return null;
  const W = 640;
  const H = 320;
  const top = 24;
  const sy = (H - top - 16) / depth;
  let z = 0;
  const bands = valid.map((l, i) => {
    const y = top + z * sy;
    z += l.thicknessM;
    return { ...l, y, h: l.thicknessM * sy, i };
  });
  const yWT = waterTableM !== undefined && Number.isFinite(waterTableM) ? top + waterTableM * sy : null;
  const legend: { label: string; value: string }[] = [];
  if (valid.length)
    legend.push({
      label: "Borehole log",
      value: valid.map((l) => `${l.type === "clay" ? "Clay" : "Sand"} ${l.thicknessM} m`).join(", "),
    });
  if (yWT !== null) legend.push({ label: "Water table", value: `${waterTableM} m` });
  if (footing?.allowableKPa != null)
    legend.push({ label: "Footing allowable", value: `${footing.allowableKPa} kPa` });
  if (pile?.shaftKN != null) legend.push({ label: "Pile shaft", value: `${pile.shaftKN} kN` });
  if (pile?.baseKN != null) legend.push({ label: "Pile base", value: `${pile.baseKN} kN` });
  if (pile?.allowableKN != null)
    legend.push({ label: "Pile allowable", value: `${pile.allowableKN} kN` });
  const fx = 150;
  const px = 420;
  return (
    <VisualCard
      title="Ground profile"
      testId="soil-profile"
      legend={legend}
      caption="Depths to scale, widths not. Layers, water table and foundations as you entered them, with the allowables computed from your soil report values."
    >
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Soil layers with footing and pile" className="h-auto w-full">
        {bands.length ? (
          bands.map((b) => (
            <g key={b.i} data-testid={`soil-band-${b.type}`}>
              <rect x={0} y={b.y} width={W} height={b.h} fill={b.type === "clay" ? "hsl(25 45% 55% / 0.45)" : "hsl(45 80% 60% / 0.45)"} />
              <text x={8} y={b.y + 20} fontSize={15} className="fill-foreground">
                {b.type === "clay" ? "Clay" : "Sand"} · {b.thicknessM} m
              </text>
            </g>
          ))
        ) : (
          <rect x={0} y={top} width={W} height={H - top} fill="hsl(25 45% 55% / 0.35)" />
        )}
        <line x1={0} x2={W} y1={top} y2={top} stroke="currentColor" strokeWidth={2} className="text-foreground" />
        {yWT !== null ? (
          <g data-testid="soil-water-table">
            <line x1={0} x2={W} y1={yWT} y2={yWT} stroke="hsl(199 89% 45%)" strokeWidth={2} strokeDasharray="8 5" />
            <text x={W - 8} y={yWT - 5} textAnchor="end" fontSize={15} fill="hsl(199 89% 35%)">▽ water {waterTableM} m</text>
          </g>
        ) : null}
        {footing && Number.isFinite(footing.depthM) ? (
          <g data-testid="soil-footing">
            <rect x={fx - 10} y={top} width={20} height={footing.depthM * sy} className="fill-muted-foreground" />
            <rect x={fx - 50} y={top + footing.depthM * sy - 12} width={100} height={12} className="fill-foreground" />
            <text x={fx} y={top + footing.depthM * sy + 22} textAnchor="middle" fontSize={15} className="fill-foreground">
              {footing.allowableKPa !== null ? `${footing.allowableKPa} kPa allowable` : "Footing"}
            </text>
          </g>
        ) : null}
        {pile && Number.isFinite(pile.lengthM) ? (
          <g data-testid="soil-pile">
            <rect x={px - 9} y={top} width={18} height={pile.lengthM * sy} className="fill-foreground" />
            <text x={px + 16} y={top + (pile.lengthM * sy) / 2} fontSize={15} className="fill-foreground">
              {pile.shaftKN !== null ? `shaft ${pile.shaftKN} kN` : "Pile"}
            </text>
            <text x={px + 16} y={top + pile.lengthM * sy - 4} fontSize={15} className="fill-foreground">
              {pile.baseKN !== null ? `base ${pile.baseKN} kN` : `toe ${pile.lengthM} m`}
            </text>
          </g>
        ) : null}
      </svg>
    </VisualCard>
  );
}
