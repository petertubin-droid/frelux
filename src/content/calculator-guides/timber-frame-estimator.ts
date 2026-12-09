import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/** Timber frame guide: studs, plates, sheathing and the waste that follows. */
export const timberFrameEstimatorGuide: CalculatorGuide = {
  slug: "timber-frame-estimator",
  heading: "How the timber frame estimator works",
  howItWorks: [
    "Measure each wall as a length and a height, in metres. Add the walls together per storey, and keep openings separate, because a door or window needs a trimmer and a header rather than a stud in the middle of the gap.",
    "Choose the stud spacing. 600 mm centres is the economical default and suits most sheathing boards; 400 mm centres is used where the cladding is heavy or the wall carries more load, and it costs about a third more studs.",
    "Count studs as length divided by spacing, plus one for the end, plus two per opening for the trimmers. A 10 m wall at 600 mm centres is 18 studs before openings.",
    "Add the plates: a top plate and a bottom plate running the full wall length, so a 10 m wall needs 20 m of plate. Add noggins at mid height, one row for a 2.4 m wall and two rows above 2.7 m.",
    "Sheathing, fixings and waste come last. Sheathing is the wall area in square metres divided by the board coverage, nails or screws at roughly 20 to 30 per square metre of board, and 10 per cent waste for cutting around openings.",
  ],
  workedExample: {
    intro:
      "One 10 m long wall, 2.7 m high, framed at 600 mm centres in 90 by 45 mm studs, sheathed in 2.4 by 1.2 m boards.",
    steps: [
      { label: "Wall length and height", value: "10 m x 2.7 m = 27 m²" },
      { label: "Studs at 600 mm centres", value: "18 studs, 2.7 m each" },
      { label: "Stud timber", value: "48.6 m of 90 x 45" },
      { label: "Top and bottom plates", value: "20 m of 90 x 45" },
      { label: "Noggins, one row at mid height", value: "about 10 m" },
      {
        label: "Sheathing at 2.88 m² per board",
        value: "10 boards with waste",
      },
    ],
    result:
      "So a 10 m by 2.7 m wall needs 18 studs, 20 m of plate, about 10 m of noggins and 10 sheathing boards once waste is counted.",
    note: "Timber needs room to move. Leave a gap at the top plate for movement and keep the frame dry before it is closed in, because wet timber shrinks and every joint opens.",
  },
  ratioTable: {
    caption:
      "Planning figures for a stud wall. Studs per metre is before openings, which each add two trimmers.",
    columns: ["Item", "Planning figure", "What changes it"],
    rows: [
      [
        "Studs at 600 mm centres",
        "1.8 per metre plus one",
        "Openings add two trimmers each",
      ],
      [
        "Studs at 400 mm centres",
        "2.6 per metre plus one",
        "Heavy cladding, racking load",
      ],
      ["Plates", "2 x wall length", "Double top plate where required"],
      ["Noggins", "1 row up to 2.4 m", "Two rows above 2.7 m"],
      [
        "Sheathing board 2.4 by 1.2 m",
        "2.88 m² per board",
        "Board thickness, jointing",
      ],
      ["Waste", "10 per cent", "Openings, corners, gables"],
    ],
  },
  faqs: [
    {
      question: "Should I use 400 or 600 mm stud centres?",
      answer:
        "600 mm unless something forces 400. Board edges land on a stud at 600 with standard 1.2 m sheathing, and the wall uses a third fewer studs. Go to 400 for heavy cladding, tall walls or a design that carries more load.",
    },
    {
      question: "What timber grade and moisture content do I need?",
      answer:
        "Structural grade, marked and graded for the job, at a moisture content suited to a covered but unheated space. Unmarked timber from a yard is not a structural frame, whatever its dimensions.",
    },
    {
      question: "Is sheathing structural or just a backing?",
      answer:
        "It can be either. Structural sheathing braces the wall against racking and is part of the design; a non structural backing board only carries the cladding. The estimator counts area, not the structural role, so that decision is separate.",
    },
    {
      question: "Does the estimate include insulation and cladding?",
      answer:
        "No. Insulation sits between the studs and is measured separately, as is the cladding, the vapour barrier and the internal lining. On a finished wall those three often cost more than the frame.",
    },
    {
      question: "How much waste should I plan for?",
      answer:
        "Ten per cent covers normal cutting, and more on a wall full of openings or a gable with rake cuts. Timber offcuts are hard to use elsewhere, so under ordering shows up as a second delivery rather than as savings.",
    },
  ],
  limits:
    "This is a quantity estimate for a stud wall. It does not design the frame for wind or racking, does not choose a timber grade, and excludes insulation, sheathing fixings beyond a count, cladding, vapour barrier and internal linings. Confirm the structural design before ordering.",
};
