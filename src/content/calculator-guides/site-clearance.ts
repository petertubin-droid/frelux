import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the site clearance calculator. The worked example is the
 * engine's output for the page's opening values: 600 m² of light shrub, topsoil
 * stripped 150 mm deep, 30% bulking, 8 m³ trucks, 1,200 m² a machine day.
 */
export const siteClearanceGuide: CalculatorGuide = {
  slug: "site-clearance",
  heading: "How the site clearance calculator works",
  howItWorks: [
    "Enter the area to clear in square metres. That is usually the building footprint plus a working margin around it, plus any driveways and paved areas, not necessarily the whole plot.",
    "Choose the vegetation. It sets how much ground one machine can clear in a day: about 2,000 m² of grass, 1,200 m² of light shrub, 700 m² of medium bush, or 300 m² of heavy trees. You can type your own figure if you know the crew.",
    "Enter the depth of topsoil to strip. The calculator starts at 150 mm. Topsoil is organic and compresses, so it is removed from under buildings and paving. Enter zero if you are only cutting vegetation.",
    "Area times strip depth gives the topsoil volume in the ground. It is increased by 30% for bulking to give the loose volume, and divided by the truck capacity, rounded up, to give the number of loads.",
    "Area divided by the daily output gives the machine days. Use it to price plant hire and to plan how long clearance will take before setting out can start.",
  ],
  workedExample: {
    intro:
      "A 600 m² plot of light shrub to be cleared for a house, with topsoil stripped 150 mm deep and carted away in 8 m³ trucks. These are the figures the page opens with.",
    steps: [
      { label: "Area to clear", value: "600 m²" },
      { label: "Topsoil in the ground (600 × 0.15 m)", value: "90 m³" },
      { label: "Loose topsoil (90 × 1.30)", value: "117 m³" },
      { label: "Truck loads (117 ÷ 8, rounded up)", value: "15 loads" },
      { label: "Machine days (600 ÷ 1,200 m² a day)", value: "0.5 days" },
    ],
    result:
      "Clearing the plot takes about half a machine day, and stripping the topsoil produces 117 m³ of loose material, or 15 truck loads.",
    note: "The haulage, not the clearing, is the larger cost here. Keeping some topsoil on site in a heap for the garden later can save several loads, and the calculator lets you set a smaller strip area or depth to price that.",
  },
  ratioTable: {
    caption:
      "Daily output the calculator assumes for one machine, and how long 1,000 m² takes. Your crew and machine may be faster or slower.",
    columns: ["Vegetation", "Area per machine day", "Days for 1,000 m²"],
    rows: [
      ["Grass", "2,000 m²", "0.5"],
      ["Light shrub", "1,200 m²", "0.83"],
      ["Medium bush", "700 m²", "1.43"],
      ["Heavy trees", "300 m²", "3.33"],
    ],
  },
  faqs: [
    {
      question: "How deep should topsoil be stripped?",
      answer:
        "The calculator starts at 150 mm, a common depth, but it varies with the site. The aim is to remove all the dark organic layer from under buildings and paving. A soil investigation or a trial pit will show how deep it actually goes on your plot.",
    },
    {
      question: "Why does stripped topsoil take up more room?",
      answer:
        "Because digging loosens it. The calculator adds 30% bulking, so 90 m³ in the ground becomes about 117 m³ in the truck. Truck loads are counted on the loose volume.",
    },
    {
      question: "Does site clearance include removing tree roots?",
      answer:
        "The heavy trees class allows for slower progress, but large stumps, roots and felled trunks are usually priced separately. Some places require a permit to fell trees, so check before clearing.",
    },
    {
      question: "Can I use this in square feet?",
      answer:
        "The area is converted and shown in square feet as well. Enter the area in square metres; 1,000 square feet is about 93 m².",
    },
  ],
  limits:
    "This is a planning estimate for clearing vegetation and stripping topsoil. It does not include tree felling permits, stump grinding, demolition of structures, contaminated soil, levelling or the disposal fees charged at the tip, and crew outputs vary with the machine and the ground.",
};
