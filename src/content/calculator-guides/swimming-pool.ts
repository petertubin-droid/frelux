import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the swimming pool calculator. The worked example is the
 * engine's output for the page's opening figures: a 10 × 5 m pool, 1.0 m to
 * 2.0 m deep, 200 mm walls and floor, 6 hour turnover, 35 m³/h per m² filter.
 */
export const swimmingPoolGuide: CalculatorGuide = {
  slug: "swimming-pool",
  heading: "How the swimming pool calculator works",
  howItWorks: [
    "Enter the inside length and width of the pool and the water depth at the shallow and deep ends. The floor is taken as one even slope between them, which is how most residential pools are built.",
    "Set the shell: wall and floor thickness, blinding, the working space you dig around the walls, and a steel ratio for planning. These are planning figures, because the engineer who designs the water-retaining shell decides the final thickness and steel.",
    "The calculator measures the water volume, the dig down to the underside of the blinding, the sloped floor slab and walls up to the coping, the formwork, waterproofing, tiles with waste, the waterline band, coping and the backfill around the shell.",
    "For the plant it divides the volume by your turnover time to get the pump flow, divides the flow by your filtration rate to get the sand filter area, and picks the smallest suction and return pipe bores that keep the water velocity under your limits.",
    "The long section above the results is drawn from your inputs as you type, with the depths exaggerated so the fall is visible, and flags a floor that is too steep where people stand.",
  ],
  workedExample: {
    intro:
      "The page's opening pool: 10 m by 5 m, 1.0 m deep at the shallow end and 2.0 m at the deep end, 200 mm walls and floor, 0.6 m working space, a 6 hour turnover and a filtration rate of 35 m³/h per m².",
    steps: [
      { label: "Water volume, 10 × 5 × average depth 1.5 m", value: "75 m³" },
      { label: "Excavation with working space", value: "145.46 m³" },
      { label: "Shell floor plus wall concrete", value: "11.28 + 10.16 = 21.45 m³" },
      { label: "Reinforcement at 110 kg/m³", value: "2,359 kg" },
      { label: "Tiles or mosaic with 10% waste", value: "109.72 m²" },
      { label: "Pump flow, 75 m³ ÷ 6 h", value: "12.5 m³/h" },
      { label: "Sand filter area, 12.5 ÷ 35", value: "0.36 m²" },
      { label: "Suction and return bores", value: "65 mm and 50 mm" },
    ],
    result:
      "The pool holds 75 m³ of water and needs about 21.5 m³ of shell concrete and 110 m² of tiles, with a 12.5 m³/h pump on a 0.36 m² sand filter.",
    note: "The floor falls 1 in 10, steeper than the 1 in 15 many standards allow in water shallower than 1.5 m. Making the pool longer, or holding the shallow end flat before the slope starts, fixes that.",
  },
  ratioTable: {
    caption:
      "Common turnover times. Your pool standard or health authority sets the figure for your pool; the calculator uses the one you enter.",
    columns: ["Pool use", "Typical turnover", "Pump flow for 75 m³"],
    rows: [
      ["Private residential", "6 to 8 hours", "9.4 to 12.5 m³/h"],
      ["Hotel or apartment block", "4 to 6 hours", "12.5 to 18.8 m³/h"],
      ["Public or heavily used", "2 to 4 hours", "18.8 to 37.5 m³/h"],
      ["Children's or splash pool", "0.5 to 1 hour", "Sized on its own volume"],
    ],
  },
  faqs: [
    {
      question: "How many litres is my pool?",
      answer:
        "Length times width times the average depth gives cubic metres, and each cubic metre is 1,000 litres. The opening 10 × 5 m pool at an average 1.5 m holds 75 m³, which is 75,000 litres.",
    },
    {
      question: "How thick should a concrete pool shell be?",
      answer:
        "Residential shells are often 150 to 250 mm, but the shell retains water and resists soil and groundwater pressure, so an engineer designs the thickness and steel. The calculator's 200 mm and 110 kg/m³ are for budgeting only.",
    },
    {
      question: "What size pump do I need?",
      answer:
        "Divide the water volume by the turnover time your standard requires. For 75 m³ on a 6 hour turnover that is 12.5 m³/h at the head the pipework and filter create, which the pump supplier confirms from its curve.",
    },
    {
      question: "Why is my floor slope flagged?",
      answer:
        "Many pool standards limit the slope to about 1 in 15 where the water is shallow enough to stand, so bathers do not slide into deep water. The drawing marks the floor when it is steeper than that.",
    },
  ],
  limits:
    "Rectangular in-ground pools with one even floor slope. Freeform shapes, overflow and infinity edges, balance tanks, heating, dosing and the structural design of the shell need a pool designer and an engineer.",
};
