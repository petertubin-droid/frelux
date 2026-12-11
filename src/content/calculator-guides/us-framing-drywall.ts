import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the US framing, drywall and shingle takeoff. The worked
 * example is the engine's output for the page's opening values: a 20 ft × 8 ft
 * wall, studs at 16 in, 10% waste, one side boarded, and a 1,200 sq ft roof
 * with 40 lf of ridge.
 */
export const usFramingDrywallGuide: CalculatorGuide = {
  slug: "us-framing-drywall",
  heading: "How the US framing and drywall takeoff works",
  howItWorks: [
    "Enter the wall length and height in feet, the stud spacing in inches, and a waste percentage. 16 inches on center is the US default; 24 inches is used for advanced framing.",
    "Studs are the wall length in inches divided by the spacing, rounded up, plus one to close the end. Add extra studs yourself for corners, wall intersections, and the king, jack and cripple studs around openings.",
    "Plates are three times the wall length: one sole plate along the bottom and a doubled top plate.",
    "Drywall is the wall area times the sides boarded, plus waste, divided by 32 sq ft for a 4 × 8 sheet and rounded up. Tape is 0.37 linear feet and compound 0.01 gallons per square foot of board, and screws are 32 per sheet.",
    "For the roof, enter the area measured on the slope and the ridge and hip length. The area plus 10% waste is divided by 100 to give squares; each square is three bundles of shingles and 320 nails, one 400 sq ft roll of underlayment covers four squares, and one bundle of cap shingles covers 20 ft of ridge.",
  ],
  workedExample: {
    intro:
      "An interior wall 20 ft long and 8 ft high, framed at 16 inches on center and drywalled on one side, plus a 1,200 sq ft shingle roof with 40 ft of ridge, both at 10% waste. These are the figures the page opens with.",
    steps: [
      { label: "Wall face (20 ft × 8 ft)", value: "160 sq ft" },
      { label: "Studs (240 in ÷ 16 in + 1)", value: "16" },
      { label: "Plates (3 × 20 ft)", value: "60 lf" },
      { label: "Drywall (160 × 1.1 ÷ 32, rounded up)", value: "6 sheets" },
      { label: "Tape, compound and screws", value: "59.2 lf, 1.6 gal, 192" },
      { label: "Roof with waste (1,200 × 1.1)", value: "1,320 sq ft, 13.2 squares" },
      { label: "Shingle bundles (13.2 × 3, rounded up)", value: "40" },
      { label: "Underlayment and nails", value: "4 rolls, 4,224 nails" },
      { label: "Ridge cap (40 ft ÷ 20 ft)", value: "2 bundles" },
    ],
    result:
      "The wall takes 16 studs, 60 linear feet of plate and 6 sheets of drywall. The roof takes 40 bundles of shingles, 4 rolls of underlayment, about 4,200 nails and 2 bundles of ridge cap.",
    note: "Boarding both sides of the wall doubles the drywall, tape, compound and screws, to 11 sheets, but leaves the studs and plates unchanged. Enter a ZIP code and a base rate to adjust the labor rate for your area.",
  },
  ratioTable: {
    caption:
      "Studs for a 20 ft wall at common spacings, before corners and openings, and the drywall for one 8 ft high side with 10% waste.",
    columns: ["Stud spacing", "Studs", "Drywall, one side"],
    rows: [
      ["12 in on center", "21", "6 sheets"],
      ["16 in on center", "16", "6 sheets"],
      ["24 in on center", "11", "6 sheets"],
    ],
  },
  faqs: [
    {
      question: "How many studs do I need for a wall?",
      answer:
        "Divide the wall length in inches by the spacing, round up, and add one. A 20 ft wall at 16 inches on center takes 16 studs. Then add three or so for each corner and intersection and the extra studs each door and window needs.",
    },
    {
      question: "How many sheets of drywall for a 12 by 12 room?",
      answer:
        "The walls are 48 ft around; at 8 ft high that is 384 sq ft, or 12 sheets before waste and 14 with 10%. Add the ceiling, 144 sq ft or 5 more sheets, if it is being drywalled too. Doors and windows are usually not deducted because the offcuts are rarely reusable.",
    },
    {
      question: "How many bundles of shingles are in a square?",
      answer:
        "Three for most three-tab and architectural shingles, and the calculator uses three. Some heavy designer shingles come four or five bundles to the square, so check the wrapper.",
    },
    {
      question: "Should I measure the roof on plan or on the slope?",
      answer:
        "On the slope. A roof is bigger than the area it covers. Divide the plan area by the cosine of the pitch, or multiply by the pitch factor; a 6 in 12 roof is about 12% larger than its footprint.",
    },
  ],
  limits:
    "This is a material count for straight walls and simple roofs. It does not frame openings, headers or corners automatically, size studs or rafters, count sheathing, drip edge, flashing, starter strip or ice and water shield, or check local code requirements.",
};
