import VisualCard from "./VisualCard";

export interface LiftScenario {
  lifts: number;
  intervalS: number;
  handlingPercent: number;
  pass: boolean;
}

/**
 * Interval for each group size against the interval target. A bar passes when
 * the group meets both the interval and the handling capacity targets, so a
 * short bar can still fail on capacity. The selected size is outlined, and the
 * same figures sit in a visually hidden table for screen readers.
 */
export default function LiftGroupChart({
  scenarios,
  targetIntervalS,
  selected,
  onSelect,
}: {
  scenarios: LiftScenario[];
  targetIntervalS: number;
  selected: number;
  onSelect?: (lifts: number) => void;
}) {
  if (!scenarios.length) return null;
  const W = 640;
  const H = 240;
  const pad = { l: 52, r: 12, t: 16, b: 40 };
  const max = Math.max(targetIntervalS * 1.3, ...scenarios.map((s) => Math.min(s.intervalS, targetIntervalS * 3)));
  const bw = (W - pad.l - pad.r) / scenarios.length;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - Math.min(v, max) / max);
  const current = scenarios.find((s) => s.lifts === selected);
  const fewest = scenarios.find((s) => s.pass);
  const legend = [
    { label: "Interval target", value: `${targetIntervalS} s` },
    ...(fewest ? [{ label: "Fewest that pass", value: `${fewest.lifts} lifts` }] : []),
    ...(current
      ? [
          {
            label: `${current.lifts} lifts`,
            value: `${current.intervalS} s · ${current.handlingPercent}% · ${current.pass ? "passes" : "fails"}`,
          },
        ]
      : []),
  ];
  return (
    <VisualCard
      title="Lifts needed"
      legend={legend}
      testId="lift-chart"
      caption="Interval (seconds between lift departures from the lobby) for each group size. Green bars meet both your interval and your handling capacity targets; the dashed line is your interval target."
    >
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Interval by number of lifts" className="h-auto w-full">
        {scenarios.map((s, i) => {
          const x = pad.l + i * bw + bw * 0.15;
          const yy = y(s.intervalS);
          const isSel = s.lifts === selected;
          return (
            <g
              key={s.lifts}
              data-testid={`lift-bar-${s.lifts}`}
              data-pass={s.pass ? "true" : "false"}
              data-selected={isSel ? "true" : "false"}
              onClick={onSelect ? () => onSelect(s.lifts) : undefined}
              style={onSelect ? { cursor: "pointer" } : undefined}
            >
              <rect
                x={x}
                y={yy}
                width={bw * 0.7}
                height={H - pad.b - yy}
                rx={4}
                fill={s.pass ? "hsl(142 71% 40%)" : "hsl(0 72% 55%)"}
                opacity={isSel ? 1 : 0.55}
                stroke={isSel ? "currentColor" : "none"}
                strokeWidth={2}
                className="text-foreground"
              />
              <text x={x + bw * 0.35} y={H - pad.b + 16} textAnchor="middle" fontSize={16} className="fill-foreground">{s.lifts}</text>
            </g>
          );
        })}
        <line x1={pad.l} x2={W - pad.r} y1={y(targetIntervalS)} y2={y(targetIntervalS)} stroke="currentColor" strokeDasharray="6 4" className="text-foreground" />
        <text x={pad.l - 6} y={y(targetIntervalS) + 4} textAnchor="end" fontSize={15} className="fill-foreground">{targetIntervalS}s</text>
        <text x={(W + pad.l) / 2} y={H - 4} textAnchor="middle" fontSize={15} className="fill-muted-foreground">Number of lifts</text>
      </svg>
      <table className="sr-only">
        <caption>Interval and handling capacity by number of lifts</caption>
        <thead>
          <tr><th scope="col">Lifts</th><th scope="col">Interval (s)</th><th scope="col">Handling (% in 5 min)</th><th scope="col">Meets targets</th></tr>
        </thead>
        <tbody>
          {scenarios.map((s) => (
            <tr key={s.lifts}><td>{s.lifts}</td><td>{s.intervalS}</td><td>{s.handlingPercent}</td><td>{s.pass ? "Yes" : "No"}</td></tr>
          ))}
        </tbody>
      </table>
    </VisualCard>
  );
}
