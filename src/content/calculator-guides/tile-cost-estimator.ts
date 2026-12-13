import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Cost-focused guide for the tile cost estimator.
 *
 * Deliberately not a copy of the tile calculator's guide: that one is about how
 * many tiles a room needs. This one is about buying and paying, so the waste
 * rates are by laying pattern and the consumables are adhesive and grout.
 */
export const tileCostEstimatorGuide: CalculatorGuide = {
  slug: "tile-cost-estimator",
  heading: "How the tile cost estimator works",
  howItWorks: [
    "Start with the floor or wall area you are covering, measured in square metres. For a room, multiply the length by the width; for a wall, multiply the length by the height and deduct doors and windows.",
    "Add a waste allowance for the laying pattern. A straight lay in a square room wastes about 5 to 10 per cent. A diagonal or diamond lay wastes 10 to 15 per cent. Herringbone, chevron and large format tiles in small rooms waste 15 to 20 per cent, because every cut leaves an offcut too small to use.",
    "Divide the area plus waste by the coverage printed on the box. Boxes rarely state a round number: a 600 by 600 mm porcelain is often two tiles per box at 1.44 m², while a 300 by 300 mm may be eleven tiles at 0.99 m². Use the figure on the box you are buying.",
    "Add the consumables, which are priced separately from the tiles. Adhesive runs at roughly 3 to 5 kg per m² for a notched trowel, and grout at 0.3 to 0.5 kg per m² for a 3 mm joint, more for wide joints and textured tiles.",
    "Labour is quoted per square metre and is never the same as material. The estimator keeps the two apart on purpose, so you can see what the tiles cost before anyone touches them.",
  ],
  workedExample: {
    intro:
      "A 40 m² living area in 600 by 600 mm porcelain, laid straight, with 3 mm joints. The box covers 1.44 m² and the tiler is using a 10 mm notched trowel.",
    steps: [
      { label: "Floor area measured", value: "40 m²" },
      { label: "Waste at 10 per cent, straight lay", value: "4 m²" },
      { label: "Tiles to buy", value: "44 m²" },
      { label: "Boxes at 1.44 m² each", value: "31 boxes" },
      { label: "Adhesive at 4 kg per m²", value: "176 kg, seven 25 kg bags" },
      { label: "Grout at 0.4 kg per m²", value: "17.6 kg, one 20 kg bag" },
    ],
    result:
      "So 40 m² of floor becomes 44 m² of tiles, bought as 31 boxes, with seven bags of adhesive and one bag of grout.",
    note: "Buy the tiles in one order if you can. A second order from a different batch can differ in shade, and no tiler can hide that in a large room.",
  },
  ratioTable: {
    caption:
      "Planning figures for waste and consumables. Confirm against the box and the tiler's own method, since both vary by product.",
    columns: ["Item", "Planning figure", "What changes it"],
    rows: [
      [
        "Straight lay",
        "5 to 10 per cent waste",
        "Room shape, number of doorways",
      ],
      [
        "Diagonal or diamond lay",
        "10 to 15 per cent waste",
        "Corner cuts, border tiles",
      ],
      [
        "Herringbone or chevron",
        "15 to 20 per cent waste",
        "Tile length, room width",
      ],
      ["Adhesive", "3 to 5 kg per m²", "Trowel notch, substrate flatness"],
      ["Grout", "0.3 to 0.5 kg per m²", "Joint width, tile thickness"],
      [
        "Spacers and clips",
        "One per joint intersection",
        "Tile size, levelling system",
      ],
    ],
  },
  faqs: [
    {
      question:
        "How much does it cost to tile a bathroom?",
      answer:
        "Tiling cost is the tile area times the tile price, plus adhesive, grout, trims and labour per square metre or square foot. For a bathroom, measure the floor and every tiled wall face separately, deduct the door, window and bath panel, and add 10 to 15 per cent for cuts. Prices vary widely by country, tile and installer, so this estimator multiplies your measured quantities by the rates for your market instead of quoting a national average.",
    },
    {
      question: "Why is my box coverage different from the figure here?",
      answer:
        "Because coverage belongs to the product. A box of 600 by 600 mm porcelain holding two tiles covers 1.44 m², while a box of 300 by 300 mm holding eleven covers 0.99 m². Always divide by the number printed on the box you are buying.",
    },
    {
      question: "Can I use cement and sand instead of tile adhesive?",
      answer:
        "For floor tiles on a sound, flat screed, a sand and cement bed is still common and cheaper. For wall tiles and large format tiles, adhesive is the safer choice because it grips where a cement bed would slump.",
    },
    {
      question: "Does the estimate include levelling or screeding?",
      answer:
        "No. Substrate preparation is separate work with its own materials, and on an uneven floor it can cost more than the tiles. Price it before you commit to a tile.",
    },
    {
      question: "How much adhesive does a large format tile need?",
      answer:
        "More, not less. Large format tiles need full bed coverage to avoid hollow spots, which means a bigger notch and often back-buttering, so plan on the upper end of the 3 to 5 kg range.",
    },
    {
      question: "Is labour included in the tile price?",
      answer:
        "No. Tiling labour is quoted per square metre, sometimes with extra for diagonal laying, large format tiles or patterns. The estimator shows material and labour as separate lines for that reason.",
    },
  ],
  limits:
    "This is a material and cost estimate for tiling only. It cannot see your substrate, so it cannot know whether the floor needs levelling, and it does not include removing old tiles, screeding or access. Confirm coverage on the box and get the tiler's rate for your own pattern.",
};
