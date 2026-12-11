import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the joinery, glass and metalwork estimator. The worked
 * example is the engine's output for a 3.6 m kitchen with four wall units, a
 * 2.4 m × 2.4 m wardrobe, a 6 m balustrade 0.9 m high and four 1.2 m × 1.2 m
 * windows with burglary bars. The page opens empty, in feet.
 */
export const joineryMetalworkGuide: CalculatorGuide = {
  slug: "joinery-metalwork",
  heading: "How the joinery and metalwork estimator works",
  howItWorks: [
    "Choose your unit, feet or metres, and enter only the items you need: the kitchen base run and wall units, the wardrobe run and height, the balustrade run and height, the windows that need burglary bars, security doors, and aluminium windows. Blank items are left out.",
    "Kitchen base cabinets and wardrobe doors are counted at the 600 mm trade module, rounded up. The worktop and plinth follow the base run, with a finished end panel at each end. Wardrobes get one bay and hanging rail per 1.2 m, and carcass board for two faces of the run at the height you enter.",
    "Balustrade posts are spaced at no more than 1.8 m, plus one at the end. Infill bars are counted at 110 mm centres, the usual gap limit that stops a child getting through, and their total length follows the height.",
    "Burglary bars are counted per opening, with vertical bars at 100 mm and horizontal bars at 300 mm, and their total length is given for the steel order. Aluminium windows are measured by area and counted.",
    "Enter a rate beside any line to price it. Lines without a rate stay as quantities, so you can send the list to a fabricator for a quote.",
  ],
  workedExample: {
    intro:
      "A house with a 3.6 m kitchen base run and four wall units, a 2.4 m wide wardrobe 2.4 m tall, a 6 m stair balustrade 0.9 m high, and four windows 1.2 m by 1.2 m that need burglary bars.",
    steps: [
      { label: "Base cabinets (3.6 m ÷ 0.6 m)", value: "6" },
      { label: "Worktop and plinth", value: "3.6 m each, 2 end panels" },
      { label: "Wardrobe doors and bays", value: "4 doors, 2 bays" },
      { label: "Wardrobe carcass board (2.4 × 2.4 × 2)", value: "11.52 m²" },
      { label: "Balustrade posts (6 m ÷ 1.8 m, rounded up, + 1)", value: "5" },
      { label: "Infill bars (6 m ÷ 0.11 m)", value: "54 bars, 48.6 m" },
      { label: "Burglary bars per window (13 vertical, 5 horizontal)", value: "21.6 m" },
      { label: "Burglary proof for four windows", value: "5.76 m², 86.4 m of bar" },
    ],
    result:
      "The fabricator's list is 6 base cabinets, 4 wall units, 3.6 m of worktop, 4 wardrobe doors, 5 balustrade posts with 54 infill bars, and 86.4 m of burglary bar for 5.76 m² of window.",
    note: "Each 1.2 m window takes 13 vertical bars, because 1.2 m at 100 mm centres is 12 spaces and the bars sit at both edges, and 5 horizontals at 300 mm. The fabrication plan under the result cuts the bars from 6 m stock lengths and weighs the steel you buy.",
  },
  ratioTable: {
    caption:
      "The trade modules and spacings the estimator counts with. Change the measured run, not the module, to see a different count.",
    columns: ["Item", "Spacing or module", "Example"],
    rows: [
      ["Base cabinets, wardrobe doors", "600 mm", "3.6 m run = 6"],
      ["Wardrobe bays", "1.2 m", "2.4 m run = 2"],
      ["Balustrade posts", "1.8 m maximum, plus 1", "6 m run = 5"],
      ["Balustrade infill bars", "110 mm", "6 m run = 54"],
      ["Burglary bars", "100 mm vertical, 300 mm horizontal", "1.2 m square = 13 and 5"],
    ],
  },
  faqs: [
    {
      question: "How many kitchen cabinets fit in a run?",
      answer:
        "Divide the run by 600 mm, the standard cabinet width, and round up. A 3.6 m run takes six base cabinets. Real kitchens mix 300, 400, 500 and 600 mm units around the sink, cooker and corners, so treat the count as the number of modules to price.",
    },
    {
      question: "What spacing should balustrade bars have?",
      answer:
        "The calculator counts at 110 mm centres, which keeps the clear gap under the 100 mm that most building codes allow so that a small child cannot get through. Check your code's figure and the bar size, because the gap is measured between bars, not between centres.",
    },
    {
      question: "How do I estimate burglary proof?",
      answer:
        "By the area of the openings and the length of bar. The estimator gives both: the protected area in square metres for a fabricator who prices by area, and the total bar length for one who prices by steel.",
    },
    {
      question: "Does the estimator size the steel?",
      answer:
        "No. Bar diameter, glass thickness, balustrade fixings and door ratings are the fabricator's or engineer's decision. The fabrication plan lets you choose sections and shows the stock lengths and weight they come to.",
    },
  ],
  limits:
    "The estimator counts fabricated items from measured runs and openings. It does not design members for load, choose glass or hardware, check balustrade heights or fixing strength, or include installation, finishing or delivery. Prices are only what you enter.",
};
