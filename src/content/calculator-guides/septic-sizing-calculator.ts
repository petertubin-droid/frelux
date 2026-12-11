import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the septic sizing worksheet. The worked example is the
 * engine's output for the page's opening values (4 people, 120 L each a day,
 * 2 days retention, 20% freeboard, 2 m soakaway depth) plus an example soil
 * loading rate of 30 L/m²/day, which the page leaves blank on purpose.
 */
export const septicSizingCalculatorGuide: CalculatorGuide = {
  slug: "septic-sizing-calculator",
  heading: "How the septic tank sizing calculator works",
  howItWorks: [
    "Enter the number of people the system serves and the design flow per person per day. The page starts at 120 litres per person, but the figure your local authority requires governs.",
    "Enter the retention time in days, and any extra storage for sludge between emptyings. Daily flow times retention plus storage days gives the working volume of the tank: the liquid it holds below the outlet.",
    "Freeboard is added on top as a percentage, for the air space and scum layer above the liquid. Working volume plus freeboard is the total tank volume to build or buy. Both are shown in cubic metres, US gallons and imperial gallons.",
    "For the soakaway, enter the soil loading rate from a percolation test on your site: how many litres a square metre of soil can absorb each day. Daily flow divided by that rate is the absorption area the soakaway needs.",
    "With the soakaway depth, the calculator works out an indicative diameter for a round soakaway pit that offers that area through its base and walls. With no soil rate entered, it does not size the soakaway at all, rather than guess.",
  ],
  workedExample: {
    intro:
      "A four-person household at 120 litres each a day, with two days' retention, no extra sludge storage, 20% freeboard, and a 2 m deep soakaway in soil whose percolation test gave 30 litres per m² per day.",
    steps: [
      { label: "Daily flow (4 × 120 L)", value: "480 litres" },
      { label: "Working volume (480 L × 2 days)", value: "0.96 m³" },
      { label: "Total volume with 20% freeboard", value: "1.15 m³" },
      { label: "In US gallons", value: "about 304 gal" },
      { label: "Soakaway area (480 ÷ 30)", value: "16 m²" },
      { label: "Soakaway pit, 2 m deep", value: "about 2.03 m across" },
    ],
    result:
      "The household needs a septic tank of at least 1.15 m³ total volume and, in that soil, a soakaway offering 16 m² of absorbing surface, which a round pit about 2 m across and 2 m deep provides.",
    note: "Many authorities set a minimum tank size regardless of the arithmetic, often well above this figure for a single house. Use the larger of the two.",
  },
  ratioTable: {
    caption:
      "Tank volumes at 120 litres per person a day, two days' retention and 20% freeboard, and the soakaway area in soil absorbing 30 L per m² a day. Your local rules may require more.",
    columns: ["People", "Daily flow", "Tank total", "Soakaway area"],
    rows: [
      ["4", "480 L", "1.15 m³", "16 m²"],
      ["6", "720 L", "1.73 m³", "24 m²"],
      ["8", "960 L", "2.30 m³", "32 m²"],
      ["10", "1,200 L", "2.88 m³", "40 m²"],
    ],
  },
  faqs: [
    {
      question: "What size septic tank do I need for a family of four?",
      answer:
        "At 120 litres a person a day and two days' retention, 0.96 m³ of working volume, 1.15 m³ with freeboard. Many codes set a higher minimum for a house, such as 2.7 m³ under the British standard or 1,000 US gallons in many US states, so check the local rule and build to whichever is larger.",
    },
    {
      question: "Why is the soakaway left blank?",
      answer:
        "Because the soil decides it, and nothing but a percolation test on your plot can tell you how fast your soil drains. Clay may absorb a few litres per m² a day; sandy soil many times more. A guessed figure could size a soakaway that floods.",
    },
    {
      question: "Is a soakaway pit allowed where I live?",
      answer:
        "Not everywhere. Many jurisdictions, including those following US EPA guidance, UK Building Regulations Part H and EN 12566 in Europe, prohibit discharging septic effluent into a deep pit and require a drainfield or secondary treatment. Ask the local authority before building.",
    },
    {
      question: "What is freeboard in a septic tank?",
      answer:
        "The space above the liquid surface, below the lid. It holds the floating scum layer and lets gas move to the vent. The calculator adds 20% by default.",
    },
  ],
  limits:
    "This is a preliminary sizing worksheet, not a septic system design or approval. Sanitation rules, groundwater levels, setback distances from wells and boundaries, maintenance access and effluent standards are set locally. Have the design checked by a licensed sanitation or environmental professional and the local authority before building.",
};
