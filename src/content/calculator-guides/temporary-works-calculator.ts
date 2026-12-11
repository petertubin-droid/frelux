import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the temporary works calculator. The worked example is the
 * engine's output for the page's opening values: a 10 m × 8 m slab 0.2 m deep,
 * and a scaffold 12 m long and 6 m high, on the engine defaults of 10% formwork
 * waste, one use, 2440 × 1220 mm sheets, 2 m bays, 2 m lifts and 0.6 m decks.
 */
export const temporaryWorksCalculatorGuide: CalculatorGuide = {
  slug: "temporary-works-calculator",
  heading: "How the temporary works calculator works",
  howItWorks: [
    "Enter the concrete element to be formed: its length, width and depth. For a slab, the formwork is the soffit under it, so the contact area is length times width. Beams add their two sides to the soffit, columns are formed on all four faces, and walls on both faces.",
    "A 10% allowance is added for cutting and joints. If the same panels will be struck and reused, the gross area is divided by the number of uses. The result is divided by the plywood sheet size, 2440 × 1220 mm by default, and rounded up to whole sheets.",
    "For access scaffold, enter the length of the run and the working height. The calculator divides the run into 2 m bays and the height into 2 m lifts, both rounded up.",
    "It counts two rows of standards, inner and outer, at every bay position and lift; two ledgers and two transoms per bay per lift; a 0.6 m wide deck on every lift; and two guardrails per bay per lift.",
    "Each quantity is listed only when it is real, so a slab with no scaffold, or a scaffold with no formwork, does not bring empty lines into the bill.",
  ],
  workedExample: {
    intro:
      "Formwork for a 10 m by 8 m suspended slab, 200 mm thick, used once, and an access scaffold 12 m long and 6 m high along one face of the building. These are the figures the page opens with.",
    steps: [
      { label: "Slab soffit contact area (10 × 8 m)", value: "80 m²" },
      { label: "With 10% cutting allowance", value: "88 m²" },
      { label: "Plywood sheets (88 ÷ 2.98 m², rounded up)", value: "30 sheets" },
      { label: "Scaffold bays (12 m ÷ 2 m) and lifts (6 m ÷ 2 m)", value: "6 bays, 3 lifts" },
      { label: "Standards (2 rows × 7 positions × 4 levels)", value: "56" },
      { label: "Ledgers (6 bays × 4 levels × 2)", value: "48" },
      { label: "Transoms (6 bays × 3 lifts × 2)", value: "36" },
      { label: "Deck (6 × 2 m × 0.6 m × 3 lifts)", value: "21.6 m²" },
      { label: "Guardrail (6 × 2 m × 3 lifts × 2)", value: "72 m" },
    ],
    result:
      "The slab needs 30 sheets of 2440 × 1220 mm plywood. The scaffold needs 56 standards, 48 ledgers, 36 transoms, 21.6 m² of deck and 72 m of guardrail.",
    note: "If the same plywood is struck and reused for three pours, the order falls to 88 ÷ 3 = 29.3 m², or 10 sheets. Real reuse depends on how carefully the panels are stripped and stored.",
  },
  ratioTable: {
    caption:
      "How the formwork contact area is measured for each element. L is length, W is width and D is depth or height.",
    columns: ["Element", "Contact area", "Faces formed"],
    rows: [
      ["Slab", "L × W", "Soffit only"],
      ["Beam", "L × (2D + W)", "Two sides and the soffit"],
      ["Column", "2 × (L + W) × D", "All four faces"],
      ["Wall", "2 × L × D", "Both faces"],
    ],
  },
  faqs: [
    {
      question: "How many plywood sheets do I need for slab formwork?",
      answer:
        "Divide the soffit area by 2.98 m², the area of a 2440 × 1220 mm sheet, after adding about 10% for cutting. An 80 m² slab needs about 30 sheets for one use. Slab edges are formed separately and are not in that figure.",
    },
    {
      question: "How many times can formwork plywood be reused?",
      answer:
        "Film-faced plywood that is oiled, stripped carefully and stored flat can often be used several times; ordinary plywood far fewer. The calculator uses one use unless you enter more, so it never assumes reuse you cannot achieve.",
    },
    {
      question: "Is this a scaffold design?",
      answer:
        "No. It counts components on a simple bay and lift grid so you can price hire or purchase. Ties, bracing, base plates, sole boards, toe boards, ladders and the load class all need a competent scaffold designer or erector.",
    },
    {
      question: "Does the calculator count props for the slab?",
      answer:
        "No. Props, bearers, joists and the falsework that carries the formwork depend on the slab thickness, the floor height and the prop system, and must be designed by a temporary works engineer.",
    },
  ],
  limits:
    "This is a quantity estimate only. It does not include props, bearers, walers, ties, edge forms, release agent or engineered falsework, and its scaffold count is not a safe scaffold design. Stability, ties, foundations, access and edge protection must be designed and checked by a competent person under local regulations.",
};
