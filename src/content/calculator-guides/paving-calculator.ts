import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the paving calculator.
 *
 * The bedding and joint figures are the engine's own: 40 mm of bedding sand and
 * 2.8 kg of joint sand per square metre for a 200 by 100 paver at a 3 mm joint.
 */
export const pavingCalculatorGuide: CalculatorGuide = {
  slug: "paving-calculator",
  heading: "How the paving calculator works",
  howItWorks: [
    "Measure the paved area, not the plot. Length times width of the surface to be covered, in metres. A driveway 8 m by 5 m is 40 m².",
    "Divide the paver's face plus its joint into one square metre. A 200 mm by 100 mm paver with a 3 mm joint occupies 0.203 m by 0.103 m, which is 0.0209 m², so one square metre takes 47.8 pavers.",
    "Add a cutting allowance. Edges, corners, inspection covers and curves all need cut pavers, and a cut paver is a wasted paver. Five per cent is normal on a simple rectangle, more on a curved or heavily interrupted layout.",
    "Allow 40 mm of bedding sand under the pavers. That is the engine's default because it is what compacts to a true surface; a thicker bed is unstable, and a thinner one will not correct the sub-base.",
    "Add joint sand at 2.8 kg per m², then round up. Joint sand locks the pavers and stops them chipping against each other; it is bought by weight, not by volume, so it is counted separately from the bedding.",
  ],
  workedExample: {
    intro:
      "A driveway 8 m long and 5 m wide, paved with 200 mm by 100 mm blocks at a 3 mm joint over 40 mm of bedding sand, with a five per cent cutting allowance.",
    steps: [
      { label: "Paved area (8 m × 5 m)", value: "40 m²" },
      { label: "Pavers per m² (1 ÷ 0.203 × 0.103)", value: "47.8" },
      { label: "Pavers before waste (40 × 47.8)", value: "1,912 pavers" },
      { label: "With five per cent cutting allowance", value: "2,008 pavers" },
      { label: "Bedding sand at 40 mm (40 × 0.04)", value: "1.60 m³" },
      { label: "Joint sand at 2.8 kg per m²", value: "112 kg" },
    ],
    result:
      "A 40 m² driveway takes about 2,008 pavers, 1.6 m³ of bedding sand and 112 kg of joint sand.",
    note: "The sub-base under the bedding is a separate layer and is not counted here. On soft ground it is the layer that decides whether the paving stays flat.",
  },
  ratioTable: {
    caption:
      "Paver counts per square metre for the common block sizes at a 3 mm joint, and what the bedding and joint sand come to. A thicker joint means fewer pavers and more joint sand.",
    columns: ["Paver size", "Pavers per m²", "Joint sand per m²"],
    rows: [
      ["200 × 100 mm", "47.8", "2.8 kg"],
      ["225 × 112.5 mm", "37.4", "2.8 kg"],
      ["300 × 300 mm", "10.8", "2.4 kg"],
      ["400 × 400 mm", "6.1", "2.2 kg"],
    ],
  },
  faqs: [
    {
      question: "How many pavers do I need per square metre?",
      answer:
        "About 48 of a 200 by 100 mm paver at a 3 mm joint, before cutting. With the usual five per cent allowance that is fifty per square metre, which is the figure most suppliers will quote you.",
    },
    {
      question: "How thick should the sand bedding be?",
      answer:
        "40 mm, laid loose and screeded, then compacted with the pavers. A deeper bed is a common cause of rutting, because loose sand keeps moving under the wheel load.",
    },
    {
      question: "Is joint sand the same as bedding sand?",
      answer:
        "No. Joint sand is fine, washed and graded to flow into a 3 mm gap; bedding sand is coarser and is there to level the pavers. Using bedding sand in the joints leaves them open to water.",
    },
  ],
  limits:
    "This counts pavers, bedding sand and joint sand for a flat area. It does not design the sub-base, the drainage falls, the edge restraints or the kerbs, and it does not price the work.",
};
