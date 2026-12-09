import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/** Cost-focused guide for the POP ceiling estimator. */
export const popCeilingCostEstimatorGuide: CalculatorGuide = {
  slug: "pop-ceiling-cost-estimator",
  heading: "How the POP ceiling estimator works",
  howItWorks: [
    "Measure the ceiling area, which is the floor area of the room. Deduct nothing for furniture; a ceiling covers the whole room.",
    "Divide by the coverage of the board you are buying. A standard POP board of 1.2 by 2.4 m covers 2.88 m², so a 30 m² ceiling needs eleven boards before waste. Add 10 per cent for cutting around the perimeter and any curves.",
    "Count the framing. Metal channels and hangers are usually taken at 2 to 3 metres per square metre depending on the design, and screws at roughly 15 to 20 per square metre. A plain flat ceiling uses the lower end; a coffered or curved design uses more.",
    "Add jointing materials, which are easy to forget and are a real cost: joint tape, filler, and the skim or paint that follows. A ceiling is not finished when the boards are up.",
    "Labour is quoted per square metre and rises sharply with complexity. A flat ceiling with a simple cornice is a different job from a multi level design with concealed lighting.",
  ],
  workedExample: {
    intro:
      "A 30 m² sitting room getting a flat POP ceiling with a plain perimeter cornice, using 1.2 by 2.4 m boards.",
    steps: [
      { label: "Ceiling area", value: "30 m²" },
      { label: "Boards at 2.88 m² each", value: "11 boards" },
      { label: "Waste at 10 per cent", value: "12 boards" },
      { label: "Metal channel at 2.5 m per m²", value: "75 m" },
      { label: "Screws at 18 per m²", value: "540 screws" },
      { label: "Joint tape and filler", value: "about 40 m of joint" },
    ],
    result:
      "So a flat 30 m² ceiling comes to about 12 boards, 75 m of channel, 540 screws, and jointing for roughly 40 m of board edge.",
    note: "The board count is the small part of the bill. Framing, jointing and labour usually cost more than the boards themselves, so price the whole system rather than the sheets.",
  },
  ratioTable: {
    caption:
      "Planning figures for a POP ceiling. A coffered or curved design moves every figure towards the upper end.",
    columns: ["Item", "Planning figure", "What changes it"],
    rows: [
      [
        "POP board 1.2 by 2.4 m",
        "2.88 m² per board",
        "Board thickness and brand",
      ],
      ["Board waste", "8 to 12 per cent", "Room shape, curves, recesses"],
      ["Metal channel", "2 to 3 m per m²", "Design, joist spacing, hangers"],
      ["Screws", "15 to 20 per m²", "Channel spacing"],
      [
        "Joint tape and filler",
        "About 1.3 m per m² of board edge",
        "Board size, number of joints",
      ],
      [
        "Cornice",
        "Linear metres of perimeter",
        "Room perimeter, profile depth",
      ],
    ],
  },
  faqs: [
    {
      question: "How much ceiling height does POP cost me?",
      answer:
        "Plan on 100 to 150 mm for a flat ceiling including the framing, and 200 to 300 mm for a design with a recessed centre or concealed lighting. In a room already under 2.6 m, that matters.",
    },
    {
      question: "Is POP better than PVC ceiling?",
      answer:
        "They solve different problems. POP gives a seamless, paintable finish and takes curves and coffers, but it cracks with movement and dislikes damp. PVC is cheaper, faster and handles moisture, but it reads as a panel ceiling and cannot be shaped the same way.",
    },
    {
      question: "Can a POP ceiling carry a ceiling fan?",
      answer:
        "Not on its own. A fan needs a fixing into the structural slab above, with the board cut around it and a proper hook or bracket. Tell the installer before the boards go up.",
    },
    {
      question: "Does the estimate include painting?",
      answer:
        "No. POP is skimmed and painted after jointing, and that is a separate trade with its own material and labour. A ceiling that is boarded but unpainted is not a finished ceiling.",
    },
    {
      question: "Why does a design ceiling cost so much more?",
      answer:
        "Because the framing multiplies. Every step, cove and recess needs its own channels, hangers and board cuts, and the labour per square metre of finished ceiling roughly doubles on a multi level design.",
    },
  ],
  limits:
    "This is a material and cost estimate for a POP ceiling. It does not design the framing for a structural load, does not include painting or electrical work for concealed lighting, and cannot see the condition of the slab above. Confirm board coverage with your supplier.",
};
