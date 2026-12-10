import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the plastering calculator.
 *
 * The coverage here is derived, not quoted: the engine works from mix ratio,
 * coat thickness and bag mass, so the example shows that arithmetic rather than
 * a fixed "one bag does so many square metres" figure that would be wrong at any
 * other thickness.
 */
export const plasteringCalculatorGuide: CalculatorGuide = {
  slug: "plastering-calculator",
  heading: "How the plastering calculator works",
  howItWorks: [
    "Measure the wall surface, not the floor. Add the four wall lengths to get the room perimeter and multiply by the ceiling height. A 5 m by 4 m room with a 2.8 m ceiling has an 18 m perimeter and 50.4 m² of gross wall.",
    "Deduct the openings. An internal door is about 1.89 m² (0.9 m by 2.1 m) and a small casement window about 1.44 m² (1.2 m by 1.2 m). What remains is the surface the trowel actually covers.",
    "Fix the coat thickness and the mix. Internal plaster is normally 12 mm and external render 20 mm, because weather needs more cover than a bedroom wall. The mix is written cement to sand: 1:4 for internal walls, 1:5 or 1:6 where the sand is sharp and the wall is not exposed.",
    "Convert the wet coat to dry materials. Wet volume is area times thickness; the dry volume adds about a third again for bulking and voids (the engine uses 1.33), and the cement share is that dry volume divided by the sum of the ratio.",
    "Round up to bags you can buy. Cement is sold in 50 kg bags in Nigeria and most of the engine's markets, so the last step is bags and cubic metres, with a waste margin for the bucket and the floor.",
  ],
  workedExample: {
    intro:
      "A bedroom 5 m long and 4 m wide with a 2.8 m ceiling, one internal door and one casement window, plastered internally at 12 mm in a 1:4 mix.",
    steps: [
      { label: "Perimeter (5 + 4 + 5 + 4)", value: "18 m" },
      { label: "Gross wall area (18 m × 2.8 m)", value: "50.4 m²" },
      { label: "Door and window deducted (1.89 + 1.44)", value: "3.33 m²" },
      { label: "Net plaster area", value: "47.07 m²" },
      { label: "Wet volume at 12 mm (47.07 × 0.012)", value: "0.565 m³" },
      { label: "Dry volume at 1.33", value: "0.751 m³" },
      { label: "Cement, one part in five (0.751 ÷ 5)", value: "0.150 m³ ≈ 216 kg" },
      { label: "Bags of 50 kg to buy", value: "5 bags" },
      { label: "Sand, four parts in five", value: "0.60 m³" },
    ],
    result:
      "47.07 m² of internal plaster at 12 mm in a 1:4 mix takes about 216 kg of cement, which you buy as five 50 kg bags, and 0.60 m³ of sharp sand.",
    note: "A wall that is out of plumb needs dubbing out before the coat goes on, and that extra mortar is not in this figure. Measure the worst deviation before ordering.",
  },
  ratioTable: {
    caption:
      "The mixes the calculator offers, and where each one belongs. Sand should be sharp, washed and free of clay; a fatty sand needs more cement to reach the same strength.",
    columns: ["Mix (cement:sand)", "Typical use", "Coat thickness"],
    rows: [
      ["1:3", "Dense backing coat, waterproof render, repair work", "12 to 20 mm"],
      ["1:4", "Internal plaster on blockwork and brickwork", "12 mm"],
      ["1:5", "Internal plaster where the sand is sharp", "12 mm"],
      ["1:6", "External render on strong blockwork, low exposure", "20 mm"],
    ],
  },
  faqs: [
    {
      question: "How many square metres does one bag of cement plaster?",
      answer:
        "At 12 mm in a 1:4 mix, one 50 kg bag covers about 11 m². The figure moves with thickness and richness: at 20 mm the same bag covers about 6.5 m², which is why the calculator asks for thickness rather than assuming one.",
    },
    {
      question: "Should I plaster both sides of an internal wall?",
      answer:
        "Yes, and each face is measured separately because each face is a separate surface. The calculator takes the area you give it, so enter one face at a time or add both faces before entering the total.",
    },
    {
      question: "Why does the result differ from my mason's estimate?",
      answer:
        "Masons often quote from experience per bag rather than per square metre, and experience absorbs the wall's condition. The arithmetic here is the material in the coat; a mason's figure includes how much he expects to lose to a bad wall.",
    },
  ],
  limits:
    "This measures cement, sand and water for a coat of a stated thickness on a flat wall. It does not design the mix, test the sand, or account for dubbing out an uneven wall, and it does not price the work.",
};
