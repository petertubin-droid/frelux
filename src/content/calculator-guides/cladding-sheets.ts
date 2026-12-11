import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the cladding sheet calculator. Every figure in the worked
 * example is the engine's own output for the page's opening values: a 20 m by
 * 3 m wall in 1000 mm cover sheets, 3000 mm long, 150 mm end lap, 10% waste.
 */
export const claddingSheetsGuide: CalculatorGuide = {
  slug: "cladding-sheets",
  heading: "How the cladding sheet calculator works",
  howItWorks: [
    "Measure the wall to be clad: its length along the base and its height from the bottom rail to the top flashing, in metres. Measure each elevation separately if they differ.",
    "Enter the cover width of the sheet, not its overall width. Profiled sheets lose part of their width to the side lap, so a sheet sold as 1100 mm wide may cover only 1000 mm. The cover width is printed on the manufacturer's datasheet.",
    "The calculator divides the wall length by the cover width and rounds up. Twenty metres of wall at 1000 mm cover is exactly 20 sheets across; 20.1 m would be 21, because the last strip still needs a whole sheet.",
    "It then works out how many rows of sheets the height needs. The first sheet covers its full length. Each sheet added above it covers its length less the end lap, because the upper sheet sits over the lower one to shed water. A 3 m wall in 3 m sheets is one row with no end lap at all.",
    "Sheets across times rows gives the net count. The waste allowance is added last and the result is rounded up to a whole sheet, because nobody sells part of a sheet.",
  ],
  workedExample: {
    intro:
      "A warehouse side wall 20 m long and 3 m high, clad in profiled sheets with a 1000 mm cover width, bought 3000 mm long, with a 150 mm end lap and a 10% waste allowance. These are the figures the page opens with.",
    steps: [
      { label: "Wall area (20 m × 3 m)", value: "60 m²" },
      { label: "Sheets across (20,000 mm ÷ 1000 mm)", value: "20" },
      { label: "Rows (one 3000 mm sheet covers 3 m)", value: "1" },
      { label: "Net sheets (20 × 1)", value: "20" },
      { label: "With 10% waste, rounded up", value: "22 sheets" },
    ],
    result:
      "The wall takes 22 sheets of 3000 mm length. Order 3.1 m sheets or a taller wall and the count changes: a 3.1 m wall needs a second row, which doubles the sheets.",
    note: "If the wall were 5.85 m high, one 3 m sheet plus a second sheet covering 2.85 m after its 150 mm lap would reach the top, so it would still be two rows, not three. Ordering sheets cut to the full wall height avoids end laps altogether and is often cheaper.",
  },
  ratioTable: {
    caption:
      "Sheets needed across 10 m of wall for common cover widths, before waste. The cover width, not the sheet width, decides the count.",
    columns: ["Cover width", "Sheets per 10 m", "Typical profile"],
    rows: [
      ["760 mm", "14", "Corrugated, deep profile"],
      ["840 mm", "12", "Box profile"],
      ["1000 mm", "10", "Trapezoidal"],
      ["1060 mm", "10", "Wide trapezoidal"],
    ],
  },
  faqs: [
    {
      question: "What is the difference between sheet width and cover width?",
      answer:
        "Sheet width is the size of the sheet as it comes off the truck. Cover width is what is left once it overlaps its neighbour by one corrugation or rib. Always count with the cover width; counting with the sheet width under-orders by roughly one sheet in ten.",
    },
    {
      question: "How much end lap do cladding sheets need?",
      answer:
        "The calculator starts at 150 mm, a common figure for vertical wall cladding. Roofs at a low pitch usually need more, and exposed coastal sites may call for more again. Use the figure in the sheet manufacturer's fixing guide for your profile and pitch.",
    },
    {
      question: "Why does a slightly taller wall double the sheets?",
      answer:
        "Because a second row starts as soon as the wall is taller than one sheet. The second row can be a short sheet, so ask the supplier to cut sheets to length for the top row rather than buying two full rows.",
    },
    {
      question: "Is 10% waste enough?",
      answer:
        "For a plain rectangular wall, yes. Gable ends, raking cuts, windows and doors all add offcuts, so allow 15% or more on a wall with many openings or angled edges.",
    },
  ],
  limits:
    "The calculator counts sheets for a rectangular wall. It does not deduct openings, cut gable triangles, or count flashings, corner trims, closures, fixings, sealant or the rails the sheets are fixed to. Fixing centres and wind loading come from the manufacturer and the structural engineer.",
};
