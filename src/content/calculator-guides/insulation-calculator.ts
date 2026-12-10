import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the insulation calculator.
 *
 * The engine measures installed volume: area times layers times thickness. It
 * deliberately does not compute thermal performance, and the guide says so in
 * the same words rather than implying a U-value the tool never calculates.
 */
export const insulationCalculatorGuide: CalculatorGuide = {
  slug: "insulation-calculator",
  heading: "How the insulation calculator works",
  howItWorks: [
    "Measure the surface being insulated: a ceiling, a roof slope, a wall or a floor. Length times width for a flat surface; for a pitched roof measure along the slope, not the plan area.",
    "Choose the form of insulation. Batts, boards and rolls are bought by declared coverage at a stated thickness; loose fill is bought by volume and blown in. The calculator asks which, because the answer is counted differently.",
    "Multiply area by the number of layers and by the thickness. A 120 m² ceiling with one layer of 100 mm insulation holds 12 m³ of material, which is the quantity everything else is derived from.",
    "Divide by the manufacturer's declared coverage to get packs. Coverage is printed on the pack and varies by product, so the calculator takes it as an input rather than assuming a figure that would be wrong for another brand.",
    "Add an allowance for cutting and compression. Rolls are cut around purlins, downlights and pipes, and a compressed roll covers less than its declared area, so a waste margin belongs in the order.",
  ],
  workedExample: {
    intro:
      "A 120 m² ceiling insulated with one layer of 100 mm glasswool rolls, each roll declaring 8 m² of coverage.",
    steps: [
      { label: "Area to insulate", value: "120 m²" },
      { label: "Layers", value: "1" },
      { label: "Thickness", value: "100 mm" },
      { label: "Installed volume (120 × 1 × 0.100)", value: "12 m³" },
      { label: "Coverage per roll", value: "8 m²" },
      { label: "Rolls before waste (120 ÷ 8)", value: "15 rolls" },
      { label: "With a five per cent allowance", value: "16 rolls" },
    ],
    result:
      "A 120 m² ceiling with one layer of 100 mm insulation at 8 m² a roll takes 15 rolls, or 16 once cutting is allowed for.",
    note: "Compressing a roll into a thinner cavity lowers its performance as well as its coverage. If the joists are shallower than the insulation, the material will be squeezed and the declared coverage no longer applies.",
  },
  ratioTable: {
    caption:
      "How each form of insulation is counted. The coverage figures are typical declared values; the pack in your hand is the authority.",
    columns: ["Form", "Counted by", "Typical declared coverage"],
    rows: [
      ["Roll (glasswool, 100 mm)", "Area at the roll's thickness", "8 to 12 m² per roll"],
      ["Batt (100 mm)", "Area at the batt's thickness", "Cut to suit joist spacing"],
      ["Rigid board (1200 × 600 mm)", "Boards of 0.72 m² each", "0.72 m² per board"],
      ["Loose fill", "Volume, by installed thickness", "Sold by the bag, blown to depth"],
    ],
  },
  faqs: [
    {
      question: "Does this calculator tell me the U-value or the R-value?",
      answer:
        "No, and it does not pretend to. It measures how much material the area needs at the thickness you choose. Thermal performance depends on the product's declared conductivity, the continuity of the layer and how the edges are sealed, none of which a quantity tool can settle.",
    },
    {
      question: "Should I measure a pitched roof on the slope or in plan?",
      answer:
        "On the slope, because that is the surface the insulation lies on. A 30 degree roof has about 15 per cent more surface than its plan area, and ordering from the plan area leaves you short.",
    },
    {
      question: "Does the calculator handle more than one layer?",
      answer:
        "Yes. Layers multiply the installed volume, which is how a 50 mm board used twice is counted. Two layers should be staggered so the joints do not line up.",
    },
  ],
  limits:
    "This measures quantity: area, layers, thickness, volume and packs. It does not calculate U-values, condensation risk, fire performance or compliance with any code, and it does not price the material or the labour.",
};
