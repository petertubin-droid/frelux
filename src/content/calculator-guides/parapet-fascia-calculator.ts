import { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide copy for the parapet and fascia calculator.
 *
 * Written for the person who will actually build the detail: what each
 * typology is, why the heights and thicknesses are what they are, and which
 * parts of the number are an assumption rather than a rule. No prices and no
 * tax rates appear here, because the page prints neither.
 */
export const parapetFasciaCalculatorGuide: CalculatorGuide = {
  slug: "parapet-fascia-calculator",
  heading: "Parapet and concrete fascia takeoff guide",
  howItWorks: [
    "A parapet is the low wall that stands on the edge of a roof, terrace, balcony or podium. It does three jobs at once: it is the guard that stops a person walking off the edge, the upstand that turns the waterproofing up and away from the weather, and the visual line that finishes the building. A fascia is the beam at the edge of the slab that closes the floor and carries whatever sits above it, whether that is a gutter, a railing or the parapet itself. They are taken off together because on site they are built in the same lift, with the same concrete and the same formwork gang.",
    "Three typologies cover most of the world's parapets. A masonry parapet is block or brick laid in mortar on the slab edge, with a damp proof course at its base and a coping on top; it is the cheapest to build where blocks are cheap and labour is plentiful, and it is the common detail across West Africa, South Asia and much of the Commonwealth. A reinforced concrete parapet is cast in place, either monolithic with the slab or keyed into a starter detail; it carries its own wind load and doubles as the waterproofing upstand, which is why it dominates in Europe, North America and on commercial roofs. A precast panel parapet is cast in a factory and lifted into place, giving consistent faces, controlled curing and a much faster edge, at the cost of lifting plant and a supplier lead time.",
    "Height is the first thing to settle and it is not a quantity decision. As a guard, a parapet is usually at least 1.0 to 1.1 m above the finished surface, and many jurisdictions require more on a balcony or where children may be present. As a waterproofing upstand, 150 mm above the finished roof and above the highest expected water level is the common minimum. A masonry parapet is also a slender unreinforced element exposed to wind on both faces, so height above about 1.4 m, or any parapet carrying a screen, railing or sign, moves it from a quantity question into a structural one. The calculator will still take off the materials, and it says so in its warnings.",
    "Blockwork is counted from the face area of the unit, joint included, because that is what the bricklayer actually covers. A 450 mm by 225 mm block with a 10 mm joint covers 0.1081 m² of face, so a square metre takes a little over nine blocks, and the mortar follows from the joint volume of the blocks laid: a bed joint along each block and a head joint up its height, both at the wall thickness. The dry mortar needs about a third more volume than the wet joint it fills, and the cement follows from the mix, which is why a bag count is always downstream of the block count and never a separate guess.",
    "Concrete is measured as volume and then converted to materials through the mix. A cast parapet stem is length times height times thickness, with the coping added on top and the fascia added at the slab edge. Dry materials need about half again the volume of the wet concrete, the mix splits that dry volume between cement, sand and coarse aggregate, and the cement then divides by the bag mass that is actually sold in that market: a 50 kg bag in Lagos, a 25 kg bag in Berlin, a 40 kg bag in Manila. The same cubic metre therefore buys a different number of bags in each place, and both answers are correct where they are sold.",
    "Steel is reported as an assumption, not a design. Reinforcement content for a parapet stem is typically in the range of 80 to 120 kg per cubic metre for ordinary detailing, but the number that matters is the engineer's schedule, and the page lets you type it. What the calculator does is multiply the concrete volume by that content and convert the result into 12 m bar lengths, so the quantity you buy matches the way bar is sold. Where the schedule exists, use it; where it does not, the assumption is printed on the page so nobody mistakes it for a calculation.",
    "Coping, damp proof course and movement joints are the details that decide whether the parapet is still sound in ten years. A coping projects slightly past each face so water drips clear rather than running back into the wall, and its joints are sealed. A damp proof course at the base stops rising moisture from the slab or the wall below. Movement joints at 6 to 12 m centres, depending on the material and the exposure, give a long run somewhere to move without cracking; a masonry parapet on a concrete slab is two materials with different movement, which is why that joint matters most there. The calculator counts the joints and states the spacing you set, and it does not price the sealant.",
    "Wind is the load that actually governs a parapet, and it is the reason a takeoff cannot be a design. A parapet sits at the most exposed point of the building, where wind speed is highest and pressure coefficients are least favourable, and a slender unreinforced wall on a slab edge has very little to resist an uplift or an overturning moment. The standard cited for the market tells a designer which document to check the section against; the calculator's job is to make sure the materials for the section they choose are bought in the right quantities.",
  ],
  workedExample: {
    intro:
      "A 10 m parapet run, 1.0 m high, built in 225 mm hollow blocks on a Nigerian roof, with a 75 mm concrete coping cast on top and a damp proof course at the base, priced at the buyer's own supplier rates.",
    steps: [
      {
        label: "Parapet face area (10 m × 1.0 m)",
        value: "10 m × 1.0 m = 10.00 m² of face, 20.00 m² on both faces",
      },
      {
        label:
          "Blocks (one 450 × 225 mm block with a 10 mm joint covers 0.1081 m²)",
        value: "10.00 m² ÷ 0.1081 m² = 92.5, rounded up to 93 laid",
      },
      {
        label: "Blocks to buy, with 5% for breakage and cutting",
        value: "93 + 5% = 97.65, rounded up to 98 blocks",
      },
      {
        label:
          "Mortar for the joints (bed joint plus head joint, per block, at 225 mm thick)",
        value: "93 × 0.001541 m³ = 0.143 m³ wet, 0.191 m³ dry at 1:4",
      },
      {
        label: "Cement for the mortar, in the market's 50 kg bag",
        value:
          "0.191 m³ ÷ 5 parts = 0.038 m³ cement = 1.10 bags, rounded up to 2",
      },
      {
        label: "Coping concrete (10 m × 0.225 m wide × 0.075 m thick)",
        value:
          "0.169 m³ wet, 0.260 m³ dry at 1:2:4 = 2 bags, 0.074 m³ sand, 0.149 m³ aggregate",
      },
      {
        label: "Damp proof course",
        value:
          "10 m of course, cut at the joints and lapped 100 mm at every stop",
      },
      {
        label: "Cement, sand and aggregate for the whole takeoff",
        value:
          "4 bags of 50 kg cement, 0.227 m³ sharp sand, 0.149 m³ coarse aggregate",
      },
    ],
    result:
      "98 blocks, 4 bags of cement, 0.227 m³ of sand, 0.149 m³ of coarse aggregate, 10 m of damp proof course and 1.5 m² of coping formwork, each priced at the rate you enter.",
    note: "Change the typology to a cast-in-place parapet and the same run stops buying blocks and starts buying concrete, steel and formwork on both faces. The materials change because the bill of quantities changes, not because a rate changed.",
  },
  ratioTable: {
    caption:
      "Typical parapet and fascia proportions used to sanity-check a takeoff, before any engineer's design is applied",
    columns: ["Detail", "Usual range", "What it depends on"],
    rows: [
      [
        "Parapet height as a guard",
        "1.0 – 1.1 m",
        "Local guarding requirement and who can reach the edge",
      ],
      [
        "Parapet height as a waterproofing upstand",
        "150 mm minimum",
        "Finished roof level and the highest expected water level",
      ],
      [
        "Masonry parapet thickness",
        "150 – 225 mm",
        "The block or brick used and the lateral support available",
      ],
      [
        "Cast parapet stem thickness",
        "150 – 200 mm",
        "Wind load, height and the reinforcement detailed",
      ],
      [
        "Steel content in a cast stem",
        "80 – 120 kg/m³",
        "The engineer's schedule; the default is an assumption",
      ],
      [
        "Coping projection past each face",
        "20 – 50 mm",
        "Drip detail and the fixing or bedding used",
      ],
      [
        "Movement joint spacing",
        "6 – 12 m",
        "Material, exposure and the length of the run",
      ],
      [
        "Fascia depth at a slab edge",
        "200 – 300 mm",
        "Slab thickness, gutter and the cladding line",
      ],
      [
        "Fascia width (slab edge)",
        "125 – 200 mm",
        "The slab edge thickness the beam wraps",
      ],
    ],
  },
  faqs: [
    {
      question: "Does this calculator design my parapet?",
      answer:
        "No. It measures materials from the dimensions you enter and cites the standard a designer in your market would work to. Height, thickness, anchorage and reinforcement are structural engineering decisions, and wind is usually what governs them, so have the section checked before you build, especially above 1.4 m or where the parapet carries a railing or screen.",
    },
    {
      question: "Why does changing the country change the bag count?",
      answer:
        "Because cement is sold in different pack sizes. The same cubic metre of concrete needs the same mass of cement everywhere, but a 50 kg bag, a 25 kg bag and a 40 kg bag mean a different number of bags, and the calculator uses the pack size of the market you are pricing in rather than assuming one.",
    },
    {
      question:
        "Why is there no price for a precast panel or a precast fascia?",
      answer:
        "Because no supplier rate is configured for those products in the shared material database. The quantity is still calculated and shown, and the line reports no money rather than a guessed figure. Enter your supplier's rate on the page and the line prices immediately.",
    },
    {
      question: "What is not included in the shopping list?",
      answer:
        "Scaffold and edge protection, lifting plant for precast panels, sealant and backing rod for movement joints, the waterproofing upstand and its termination, and any railing or screen fixed to the parapet. Labour is shown separately from materials and is not priced by the engine.",
    },
    {
      question: "Should I use a masonry or a concrete parapet?",
      answer:
        "It depends on what the detail has to do. Blockwork is usually cheaper where blocks and labour are, and is quick to lay, but it is unreinforced and needs a coping, a damp proof course and honest movement joints. A cast parapet costs more in concrete, steel and formwork but carries wind load, integrates with the waterproofing and is easier to anchor a railing into. A precast parapet trades a higher unit cost for speed and consistent faces.",
    },
  ],
  limits:
    "This page is a material takeoff. It does not design the parapet, does not check wind uplift or overturning, and does not include scaffold, sealant, waterproofing, railings or labour. Prices come from your market's configured material rates or the rates you type in, and a line with no configured price is left unpriced rather than estimated.",
};
