import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the scaffolding calculator. The worked example is the engine's
 * output for the page's opening values: a 48 m perimeter, 6 m high, with 2 m
 * lifts, 2.4 m bays, four boards a bay and ties on a 4 m grid.
 */
export const scaffoldingGuide: CalculatorGuide = {
  slug: "scaffolding",
  heading: "How the scaffolding calculator works",
  howItWorks: [
    "Enter the length of scaffold, usually the perimeter of the building, and the height to the top working platform. Perimeter times height is the face area, which is how scaffold hire is often priced.",
    "The height is divided into lifts of 2 m and the run into bays of 2.4 m, both rounded up. Change either to suit the system you are hiring.",
    "Standards, the vertical tubes, stand in two rows, inner and outer, at every bay position: two times the bays plus one. Ledgers run along the scaffold between standards: two per bay at every lift. Transoms run across the scaffold at every standard position on every lift, and carry the boards.",
    "Boards are counted at four per bay on every lift, the usual platform width. Ties into the building are counted on a 4 m grid in both directions.",
    "If you enter a hire rate per square metre per week and the number of weeks, the calculator prices the hire from the face area.",
  ],
  workedExample: {
    intro:
      "A two-storey house with a 48 m perimeter, scaffolded to 6 m, with 2 m lifts, 2.4 m bays, four boards per bay and ties every 4 m. These are the figures the page opens with.",
    steps: [
      { label: "Face area (48 m × 6 m)", value: "288 m²" },
      { label: "Lifts (6 m ÷ 2 m)", value: "3" },
      { label: "Bays (48 m ÷ 2.4 m)", value: "20" },
      { label: "Standards (2 × (20 + 1))", value: "42" },
      { label: "Ledgers (2 × 20 bays × 3 lifts)", value: "120" },
      { label: "Transoms (21 positions × 3 lifts)", value: "63" },
      { label: "Boards (20 bays × 3 lifts × 4)", value: "240" },
      { label: "Ties (48 ÷ 4) × (6 ÷ 4, rounded up)", value: "24" },
    ],
    result:
      "The scaffold covers 288 m² of face and takes 42 standards, 120 ledgers, 63 transoms, 240 boards and 24 ties.",
    note: "At a hire rate of, say, 2 per m² per week in your currency, four weeks would cost 288 × 2 × 4 = 2,304. The calculator starts the rate at zero, so it never prices with a figure you have not checked.",
  },
  ratioTable: {
    caption:
      "Component counts per 10 m of scaffold run, for each 2 m lift, on 2.4 m bays with four boards a bay. Multiply by the run and the lifts for a rough count.",
    columns: ["Component", "Per 10 m per lift", "Basis"],
    rows: [
      ["Bays", "4.2", "10 m ÷ 2.4 m"],
      ["Ledgers", "8.3", "Two per bay"],
      ["Transoms", "5.2", "One per standard position"],
      ["Boards", "16.7", "Four per bay"],
    ],
  },
  faqs: [
    {
      question: "How is scaffolding priced?",
      answer:
        "Often by face area per week: the length of scaffold times its height, times a weekly rate. Some suppliers price per component or per bay per week instead. The calculator gives both the area and the component counts so you can compare quotes either way.",
    },
    {
      question: "What is a lift in scaffolding?",
      answer:
        "The vertical distance between one working platform and the next, usually about 2 m so that a worker can stand on one and reach the next. A 6 m scaffold has three lifts.",
    },
    {
      question: "How many ties does a scaffold need?",
      answer:
        "The calculator counts one tie per 4 m in each direction as a starting point. The real pattern depends on the scaffold height, whether it is sheeted or netted, the wind on the site and the building it is tied into, and is set by the scaffold designer.",
    },
    {
      question: "Why are there more ledgers than standards?",
      answer:
        "Because a standard is one tall tube that serves every lift, while ledgers are needed at every lift. With three lifts, each bay needs six ledgers, two at each level, but shares its standards with the next bay.",
    },
  ],
  limits:
    "This is a quantity estimate on a simple bay and lift grid. It does not count base plates, sole boards, bracing, toe boards, guardrails, ladders, couplers or returns at corners, and it is not a scaffold design. Scaffolds must be designed, erected and inspected by a competent person under local regulations.",
};
