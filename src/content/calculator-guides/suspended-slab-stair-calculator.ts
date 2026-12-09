import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/** Stair and suspended slab guide: geometry first, then concrete and steel. */
export const suspendedSlabStairCalculatorGuide: CalculatorGuide = {
  slug: "suspended-slab-stair-calculator",
  heading: "How the stair and slab calculator works",
  howItWorks: [
    "Measure the floor to floor height, finished floor to finished floor. Everything about a stair follows from that number: the riser count, the going, the length of the flight and how much floor it eats.",
    "Divide the height by a riser you can climb comfortably, usually 175 to 190 mm. Round up, because you cannot have a part riser. A 3.0 m floor with 17 risers gives 176 mm each, which is a normal domestic stair.",
    "A flight with 17 risers has 16 treads, because the top riser lands on the floor. Use a going of 250 to 300 mm and check the comfort rule: two risers plus one going should land between 550 and 700 mm.",
    "The concrete is the waist slab plus the steps. Multiply the going length by the stair width by the waist thickness for the slab, then add the triangular steps and any landings. A domestic waist is usually 150 mm, thicker for a longer span or a cantilever.",
    "Steel and formwork are separate. Main bars run along the flight at roughly 12 mm at 150 mm centres, with 10 mm distribution bars across, and the formwork is the soffit area plus the riser faces.",
  ],
  workedExample: {
    intro:
      "A 3.0 m floor to floor stair, 1.0 m wide, with a 150 mm waist, 17 risers of 176 mm and 16 treads of 280 mm.",
    steps: [
      { label: "Floor to floor height", value: "3.0 m" },
      { label: "Risers at 176 mm", value: "17" },
      { label: "Treads at 280 mm", value: "16, going length 4.48 m" },
      { label: "Waist slab volume", value: "4.48 x 1.0 x 0.15 = 0.67 m³" },
      { label: "Steps and a 1.2 m landing", value: "about 0.46 m³" },
      { label: "Concrete total", value: "about 1.13 m³" },
      { label: "Cement at 6.5 bags per m³", value: "8 bags of 50 kg" },
    ],
    result:
      "So one flight to a 3.0 m floor takes about 1.13 m³ of concrete, which is eight bags of cement with sand and gravel to match, plus the steel and the formwork.",
    note: "A stair is checked by the building authority, not just by the calculator. Riser, going and headroom are regulated, and headroom under a flight needs to stay above about 2 m.",
  },
  ratioTable: {
    caption:
      "Planning figures for a domestic stair. Riser and going limits come from building regulation, so confirm them for your own authority.",
    columns: ["Item", "Planning figure", "What changes it"],
    rows: [
      ["Riser height", "175 to 190 mm", "Floor height, number of risers"],
      ["Going (tread depth)", "250 to 300 mm", "Available run, comfort rule"],
      [
        "Comfort rule, 2R plus G",
        "550 to 700 mm",
        "Public stairs use a lower band",
      ],
      [
        "Stair width",
        "900 to 1000 mm domestic",
        "Occupancy, escape requirements",
      ],
      ["Waist thickness", "150 mm", "Span, cantilever, loading"],
      [
        "Main reinforcement",
        "12 mm at 150 mm centres",
        "Span, engineer's design",
      ],
      ["Concrete grade", "C25/30 typical", "Structural design"],
    ],
  },
  faqs: [
    {
      question: "What is the maximum riser I can use?",
      answer:
        "About 190 mm for a private stair in most codes, less for a public building. Anything steeper is tiring to climb and harder to descend safely, and inspectors do measure it.",
    },
    {
      question: "When does a stair need a landing?",
      answer:
        "Usually when a flight rises more than about 3 m, or when the stair changes direction. A landing breaks the fall and gives somewhere to rest, and it is also where a stair is most likely to be designed too tight.",
    },
    {
      question: "How long before I can strip the formwork?",
      answer:
        "Soffit formwork under a stair is usually left for at least a week, and longer in cool weather or for a long span. Striking early is how stairs sag, and a sagging flight cannot be corrected later.",
    },
    {
      question: "Does this include finishes, balustrade or tiling?",
      answer:
        "No. The estimate covers concrete, steel and formwork. Tiling the treads, a balustrade and handrail, and painting the soffit are separate, and a balustrade alone can cost more than the concrete.",
    },
    {
      question: "Why is the waist thicker on some stairs?",
      answer:
        "Because it spans further or carries more. A straight flight between two floors can use 150 mm, while a cantilevered or long flight needs more depth, and that decision belongs to a structural engineer.",
    },
  ],
  limits:
    "This is a quantity estimate for a straight domestic flight. It does not design the structure, does not check headroom against your local regulation, and does not cover landings on a different level, curved or spiral stairs, finishes or balustrades. Have the reinforcement designed for your span.",
};
