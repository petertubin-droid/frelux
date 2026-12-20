import SpecialistToolPage, {
  num,
  req,
  type SpecialistToolConfig,
} from "@/components/tools/specialist/SpecialistToolPage";
import {
  calculateLiftTraffic,
  type LiftResult,
} from "@/lib/estimation/specialist/lift-traffic-engine";
import { SpecialistInputError } from "@/lib/estimation/specialist/types";
import LiftGroupChart from "@/components/tools/specialist/visuals/LiftGroupChart";

export const LIFT_TRAFFIC_CONFIG: SpecialistToolConfig<LiftResult> = {
  route: "/lift-traffic-calculator",
  toolName: "Lift Traffic Calculator",
  fileSlug: "lift-traffic",
  defaults: {
    scalars: {
      floorsAboveEntrance: "10",
      floorHeightM: "3.5",
      populationPerFloor: "80",
      arrivalRatePercent: "12",
      targetIntervalS: "30",
      lifts: "5",
      carCapacityPersons: "13",
      ratedSpeedMs: "1.6",
      accelerationMs2: "0.8",
      doorOpenS: "2",
      doorCloseS: "3",
      passengerTransferS: "1.2",
      carLoadingPercent: "80",
    },
    rows: {},
  },
  groups: [
    {
      key: "building",
      title: "Building and traffic",
      description:
        "Take the arrival rate and target interval from your design guide for the building type, for example CIBSE Guide D or ISO 8100-32.",
      fields: [
        {
          key: "floorsAboveEntrance",
          label: "Floors above the entrance",
          unit: "floors",
        },
        { key: "floorHeightM", label: "Floor to floor height", unit: "m" },
        {
          key: "populationPerFloor",
          label: "Population per floor",
          unit: "people",
          help: "Net floor area ÷ area per person, or the actual headcount.",
        },
        {
          key: "arrivalRatePercent",
          label: "Arrival rate in the busiest 5 minutes",
          unit: "%",
          help: "Offices are often designed for 11 to 15%, residential for 5 to 8%.",
        },
        {
          key: "targetIntervalS",
          label: "Longest acceptable interval",
          unit: "s",
          help: "Average time between lifts leaving the entrance. Offices often aim for 30 s or less.",
        },
      ],
    },
    {
      key: "lifts",
      title: "Lifts",
      fields: [
        { key: "lifts", label: "Number of lifts in the group", unit: "nr" },
        {
          key: "carCapacityPersons",
          label: "Rated car capacity",
          unit: "persons",
        },
        { key: "ratedSpeedMs", label: "Rated speed", unit: "m/s" },
        { key: "accelerationMs2", label: "Acceleration", unit: "m/s²" },
        { key: "doorOpenS", label: "Door opening time", unit: "s" },
        { key: "doorCloseS", label: "Door closing time", unit: "s" },
        {
          key: "passengerTransferS",
          label: "Time per passenger in or out",
          unit: "s",
        },
        {
          key: "carLoadingPercent",
          label: "Car loading at peak",
          unit: "%",
          help: "Share of rated capacity actually carried. 80% is the usual design figure.",
        },
      ],
    },
  ],
  compute: (v) => {
    const s = v.scalars;
    const loading = num(s.carLoadingPercent);
    // The field is a percentage; the engine works in a fraction. Checking it
    // here keeps the message in the visitor's unit: 120% used to read "Car
    // loading must be between 0.3 and 1."
    if (loading !== undefined && (loading < 30 || loading > 100))
      throw new SpecialistInputError(
        "Car loading at peak must be between 30 and 100%.",
      );
    return calculateLiftTraffic({
      floorsAboveEntrance: req(s.floorsAboveEntrance),
      floorHeightM: req(s.floorHeightM),
      populationPerFloor: req(s.populationPerFloor),
      arrivalRatePercent: req(s.arrivalRatePercent),
      targetIntervalS: req(s.targetIntervalS),
      lifts: req(s.lifts),
      carCapacityPersons: req(s.carCapacityPersons),
      ratedSpeedMs: req(s.ratedSpeedMs),
      accelerationMs2: num(s.accelerationMs2),
      doorOpenS: num(s.doorOpenS),
      doorCloseS: num(s.doorCloseS),
      passengerTransferS: num(s.passengerTransferS),
      carLoading: loading === undefined ? undefined : loading / 100,
    });
  },
  renderVisual: (v, result, setScalar) =>
    result ? (
      <LiftGroupChart
        scenarios={result.scenarios}
        targetIntervalS={Number(v.scalars.targetIntervalS)}
        selected={result.scenario.lifts}
        onSelect={(n) => setScalar("lifts", String(n))}
      />
    ) : null,
  disclaimer:
    "A preliminary up-peak traffic check by the round trip time method. The lift maker and a lift consultant confirm the final group, car size, speed and shaft layout, and local lift codes govern safety.",
  method:
    "Passengers per trip are the car loading × rated capacity. The probable stops and the highest floor reached follow from the number of floors and passengers. The round trip time adds the run up and back at rated speed, the time lost at each stop for slowing, door closing and opening, and the time for passengers to get in and out. Interval is round trip time ÷ lifts, and five minute handling capacity is 300 × passengers × lifts ÷ round trip time.",
  scopeNote:
    "Morning up-peak, one entrance floor and equal populations on each floor. Lunch time and down-peak traffic, zoned or express groups, double deck cars and destination control need a simulation.",
};

export default function LiftTrafficCalculator() {
  return <SpecialistToolPage config={LIFT_TRAFFIC_CONFIG} />;
}
