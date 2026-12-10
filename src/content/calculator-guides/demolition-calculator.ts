import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the demolition calculator.
 *
 * The engine's defaults are used in the example: 1.8 tonnes per cubic metre of
 * debris in place and 1.35 for bulking once it is broken up, against a skip that
 * is limited by weight on the road as well as by volume.
 */
export const demolitionCalculatorGuide: CalculatorGuide = {
  slug: "demolition-calculator",
  heading: "How the demolition calculator works",
  howItWorks: [
    "Measure the element being taken down, in place. Length times height times thickness for a wall, area times depth for a slab. A 30 m² wall 225 mm thick holds 6.75 m³ of masonry before anything is broken.",
    "Apply bulking to the broken material. Rubble takes more room than the wall did, because the voids between lumps cannot be filled; the engine expands the in-place volume by 1.35.",
    "Convert volume to mass. Debris is weighed at the gate, so the skip is booked by tonnage. Mixed masonry and concrete rubble sits at about 1.8 tonnes per cubic metre in place, which the calculator takes as its default and lets you change.",
    "Compare both limits of the skip: volume and weight. An 8 yard skip is about 6 m³ and roughly 8 tonnes on the road. Whichever limit is reached first is the one that decides how many skips the job needs.",
    "Add the handling that is not rubble. Doors, frames, services, and any asbestos-containing material are separate streams with their own disposal route, and none of them belongs in a mixed skip.",
  ],
  workedExample: {
    intro:
      "A 30 m² block wall, 225 mm thick, taken down and carted away in 8 yard skips limited to about 8 tonnes.",
    steps: [
      { label: "In-place volume (30 × 0.225)", value: "6.75 m³" },
      { label: "Broken volume at 1.35 bulking", value: "9.11 m³" },
      { label: "Mass at 1.8 tonnes per m³", value: "12.15 tonnes" },
      { label: "Skips by weight (12.15 ÷ 8)", value: "1.52, so 2 skips" },
      { label: "Skips by volume (9.11 ÷ 6)", value: "1.52, so 2 skips" },
    ],
    result:
      "6.75 m³ of wall becomes about 9.1 m³ of rubble weighing 12.15 tonnes, which needs two 8 yard skips: the weight and the volume agree on two.",
    note: "The two limits do not always agree. A thick concrete slab reaches the tonnage long before the skip is full, and paying for air is cheaper than paying for an overweight load.",
  },
  ratioTable: {
    caption:
      "Bulk densities the calculator works from, and the practical limits of the skips it counts. Local rates vary with the material and with how well it is loaded.",
    columns: ["Material", "In-place density", "Note"],
    rows: [
      ["Mixed masonry and concrete rubble", "1.8 t/m³", "The engine's default"],
      ["Reinforced concrete", "2.4 t/m³", "Reaches the weight limit first"],
      ["Timber and board", "0.4 to 0.6 t/m³", "Reaches the volume limit first"],
      ["8 yard skip", "about 6 m³, 8 t", "Weight limit applies on the road"],
    ],
  },
  faqs: [
    {
      question: "How many skips will my demolition need?",
      answer:
        "Divide the broken volume by the skip's volume and the mass by the skip's weight limit, then take the larger answer. The worked example gives 1.52 both ways, so two skips, but a concrete slab usually needs more by weight than by volume.",
    },
    {
      question: "Why is the broken volume bigger than the wall?",
      answer:
        "Because rubble does not stack. The wall was solid; the broken pieces leave voids between them, and the engine allows 1.35 times the in-place volume for that.",
    },
    {
      question: "Does the calculator include making good or disposal fees?",
      answer:
        "No. It counts volume, mass and skips. Landfill charges, permits, making good the remaining structure and any asbestos survey are separate and must be priced separately.",
    },
  ],
  limits:
    "This estimates debris volume, mass and skip count. It does not assess structural safety, identify hazardous materials, or cover permits, disposal fees or labour.",
};
