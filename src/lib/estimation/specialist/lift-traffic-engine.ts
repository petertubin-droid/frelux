/**
 * Lift traffic analysis for the morning up-peak.
 *
 * The classical round trip time method used by CIBSE Guide D and the ISO
 * 8100-32 up-peak calculation, for a single entrance floor and floors of equal
 * population above it:
 *
 *   P   = car loading × rated capacity (passengers per trip)
 *   S   = N (1 − (1 − 1/N)^P)                 probable stops
 *   H   = N − Σ_{i=1}^{N−1} (i/N)^P           highest reversal floor
 *   RTT = 2 H tv + (S + 1) ts + 2 P tp
 *
 * tv is the time to pass one floor at rated speed and ts is the time lost at
 * each stop: the one floor flight time less tv, plus the door closing and
 * opening times. Interval is RTT ÷ lifts and the five minute handling capacity
 * is 300 P L ÷ RTT. The target arrival rate and interval come from the user,
 * because they depend on the building type and the local design guide.
 */
import {
  type DesignCheck,
  requireInRange,
  requirePositive,
  round,
  type SpecialistResult,
  SpecialistInputError,
  type TakeoffLine,
} from "./types";

export interface LiftInput {
  floorsAboveEntrance: number;
  floorHeightM: number;
  populationPerFloor: number;
  /** Share of the population arriving in the busiest five minutes, %. */
  arrivalRatePercent: number;
  /** Longest acceptable average interval, s. */
  targetIntervalS: number;
  lifts: number;
  carCapacityPersons: number;
  ratedSpeedMs: number;
  accelerationMs2?: number;
  doorOpenS?: number;
  doorCloseS?: number;
  passengerTransferS?: number;
  /** Car loading at up-peak as a share of rated capacity. */
  carLoading?: number;
  maxLifts?: number;
}

export interface LiftScenario {
  lifts: number;
  rttS: number;
  intervalS: number;
  handlingCapacity5Min: number;
  handlingPercent: number;
  averageWaitS: number;
}

/** One group size in the comparison: its figures and whether it meets both targets. */
export interface LiftGroupOption extends LiftScenario {
  pass: boolean;
}

export interface LiftResult extends SpecialistResult {
  passengersPerTrip: number;
  probableStops: number;
  highestReversal: number;
  scenario: LiftScenario;
  liftsNeeded: number | null;
  /** Every group size from one lift up to the search limit (or the entered count, if larger). */
  scenarios: LiftGroupOption[];
}

export function flightTime(distanceM: number, v: number, a: number): number {
  // Constant acceleration, jerk neglected: reaches rated speed if the run is long enough.
  if (distanceM >= (v * v) / a) return distanceM / v + v / a;
  return 2 * Math.sqrt(distanceM / a);
}

/**
 * A count that has to be whole. Rounding it silently would analyse a
 * different building from the one entered: 4.5 lifts became 5, so the page
 * passed a group the visitor had not asked about.
 */
function requireWhole(
  value: number | null | undefined,
  label: string,
  min: number,
  max: number,
): number {
  const n = requireInRange(value, label, min, max);
  if (!Number.isInteger(n))
    throw new SpecialistInputError(`${label} must be a whole number.`);
  return n;
}

export function calculateLiftTraffic(input: LiftInput): LiftResult {
  const N = requireWhole(
    input.floorsAboveEntrance,
    "Floors above the entrance",
    2,
    120,
  );
  const df = requireInRange(
    input.floorHeightM,
    "Floor to floor height",
    2.4,
    8,
  );
  const popFloor = requirePositive(
    input.populationPerFloor,
    "Population per floor",
  );
  const arrival = requireInRange(
    input.arrivalRatePercent,
    "Arrival rate",
    1,
    50,
  );
  const targetInt = requirePositive(input.targetIntervalS, "Target interval");
  const L = requireWhole(input.lifts, "Number of lifts", 1, 24);
  const CC = requireWhole(input.carCapacityPersons, "Car capacity", 4, 40);
  const v = requireInRange(input.ratedSpeedMs, "Rated speed", 0.4, 10);
  const a = requireInRange(
    input.accelerationMs2 ?? 0.8,
    "Acceleration",
    0.3,
    1.5,
  );
  const to = requireInRange(
    input.doorOpenS ?? 2.0,
    "Door opening time",
    0.5,
    10,
  );
  const tc = requireInRange(
    input.doorCloseS ?? 3.0,
    "Door closing time",
    0.5,
    10,
  );
  const tp = requireInRange(
    input.passengerTransferS ?? 1.2,
    "Passenger transfer time",
    0.5,
    5,
  );
  const load = requireInRange(input.carLoading ?? 0.8, "Car loading", 0.3, 1);
  const maxLifts = Math.round(input.maxLifts ?? 12);

  const P = load * CC;
  const S = N * (1 - (1 - 1 / N) ** P);
  let sum = 0;
  for (let i = 1; i < N; i++) sum += (i / N) ** P;
  const H = N - sum;
  const tv = df / v;
  const ts = flightTime(df, v, a) - tv + tc + to;
  const rtt = 2 * H * tv + (S + 1) * ts + 2 * P * tp;
  const population = N * popFloor;

  const scenario = (lifts: number): LiftScenario => {
    const interval = rtt / lifts;
    const hc = (300 * P * lifts) / rtt;
    const loading = P / CC;
    const awtFactor = 0.4 + (1.8 * loading - 0.77) ** 2;
    return {
      lifts,
      rttS: round(rtt, 1),
      intervalS: round(interval, 1),
      handlingCapacity5Min: round(hc, 1),
      handlingPercent: round((hc / population) * 100, 1),
      averageWaitS: round(awtFactor * interval, 1),
    };
  };
  const chosen = scenario(L);
  const meets = (s: LiftScenario) =>
    s.handlingPercent >= arrival && s.intervalS <= targetInt;
  const scenarios: LiftGroupOption[] = [];
  for (let n = 1; n <= Math.max(maxLifts, L); n++) {
    const s = scenario(n);
    scenarios.push({ ...s, pass: meets(s) });
  }
  const first = scenarios.find((s) => s.lifts <= maxLifts && s.pass);
  const liftsNeeded: number | null = first ? first.lifts : null;
  if (rtt <= 0)
    throw new SpecialistInputError(
      "The round trip time came out at zero; check the inputs.",
    );

  const checks: DesignCheck[] = [
    {
      label: "Handling capacity",
      pass: chosen.handlingPercent >= arrival,
      detail: `${L} lift(s) move ${chosen.handlingCapacity5Min} people in five minutes, ${chosen.handlingPercent}% of ${population}, against ${arrival}% arriving.`,
    },
    {
      label: "Interval",
      pass: chosen.intervalS <= targetInt,
      detail: `A lift leaves the entrance every ${chosen.intervalS} s against your ${targetInt} s target.`,
    },
  ];
  const warnings: string[] = [];
  if (liftsNeeded === null)
    warnings.push(
      `No group of up to ${maxLifts} lifts of ${CC} persons at ${v} m/s meets both targets. Try a larger car, a faster lift or zoning the building into low and high rise groups.`,
    );
  if (N * df > 50 && v < 2.5)
    warnings.push(
      `The travel is ${round(N * df, 1)} m. Lifts this tall usually run at 2.5 m/s or more.`,
    );
  warnings.push(
    "Up-peak with one entrance and equal floor populations. Lunch time and down-peak traffic, express zones, double deck cars and destination control need a full simulation.",
  );

  const travel = N * df;
  const lines: TakeoffLine[] = [
    {
      key: "lifts",
      label: `Passenger lift, ${CC} persons, ${v} m/s`,
      quantity: L,
      unit: "nr",
      category: "Vertical transport",
      basis:
        liftsNeeded !== null
          ? `Analysis shows ${liftsNeeded} needed for the targets; ${L} entered`
          : `${L} entered; targets not met within ${maxLifts}`,
    },
    {
      key: "landing-doors",
      label: "Landing entrances",
      quantity: L * (N + 1),
      unit: "nr",
      category: "Vertical transport",
      basis: `${L} lift(s) × ${N + 1} served floors`,
    },
    {
      key: "travel",
      label: "Lift travel per car",
      quantity: round(travel, 2),
      unit: "m",
      category: "Vertical transport",
      basis: `${N} floors × ${df} m`,
    },
  ];

  return {
    passengersPerTrip: round(P, 1),
    probableStops: round(S, 2),
    highestReversal: round(H, 2),
    scenario: chosen,
    liftsNeeded,
    scenarios,
    lines,
    checks,
    warnings,
    assumptions: [
      `${N} floors above the entrance, ${df} m apart, ${popFloor} people on each (${population} in all).`,
      `Cars load to ${round(load * 100, 0)}% of ${CC} persons, ${round(P, 1)} passengers a trip.`,
      `Speed ${v} m/s, acceleration ${a} m/s², doors open ${to} s and close ${tc} s, ${tp} s per passenger in or out.`,
      "Average waiting time from the CIBSE Guide D relation with car loading, valid for loadings of about 50 to 80%.",
    ],
    summary: [
      { label: "Round trip time", value: chosen.rttS, unit: "s" },
      { label: "Interval", value: chosen.intervalS, unit: "s" },
      {
        label: "Handling capacity",
        value: chosen.handlingPercent,
        unit: "% in 5 min",
      },
      { label: "Average wait", value: chosen.averageWaitS, unit: "s" },
      liftsNeeded !== null
        ? { label: "Lifts needed", value: liftsNeeded, unit: "nr" }
        : {
            // Read as "0 nr" under "No group meets the targets", the card
            // looked like an answer of zero lifts. It now states the count of
            // group sizes tried that pass, out of how many.
            label: "Group sizes that meet both targets",
            value: 0,
            unit: `of ${maxLifts}`,
          },
    ],
  };
}
