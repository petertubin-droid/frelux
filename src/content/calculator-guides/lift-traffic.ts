import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the lift traffic calculator. The worked example is the
 * engine's output for the page's opening building: ten floors above the
 * entrance at 3.5 m, 80 people a floor, 13 person cars at 1.6 m/s, 12% arrival
 * rate and a 30 s interval target.
 */
export const liftTrafficGuide: CalculatorGuide = {
  slug: "lift-traffic",
  heading: "How the lift traffic calculator works",
  howItWorks: [
    "Enter the building: floors above the main entrance, floor to floor height and the number of people on each floor. Then set your targets: the share of the population arriving in the busiest five minutes of the morning and the longest acceptable interval between lifts.",
    "Enter the lift: car capacity in persons, rated speed, and if you have the supplier's figures, acceleration, door times and passenger transfer time.",
    "The calculator works the classical up-peak round trip time: passengers per trip from the car loading, the probable number of stops and the highest floor reached, the time to run up and back, the time lost at each stop and the time for passengers to get in and out.",
    "Interval is the round trip time divided by the number of lifts, and handling capacity is the number of people the group lifts in five minutes as a share of the population. Both must meet your targets.",
    "The chart above the results shows every group size from one lift upwards against your interval target. Green bars meet both targets; tap a bar to try that number of lifts.",
  ],
  workedExample: {
    intro:
      "The page's opening building: 10 floors above the entrance, 3.5 m apart, 80 people on each floor (800 in all), 13 person cars loading to 80% at 1.6 m/s, with 12% arriving in five minutes and a 30 s interval target.",
    steps: [
      { label: "Passengers per trip, 80% of 13", value: "10.4" },
      { label: "Probable stops", value: "6.66" },
      { label: "Highest reversal floor", value: "9.54" },
      { label: "Round trip time", value: "120.3 s" },
      { label: "Four lifts: interval and handling", value: "30.1 s, 13.0%" },
      { label: "Five lifts: interval and handling", value: "24.1 s, 16.2%" },
      { label: "Five lifts: average wait", value: "20.4 s" },
    ],
    result:
      "Four lifts carry enough people but leave 30.1 s between departures, just over the 30 s target. Five lifts meet both targets, with an average wait of about 20 seconds.",
    note: "A small change in the target can change the answer by a whole lift, so agree the targets with the client before sizing the cores.",
  },
  ratioTable: {
    caption:
      "Targets often used for morning up-peak. Your client, code or lift consultant sets the ones you enter.",
    columns: ["Building", "Arrival rate in 5 min", "Interval"],
    rows: [
      ["Multi-tenant office", "11% to 15%", "25 to 30 s"],
      ["Single-tenant office", "15% to 17%", "25 to 30 s"],
      ["Residential", "5% to 7%", "40 to 60 s"],
      ["Hotel", "10% to 12%", "30 to 50 s"],
    ],
  },
  faqs: [
    {
      question: "How many lifts does a building need?",
      answer:
        "Enough to carry the morning arrivals within the handling capacity target and to leave the lobby often enough to meet the interval target. For the opening 10 storey office of 800 people, that is five 13 person lifts at 1.6 m/s.",
    },
    {
      question: "What is the round trip time?",
      answer:
        "The average time for one car to load at the entrance, deliver its passengers to their floors and return. It is the sum of running time, stopping time and passenger transfer time, and it sets both the interval and the handling capacity.",
    },
    {
      question: "Why does a faster lift not always help?",
      answer:
        "In a low building most of the round trip is spent stopping, opening doors and moving passengers, not travelling. Speed matters more as the building gets taller; for short travel a larger car or a better door time can do more.",
    },
    {
      question: "Is up-peak the only traffic that matters?",
      answer:
        "It is the usual sizing case for offices, but lunch time two-way traffic can be heavier in some buildings. Destination control, zoning and double-deck cars need a full traffic simulation by a lift consultant.",
    },
  ],
  limits:
    "Classical up-peak analysis with one main entrance and equal populations per floor. Lunch time and down-peak traffic, express zones, destination control and double-deck cars need a lift consultant's simulation.",
};
