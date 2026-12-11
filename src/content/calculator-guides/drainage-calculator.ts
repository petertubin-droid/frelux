import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the drainage calculator. The worked example is the engine's
 * output for a 20 m run of 110 mm pipe at 12.5 mm/m in a 0.45 m by 1.0 m
 * trench. The page opens at 10 mm/m and 0.75 m deep, which the engine itself
 * flags as too flat and too shallow for a 110 mm pipe, so the example uses
 * figures that pass its own checks.
 */
export const drainageCalculatorGuide: CalculatorGuide = {
  slug: "drainage-calculator",
  heading: "How the drainage calculator works",
  howItWorks: [
    "Enter the length of the drain run, the pipe diameter and the fall in millimetres per metre. A fall of 12.5 mm per metre is the same as a gradient of 1 in 80.",
    "Pipe is counted in 6 m stock lengths and rounded up, and the total fall over the run is shown so you can check the invert levels at each end.",
    "Inspection chambers are counted at one per 30 m of run, rounded up, so even a short run gets one. Add more where the drain changes direction or a branch joins.",
    "Bedding is the pipe diameter plus 150 mm of granular material each side, 100 mm deep under the pipe, with 10% waste; both the depth and the waste can be changed on the page, and a bed under 100 mm is flagged. Excavation is the trench width times its depth times the run length.",
    "If you leave the trench size blank, the calculator works it out: the pipe plus 300 mm of working space each side, and a depth of 750 mm cover plus the pipe and its bedding. If the depth you enter is shallower than that, or the fall is below the self-cleansing minimum for the pipe size, it warns you.",
  ],
  workedExample: {
    intro:
      "A 20 m foul drain in 110 mm pipe from the house to the septic tank, laid at 12.5 mm per metre (1 in 80) in a trench 0.45 m wide and 1.0 m deep.",
    steps: [
      { label: "Pipe run", value: "20 m" },
      { label: "Pipe lengths (20 m ÷ 6 m, rounded up)", value: "4" },
      { label: "Total fall (20 m × 12.5 mm)", value: "250 mm" },
      { label: "Inspection chambers (20 m ÷ 30 m, rounded up)", value: "1" },
      { label: "Bedding (20 × 0.41 × 0.10 m, plus 10%)", value: "0.90 m³" },
      { label: "Excavation (20 × 0.45 × 1.0 m)", value: "9.0 m³" },
    ],
    result:
      "The run takes four 6 m lengths of 110 mm pipe, one inspection chamber, about 0.9 m³ of pipe bedding and 9 m³ of digging, with the far end 250 mm lower than the start.",
    note: "At the page's opening figures of 10 mm per metre and a 0.75 m deep trench, the calculator warns twice: the fall is below the 12.5 mm per metre a 110 mm drain needs to carry solids, and 0.75 m leaves no room for 750 mm of cover plus the pipe and bedding (0.96 m needed). Change those two figures before you order.",
  },
  ratioTable: {
    caption:
      "Minimum self-cleansing falls the calculator checks against. A larger pipe can run flatter because it carries the same solids at a lower gradient.",
    columns: ["Pipe diameter", "Minimum fall", "Gradient"],
    rows: [
      ["75 mm", "16.7 mm per m", "1 in 60"],
      ["110 mm", "12.5 mm per m", "1 in 80"],
      ["160 mm", "6.7 mm per m", "1 in 150"],
      ["200 mm", "5.0 mm per m", "1 in 200"],
      ["250 mm", "4.0 mm per m", "1 in 250"],
    ],
  },
  faqs: [
    {
      question: "What fall does a drain pipe need?",
      answer:
        "Enough to keep solids moving. A 110 mm foul drain is commonly laid at 1 in 40 to 1 in 80, which is 25 to 12.5 mm per metre. Flatter than the minimum and the pipe silts up; very steep falls can leave solids behind as the water runs ahead. Your local plumbing code has the final figure.",
    },
    {
      question: "How deep should a drain trench be?",
      answer:
        "Deep enough for the pipe, its bedding and the cover above it. The calculator assumes 750 mm of cover, typical for a drain under a garden. Under a driveway or road the cover must be deeper, or the pipe protected with a concrete slab.",
    },
    {
      question: "How far apart should inspection chambers be?",
      answer:
        "The calculator counts one per 30 m of straight run as a starting point. Most codes also require access at every change of direction, every change of gradient, and where branches join, so add those to the count.",
    },
    {
      question: "Does this check that the pipe is big enough?",
      answer:
        "No. It checks the gradient against a self-cleansing minimum, not the pipe's carrying capacity. Sizing a drain for the flow from the number of fittings, or from rainfall for a surface water drain, is a separate hydraulic design.",
    },
  ],
  limits:
    "This is a preliminary gravity drainage takeoff. It does not size pipes for flow, design chambers or manholes, check local code connection rules, or allow for trench battering, shoring, groundwater, rock or the swell of the dug spoil.",
};
