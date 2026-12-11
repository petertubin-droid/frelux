import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the decking takeoff. The worked example is the engine's
 * output for the page's opening values: a 5 m by 4 m deck, 145 mm boards at a
 * 5 mm gap, 4.8 m board length, joists at 400 mm centres, 10% waste.
 */
export const deckingTakeoffGuide: CalculatorGuide = {
  slug: "decking-takeoff",
  heading: "How the decking calculator works",
  howItWorks: [
    "Measure the deck length, along the direction the boards run, and its width, across the boards, in metres. The joists run across the width, under the boards.",
    "Add the board face width to the gap between boards. A 145 mm board with a 5 mm gap covers 150 mm of deck, and that 150 mm is what the rows are counted with.",
    "Divide the deck width by the cover and round up to get the number of rows. Divide the deck length by the board length and round up to get the boards in each row. Rows times boards per row is the net board count, then waste is added and rounded up.",
    "Joists are counted at the spacing you enter, plus one to close the far end. Each joist is as long as the deck is wide, so the joist timber is the joist count times the width.",
    "Screws are counted where a board crosses a joist: two screws at every crossing. Every row crosses every joist once, and every butt joint adds a second board end on a joist, which needs its own pair. The same waste allowance is then added.",
  ],
  workedExample: {
    intro:
      "A garden deck 5 m long and 4 m wide, in 145 mm boards bought 4.8 m long, laid with a 5 mm gap on joists at 400 mm centres, with 10% waste. These are the figures the page opens with.",
    steps: [
      { label: "Board cover (145 mm + 5 mm)", value: "150 mm" },
      { label: "Rows (4,000 mm ÷ 150 mm, rounded up)", value: "27" },
      { label: "Boards per row (5 m ÷ 4.8 m, rounded up)", value: "2" },
      { label: "Boards (27 × 2), then 10% waste", value: "54, order 60" },
      { label: "Joists (5,000 mm ÷ 400 mm + 1)", value: "14, each 4 m" },
      { label: "Joist timber (14 × 4 m)", value: "56 m" },
      { label: "Screws (27 rows × 15 fixings × 2), then 10%", value: "810, order 891" },
    ],
    result:
      "The deck takes 60 boards, 14 joists of 4 m (56 m of joist timber) and about 891 deck screws.",
    note: "Each row here is one 4.8 m board plus a short 0.2 m piece, so the offcut from one row can often start the next. Staggering the joints that way can bring the board order down, but never place two butt joints side by side on the same joist.",
  },
  ratioTable: {
    caption:
      "Board coverage for common board widths at a 5 mm gap. Linear metres per square metre is what a timber yard prices by.",
    columns: ["Board face", "Cover", "Board per m² of deck"],
    rows: [
      ["90 mm", "95 mm", "10.5 m"],
      ["120 mm", "125 mm", "8.0 m"],
      ["145 mm", "150 mm", "6.7 m"],
      ["190 mm", "195 mm", "5.1 m"],
    ],
  },
  faqs: [
    {
      question: "How big should the gap between deck boards be?",
      answer:
        "Five millimetres is the usual figure for kiln-dried softwood and composite boards, and it is the calculator's starting value. Wet timber shrinks as it dries, so it is often laid tight. Composite boards have their own spacing in the manufacturer's guide.",
    },
    {
      question: "What joist spacing do I need?",
      answer:
        "400 mm centres suits most softwood and composite boards, and is the calculator's default. Thicker hardwood boards can span further. Diagonal boards need closer joists because each board spans a longer distance between them.",
    },
    {
      question: "How many screws per board?",
      answer:
        "Two at every joist the board crosses, plus two at each board end. On a 400 mm joist grid with 145 mm boards that is about 6.7 rows times 2.5 joists per metre, or 33 screws per square metre of deck, before waste. Hidden fixing clips replace face screws on many composite systems.",
    },
    {
      question: "Does the calculator count bearers and posts?",
      answer:
        "No. It counts the deck boards, the joists that carry them and the screws. The bearers, posts, footings and any ledger fixed to the house depend on the deck height and the ground, and need their own design.",
    },
  ],
  limits:
    "The count is for a rectangular deck with boards laid square to the joists. It does not cover bearers, posts, footings, joist hangers, fascia boards, steps, balustrades or hidden fixing systems, and it does not check the joist size for the span.",
};
