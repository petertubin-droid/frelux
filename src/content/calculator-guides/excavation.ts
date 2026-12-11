import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the excavation calculator. The worked example is the engine's
 * output for the page's opening values: a trench 10 m × 0.6 m × 1.2 m, 0.3 m
 * working space each side, common earth, 60% backfilled, 8 m³ trucks.
 */
export const excavationGuide: CalculatorGuide = {
  slug: "excavation",
  heading: "How the excavation calculator works",
  howItWorks: [
    "Enter the length, width and depth of the trench or pit as drawn, and how many identical pits there are. The width is the width of the footing or pipe that goes in it.",
    "The calculator adds working space on each side, 300 mm by default, because a worker needs room to fix formwork, lay blocks or joint pipes. A 600 mm footing is dug 1.2 m wide.",
    "Length times dug width times depth is the bank volume: the soil as it sits in the ground. That is the figure a contractor measures and is paid for.",
    "Soil swells once it is dug. The calculator adds a bulking allowance for the soil type you choose, from 10% for sand up to 50% for broken rock, to get the loose volume that has to be loaded and moved.",
    "Enter how much of the dug soil goes back as backfill. What is left is carted away. Its loose volume is divided by the truck capacity and rounded up to whole loads.",
  ],
  workedExample: {
    intro:
      "A strip footing trench 10 m long for a 600 mm wide footing, dug 1.2 m deep in common earth, with 300 mm working space each side, 60% of the spoil going back as backfill, and 8 m³ tipper trucks. These are the figures the page opens with.",
    steps: [
      { label: "Dug width (0.6 m + 2 × 0.3 m)", value: "1.2 m" },
      { label: "Bank volume (10 × 1.2 × 1.2 m)", value: "14.4 m³" },
      { label: "Loose volume (14.4 × 1.25)", value: "18.0 m³" },
      { label: "Backfill (60% of 14.4 m³)", value: "8.64 m³" },
      { label: "Disposal ((14.4 − 8.64) × 1.25)", value: "7.2 m³ loose" },
      { label: "Truck loads (7.2 ÷ 8, rounded up)", value: "1 load" },
    ],
    result:
      "The trench is 14.4 m³ of digging, which swells to 18 m³ once it is out of the ground. After backfilling, 7.2 m³ is carted away in one 8 m³ truck.",
    note: "The working space doubled the dug width, so it doubled the digging. On a narrow footing it is often the largest single item in the excavation, so check the figure with whoever will do the work.",
  },
  ratioTable: {
    caption:
      "Bulking allowances the calculator uses for each soil type. One cubic metre in the ground becomes this much loose.",
    columns: ["Soil type", "Bulking", "1 m³ dug becomes"],
    rows: [
      ["Sand or gravel", "10%", "1.10 m³"],
      ["Common earth", "25%", "1.25 m³"],
      ["Clay", "30%", "1.30 m³"],
      ["Rock, broken", "50%", "1.50 m³"],
    ],
  },
  faqs: [
    {
      question: "What is the difference between bank and loose volume?",
      answer:
        "Bank volume is the soil in the ground, undisturbed. Loose volume is the same soil after digging, when air gets between the lumps and it takes up more room. Contractors usually price digging by bank volume and haulage by loose volume.",
    },
    {
      question: "How much working space should I allow?",
      answer:
        "The calculator starts at 300 mm each side, which is enough to fix formwork or lay blockwork in a shallow trench. Deeper trenches that need shoring or battered sides take more. If the footing is cast directly against the earth, the working space can be zero.",
    },
    {
      question: "Does the calculator account for battered sides?",
      answer:
        "No. It calculates vertical sides. A trench deeper than about 1.2 m usually needs shoring or sloped sides to be safe, and sloping the sides adds a lot of extra digging. Agree the method with a competent person before pricing.",
    },
    {
      question: "How do I convert to cubic yards?",
      answer:
        "The page shows the bank volume in cubic yards too. One cubic metre is about 1.31 cubic yards, so the 14.4 m³ trench is about 18.8 yd³ of digging.",
    },
  ],
  limits:
    "This is a quantity estimate for rectangular trenches and pits with vertical sides. It does not allow for battering, shoring, groundwater, rock breaking, compaction of the backfill, or the stability of the excavation. Trench safety must be assessed by a competent person.",
};
