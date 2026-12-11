import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the stormwater and soakaway calculator.
 *
 * Every figure in the worked example was produced by calculateStormwater()
 * with the inputs stated in the intro, and the pipe table by fullBoreCapacity()
 * at Manning n 0.012. The rainfall and infiltration figures are illustrations
 * only: the page leaves them blank because they must come from local data.
 */
export const stormwaterSoakawayGuide: CalculatorGuide = {
  slug: "stormwater-soakaway",
  heading: "How the stormwater and soakaway calculator works",
  howItWorks: [
    "List every surface that drains to the system, with its plan area and a runoff coefficient. The coefficient is the share of rain that runs off rather than soaking in: close to 1 for a pitched roof, lower for gravel or lawn. Multiplying each area by its coefficient and adding them gives the effective area.",
    "Enter the design rainfall intensity for your location, in millimetres per hour. It comes from the local intensity, duration and frequency data your drainage authority or met office publishes, for the return period they require. Rainfall varies too much between places for any global figure, so the field starts blank and nothing is calculated until you fill it.",
    "Peak flow follows the rational method, Q = C × i × A. With the effective area in square metres and the intensity in millimetres per hour, the flow in litres per second is the effective area times the intensity divided by 3,600.",
    "The pipe is sized with Manning's equation running full. The calculator tries each standard bore, smallest first, and keeps the first one whose full-bore capacity at your gradient beats the peak flow. It then checks that the velocity is at least 0.75 m/s, so silt keeps moving, and no more than 3 m/s, so the pipe does not scour.",
    "The optional soakaway follows the BRE Digest 365 storage balance. The storm's rainfall depth falls on the effective area; water leaves through the four sides of the pit at half its depth, at the infiltration rate you measured in a trial pit. The pit is enlarged in 100 mm steps until its fill can hold what is left, and then it must half empty within 24 hours, ready for the next storm.",
  ],
  workedExample: {
    intro:
      "A 120 m² roof (coefficient 0.95) and 60 m² of paving (0.85), at an illustrative 50 mm/h design intensity, draining through 30 m of pipe at 1 in 80 with Manning n 0.012. The soakaway takes a 60 minute storm of 30 mm, a measured infiltration rate of 0.00001 m/s, a 1.5 m effective depth and plastic crates at 0.95 porosity.",
    steps: [
      { label: "Effective area (120 × 0.95 + 60 × 0.85)", value: "165 m²" },
      { label: "Peak flow (165 × 50 ÷ 3,600)", value: "2.29 L/s" },
      {
        label: "100 mm pipe at 1 in 80, running full",
        value: "6.26 L/s at 0.8 m/s",
      },
      { label: "Storm inflow (165 m² × 0.030 m)", value: "4.95 m³" },
      {
        label: "Soaked away during the storm, 1.9 m pit",
        value: "0.21 m³",
      },
      { label: "Water to store (4.95 − 0.21)", value: "4.74 m³" },
      {
        label: "Pit 1.9 × 1.9 × 1.5 m at 0.95 porosity holds",
        value: "5.14 m³",
      },
      { label: "Time to half empty", value: "about 11.6 hours" },
    ],
    result:
      "A 100 mm pipe carries the 2.29 L/s peak with room to spare, and a 1.9 m square soakaway 1.5 m deep stores the storm and half empties in under 12 hours.",
    note: "The 50 mm/h intensity, the 30 mm storm and the infiltration rate are illustrations, not values for any place. Use the figures for your own site: a slower soil or a heavier storm can change the soakaway size several times over.",
  },
  ratioTable: {
    caption:
      "Full-bore capacity and velocity of smooth pipes at Manning n 0.012, from the same equation the calculator uses. A velocity below 0.75 m/s fails the self-cleansing check.",
    columns: ["Bore", "1 in 40", "1 in 80", "1 in 150"],
    rows: [
      ["100 mm", "8.8 L/s, 1.13 m/s", "6.3 L/s, 0.80 m/s", "4.6 L/s, 0.58 m/s"],
      [
        "150 mm",
        "26.1 L/s, 1.48 m/s",
        "18.4 L/s, 1.04 m/s",
        "13.5 L/s, 0.76 m/s",
      ],
      [
        "225 mm",
        "76.9 L/s, 1.93 m/s",
        "54.4 L/s, 1.37 m/s",
        "39.7 L/s, 1.00 m/s",
      ],
    ],
  },
  faqs: [
    {
      question: "Why does the calculator not fill in a rainfall figure for me?",
      answer:
        "Because no single figure is safe. A design storm in one city can be three times the intensity of the same return period somewhere else, and an undersized drain floods. The page asks for your local intensity, storm depth and infiltration rate and waits until you enter them.",
    },
    {
      question: "How do I find my soil's infiltration rate?",
      answer:
        "Dig a trial pit at the soakaway position and depth, fill it with water and time how fast the level falls, usually three times in a row. BRE Digest 365 sets out the test and the arithmetic. A rate below 0.000001 m/s is usually too slow for a soakaway; the calculator warns you and an attenuation tank with a controlled outfall is the normal answer.",
    },
    {
      question: "What porosity should I use for the soakaway fill?",
      answer:
        "About 0.95 for plastic geocellular crates and about 0.3 for clean rubble or stone. Rubble needs a pit roughly three times the size for the same storage, which is why crates are now common despite their price.",
    },
  ],
  limits:
    "This is preliminary sizing from the figures you enter. It does not choose a return period or climate change allowance, check groundwater level or the distance to foundations, or design an attenuation tank or outfall. Your drainage authority's method governs the final design.",
};
