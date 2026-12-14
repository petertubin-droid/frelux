/**
 * The wall as a framer marks it (2026-12-14).
 *
 * A takeoff of studs and track is easy to trust only when you can see the
 * layout it came from, so this draws one wall run to scale: the two tracks, the
 * studs at the centres that were entered, and the opening with its king studs,
 * jack studs and header. Every position comes from the engine's own layout
 * rules (commonStudsForRun, studsDisplacedByOpening) rather than from a second
 * copy of the arithmetic here, so the picture cannot disagree with the
 * schedule beside it.
 */
import {
  MM_PER_INCH,
  layoutPositionsMm,
  studsDisplacedByOpening,
  type HeaderType,
  type UnitSystem,
  type WallInput,
} from "@/lib/engineering/steel-framing";

const PAD = 26;
const WIDTH = 640;

export interface SteelFramingDiagramProps {
  wall: WallInput;
  studSpacingMm: number;
  headerType: HeaderType;
  units: UnitSystem;
  /** Wording for the opening kinds, so a door and a window read differently. */
  className?: string;
}

/**
 * A length in the drawing's own units, for the dimension labels.
 *
 * Imperial lengths are rounded to the nearest half inch before they are split
 * into feet and inches, because 2,743 mm is 107.99 inches: split first and it
 * reads 8′-12″, which is not a length anyone marks. A rounded 12 carries into
 * the foot, so the same wall reads 9′-0″.
 */
function label(mm: number, units: UnitSystem): string {
  if (units === "imperial") {
    const halves = Math.round((mm / MM_PER_INCH) * 2);
    const feet = Math.floor(halves / 24);
    const inches = (halves - feet * 24) / 2;
    const inchText = inches % 1 === 0 ? String(inches) : inches.toFixed(1);
    return feet > 0 ? `${feet}′-${inchText}″` : `${inchText}″`;
  }
  return mm >= 1000 ? `${(mm / 1000).toFixed(2)} m` : `${Math.round(mm)} mm`;
}

export default function SteelFramingDiagram({
  wall,
  studSpacingMm,
  headerType,
  units,
  className,
}: SteelFramingDiagramProps) {
  const length = Math.max(1, wall.lengthMm);
  const height = Math.max(1, wall.heightMm);
  const scale = (WIDTH - PAD * 2) / length;
  const drawHeight = height * scale;
  const totalHeight = drawHeight + PAD * 2;
  const x = (mm: number) => PAD + mm * scale;
  // SVG y grows downwards; the underside of the bottom track is y = 0.
  const y = (mm: number) => PAD + drawHeight - mm * scale;

  const opening = wall.openings.find((o) => o.widthMm > 0 && o.heightMm > 0);
  const openingLeft = opening
    ? Math.min(Math.max(0, (length - opening.widthMm) / 2), length)
    : 0;
  const openingRight = opening ? openingLeft + opening.widthMm : 0;
  const sill = opening ? Math.min(opening.sillMm, height) : 0;
  const head = opening ? Math.min(sill + opening.heightMm, height) : 0;

  // The engine's own layout, so the picture and the schedule cannot disagree.
  const positions = layoutPositionsMm(length, studSpacingMm);
  const displaced = opening
    ? studsDisplacedByOpening(opening.widthMm, studSpacingMm, length)
    : 0;
  const studs = positions.filter(
    (p) => !opening || p <= openingLeft || p >= openingRight,
  );

  const trackThickness = Math.max(2, 60 * scale);
  const studWidth = Math.max(1.5, 89 * scale);
  const isLoadBearing = wall.role === "loadbearing";
  const description = opening
    ? `${wall.name}: ${label(length, units)} long and ${label(height, units)} high, studs at ${label(studSpacingMm, units)} centres, with a ${label(opening.widthMm, units)} by ${label(opening.heightMm, units)} opening${sill > 0 ? ` whose sill is ${label(sill, units)} above the floor` : " at floor level"}. ${studs.length} studs remain on the run after ${displaced} layout position${displaced === 1 ? "" : "s"} inside the opening are replaced by king studs, jack studs and a ${headerType === "box" ? "box" : "back-to-back"} header.`
    : `${wall.name}: ${label(length, units)} long and ${label(height, units)} high, studs at ${label(studSpacingMm, units)} centres, with no openings. ${studs.length} studs on the run.`;

  return (
    <figure className={className}>
      <svg
        viewBox={`0 0 ${WIDTH} ${Math.max(totalHeight, 120)}`}
        role="img"
        aria-label={description}
        data-testid="steel-framing-diagram"
        data-studs={studs.length}
        data-openings={opening ? 1 : 0}
        className="h-auto w-full rounded-xl border border-border/60 bg-white dark:bg-slate-950"
      >
        <title>{description}</title>

        {/* the two tracks, drawn as the members they are */}
        <rect
          data-member="bottom_track"
          x={x(0)}
          y={y(0) - trackThickness}
          width={length * scale}
          height={trackThickness}
          fill="rgba(30,64,175,0.85)"
        />
        <rect
          data-member="top_track"
          x={x(0)}
          y={y(height)}
          width={length * scale}
          height={trackThickness}
          fill="rgba(30,64,175,0.85)"
        />

        {/* common studs, from the engine's layout rule */}
        {studs.map((position) => (
          <rect
            key={position}
            data-member="common_stud"
            x={x(position) - studWidth / 2}
            y={y(height) + trackThickness}
            width={studWidth}
            height={drawHeight - trackThickness * 2}
            fill="rgba(37,99,235,0.22)"
            stroke="rgba(37,99,235,0.75)"
            strokeWidth={0.8}
          />
        ))}

        {opening && (
          <g data-member="opening">
            {/* king studs either side, jack studs inside on a load-bearing wall */}
            {[openingLeft, openingRight].map((edge) => (
              <rect
                key={`king-${edge}`}
                data-member="king_stud"
                x={x(edge) - studWidth}
                y={y(height) + trackThickness}
                width={studWidth}
                height={drawHeight - trackThickness * 2}
                fill="rgba(220,38,38,0.28)"
                stroke="rgba(220,38,38,0.8)"
                strokeWidth={0.8}
              />
            ))}
            {isLoadBearing &&
              [openingLeft, openingRight].map((edge) => (
                <rect
                  key={`jack-${edge}`}
                  data-member="jack_stud"
                  x={x(edge) + (edge === openingLeft ? 0 : -studWidth * 0.6)}
                  y={y(head)}
                  width={studWidth * 0.6}
                  height={head - trackThickness}
                  fill="rgba(249,115,22,0.3)"
                  stroke="rgba(249,115,22,0.85)"
                  strokeWidth={0.6}
                />
              ))}
            {/* the header over the opening, two members for a box header */}
            <rect
              data-member="header"
              x={x(openingLeft)}
              y={y(head) - trackThickness * (headerType === "box" ? 2 : 1)}
              width={opening.widthMm * scale}
              height={trackThickness * (headerType === "box" ? 2 : 1)}
              fill="rgba(147,51,234,0.3)"
              stroke="rgba(147,51,234,0.85)"
              strokeWidth={0.8}
            />
            {/* the opening itself */}
            <rect
              data-member="clear_opening"
              x={x(openingLeft)}
              y={y(head)}
              width={opening.widthMm * scale}
              height={(head - sill) * scale}
              fill="rgba(15,23,42,0.04)"
              stroke="rgba(15,23,42,0.35)"
              strokeDasharray="4 3"
              strokeWidth={0.8}
            />
            {sill > 0 && (
              <rect
                data-member="sill_track"
                x={x(openingLeft)}
                y={y(sill) - trackThickness / 2}
                width={opening.widthMm * scale}
                height={trackThickness}
                fill="rgba(30,64,175,0.6)"
              />
            )}
            {/* the opening's width, dimensioned where it is */}
            <line
              x1={x(openingLeft)}
              y1={y(head) - trackThickness * 2 - 6}
              x2={x(openingRight)}
              y2={y(head) - trackThickness * 2 - 6}
              stroke="rgba(15,23,42,0.5)"
              strokeWidth={0.8}
              markerEnd="url(#sf-arrow)"
              markerStart="url(#sf-arrow)"
            />
            <text
              x={x(openingLeft) + ((openingRight - openingLeft) * scale) / 2}
              y={y(head) - trackThickness * 2 - 10}
              textAnchor="middle"
              fontSize={10}
              fill="rgba(15,23,42,0.75)"
            >
              {label(opening.widthMm, units)}
            </text>
          </g>
        )}

        {/* the run's overall length, dimensioned under the wall */}
        <line
          x1={x(0)}
          y1={y(0) + 12}
          x2={x(length)}
          y2={y(0) + 12}
          stroke="rgba(15,23,42,0.5)"
          strokeWidth={0.8}
          markerEnd="url(#sf-arrow)"
          markerStart="url(#sf-arrow)"
        />
        <text
          x={WIDTH / 2}
          y={y(0) + 24}
          textAnchor="middle"
          fontSize={10}
          fill="rgba(15,23,42,0.75)"
        >
          {label(length, units)} at {label(studSpacingMm, units)} centres
        </text>

        <defs>
          <marker
            id="sf-arrow"
            markerWidth="6"
            markerHeight="6"
            refX="3"
            refY="3"
            orient="auto"
          >
            <path d="M0,3 L6,1 L6,5 Z" fill="rgba(15,23,42,0.5)" />
          </marker>
        </defs>
      </svg>
      <figcaption className="mt-2 text-xs text-muted-foreground">
        {wall.name} drawn to scale from the numbers above: {studs.length} studs
        at {label(studSpacingMm, units)} centres
        {opening
          ? `, with the ${label(opening.widthMm, units)} opening's king studs, ${isLoadBearing ? "jack studs, " : ""}header and ${sill > 0 ? "sill" : "head"} track`
          : ""}
        . {units === "imperial" ? "Feet and inches" : "Millimetres"} are the
        drawing's units.
      </figcaption>
    </figure>
  );
}
