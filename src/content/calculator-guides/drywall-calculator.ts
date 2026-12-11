import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the drywall calculator. The worked example is the engine's
 * output for the page's opening values in the Nigeria profile: one 10 m by
 * 3 m partition, boarded both sides, one layer, studs at 600 mm, 5% waste.
 */
export const drywallCalculatorGuide: CalculatorGuide = {
  slug: "drywall-calculator",
  heading: "How the drywall calculator works",
  howItWorks: [
    "Enter the partition length and height, and how many identical walls there are. If the building has already been sized in the shared building bar, the calculator measures the partitions from it instead.",
    "Add any doors or windows. Their area comes off the board, and each opening adds three studs: a jamb stud on each side and one across the head.",
    "Choose whether the wall is boarded on one side or both, and with one layer or two. Board area is the net wall area times the sides times the layers. That area is divided by the board size for your market, waste is added, and the result is rounded up to whole boards.",
    "Studs are counted at the spacing you enter along each wall, plus one to close the end. Top and bottom track run the full length of each wall twice, with the same waste, and are rounded up to the stock length sold in your market.",
    "Screws are counted at 12 per square metre of board. Joint tape and compound follow the faces you will see, not every layer, because a second layer covers the joints of the first.",
  ],
  workedExample: {
    intro:
      "One office partition 10 m long and 3 m high, boarded on both sides with a single layer of 1200 × 2400 mm board, metal studs at 600 mm centres, 5% waste, using the Nigeria starting profile. These are the figures the page opens with.",
    steps: [
      { label: "Wall area (10 m × 3 m)", value: "30 m²" },
      { label: "Board area (30 m² × 2 sides)", value: "60 m²" },
      { label: "Boards (60 ÷ 2.88 m², plus 5%)", value: "22 boards" },
      { label: "Studs (10 m ÷ 0.6 m, rounded up, + 1)", value: "18" },
      { label: "Track (10 m × 2, plus 5%)", value: "21 m, 7 lengths of 3 m" },
      { label: "Screws (60 m² × 12)", value: "720" },
      { label: "Joint tape (60 m² of faces × 1.4 m)", value: "84 m" },
      { label: "Joint compound (60 m² × 0.55 kg)", value: "33 kg" },
    ],
    result:
      "The partition takes 22 boards, 18 studs, 7 lengths of track, 720 screws, 84 m of joint tape and 33 kg of joint compound.",
    note: "A door 0.9 m by 2.1 m in the same wall would take 1.89 m² off each face and add three studs. Boarding only one side halves the boards, screws, tape and compound but leaves the studs and track unchanged.",
  },
  ratioTable: {
    caption:
      "Starting board sizes and stud spacings for some markets. These are editable starting points, not national standards: check the board and framing system you are buying.",
    columns: ["Market", "Board size", "Stud spacing"],
    rows: [
      ["Nigeria, Ghana, Kenya, South Africa", "1200 × 2400 mm", "600 mm"],
      ["United Kingdom", "1200 × 2400 mm", "400 mm"],
      ["United States, Canada", "4 × 8 ft (1219 × 2438 mm)", "16 in (406 mm)"],
      ["Australia, New Zealand", "1200 × 2400 mm", "450 mm"],
      ["Germany", "1250 × 2500 mm", "625 mm"],
    ],
  },
  faqs: [
    {
      question: "How many plasterboards do I need for a wall?",
      answer:
        "Multiply the wall area by the number of boarded sides, divide by the area of one board, and add waste. A 1200 × 2400 mm board covers 2.88 m². A 30 m² wall boarded on both sides needs 60 m², which is 21 boards before waste and 22 with 5%.",
    },
    {
      question: "What stud spacing should I use?",
      answer:
        "Follow the board manufacturer and the framing system. 600 mm centres is common with 12.5 mm board in many markets; 400 mm is often used for tiled walls, thinner board or higher partitions. Closer studs mean more studs and screws but a stiffer wall.",
    },
    {
      question: "How many screws per board?",
      answer:
        "The calculator allows 12 screws per square metre of board, which is about 35 per 1200 × 2400 mm board. Fire-rated and tiled walls often need closer screw centres; use the system manufacturer's figure for those.",
    },
    {
      question: "Why doesn't a second layer double the tape and compound?",
      answer:
        "Because you only tape and fill the face you finish. The joints of the first layer are covered by the second layer, which is staggered over them. Boards and screws double; tape and compound do not.",
    },
  ],
  limits:
    "This is a quantity takeoff, not a partition design. It does not count engineered lintels, cripple studs, bracing, deflection heads, acoustic sealant, fire stopping, corner bead or services, and it does not check the wall height against the stud size. Confirm the system with the board manufacturer.",
};
