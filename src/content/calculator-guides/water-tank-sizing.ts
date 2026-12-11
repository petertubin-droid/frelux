import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the water tank sizing calculator. The worked example is the
 * engine's output for the page's opening values: a 2 m × 1.5 m × 1 m tank,
 * five people at 120 litres a day, two days of storage.
 */
export const waterTankSizingGuide: CalculatorGuide = {
  slug: "water-tank-sizing",
  heading: "How the water tank calculator works",
  howItWorks: [
    "Choose the tank shape. A rectangular tank needs its inside length, width and water depth. A cylindrical tank needs its inside diameter and water depth. Use inside dimensions and the depth up to the overflow, not the outside of the tank.",
    "The calculator works out the volume: length times width times depth for a box, or pi over four times the diameter squared times the depth for a cylinder. One cubic metre is 1,000 litres.",
    "Enter how many people the tank serves, how many litres each person uses a day, and how many days of storage you want. People times litres times days is the volume the household needs to hold.",
    "It compares the two. If the tank holds more than the requirement, it says how many days it will actually last at that daily use; if it holds less, it says how much more storage you need.",
    "Every figure stays editable. Daily use varies a lot with climate, plumbing and habits, so change the litres per person to match what the building really draws.",
  ],
  workedExample: {
    intro:
      "A rectangular overhead tank 2 m long, 1.5 m wide and 1 m deep inside, serving five people at 120 litres each a day, where the owner wants two days of storage. These are the figures the page opens with.",
    steps: [
      { label: "Tank volume (2 × 1.5 × 1 m)", value: "3 m³" },
      { label: "Tank capacity", value: "3,000 litres" },
      { label: "Daily use (5 people × 120 L)", value: "600 litres" },
      { label: "Requirement (600 L × 2 days)", value: "1,200 litres" },
      { label: "Surplus", value: "1,800 litres" },
      { label: "Days the tank lasts (3,000 ÷ 600)", value: "5 days" },
    ],
    result:
      "The 3,000 litre tank covers the household's two-day requirement with 1,800 litres to spare, and lasts five days at 600 litres a day.",
    note: "A cylindrical tank 1.5 m across and 1 m deep holds only 1,767 litres (pi ÷ 4 × 1.5² × 1), about 2.95 days at the same use. A round tank holds about 79% of a square tank of the same width.",
  },
  ratioTable: {
    caption:
      "Storage needed at 120 litres per person a day. Multiply by your own figure if the household uses more or less.",
    columns: ["People", "Daily use", "2 days", "3 days"],
    rows: [
      ["2", "240 L", "480 L", "720 L"],
      ["4", "480 L", "960 L", "1,440 L"],
      ["6", "720 L", "1,440 L", "2,160 L"],
      ["8", "960 L", "1,920 L", "2,880 L"],
    ],
  },
  faqs: [
    {
      question: "How many litres does one person use a day?",
      answer:
        "The calculator starts at 120 litres, a common planning figure for a home with flush toilets and a shower. Homes with bathtubs, gardens or washing machines use more; homes without piped water use far less. Use a meter reading if you have one.",
    },
    {
      question: "How many days of storage should I plan for?",
      answer:
        "It depends on how reliable the supply is. Where mains water or the borehole pump runs every day, one or two days is common. Where supply is intermittent, or the tank is filled by a water truck, size for the longest gap you expect between fills.",
    },
    {
      question: "Should I measure the tank inside or outside?",
      answer:
        "Inside, and only up to the overflow pipe. The water above the overflow spills out, and the bottom few centimetres below the outlet are not usable either, so a tank rated at 3,000 litres usually delivers a little less.",
    },
    {
      question: "Does the calculator size the tank stand?",
      answer:
        "No. A full 3,000 litre tank weighs about three tonnes. The stand, its foundation and any roof slab carrying the tank must be designed for that load by a structural engineer.",
    },
  ],
  limits:
    "The calculator compares the volume of one tank with a daily demand you enter. It does not size pumps, pipework or pressure, account for firefighting reserves or rainwater harvesting yields, or design the stand or slab that carries the tank.",
};
