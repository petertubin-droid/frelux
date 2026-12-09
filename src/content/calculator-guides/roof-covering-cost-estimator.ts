import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/** Cost-focused guide for the roof covering estimator. */
export const roofCoveringCostEstimatorGuide: CalculatorGuide = {
  slug: "roof-covering-cost-estimator",
  heading: "How the roof covering estimator works",
  howItWorks: [
    "Start with the plan area of the building, not the roof area. A roof is always bigger than the floor beneath it, because it slopes.",
    "Convert plan area to roof area with the slope factor. A 15 degree pitch needs about 1.04 times the plan area, 22.5 degrees about 1.08, 30 degrees about 1.15, and 35 degrees about 1.22. Multiply, do not guess, because the difference on a large roof is several sheets.",
    "Divide the roof area by the effective width of the sheet, not its full width. A sheet sold as 0.9 m wide covers about 0.83 m once the side lap is taken, and a long sheet run needs a length that lands on a purlin.",
    "Add waste and the trims. Five per cent covers cutting at hips, valleys and the ridge. Ridge caps, barge boards and screws are separate lines: roughly 10 to 14 screws per sheet, more in an exposed location.",
    "Labour is quoted per square metre of roof, and it rises with pitch, height and complexity. A simple gable at low level is the cheapest roof there is; a hip and valley with dormers is not.",
  ],
  workedExample: {
    intro:
      "A 120 m² footprint with a 22.5 degree pitch, covered in long span sheets 0.9 m wide with a 0.83 m effective cover, screwed at 12 per sheet.",
    steps: [
      { label: "Plan area", value: "120 m²" },
      { label: "Slope factor at 22.5 degrees", value: "1.08" },
      { label: "Roof area", value: "130 m²" },
      {
        label: "Sheets at 0.83 m effective cover, 3.6 m long",
        value: "44 sheets",
      },
      { label: "Waste at 5 per cent", value: "46 sheets" },
      { label: "Screws at 12 per sheet", value: "552 screws" },
    ],
    result:
      "So a 120 m² footprint at 22.5 degrees is about 130 m² of roof, which is 46 sheets once waste is counted, plus 552 screws and the ridge caps.",
    note: "Screws are cheap and the cause of most leaks. Use the correct length for the purlin, with the sealing washer, and never reuse a hole that has already been driven.",
  },
  ratioTable: {
    caption:
      "Slope factors by pitch, and the fixings that go with a sheet roof. Check the manufacturer's lap and fixing guidance for the profile you buy.",
    columns: ["Pitch", "Slope factor", "Roof area from 100 m² plan", "Notes"],
    rows: [
      ["15 degrees", "1.04", "104 m²", "Minimum for many profiles"],
      ["22.5 degrees", "1.08", "108 m²", "Common residential pitch"],
      ["30 degrees", "1.15", "115 m²", "Better shedding, more sheet"],
      ["35 degrees", "1.22", "122 m²", "Steep, slower and dearer to fix"],
      [
        "Screws",
        "10 to 14 per sheet",
        "Not applicable",
        "More in exposed sites",
      ],
    ],
  },
  faqs: [
    {
      question: "How much overhang should a roof have?",
      answer:
        "Enough to throw water clear of the wall, typically 450 to 600 mm at the eaves and 300 to 450 mm at the gable. More overhang shades the wall and protects it, but it also catches wind, so it needs fixing accordingly.",
    },
    {
      question: "What sheet thickness should I use?",
      answer:
        "0.45 mm is common for domestic work and 0.55 mm for longer spans or exposed sites. Thicker sheet resists foot traffic and wind uplift better, and the price difference is small next to the cost of re-roofing.",
    },
    {
      question: "Does the estimate include purlins and trusses?",
      answer:
        "No. This covers the covering, fixings and trims. The structural frame is a separate calculation, and its spacing decides the screw positions, so it has to be settled first.",
    },
    {
      question: "Why does my roof area differ from the plan area?",
      answer:
        "Because the roof is on a slope. Every pitch has a factor: 1.08 at 22.5 degrees means a 120 m² footprint is 130 m² of roof. Quoting the plan area underestimates the sheets and the labour.",
    },
    {
      question: "Should I add a ceiling or insulation under the sheets?",
      answer:
        "In a hot climate, yes. A reflective foil or a ceiling keeps the heat out and stops condensation on the underside of the sheet. Both are separate from the covering cost and worth pricing at the same time.",
    },
  ],
  limits:
    "This is a covering and fixing estimate. It does not design the roof structure, does not include fascia, gutters or insulation, and assumes a regular roof shape. Hips, valleys and dormers add cutting and labour that a per square metre figure will not capture.",
};
