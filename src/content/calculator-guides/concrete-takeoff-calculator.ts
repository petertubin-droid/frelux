import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the concrete takeoff calculator. The page opens blank; the
 * worked example is the engine's output for a 6 m × 4 m × 150 mm slab in
 * 1:2:4, 50 kg bags, no extra allowance, with 21 Y12 bars of 6 m. The table is
 * the engine's output for one cubic metre of each mix.
 */
export const concreteTakeoffCalculatorGuide: CalculatorGuide = {
  slug: "concrete-takeoff-calculator",
  heading: "How the concrete takeoff calculator works",
  howItWorks: [
    "Choose the element: slab, beam, column or footing. Enter its length, width and depth. The calculator treats it as a rectangle, so measure openings and haunches separately.",
    "Length times width times depth is the wet volume of concrete in place. Add a percentage allowance if you want one for spillage, uneven ground or over-dig; the calculator starts at zero so the allowance is always your decision.",
    "Dry materials take up more room than the concrete they make, because the sand fills the gaps between the stones and the cement fills the gaps in the sand. The calculator multiplies the wet volume by 1.54 to get the dry volume.",
    "The dry volume is split by the mix ratio. In 1:2:4 there are seven parts, so cement is one seventh, sand two sevenths and stone four sevenths. Cement is converted to bags at 1,440 kg per cubic metre and rounded up; sand and stone are given in cubic metres.",
    "If you add a bar schedule, each row's count times its length gives the total metres, and the BS 4449 nominal mass of 0.006165 × diameter² kg per metre gives the weight of steel to order.",
  ],
  workedExample: {
    intro:
      "A ground floor slab 6 m long, 4 m wide and 150 mm thick, in a 1:2:4 mix with 50 kg cement bags and no extra allowance, reinforced with 21 Y12 bars each 6 m long.",
    steps: [
      { label: "Wet volume (6 × 4 × 0.15 m)", value: "3.6 m³" },
      { label: "Dry volume (3.6 × 1.54)", value: "5.544 m³" },
      {
        label: "Cement (5.544 ÷ 7, in 0.03472 m³ bags)",
        value: "22.8, buy 23 bags",
      },
      { label: "Sand (5.544 × 2 ÷ 7)", value: "1.58 m³" },
      { label: "Coarse aggregate (5.544 × 4 ÷ 7)", value: "3.17 m³" },
      {
        label: "Rebar (21 × 6 m of Y12 at 0.888 kg/m)",
        value: "126 m, 111.9 kg",
      },
    ],
    result:
      "The slab takes 23 bags of cement, about 1.6 m³ of sharp sand, 3.2 m³ of stone and 112 kg of 12 mm bar.",
    note: "A 5% allowance on the same slab raises the cement to 24 bags. The allowance is applied to the volume before the materials are split, so sand and stone rise in the same proportion.",
  },
  ratioTable: {
    caption:
      "Materials for one cubic metre of placed concrete with 50 kg bags, before any allowance. A richer mix uses more cement and slightly less sand and stone.",
    columns: ["Mix", "Cement", "Sand", "Coarse aggregate"],
    rows: [
      ["1 : 1.5 : 3 (about C25)", "8.1 bags", "0.42 m³", "0.84 m³"],
      ["1 : 2 : 4 (about C20)", "6.3 bags", "0.44 m³", "0.88 m³"],
      ["1 : 3 : 6 (blinding)", "4.4 bags", "0.46 m³", "0.92 m³"],
    ],
  },
  faqs: [
    {
      question: "How many bags of cement are in one cubic metre of concrete?",
      answer:
        "About 6.3 bags of 50 kg for 1:2:4, 8.1 bags for 1:1.5:3 and 4.4 bags for 1:3:6. These come from the 1.54 dry volume factor and a cement density of 1,440 kg per cubic metre: 1.54 m³ of dry material per m³ of concrete, split between the parts of the mix, divided by 50 kg. A 1:3:6 mix has ten parts, so one part of cement is 0.154 m³ or 222 kg, which is 4.4 bags. Round up per pour, not per cubic metre, so you do not buy a part bag for every metre.",
    },
    {
      question: "Why multiply by 1.54?",
      answer:
        "Because loose cement, sand and stone shrink when mixed with water: the fine particles fill the voids between the coarse ones. A cubic metre of finished concrete needs roughly 1.54 cubic metres of dry material. Some references use 1.52 or 1.57; the difference is small.",
    },
    {
      question: "Which mix should I use?",
      answer:
        "Follow the structural drawings. As a rule of thumb, 1:2:4 suits footings and slabs on the ground, 1:1.5:3 suits suspended slabs, beams and columns, and 1:3:6 is for blinding under foundations. Ready-mixed concrete is ordered by strength class instead of ratio.",
    },
    {
      question: "Does the calculator design the reinforcement?",
      answer:
        "No. It weighs the bars you enter from your bar bending schedule. The bar sizes, spacing, cover and laps come from the structural engineer.",
    },
  ],
  limits:
    "This is a quantity takeoff for rectangular elements from your own dimensions. It does not deduct openings, add haunches or irregular shapes, design the reinforcement, account for water, admixtures or formwork, or check the mix strength. It is not structural or geotechnical advice.",
};
