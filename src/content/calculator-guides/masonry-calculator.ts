import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the masonry calculator.
 *
 * Block counts come from the block's own face size plus the joint the engine
 * uses for the market, which is why the answer changes between a 9 inch and a
 * 6 inch wall rather than scaling with area alone.
 */
export const masonryCalculatorGuide: CalculatorGuide = {
  slug: "masonry-calculator",
  heading: "How the blockwork calculator works",
  howItWorks: [
    "Measure the wall as a rectangle: length times height, in metres. A 10 m wall 2.7 m high is 27 m² of wall face.",
    "Add the block's joint to its face before dividing. A Nigerian 9 inch block is 450 mm by 225 mm and is laid in a 12 mm joint, so each block plus its joint occupies 462 mm by 237 mm, which is 0.1095 m². That gives 9.13 blocks per square metre.",
    "Use the wall thickness only for mortar and concrete, never for the block count. A 225 mm wall and a 150 mm wall have the same face area and therefore the same number of blocks per square metre; the thick wall simply uses more mortar.",
    "Convert the joints into mortar. For a 225 mm wall with 12 mm joints the net mortar is about 0.0203 m³ per m² of wall, which the engine expands by 1.33 for dry volume and waste before splitting it into cement and sand at the chosen mix.",
    "Add a cutting allowance and round up. Blocks are cut at corners, openings and the top course, and a broken block is a block. The calculator adds a waste percentage and rounds to whole blocks.",
  ],
  workedExample: {
    intro:
      "A 10 m long external wall, 2.7 m high, built in 225 mm (9 inch) blocks laid in a 12 mm joint with a 1:6 mortar, with a five per cent cutting allowance.",
    steps: [
      { label: "Wall area (10 m × 2.7 m)", value: "27 m²" },
      { label: "Blocks per m² (1 ÷ 0.462 × 0.237)", value: "9.13" },
      { label: "Blocks before waste (27 × 9.13)", value: "247 blocks" },
      { label: "With five per cent cutting allowance", value: "259 blocks" },
      { label: "Net mortar at 0.0203 m³ per m²", value: "0.548 m³" },
      { label: "Dry volume at 1.33", value: "0.729 m³" },
      { label: "Cement, one part in seven", value: "0.104 m³ ≈ 150 kg" },
      { label: "Bags of 50 kg to buy", value: "3 bags" },
      { label: "Sand, six parts in seven", value: "0.62 m³" },
    ],
    result:
      "A 27 m² wall in 9 inch blocks takes 259 blocks, three 50 kg bags of cement and 0.62 m³ of sand in a 1:6 mortar.",
    note: "Openings are deducted before the block count, but the lintel over each opening is separate work and is not in this figure.",
  },
  ratioTable: {
    caption:
      "Mortar mixes the calculator offers, and the block faces the engine carries for each standard. A thin bed adhesive is a different product with a 3 mm joint and is not interchangeable with cement mortar.",
    columns: [
      "Mix (cement:sand)",
      "Typical use",
      "Blocks per m² (450 × 225, 12 mm joint)",
    ],
    rows: [
      ["1:3", "Engineering and below-ground blockwork", "9.13"],
      ["1:4", "Load-bearing walls, piers and lintel bearings", "9.13"],
      ["1:5", "General external walls", "9.13"],
      ["1:6", "Internal partitions and low-load walls", "9.13"],
    ],
  },
  faqs: [
    {
      question: "How many blocks are in a square metre?",
      answer:
        "About 9.13 for a 450 mm by 225 mm block in a 12 mm joint, which is why estimators say ten blocks a square metre once cutting is allowed for. A smaller block or a thicker joint means more blocks per square metre.",
    },
    {
      question: "Does a 6 inch wall use fewer blocks than a 9 inch wall?",
      answer:
        "No. Both are 450 mm by 225 mm on the face, so both are 9.13 blocks per square metre. The 9 inch wall uses more mortar because its bed is wider, and that is the only difference in materials.",
    },
    {
      question: "How many blocks will one bag of cement lay?",
      answer:
        "About 69 blocks on a 225 mm wall with a 1:6 mortar, and about 55 with a 1:4 mortar. A 10 m by 3 m wall is 30 m², which is 274 blocks and 0.61 m³ of net mortar; that mortar is 4 bags of 50 kg at 1:6 or 5 bags at 1:4, after the 1.33 dry factor. The count follows the joint volume of the blocks actually laid, so a thinner joint or a different block size moves it.",
    },
    {
      question: "How much mortar does a block wall need?",
      answer:
        "About 0.02 m³ of net mortar per square metre of 225 mm wall, before the dry volume expansion. That is roughly three bags of cement per 27 m² at 1:6, as the worked example shows.",
    },
  ],
  limits:
    "This counts blocks and mortar for a rectangular wall of a stated thickness. It does not design the wall, place reinforcement, or include lintels, columns, beams, scaffolding or labour.",
};
