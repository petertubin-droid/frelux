/**
 * FAQ coverage for the engine family beyond the original sixteen tools.
 *
 * Same contract as src/config/tool-faqs.ts: five questions per engine, then a
 * five section article body. The copy below is written against each engine's
 * stated inputs and its honesty contract, so nothing here claims coverage the
 * engine does not have. Anything excluded (hydraulic design, permits, hazardous
 * waste, structural design) is named in the limits, not left to be
 * discovered later.
 *
 * Split from the main registry purely for file size. Both are merged into the
 * same FAQ index, so a reader sees one catalogue, not two.
 */

import type { FaqCategoryId, ToolFaqGroup } from "@/config/tool-faqs";
import type { FaqArticle } from "@/config/faq-articles";

export type EngineFaqEntry = ToolFaqGroup & { article: FaqArticle };

const ENGINE_FAQ_ENTRIES: EngineFaqEntry[] = [
  {
    slug: "demolition-calculator",
    route: "/demolition-calculator",
    name: "Demolition and Debris Takeoff",
    category: "sitework",
    questions: [
      {
        q: "How is demolition debris volume worked out?",
        a: "Each element you list is measured as length by width by thickness and multiplied by its quantity, so a wall run and a slab area are counted as the solids they are. Those volumes are then bulked, because broken material takes more space than it did in place.",
      },
      {
        q: "What is the bulking factor for?",
        a: "It converts a volume in place into the volume a skip has to hold. Rubble, blockwork and concrete do not bulk by the same amount, so the factor is yours to set, not assumed by the tool.",
      },
      {
        q: "How many skips will the job need?",
        a: "The bulked volume is divided by the skip capacity you enter and adjusted for the loading efficiency you allow, so a partially filled skip is not counted as a full one.",
      },
      {
        q: "Can I mix walls, slabs, floors and roofs in one estimate?",
        a: "Yes. Each type gets its own line with its own dimensions, and the totals roll up, so a strip out of partitions plus a slab removal stays readable.",
      },
      {
        q: "Does it cover permits, asbestos or disposal charges?",
        a: "No. Permits, hazardous material surveys and disposal classifications sit outside the tool. It measures volume and skip count; the compliance side is your responsibility and your contractor's.",
      },
    ],
    article: {
      summary:
        "Turns a strip out into a debris volume and a skip count, element by element.",
      description:
        "A demolition takeoff built on solid volumes. You list the walls, slabs, floors and roofs coming out with their dimensions and quantities, and the engine converts that into the volume of debris the job produces and the skips needed to move it.",
      functions: [
        "Measures each element as length by width by thickness, multiplied by the quantity you enter.",
        "Applies the bulking factor you set to convert volume in place into volume in a skip.",
        "Divides bulked volume by skip capacity, adjusted for loading efficiency, to give a skip count.",
        "Totals every element type into one debris volume while keeping the lines visible.",
      ],
      advantages: [
        "Skip numbers come from measured volumes, not a guess about how many lorries a job needs.",
        "The bulking factor is a visible assumption you can correct once you see how the material breaks.",
        "Mixed strip outs stay itemised, so a change to one element does not hide in a bulk figure.",
      ],
      limits: [
        "It excludes permits, hazardous material surveys and disposal classifications.",
        "It does not price plant, labour or haulage rates.",
        "It cannot measure what you have not listed: a site survey still decides the elements and thicknesses.",
      ],
    },
  },
  {
    slug: "drainage-calculator",
    route: "/drainage-calculator",
    name: "Drainage Materials Takeoff",
    category: "sitework",
    questions: [
      {
        q: "Does the drainage tool design the falls?",
        a: "No. You enter the fall per metre for each run and the engine carries it through the schedule. Gradients are a design decision, and a tool that invented them would be handing you a liability.",
      },
      {
        q: "How are pipes counted?",
        a: "Each run is measured at the length you give it and converted to stock lengths, so the order is in pipes, not metres. Lengths it cannot size are left visible, not filled in.",
      },
      {
        q: "Where do inspection chambers come from?",
        a: "From the count you enter, plus the per connection allowance you set. Chambers are a layout decision, so the tool multiplies your numbers instead of placing them for you.",
      },
      {
        q: "Are bedding and surround included?",
        a: "Yes, as a separate line: bedding depth multiplied by a width factor gives the granular material under and around the pipe.",
      },
      {
        q: "Is this a hydraulic or code compliance design?",
        a: "No. It is a preliminary materials takeoff. Pipe sizing against flow, gradients to code and invert levels belong to a drainage engineer.",
      },
    ],
    article: {
      summary:
        "A preliminary pipe, chamber and bedding takeoff from the runs you measured.",
      description:
        "A gravity drainage materials estimator. Runs are entered with length, diameter and fall, and the engine returns the pipes to buy in stock lengths, the inspection chambers your count implies, and the bedding material the trench consumes.",
      functions: [
        "Converts each run length into stock pipe lengths at the diameter you specified.",
        "Carries the fall per metre through the run schedule instead of assuming a gradient.",
        "Adds inspection chambers from your count and a per connection allowance.",
        "Calculates bedding from trench depth and a width factor around the pipe.",
      ],
      advantages: [
        "Pipe is ordered in lengths a merchant sells, not in a theoretical metre figure.",
        "Falls stay your decision and stay visible, which keeps the takeoff honest.",
        "Chambers and bedding are priced as the separate items they are on site.",
      ],
      limits: [
        "It is not a hydraulic design: flow, capacity and code compliance are outside it.",
        "It does not set invert levels or draw a drainage layout.",
        "Excavation, shoring, testing and labour are separate.",
      ],
    },
  },
  {
    slug: "drywall-calculator",
    route: "/drywall-calculator",
    name: "Drywall and Stud Partitioning",
    category: "finishes",
    questions: [
      {
        q: "What does the drywall tool take off?",
        a: "Boards, studs and tracks, fasteners, jointing compound and tape, and insulation, from the partition areas you enter. Openings are deducted so a doorway is not boarded twice.",
      },
      {
        q: "Are openings deducted automatically?",
        a: "Yes, on the widths and heights you enter, with the quantity attached to each opening, so three identical doors are one line, not three.",
      },
      {
        q: "How is framing counted?",
        a: "From the stud spacing and the wall run, which is why the spacing you choose changes the steel. Tracks follow the run, not the area.",
      },
      {
        q: "Are screws and jointing included?",
        a: "Yes, as their own lines from planning rules, so the fixing count and the compound are visible, not buried in a board price.",
      },
      {
        q: "Does it design the partition?",
        a: "No. Fire rating, acoustic performance and deflection are design decisions. The tool measures materials for the system you specified.",
      },
    ],
    article: {
      summary:
        "Boards, studs, tracks, fixings and jointing for the partitions you measured.",
      description:
        "A drywall and stud partitioning takeoff. Partition areas and the openings inside them become boards, studs and tracks at the spacing you work to, plus the fasteners, jointing and insulation those walls consume.",
      functions: [
        "Calculates board quantity from the partitioned area, deducting the openings you list.",
        "Counts studs from the spacing you set and tracks from the wall run.",
        "Adds drywall screws from a fixing rule and jointing compound and tape from the joint length.",
        "Separates insulation as its own line where the partition is filled.",
      ],
      advantages: [
        "Openings come off the board count, which is where drywall orders usually overshoot.",
        "Stud spacing is a visible input, so a heavier partition shows up in the steel.",
        "Fixings and jointing are itemised, so nothing is hidden in a per square metre rate.",
      ],
      limits: [
        "It does not specify a system: fire rating and acoustic performance are your design.",
        "Suspended ceilings, cornices and bulkheads are not covered here.",
        "Taping, finishing labour and decorative finishes are separate.",
      ],
    },
  },
  {
    slug: "flooring",
    route: "/flooring",
    name: "Flooring Materials Estimator",
    category: "finishes",
    questions: [
      {
        q: "Which floor coverings does it price?",
        a: "Plank and sheet coverings: laminate, vinyl and parquet, with underlay and adhesive switched on or off. Tiling has its own tools, and screeding has another, because each is bought and laid differently.",
      },
      {
        q: "How is the pack count decided?",
        a: "Area is divided by the coverage of the product you are using and rounded up to whole packs, with the waste percentage you choose. A pack you cannot split is a pack you have to buy.",
      },
      {
        q: "Why does it ask for skirting perimeter as well as area?",
        a: "Because skirting is a linear item with its own waste, and a floor area cannot tell you how many walls a room has.",
      },
      {
        q: "Is the waste percentage fixed?",
        a: "No. Laying pattern, room shape and the number of cuts decide it, so the percentage is yours and it is printed as its own line.",
      },
      {
        q: "Does it include levelling or underlay preparation?",
        a: "Underlay is included when you switch it on. Screeding and levelling compounds are separate tools, because they are measured in volume, not area.",
      },
    ],
    article: {
      summary:
        "Plank and sheet flooring by the pack, with the skirting and underlay that go with it.",
      description:
        "A flooring materials estimator for laminate, vinyl and parquet. Floor area and skirting perimeter are entered once, and the engine returns packs, underlay, adhesive and skirting with the waste you allow, in the packaging the product is actually sold in.",
      functions: [
        "Converts floor area into packs using the product coverage you are buying.",
        "Adds the waste percentage you set for cuts and room shape.",
        "Counts underlay and adhesive when you switch them on for the chosen covering.",
        "Calculates skirting length from the perimeter, with its own waste line.",
      ],
      advantages: [
        "Pack rounding means the order matches the shelf, not a theoretical area.",
        "Skirting and underlay are visible items, which is where a flooring quote quietly slips.",
        "Coverage comes from the product being fitted, so changing ranges changes the quantity.",
      ],
      limits: [
        "It does not measure subfloor condition, moisture or levelling, which need a separate screed or compound.",
        "It does not lay out a pattern or advise on plank direction.",
        "Removal of an old floor, trims and labour are outside it.",
      ],
    },
  },
  {
    slug: "masonry-calculator",
    route: "/masonry-calculator",
    name: "Masonry, Brickwork and Blockwork",
    category: "structure",
    questions: [
      {
        q: "Which wall types does the masonry tool cover?",
        a: "Load bearing, partition, perimeter fence, retaining and cavity walls, each with its own mortar and opening deductions. A fence is not counted as a house wall.",
      },
      {
        q: "How are openings handled?",
        a: "Every opening is deducted by width and height with its quantity, so doors, windows and vents come out of the block count, not added as an afterthought.",
      },
      {
        q: "Does it work in different countries and markets?",
        a: "The engine supports market-specific cement packaging and mortar settings where configured. Confirm the selected market details before relying on an estimate.",
      },
      {
        q: "Are mortar and packaging included?",
        a: "Yes: mortar volume follows the wall type and joint thickness, and cement is expressed in the bag size sold in your market.",
      },
      {
        q: "Does it check the wall structurally?",
        a: "No. It measures materials. Slenderness, lateral support and reinforcement for a retaining wall belong to an engineer.",
      },
    ],
    article: {
      summary:
        "Blocks, mortar and packaging for walls, with the openings taken out first.",
      description:
        "A masonry takeoff for load bearing, partition, fence, retaining and cavity walls. Wall runs and heights become blocks and mortar at the joint thickness you specify, with openings deducted and cement expressed in the local bag size.",
      functions: [
        "Counts blocks or bricks from the wall area, the unit size and the joint thickness.",
        "Deducts every opening by width, height and quantity before the material is counted.",
        "Calculates mortar volume from the wall type and joint, then converts it to bags of the local packaging.",
        "Applies the market's packaging and mortar convention, not a single country default.",
      ],
      advantages: [
        "A retaining wall and a partition are priced from their own rules, not one blended rate.",
        "Opening deductions stop the common habit of quoting a wall as if it were solid.",
        "Packaging follows the market you set, which keeps the order usable on site.",
      ],
      limits: [
        "It does not design the wall: slenderness, lateral support and reinforcement are excluded.",
        "Foundations under the wall are a separate tool, as are plaster and finishes.",
        "Labour, scaffolding and plant are outside the takeoff.",
      ],
    },
  },
  {
    slug: "paving-calculator",
    route: "/paving-calculator",
    name: "Paving and Block Paving",
    category: "sitework",
    questions: [
      {
        q: "How are pavers counted?",
        a: "From the paving area, the paver size and the joint width you set, then rounded up with the waste percentage you allow for cuts along edges and around obstructions.",
      },
      {
        q: "Does the laying pattern change the quantity?",
        a: "Yes. Running bond, herringbone and basketweave cut differently, so the pattern you select changes the waste that area alone cannot express.",
      },
      {
        q: "Are bedding sand and subbase included?",
        a: "Yes, as separate depths: bedding sand and subbase are calculated from the depths you enter and converted with the compaction factor between loose and compacted volume.",
      },
      {
        q: "Are these depths design values?",
        a: "No. They are editable planning assumptions you supply, not a pavement design. Traffic loading decides real depths.",
      },
      {
        q: "Is edge restraint included?",
        a: "Edge constraints and kerbs are separate items on the paving side unless your project takes them from another tool.",
      },
    ],
    article: {
      summary:
        "Pavers, bedding sand and subbase from the area, the pattern and the depths you set.",
      description:
        "A block paving takeoff. Paving area, paver dimensions and laying pattern decide the units to buy, while bedding sand and subbase are calculated from the depths you supply and converted using a compaction factor between loose and compacted states.",
      functions: [
        "Counts pavers from area, unit size and joint width, with a waste line for cutting.",
        "Adjusts quantity expectations by laying pattern, because herringbone cuts more than running bond.",
        "Calculates bedding sand and subbase from depth and area, using the compaction factor you set.",
        "Returns sand as volume and mass using the bulk density you provide.",
      ],
      advantages: [
        "Pattern is an input, not a footnote, which matches what happens on the ground.",
        "Compaction is a stated conversion, not a hidden 20 percent added to every tonne.",
        "Depths stay yours, so a driveway and a footpath are not given the same pavement.",
      ],
      limits: [
        "It does not design the pavement for traffic loading.",
        "Kerbs, edging, drainage and geotextile are separate items.",
        "Excavation, disposal of spoil and labour are outside it.",
      ],
    },
  },
  {
    slug: "plastering-calculator",
    route: "/plastering-calculator",
    name: "Plastering and Rendering",
    category: "finishes",
    questions: [
      {
        q: "What does the plastering tool distinguish?",
        a: "Internal plaster, external render, backing coats and waterproof renders. Each has its own thickness and mix convention, so a render is not priced as an internal skim.",
      },
      {
        q: "How is the sand and cement worked out?",
        a: "From area and thickness into a wet volume, then through the dry volume bulking and shrinkage factors to sand and cement, with cement in the local bag size.",
      },
      {
        q: "Does thickness really change the quantity that much?",
        a: "Yes, and that is where the saving is. A 12 mm skim and a 20 mm render differ by two thirds of the material, so thickness is an input, not a trade assumption.",
      },
      {
        q: "Are beads, scrim and bonding agents included?",
        a: "They are separate items you add. The engine measures the plaster, render and backing materials themselves.",
      },
      {
        q: "Does it allow for surface preparation?",
        a: "No. Keying, hacking off, damp treatment and bonding coats depend on the wall you are working on and are yours to judge.",
      },
    ],
    article: {
      summary:
        "Cement and sand for plaster and render, by area and by the thickness you build.",
      description:
        "A plastering and rendering estimator. It separates internal plaster from external render and backing coats, turns area and thickness into a wet volume, then applies the dry volume factors to give sand and cement in the packaging sold locally.",
      functions: [
        "Calculates wet volume from wall or ceiling area and the coat thickness you set.",
        "Converts wet to dry volume using the bulking and shrinkage factors the engine holds.",
        "Splits the result by your mix ratio into cement bags and sand volume.",
        "Treats internal plaster, external render, backing and waterproof render as separate applications.",
      ],
      advantages: [
        "Thickness is a real input, so a heavier render shows up in the sand and cement.",
        "External render is not priced on the internal plaster convention.",
        "Cement is returned in the bag size you can actually buy.",
      ],
      limits: [
        "Beads, scrim, mesh and bonding agents are separate purchases.",
        "It does not judge the substrate or order preparation work such as hacking off.",
        "Scaffolding, labour and finishing are outside the quantity.",
      ],
    },
  },
  {
    slug: "reinforcement",
    route: "/reinforcement",
    name: "Reinforcement and Bar Weight",
    category: "structure",
    questions: [
      {
        q: "What does the reinforcement tool need from me?",
        a: "Cutting lengths per bar diameter, taken from a bar bending schedule or from your own measured estimate. Lengths are never inferred, because a bar length is a drawing fact.",
      },
      {
        q: "How is the weight calculated?",
        a: "From standard unit weights per diameter, which are physical constants, multiplied by your cutting lengths, then increased by the lap, cut and waste percentages you allow.",
      },
      {
        q: "Which diameters are supported?",
        a: "Eight, ten, twelve, sixteen, twenty, twenty five and thirty two millimetre bars, including links and stirrups, the sizes residential and light commercial work actually uses.",
      },
      {
        q: "Is binding wire included?",
        a: "Yes, as kilograms per tonne of bar from the rule the engine applies, so the wire appears as its own line instead of vanishing into the rate.",
      },
      {
        q: "Does it design the reinforcement?",
        a: "No. Bar diameter, spacing and lap lengths are engineering decisions. This tool converts a schedule into tonnage and money.",
      },
    ],
    article: {
      summary:
        "A bar schedule turned into tonnage, with laps and binding wire priced.",
      description:
        "A reinforcement estimator driven by the schedule. Cutting lengths per diameter become weight through standard unit weights, then lap and waste allowances, then cost, which is how steel actually leaves a merchant.",
      functions: [
        "Converts cutting length per diameter into weight using standard unit weights.",
        "Applies the lap, cut and waste percentage you set for each diameter.",
        "Calculates binding wire from kilograms per tonne of reinforcement.",
        "Shows the unit weight used for each diameter so the tonnage can be checked by hand.",
      ],
      advantages: [
        "Tonnage is computed from your schedule, not from a rate per cubic metre of concrete.",
        "Laps and waste are visible assumptions instead of being buried in the rate.",
        "The unit weights are printed, so a tonnage arguable on site.",
      ],
      limits: [
        "It does not design reinforcement or verify a schedule against a drawing.",
        "It excludes couplers, spacers, chairs and formwork.",
        "Bending, fixing labour and wastage from site handling are separate.",
      ],
    },
  },
  {
    slug: "waterproofing",
    route: "/waterproofing",
    name: "Waterproofing Materials",
    category: "finishes",
    questions: [
      {
        q: "Which waterproofing does it cover?",
        a: "Damp proof courses, damp proof membranes, wet area floors and walls, perimeters and roof or terrace treatment, each measured from the run or area you provide.",
      },
      {
        q: "How are coats and coverage handled?",
        a: "Coats per surface and coating coverage per bag are held as rules, so a two coat wet area is priced as two coats, not one generous one.",
      },
      {
        q: "What about membranes and tape?",
        a: "Membrane roll coverage decides roll quantity, and tape follows the overlap percentage applied to the runs and perimeters you enter.",
      },
      {
        q: "What happens if I leave an area blank?",
        a: "That surface is left unsized, not filled with a guess, so an incomplete scope reads as incomplete instead of quietly under quoted.",
      },
      {
        q: "Does it guarantee the detail is watertight?",
        a: "No. It measures materials for the areas you identify. Upstands, fillets, falls and termination details are installation quality, not arithmetic.",
      },
    ],
    article: {
      summary:
        "DPC, membrane, coatings and tape for the areas you actually identify.",
      description:
        "A waterproofing materials estimator. Instead of one rate over a floor area, it separates the six surfaces that get protected (DPC run, DPM area, wet floor, wet wall, wet perimeter, roof or terrace) and prices each from the rule that governs it.",
      functions: [
        "Prices DPC and DPM from the run and area you measure, with overlap applied.",
        "Applies coats per surface and coverage per bag to wet area floors and walls.",
        "Calculates membrane rolls from roll coverage on terraces and roofs.",
        "Applies tape quantities from the perimeter and overlap you allow.",
      ],
      advantages: [
        "A wet room and a roof terrace are priced from their own rules, not one blended figure.",
        "Coats are counted, which is where waterproofing budgets usually fall short.",
        "Blank areas stay blank, so missing scope is visible before the quote is sent.",
      ],
      limits: [
        "It does not design the waterproofing detail: upstands, fillets and falls are site workmanship.",
        "It excludes screeds, protection boards and drainage outlets.",
        "Surface preparation and labour sit outside the material takeoff.",
      ],
    },
  },
  {
    slug: "painting-estimator",
    route: "/painting-estimator",
    name: "Painting Estimator",
    category: "finishes",
    questions: [
      {
        q: "What makes this different from the paint calculator?",
        a: "The paint calculator works from area and coverage. This engine works room by room with the product and quality level you select, so coverage comes from the product data instead of a single spread rate.",
      },
      {
        q: "Why does it show theoretical and practical quantities separately?",
        a: "Because a theoretical litre figure and a purchasable tin count are different facts. The engine always shows both, so you can see the gap between the maths and the order.",
      },
      {
        q: "How is the ceiling treated?",
        a: "As its own surface with the house rule applied, not folded into wall area, because ceilings are coated differently and usually with a different product.",
      },
      {
        q: "Do colour and surface condition change the quantity?",
        a: "They raise warnings, not silently adding percentages. A dark colour over light or bare plaster generates a flag you decide on, and any adjustment you make is recorded without overwriting the original estimate.",
      },
      {
        q: "Where does coverage come from?",
        a: "From the configured product and quality level, never a hardcoded rate. If a product has no coverage data, the engine says so instead of inventing one.",
      },
    ],
    article: {
      summary:
        "Room by room painting quantities from real product data, with warnings instead of hidden percentages.",
      description:
        "A room based painting estimator. Length, breadth and wall height give the surfaces, the product you select gives the coverage, and the engine returns theoretical and practical quantities side by side so the tin order is never confused with the maths.",
      functions: [
        "Builds wall and ceiling areas from room dimensions, deducting openings.",
        "Takes coverage from the selected product and quality level, not a fixed rate.",
        "Reports theoretical quantity and practical purchase quantity as separate figures.",
        "Raises warnings for colour and surface conditions, and records any manual adjustment you make.",
      ],
      advantages: [
        "Product data drives coverage, so a premium paint is not estimated like a budget one.",
        "The tin count is shown next to the litre figure, so a mid job shortage.",
        "Adjustments are recorded separately, so an experienced judgement never rewrites the base estimate.",
      ],
      limits: [
        "It does not select colours, products or finishes for you.",
        "Surface preparation, filling and priming bare substrates are your call.",
        "Spray versus brush application, access equipment and labour are outside it.",
      ],
    },
  },
  {
    slug: "structural-calculator",
    route: "/structural-calculator",
    name: "Concrete and Structural Takeoff",
    category: "structure",
    questions: [
      {
        q: "What does the structural takeoff measure?",
        a: "Concrete for slabs, beams, columns and footings from the dimensions you survey, then the cement, sand and granite that volume needs, alongside reinforcement grouped by bar diameter and length.",
      },
      {
        q: "Where do the dimensions come from?",
        a: "From you. The engine works only from explicit surveyed dimensions and schedules, because an assumed column size is a guess that ends up in a quote.",
      },
      {
        q: "Is this a structural design?",
        a: "No. It is an estimating method. Member sizes, reinforcement design and load paths belong to a structural engineer, and the tool says so. It does not imply approval.",
      },
      {
        q: "How are the concrete ingredients split?",
        a: "By the mix ratio you choose, applied to the dry volume, so a stronger mix shows up in the cement line instead of being absorbed into a rate.",
      },
      {
        q: "Can I mix slabs, beams, columns and footings?",
        a: "Yes, each element type is its own line with its own dimensions and quantity, and the totals roll up by material, not by element.",
      },
    ],
    article: {
      summary:
        "Concrete volumes and reinforcement quantities for the structural elements you survey.",
      description:
        "A structural materials takeoff. Slabs, beams, columns and footings are measured from the dimensions you survey, converted into concrete and its ingredients by the mix you intend to use, with reinforcement taken from the bar groups you provide.",
      functions: [
        "Calculates concrete volume per element from length, width and depth or section.",
        "Converts volume into cement bags, sand and granite at the mix ratio you select.",
        "Totals reinforcement by diameter and bar length so the steel order is a schedule, not a guess.",
        "Keeps each element as its own line, so a change to one column does not disturb the slab.",
      ],
      advantages: [
        "Ingredient quantities follow the mix you actually use, which makes a stronger pour visible in the order.",
        "Element level lines mean a client question about one beam can be answered from the page.",
        "The tool refuses assumed dimensions, so nothing is invented on a drawing you have not measured.",
      ],
      limits: [
        "It is not structural design and does not size members or reinforcement.",
        "Formwork, props and temporary works are a separate tool.",
        "Labour, plant and tax sit outside the quantity, and tax is reported as undetermined.",
      ],
    },
  },
  {
    slug: "concrete-takeoff-calculator",
    route: "/concrete-takeoff-calculator",
    name: "Concrete Slab Takeoff",
    category: "structure",
    questions: [
      {
        q: "How is slab concrete calculated?",
        a: "Length by width by thickness gives the wet volume, which is increased by the waste you allow, then converted to cement, sand and granite by the mix ratio you choose.",
      },
      {
        q: "Why does the thickness matter so much?",
        a: "Because concrete is priced by volume. Fifty millimetres across a large slab is a significant quantity of cement, so thickness is an input, not a trade assumption.",
      },
      {
        q: "Does it allow for a poured edge or beam thickening?",
        a: "Those are separate elements. A slab on its own is one rectangle of thickness; edge beams and thickenings are measured as beams so they are not double counted.",
      },
      {
        q: "Is reinforcement included?",
        a: "Not in this tool. Bar quantities come from the reinforcement tool, where you give it cutting lengths per diameter from the schedule.",
      },
      {
        q: "Does it check the slab structurally?",
        a: "No. It measures materials for a thickness you have decided. Span to depth and reinforcement design are engineering decisions.",
      },
    ],
    article: {
      summary:
        "A slab volume, its ingredients and the bags behind them, from three dimensions.",
      description:
        "A concrete slab takeoff. Length, width and thickness give the volume, the mix ratio gives the ingredients, and the waste allowance gives a purchasable order, not a theoretical one.",
      functions: [
        "Calculates wet volume from the slab dimensions you enter.",
        "Applies the waste percentage you allow for overfill and uneven substrates.",
        "Splits the volume by mix ratio into cement bags, sand and granite.",
        "Shows the dry volume conversion behind each ingredient quantity.",
      ],
      advantages: [
        "The order is expressed in bags and trips, which is how concrete materials are bought.",
        "Mix ratio is visible, so a change of specification is a change of cost, not a surprise.",
        "Waste is a stated line instead of a hidden loading on the rate.",
      ],
      limits: [
        "It does not design the slab or its reinforcement.",
        "Blinding, hardcore and formwork are separate items.",
        "Pumping, labour and finishing are outside the takeoff.",
      ],
    },
  },
  {
    slug: "earthworks-cut-fill",
    route: "/earthworks-cut-fill",
    name: "Earthworks Cut and Fill",
    category: "structure",
    questions: [
      {
        q: "How are cut and fill volumes calculated?",
        a: "From the surveyed levels or depths you enter against the areas they apply to, giving cut and fill separately, not as one net figure.",
      },
      {
        q: "Why separate cut from fill?",
        a: "Because spoil has to leave the site and fill has to arrive, and neither is free. A net volume hides two movements and two costs.",
      },
      {
        q: "What are the bulking and compaction factors for?",
        a: "Excavated soil bulks when it is disturbed and compacted fill shrinks, so the engine converts between in situ, loose and compacted states using the factors you set.",
      },
      {
        q: "Can I price the haulage?",
        a: "The engine gives volumes and trips from the capacity you provide. Haulage rates and disposal charges are yours to add.",
      },
      {
        q: "Is this geotechnical advice?",
        a: "No. It measures earth from levels you survey. Bearing capacity, slope stability and soil classification are outside the tool.",
      },
    ],
    article: {
      summary:
        "Cut and fill volumes kept apart, with the bulking that decides how many trips leave site.",
      description:
        "An earthworks estimator. Levels and areas give cut and fill volumes separately, and the bulking and compaction factors convert those volumes into the loose spoil to be removed and the compacted fill to be placed.",
      functions: [
        "Calculates cut and fill volume from the areas and depths or levels you enter.",
        "Converts in situ volume to loose volume with the bulking factor you set.",
        "Converts fill to compacted volume for the layer depths you are placing.",
        "Derives load counts from the transport capacity you provide.",
      ],
      advantages: [
        "Spoil and fill are costed as two movements, the two a site actually pays for.",
        "Bulking is an explicit assumption you can correct from the first skip or lorry.",
        "Volumes stay tied to surveyed levels, not to a guess from a drawing.",
      ],
      limits: [
        "It is not geotechnical advice: bearing capacity and stability are excluded.",
        "It does not design drainage, retaining structures or ground improvement.",
        "Plant rates, disposal fees and compaction testing are separate.",
      ],
    },
  },
  {
    slug: "roof-framing-calculator",
    route: "/roof-framing-calculator",
    name: "Roof Framing and Board Feet",
    category: "structure",
    questions: [
      {
        q: "What does the roof framing tool measure?",
        a: "Rafters and purlins from the roof span, pitch and spacing you set, expressed as lengths and as board feet of timber, so the order matches how timber is sold.",
      },
      {
        q: "How does pitch change the quantity?",
        a: "Rafter length is the slope length, not the plan length, so a steeper roof uses more timber for the same footprint. The engine computes that instead of applying a flat factor.",
      },
      {
        q: "Why board feet as well as linear length?",
        a: "Because timber merchants price by volume. A rafter schedule in linear metres cannot be ordered; board feet can.",
      },
      {
        q: "Does it size the members?",
        a: "It gives indicative member checks as a preliminary aid, not a certificate. Span tables and structural design remain the engineer's work.",
      },
      {
        q: "Are roof coverings included?",
        a: "No. Sheets, tiles and their fixings come from the roof covering side, and the build to roof estimator carries the covering quantity.",
      },
    ],
    article: {
      summary:
        "Rafters, purlins and board feet from the span, pitch and spacing you set.",
      description:
        "A roof framing takeoff. Span, pitch, spacing and the framing arrangement you describe become rafter and purlin quantities, reported in both linear length and board feet so the timber order is usable.",
      functions: [
        "Calculates rafter length from the span and pitch, not the plan dimension.",
        "Counts rafters and purlins from the spacing and the run they cover.",
        "Converts the schedule into board feet so timber can be ordered by volume.",
        "Reports indicative member figures as a preliminary check, clearly marked as such.",
      ],
      advantages: [
        "Slope length is computed, which is the step most roof quantities get wrong.",
        "Board feet means the number can be handed to a timber merchant unchanged.",
        "The framing arrangement is your input, so a hip and a gable are not priced the same.",
      ],
      limits: [
        "It is not a structural design or a certified member sizing.",
        "Roof coverings, battens and fixings are outside it.",
        "Access, labour and erection are separate.",
      ],
    },
  },
  {
    slug: "joinery-metalwork",
    route: "/joinery-metalwork",
    name: "Joinery, Glass and Metalwork",
    category: "finishes",
    questions: [
      {
        q: "Why does this tool ask for my own rates?",
        a: "Because fabricated work is quoted, not listed. A kitchen, a wardrobe, a balustrade, burglary proof and an aluminium window are all made to order, so no market price book can carry a rate that holds. The tool counts the quantities a fabricator prices against, and you enter the rate from your own quote. A line with no rate stays a quantity instead of becoming a guess.",
      },
      {
        q: "How are kitchen cabinets counted?",
        a: "At the 600 mm module the trade uses: the base run is divided by 600 mm and rounded up, so a 3.6 m run is six cabinets and a 3.7 m run is seven. Wall units are counted as you enter them, and the worktop follows the base run unless you give it a separate length. Plinth runs the full base run and each exposed end takes a finished panel.",
      },
      {
        q: "How many balustrade posts and bars do I need?",
        a: "Posts are counted at the 1.8 m maximum spacing with one at the end of the run, so a 3.6 m run takes three. Infill bars are counted at 110 mm centres, which is the gap limit for a balustrade, and the bar length is that count multiplied by the height you enter. The top rail runs the full length.",
      },
      {
        q: "How is burglary proof counted?",
        a: "Per opening: vertical bars at 100 mm centres, horizontals at 300 mm, and the bar length is the vertical bars at the height plus the horizontals at the width. The protected area is width times height times the number of openings, which is the area your fabricator prices in square metres.",
      },
      {
        q: "Does this size the glass, the bars or the fixings?",
        a: "No. Glass thickness, bar diameter, balustrade fixing and door ratings are engineering and product decisions, and they depend on the loads and the certification you need. The tool counts what you describe and leaves those decisions with the fabricator or engineer, which is the only honest place for them.",
      },
    ],
    article: {
      summary:
        "Counts fabricated joinery, glass and metalwork the way a fabricator quotes it, then prices the lines you rate.",
      description:
        "Cabinets, wardrobes, balustrades, burglary proof, security doors and aluminium windows are made to order, so there is no list price to look up. This tool turns your runs and openings into the counts and lengths a fabricator works from, and lets you price them with your own quoted rates.",
      functions: [
        "Counts base cabinets and wardrobe doors at the 600 mm trade module, rounding up so the last unit is a cut.",
        "Splits wardrobe runs into bays with one hanging rail per bay and carcass board for both faces.",
        "Counts balustrade posts at the 1.8 m maximum spacing and infill bars at 110 mm centres.",
        "Counts burglary bars at 100 mm vertical and 300 mm horizontal centres per opening, repeated by the count.",
        "Measures aluminium windows and burglary proof as width times height times the number of openings.",
      ],
      advantages: [
        "The quantities are the ones a fabricator asks for, so a quote can be checked line by line.",
        "Every rule is a trade module printed on the page, not a hidden allowance.",
        "A line with no rate stays a quantity, so the total never contains an invented price.",
      ],
      limits: [
        "It does not size glass, bars, fixings or door ratings; those need a fabricator or engineer.",
        "It does not know your fabricator's rates, so a priced total is only as good as the rates you enter.",
        "It counts what you describe: curved runs, raked rails and specialist systems need a direct quote.",
      ],
    },
  },
  {
    slug: "timber-frame",
    route: "/timber-frame",
    name: "Timber Frame and Carpentry",
    category: "structure",
    questions: [
      {
        q: "What does the timber frame takeoff count?",
        a: "Studs at your centres with one at each end of every run, top and bottom plates the full length, noggings between studs at your vertical spacing, lintels over every opening, sheathing to the net face, and the fixings that hold it together.",
      },
      {
        q: "Why does an opening not reduce the stud count?",
        a: "Because a trimmed opening still needs a stud on each side and a lintel above. The opening reduces the sheathing area and the net wall face, and it adds a lintel, but the frame around it is still framed.",
      },
      {
        q: "How are lintels measured?",
        a: "Each lintel is counted as the opening width plus 150 mm of bearing at each end, which is the length a carpenter actually cuts. The section and grade remain an engineer's decision, and spans over three metres are flagged for one.",
      },
      {
        q: "What does the height to depth flag mean?",
        a: "It is the wall height divided by the stud depth, reported with the number that raised it. Above fifty the tool says an engineer must confirm the member, the grade and the restraint. It is arithmetic, not a structural design.",
      },
      {
        q: "How is the price arrived at?",
        a: "Each role is priced from your market's own timber rate where one exists, and a role with no rate is named as quantity only instead of being guessed. A market with no timber price still gets the full takeoff.",
      },
    ],
    article: {
      summary:
        "Studs, plates, noggings, lintels, sheathing and fixings from your wall runs, with a price where your market has one.",
      description:
        "A carpentry takeoff for a stud framed wall. You enter the wall runs, their heights and any openings, then choose the section, the centres, the number of plates, the nogging spacing and whether the wall is sheathed. The tool frames each run the way a carpenter does, with a stud at each end, plates the full length, noggings between the studs and a lintel over every opening, then reports the quantities as roles and prices them from your market's own timber rate. Anything that needs an engineer, such as a slender stud or a wide opening, is flagged with the ratio or the span that raised it, so the flag can be checked instead of trusted.",
      functions: [
        "Counts studs at your centres with one at each end of every run, and reports the stud length including waste.",
        "Runs plates the full length of each wall for the number of plates you specify.",
        "Places noggings between studs at your vertical spacing and reports their length.",
        "Cuts each lintel at the opening width plus 150 mm of bearing at each end.",
        "Covers sheathing to the net face after openings, converted into whole sheets.",
        "Converts fixings from a stated count per stud, nogging and sheet into a weight.",
        "Prices each role from the market timber rate and names any role it could not price.",
      ],
      advantages: [
        "The frame is counted the way it is built, so an opening adds a lintel and keeps the studs either side of it.",
        "Every quantity carries its basis, which makes the number checkable by hand.",
        "Flags are arithmetic with the number that raised them, so a height or a span can be reviewed instead of argued about.",
        "A market without a timber rate still receives the full takeoff, with the unpriced lines named.",
      ],
      limits: [
        "It is not a structural design: member sizing, grade, restraint, bracing and lintel design are engineering decisions.",
        "It covers the frame and its sheathing, not cladding, insulation, plasterboard or roof carpentry.",
        "Labour, access, erection and fixings specification are outside it.",
      ],
    },
  },
  {
    slug: "temporary-works-calculator",
    route: "/temporary-works-calculator",
    name: "Formwork and Temporary Works",
    category: "structure",
    questions: [
      {
        q: "What does the temporary works tool take off?",
        a: "Formwork contact areas for slabs, beams, columns and walls, plus the props and scaffold components those areas imply.",
      },
      {
        q: "How are reuse cycles treated?",
        a: "Formwork is bought once and used several times, so the reuse cycles you enter reduce the quantity of new material instead of inflating it.",
      },
      {
        q: "Why measure contact area instead of volume?",
        a: "Because formwork is priced by the surface it touches. A beam has three faces to box, a slab has one, and the areas differ completely from the concrete volume.",
      },
      {
        q: "Does it check the falsework?",
        a: "No. It is a preliminary quantity takeoff. Prop spacing, loading and stability are a temporary works design and an engineer's responsibility.",
      },
      {
        q: "Are scaffold and access included?",
        a: "The access components the takeoff covers are included as quantities. Hire rates, inspections and certificates are not.",
      },
    ],
    article: {
      summary:
        "Formwork areas and the props behind them, reduced by the reuse cycles you plan.",
      description:
        "A temporary works takeoff. Each element's contact area is measured, aggregated into formwork quantity, and adjusted by the reuse cycles you intend, alongside the props and access components the work needs.",
      functions: [
        "Calculates formwork contact area per element from its dimensions and faces.",
        "Applies the reuse cycles you enter to give the new material actually required.",
        "Counts props and access components from the areas they support.",
        "Keeps element types separate so a beam's three faces are not lost in a slab rate.",
      ],
      advantages: [
        "Reuse is treated as a real multiplier, which is how formwork is actually bought.",
        "Contact area avoids the common error of pricing formwork from concrete volume.",
        "Element separation means the boxing for a column is visible next to the slab.",
      ],
      limits: [
        "It is not a temporary works design: prop spacing and stability are excluded.",
        "It does not issue inspection or handover documentation.",
        "Hire, transport and labour for erection are outside it.",
      ],
    },
  },
  {
    slug: "foundation-designer",
    route: "/foundation-calculator",
    name: "Foundation Designer",
    category: "structure",
    questions: [
      {
        q: "What does the foundation designer produce?",
        a: "Preliminary strip, pad and raft sizing from an assumed or user entered soil bearing capacity, then the concrete and materials that sizing implies.",
      },
      {
        q: "Where does the bearing capacity come from?",
        a: "From you, either as an assumed value or from a soil report. The engine will not invent one, because bearing capacity decides the whole footing.",
      },
      {
        q: "Is the sizing certified?",
        a: "No. It is a preliminary estimate to get quantities moving. A geotechnical investigation and a structural design are required before construction.",
      },
      {
        q: "How does it differ from the foundation calculator?",
        a: "The foundation material takeoff measures concrete and blocks from dimensions you set. This one proposes the dimensions themselves from the load and the soil, which is why its limits are stricter.",
      },
      {
        q: "Can I override the suggested size?",
        a: "Yes, and you should when a site investigation says otherwise. The suggested dimensions are a starting point, and the material quantities follow whatever you settle on.",
      },
    ],
    article: {
      summary:
        "Preliminary strip, pad and raft sizing from the soil capacity you supply.",
      description:
        "A foundation sizing aid. Load and soil bearing capacity give preliminary footing dimensions for strip, pad and raft options, which then drive the concrete and material quantities for the job.",
      functions: [
        "Proposes strip, pad and raft sizes from the load and bearing capacity you enter.",
        "Uses the soil value you supply, not a default assumption.",
        "Carries the chosen sizing into concrete volume and its ingredients.",
        "Leaves the dimensions editable so a soil report can correct the proposal.",
      ],
      advantages: [
        "Sizing starts from the load and the soil, which is the order the physics runs in.",
        "Every proposed dimension can be overridden and traced, so nothing is locked behind an assumption.",
        "Quantities follow the size you accept, so a corrected footing does not leave stale numbers.",
      ],
      limits: [
        "It is not a certified geotechnical or structural design, and no code compliance check is performed.",
        "Settlement, differential movement and reinforcement design are outside it.",
        "Excavation, dewatering and labour are separate items.",
      ],
    },
  },
  {
    slug: "septic-sizing-calculator",
    route: "/septic-sizing-calculator",
    name: "Septic and Soakaway Worksheet",
    category: "services",
    questions: [
      {
        q: "What decides the septic tank size?",
        a: "Occupants, the design flow per person per day and the retention days you set give the working volume, with a storage allowance for sludge added as its own line.",
      },
      {
        q: "Why do I have to enter the flow rate myself?",
        a: "Because it is a code and jurisdiction decision, not a physical constant. The engine will not apply one country's figure to another country's project.",
      },
      {
        q: "How is the soakaway sized?",
        a: "From the accepted soil loading rate per square metre per day and the depth you give, either as base area or sidewall area only, depending on what the ground allows.",
      },
      {
        q: "Does it issue a permit or environmental approval?",
        a: "No. It is a preliminary quantity worksheet. Permits, setbacks, groundwater separation and environmental sign off sit with your authority and your engineer.",
      },
      {
        q: "Can I work in gallons and feet?",
        a: "Yes. Both SI and US customary sizing are supported, so the same worksheet serves a metric or an imperial jurisdiction.",
      },
    ],
    article: {
      summary:
        "Tank and soakaway volumes from your occupancy, flow and soil figures.",
      description:
        "A preliminary septic and soakaway worksheet. Occupancy and design flow give the tank working volume, retention and storage allowances add the sludge space, and the soil loading rate with the soakaway depth gives the absorption area.",
      functions: [
        "Calculates working volume from occupants, design flow per person per day and retention days.",
        "Adds a storage allowance and freeboard percentage as separate labelled additions.",
        "Sizes the soakaway from the accepted soil loading rate, depth and whether sidewalls count.",
        "Works in litres and cubic metres or gallons and cubic feet.",
      ],
      advantages: [
        "Flow rate and soil loading stay your inputs, so no country's code is imposed on another's site.",
        "Storage and freeboard are visible additions, not padding inside a volume.",
        "One worksheet serves metric and imperial markets without a conversion sheet alongside it.",
      ],
      limits: [
        "It is not a permit or environmental design: setbacks, groundwater and approvals are excluded.",
        "It does not test soil or confirm the loading rate it is given.",
        "Excavation, lining, labour and desludging are separate.",
      ],
    },
  },
  {
    slug: "insulation-calculator",
    route: "/insulation-calculator",
    name: "Insulation Takeoff",
    category: "finishes",
    questions: [
      {
        q: "What does the insulation takeoff measure?",
        a: "Area, layers and thickness for the insulation you are fitting, converted into packs at the coverage the product is sold in, with the waste you allow.",
      },
      {
        q: "Does it calculate thermal performance?",
        a: "No. It measures quantity. U values, condensation risk and code compliance are a building physics assessment, and the tool says so. It does not imply a rating.",
      },
      {
        q: "How do layers affect the order?",
        a: "Multi layer build ups multiply the area, not the thickness, because each layer is a separate purchase at the same coverage.",
      },
      {
        q: "Is pack rounding applied?",
        a: "Yes. Area is divided by the pack coverage you supply and rounded up, since a part pack is still a pack.",
      },
      {
        q: "What about vapour barriers and fixings?",
        a: "They are separate items. The engine measures insulation only.",
      },
    ],
    article: {
      summary:
        "Insulation by pack from the area, layers and thickness you are fitting.",
      description:
        "A thermal and acoustic insulation quantity takeoff. The area to be insulated, the number of layers and the product coverage decide the packs, with waste as a visible allowance, not a hidden loading.",
      functions: [
        "Calculates insulated area from the surfaces you enter.",
        "Multiplies by layers so a two layer build up is ordered as two coverages.",
        "Divides by the pack coverage you supply and rounds up to whole packs.",
        "Applies your waste percentage as its own line.",
      ],
      advantages: [
        "Layers are counted properly, which is where multi layer specifications usually under order.",
        "Pack rounding keeps the order usable at a merchant counter.",
        "The tool is clear that it measures quantity, not thermal performance.",
      ],
      limits: [
        "It does not calculate U values, dew points or code compliance.",
        "Vapour barriers, tapes, fixings and trims are separate.",
        "Labour, access and removal of existing insulation are outside it.",
      ],
    },
  },
  {
    slug: "solar-pv-estimator",
    route: "/solar-pv-estimator",
    name: "Solar PV Estimator",
    category: "services",
    questions: [
      {
        q: "How does the solar estimator work?",
        a: "Two ways. Give it usable roof area and it fits whole panels from the configured panel size, or give it an energy target and it works back through sun hours and system losses to the panels needed.",
      },
      {
        q: "Where do panel and component figures come from?",
        a: "From configured panel models, component prices and rules. Nothing about wattage, coverage or price is hardcoded into the tool.",
      },
      {
        q: "What if a component has no price?",
        a: "It is reported as unpriced and left out of the total, not given an invented figure. An incomplete price list shows as an incomplete cost.",
      },
      {
        q: "Does it design the array?",
        a: "It sizes panels, inverter, mounting and cabling quantities from your inputs. String design, shading and structural fixing of the roof remain engineering work.",
      },
      {
        q: "Are sun hours and losses assumed?",
        a: "They come from configuration, and they are shown in the calculation so you can see what the energy estimate rests on.",
      },
    ],
    article: {
      summary:
        "Panels, inverter and mounting from either the roof area you have or the energy you need.",
      description:
        "A solar PV material takeoff with two entry points. Roof area fits the panels that physically go on the roof, an energy target works back through sun hours and losses to the kilowatt peak required, and both routes price the system from configured component data.",
      functions: [
        "Fits whole panels into usable roof area using the configured panel dimensions.",
        "Works back from an energy target through sun hours and system losses to panels and kWp.",
        "Adds inverter, mounting and cabling quantities from the rules that govern them.",
        "Reports any component without a configured price as unpriced instead of estimating it.",
      ],
      advantages: [
        "Two sizing routes mean a roof limited job and a load limited job are both handled honestly.",
        "Unpriced components are declared, so a quotation cannot quietly assume a price.",
        "The energy calculation is shown, so sun hours and losses can be argued with, not trusted blindly.",
      ],
      limits: [
        "It does not design strings, earthing or roof fixing details.",
        "It does not assess shading, structural capacity or roof condition.",
        "Installation labour, permits and utility approvals are separate.",
      ],
    },
  },
  {
    slug: "generator",
    route: "/generator",
    name: "Backup Power and Generator",
    category: "services",
    questions: [
      {
        q: "Does the tool size my generator?",
        a: "No, and it says so. You bring a load assessment and choose the size bracket; the engine measures the materials around that set instead of pretending a kilovolt ampere figure can be derived from a floor area.",
      },
      {
        q: "What does it actually take off?",
        a: "The changeover arrangement where an automatic transfer switch is included, and the cable for the measured generator to panel run, with the route and waste allowance you set.",
      },
      {
        q: "Why is a blank cable run reported as missing?",
        a: "Because an unmeasured run cannot produce a cable quantity. A zero is reported as unmeasured or panel mounted, and a blank asks you to measure instead of producing a plausible number.",
      },
      {
        q: "Are fuel and consumption covered?",
        a: "No. Fuel sizing, consumption and running cost depend on load profile and are outside this material takeoff.",
      },
      {
        q: "Is the installation checked?",
        a: "No. Earthing, protection and changeover wiring are electrical design and inspection work.",
      },
    ],
    article: {
      summary:
        "Materials around a generator you have sized, with the cable run measured, not guessed.",
      description:
        "A backup power material estimator. You choose the size bracket from your own load assessment, state whether an automatic transfer switch is included, and measure the run to the panel; the engine returns the changeover and cable quantities that follow.",
      functions: [
        "Records the generator bracket you selected from your load assessment.",
        "Adds the transfer switch arrangement where one is included.",
        "Calculates cable length from the measured run, with a route and waste allowance.",
        "Reports an unmeasured cable run as missing instead of estimating it.",
      ],
      advantages: [
        "The engine refuses to size a generator, which is the number most likely to be wrong in a cheap estimate.",
        "Cable follows a measured run, so the longest item on the job is not a guess.",
        "Changeover scope is explicit, so an ATS is either quoted or visibly absent.",
      ],
      limits: [
        "It does not size generators or produce a load list.",
        "Earthing, protection settings and inspection certificates are excluded.",
        "Fuel, installation labour and housing are separate.",
      ],
    },
  },
  {
    slug: "heat-comfort",
    route: "/heat-comfort",
    name: "Heat and Comfort",
    category: "services",
    questions: [
      {
        q: "What does the heat and comfort tool compare?",
        a: "Two finish choices on the same area, using their solar reflectance. It reports the absorbed energy difference per day and the percentage reduction the lighter or darker choice achieves.",
      },
      {
        q: "Where do reflectance figures come from?",
        a: "From configuration, and they are shown on the page. The tool does not invent a reflectance for a product it does not know.",
      },
      {
        q: "Does it predict indoor temperature?",
        a: "No. It reports absorbed energy, not room temperature. Ventilation, mass, shading and occupancy all move the outcome and none of them are modelled.",
      },
      {
        q: "Why compare two surfaces instead of one?",
        a: "Because the question worth asking is a choice between finishes, and a single figure gives you nothing to compare it with.",
      },
      {
        q: "Does it qualify for any green certification?",
        a: "No. It is an indicative comparison to support a conversation about specification, not a compliance submission.",
      },
    ],
    article: {
      summary:
        "How two finish choices change the solar energy a surface absorbs, side by side.",
      description:
        "A comparison tool, not a single answer. Two surface finishes on the same area are compared through their reflectance, giving the absorbed energy difference per day and the relative reduction, so a specification decision has a number attached to it.",
      functions: [
        "Calculates absorbed solar fraction from the reflectance of each finish.",
        "Computes the daily absorbed energy difference across the area you enter.",
        "Reports the reduction as a percentage, with a guard against extreme reflectance values.",
        "Works in square metres or square feet.",
      ],
      advantages: [
        "Frames the question as a choice between two finishes, which is how it arises on a project.",
        "Reflectance values are visible, so the comparison can be checked against product data.",
        "States plainly that absorbed energy is not indoor temperature.",
      ],
      limits: [
        "It does not model room temperature, ventilation or thermal mass.",
        "It does not certify energy performance or green building compliance.",
        "Reflectance values must come from configured or vendor data.",
      ],
    },
  },
  {
    slug: "labour-estimator",
    route: "/labour-estimator",
    name: "Labour and Crew Productivity",
    category: "project",
    questions: [
      {
        q: "How are worker days calculated?",
        a: "From the quantities in front of you and the productivity rate for each task, converted into worker days, then into a crew duration for the crew size you plan.",
      },
      {
        q: "Where does the site efficiency loss sit?",
        a: "As its own labelled line, never folded into the base rate. You can see what the base productivity assumes and what the site allowance adds.",
      },
      {
        q: "Why are durations whole days?",
        a: "Because you cannot schedule part of a working day. Fractions are rounded up so a duration is something a programme can hold.",
      },
      {
        q: "What if a productivity rate is missing?",
        a: "The task is refused instead of given a guessed rate. A missing rate is an honest gap, and it is shown as one.",
      },
      {
        q: "Does it produce a full programme?",
        a: "It gives durations per task and per crew. Sequencing those durations into a programme is the project timeline's job.",
      },
    ],
    article: {
      summary:
        "Worker days and crew duration per task, with the efficiency loss shown separately.",
      description:
        "A labour productivity estimator. Each task's quantity is multiplied by a configured productivity rate to give worker days, then divided across the crew you plan, with a site efficiency allowance carried as a separate line.",
      functions: [
        "Converts task quantities into worker days using configured productivity rates.",
        "Divides worker days by crew size to give a duration in whole working days.",
        "Carries the site efficiency loss as a separate labelled allowance.",
        "Refuses a task whose productivity rate is not configured instead of guessing one.",
      ],
      advantages: [
        "The efficiency allowance is visible, so a slow site can be seen, not absorbed into a rate.",
        "Whole day durations mean the output can go into a programme without adjustment.",
        "Missing rates surface as gaps, which keeps the labour estimate honest.",
      ],
      limits: [
        "It does not sequence work or produce a programme.",
        "Wage rates, overtime and statutory costs are separate from productivity.",
        "Weather, access constraints and supervision ratios are not modelled.",
      ],
    },
  },
  {
    slug: "margin-calculator",
    route: "/margin-calculator",
    name: "Margin and Markup Calculator",
    category: "project",
    questions: [
      {
        q: "What is the difference between margin and markup?",
        a: "Markup is a percentage on cost; margin is a percentage of the selling price. They are different numbers for the same job, and the tool shows which basis every preset uses, so you never have to assume one.",
      },
      {
        q: "Why does the basis matter so much?",
        a: "Because a twenty percent markup is a sixteen point seven percent margin. Confusing the two is how a contractor wins work at a loss.",
      },
      {
        q: "Is tax added automatically?",
        a: "Only from a configured rule. With no rule, the tool warns and adds no tax line instead of assuming a rate, which keeps the price honest in every jurisdiction.",
      },
      {
        q: "Can I work backwards from a target price?",
        a: "Yes. Give it the price you want to achieve and it shows the margin and markup that price implies on your cost.",
      },
      {
        q: "Does it include overheads?",
        a: "Your base cost should. The engine separates cost, margin and tax so each is visible, not blended into one number.",
      },
    ],
    article: {
      summary:
        "Client price, profit and tax with the margin or markup basis stated every time.",
      description:
        "A pricing calculator that refuses to blur margin and markup. Base cost and a configured preset give the client price, with the basis named on every step and tax added only when a rule exists.",
      functions: [
        "Calculates client price from base cost and the margin or markup preset you choose.",
        "States the basis in use, so the same percentage cannot be read two ways.",
        "Works backwards from a target price to the margin it implies.",
        "Adds tax only from a configured rule, and warns when none exists.",
      ],
      advantages: [
        "The margin against markup distinction is explicit instead of a footnote in a conversation.",
        "Tax honesty means a price is never inflated by an invented rate.",
        "Each step of the breakdown is shown, so the price can be defended line by line.",
      ],
      limits: [
        "It does not decide what margin your business needs.",
        "Overheads, financing and risk allowances must already sit in the base cost.",
        "It is not accounting software and does not post transactions.",
      ],
    },
  },
  {
    slug: "cash-flow-timeline",
    route: "/cash-flow-timeline",
    name: "Cash-Flow Timeline",
    category: "project",
    questions: [
      {
        q: "How are payment stages built?",
        a: "From a milestone template: label, percentage and offset in months, applied to the project value. Dates come from the start date plus each offset, so nothing is invented.",
      },
      {
        q: "What happens if the percentages do not total one hundred?",
        a: "The template is refused. The engine will not silently normalise the stages or spread the shortfall, because a cash flow that does not add up is worse than no cash flow.",
      },
      {
        q: "Can I model a retention?",
        a: "If the template carries it as a stage. Retention, mobilisation and completion are all just stages with a share and a timing.",
      },
      {
        q: "Does it track actual payments?",
        a: "No. It projects the intended schedule from the value and the template. Recording what has actually been received is a separate ledger.",
      },
      {
        q: "Why phase payments at all?",
        a: "Because a contractor funds materials before being paid. Seeing the money arrive across months is what turns a profitable job into a survivable one.",
      },
    ],
    article: {
      summary:
        "A phased payment schedule from the contract value, with stages that must add to one hundred.",
      description:
        "A project cash-flow projection. A milestone template, with a share and a month offset for each stage, is applied to the project value to show when money is expected to arrive, and the engine rejects any template that does not total one hundred percent.",
      functions: [
        "Applies milestone percentages to the project value to give each stage amount.",
        "Places stages on a timeline from the project start date and each offset.",
        "Refuses a template whose percentages do not sum to exactly one hundred.",
        "Shows the cumulative position month by month.",
      ],
      advantages: [
        "A template that does not reconcile is refused, not quietly adjusted.",
        "Cumulative timing shows the funding gap a profitable job can still have.",
        "Stages are yours to define, so mobilisation and retention are modelled as they really are.",
      ],
      limits: [
        "It does not record received payments or reconcile against a bank account.",
        "It does not model interest, credit facilities or late payment penalties.",
        "Cost timing is not included; this is the inflow side of the picture.",
      ],
    },
  },
  {
    slug: "boq-generator",
    route: "/boq-generator",
    name: "BOQ and Quote Generator",
    category: "commercial",
    questions: [
      {
        q: "Where do the BOQ lines come from?",
        a: "From estimates you have already saved. The engine assembles them into a bill of quantities, and every line keeps the reference to the estimate and input that produced it.",
      },
      {
        q: "Are contingency and tax added automatically?",
        a: "Only from configured rules. With no rule set, the quote is produced without those lines and a warning says so. A missing rate is left visible, never filled with a guess.",
      },
      {
        q: "Can I defend a line to a client?",
        a: "Yes. Each line is replayable back to its source, so a question about a quantity can be answered from the record instead of from memory.",
      },
      {
        q: "Does it replace a quantity surveyor?",
        a: "No. It assembles and totals what the engines measured. Pricing judgement, preliminaries and commercial strategy stay with you.",
      },
      {
        q: "What if an estimate changes after the quote?",
        a: "You generate a new quote. The saved bill keeps the state it was built from, so the document stays auditable later.",
      },
      {
        q: "How do I create a BOQ with FRELUX?",
        a: "Save an estimate from a calculator or template, open the BOQ generator, choose your measurement standard, then generate the quote. Each line shows its quantity, unit, rate and source, so it can be defended, and the finished quote can be exported as a PDF.",
      },
      {
        q: "Is the BOQ tamper-proof?",
        a: "It is tamper-evident, not tamper-proof. A verified export carries a QR code and a fingerprint of the document anchored to Bitcoin, so any later change to it is detectable by anyone who scans the code. Anchoring happens only when the verification provider returns an ID.",
      },
      {
        q: "Can I export a BOQ for contractors and suppliers?",
        a: "Yes. The BOQ generator exports a PDF and a standards based BOQ, and BOQ Studio adds a free summary PDF and editable schedules with the quantities and rates intact. A share link sends contractors a sealed snapshot that you can revoke at any time.",
      },
    ],
    article: {
      summary:
        "Saved estimates assembled into a bill of quantities, with every line traceable.",
      description:
        "A bill of quantities builder that works from estimates you have already produced. Lines are assembled, totals follow the configured commercial rules, and each item keeps its source reference so the document can be replayed line by line.",
      functions: [
        "Assembles saved estimates into BOQ sections with their quantities and rates.",
        "Applies contingency and tax only where a configured rule exists.",
        "Keeps a source reference on every line for audit and dispute.",
        "Warns and omits the line when a commercial rate is not configured.",
      ],
      advantages: [
        "The quote traces back to the calculations behind it, which ends most arguments early.",
        "Missing commercial rules show as gaps, so nothing is quietly assumed.",
        "One document replaces the retyping that introduces most transfer errors.",
      ],
      limits: [
        "It does not price work you have not estimated.",
        "Preliminaries, overheads and commercial strategy are yours.",
        "It does not manage variations or post contract valuations.",
      ],
    },
  },
  {
    slug: "project-timeline",
    route: "/project-timeline",
    name: "Project Timeline",
    category: "project",
    questions: [
      {
        q: "What does the timeline build from?",
        a: "Durations and dependencies of the tasks you list. Each task keeps its own length and its predecessors, so a change to one date moves what follows it.",
      },
      {
        q: "Where do durations come from?",
        a: "From the labour engine, from your own programme, or from the task you enter. The timeline holds the sequence, it does not invent how long a job takes.",
      },
      {
        q: "Can I see the critical path?",
        a: "The schedule shows which tasks have no float left, so the chain that decides the finish date is visible, not buried in a bar chart.",
      },
      {
        q: "Does it track progress?",
        a: "It shows planned dates and the effect of changes. Recording what actually happened on site is a progress record, a separate job.",
      },
      {
        q: "What about weather and access?",
        a: "Those become lost days or longer durations you enter. The tool will not model a rainy season for you.",
      },
    ],
    article: {
      summary:
        "A task schedule with dependencies, float and a visible critical path.",
      description:
        "A project programme built from tasks, their durations and the links between them. Dates follow the dependencies, float is calculated, and the chain that decides completion is highlighted instead of hidden.",
      functions: [
        "Places tasks on a calendar from start dates, durations and dependencies.",
        "Calculates float and identifies the critical path.",
        "Moves dependent tasks when an earlier one changes.",
        "Shows the finish date implied by the schedule you entered.",
      ],
      advantages: [
        "Dependencies make the knock on effect of a delay visible on the day it happens.",
        "The critical path points at the tasks that actually decide the end date.",
        "Durations stay your numbers, so the programme reflects your site.",
      ],
      limits: [
        "It does not estimate durations from quantities; the labour engine does that.",
        "It does not record actual progress or earned value.",
        "Resource levelling and cost loading are outside it.",
      ],
    },
  },
  {
    slug: "construction-sequence",
    route: "/construction-sequence",
    name: "Construction Sequence",
    category: "project",
    questions: [
      {
        q: "What is the construction sequence for?",
        a: "It sets the order trades follow, which work must finish before the next can start, and where inspection points sit. The order matters as much as the durations.",
      },
      {
        q: "Is the sequence fixed?",
        a: "It follows the method you are building to. Change the method and the order changes, which is why it is an input, not a rulebook.",
      },
      {
        q: "How does it relate to the timeline?",
        a: "The sequence decides order, the timeline turns that order into dates. Use them together: sequence first, durations second.",
      },
      {
        q: "Does it include inspections?",
        a: "It shows where inspection and hold points fall in the order, so a foundation is not covered before it has been seen.",
      },
      {
        q: "Who uses it?",
        a: "The person coordinating trades on site, and the client who wants to know what happens next and what depends on what.",
      },
    ],
    article: {
      summary:
        "The order trades follow, with the hold points that stop work being covered too early.",
      description:
        "A sequencing view of a building job. Trades and activities are placed in the order they must happen, with the dependencies that make the order real and the inspection points that decide when the next trade can start.",
      functions: [
        "Orders activities from substructure through finishes and handover.",
        "Shows which work must complete before the next trade starts.",
        "Marks inspection and hold points in the sequence.",
        "Links each stage to the tool that measures it.",
      ],
      advantages: [
        "Trade order is explicit, which prevents the rework that comes from finishing too early.",
        "Hold points are visible, so inspections are planned instead of discovered.",
        "Each stage points at the estimator that prices it, so sequence and quantities stay together.",
      ],
      limits: [
        "It does not assign durations or dates; the timeline does that.",
        "It does not replace a method statement or a safety plan.",
        "It does not manage subcontractor procurement lead times.",
      ],
    },
  },
  {
    slug: "maintenance-planner",
    route: "/maintenance-planner",
    name: "Maintenance Planner",
    category: "project",
    questions: [
      {
        q: "Where do service lives come from?",
        a: "From configured maintenance profiles, each with a source reference. A category without an active profile produces a data requirement warning and a refused schedule, not an assumed interval.",
      },
      {
        q: "What does the planner produce?",
        a: "A schedule of inspections and renewals across the life of the building, with costs where the profile carries a cost factor.",
      },
      {
        q: "Can I change an interval?",
        a: "Through configuration, which keeps the source visible. Editing a number on the page would leave no record of where it came from.",
      },
      {
        q: "Is this a condition survey?",
        a: "No. It plans future work from profiles. What state a building is actually in is a site inspection.",
      },
      {
        q: "Why plan maintenance at all?",
        a: "Because a roof renewal or a repaint is a cost the owner will meet. Spreading it across the years it accrues is the difference between a funded and an unfunded renewal.",
      },
    ],
    article: {
      summary:
        "Inspections and renewals across a building's life, from sourced service life data.",
      description:
        "A maintenance schedule for the years after handover. Each element carries an interval and a service life from a configured profile, which turns into planned inspections and renewals with their cost implications.",
      functions: [
        "Builds a multi year schedule from element category and profile interval.",
        "Calculates inspection and renewal dates from the in service date.",
        "Attaches cost factors where the profile holds one.",
        "Refuses a category with no active profile and states what is missing.",
      ],
      advantages: [
        "Every interval traces to a stored profile with its own source, so a number can be defended.",
        "Renewals appear as planned events instead of surprises.",
        "Missing profiles are declared, which keeps the schedule honest about what it does not cover.",
      ],
      limits: [
        "It does not assess current condition or predict failure.",
        "It does not schedule reactive repairs.",
        "Costs reflect configured factors, not live contractor prices.",
      ],
    },
  },
  {
    slug: "carbon-footprint",
    route: "/carbon-footprint",
    name: "Embodied Carbon Estimator",
    category: "commercial",
    questions: [
      {
        q: "How is embodied carbon calculated?",
        a: "Quantity multiplied by a configured carbon factor, summed across the estimate lines. Factors carry a source reference so each figure can be checked.",
      },
      {
        q: "What happens to a line with no factor?",
        a: "It is excluded and a warning says so. The engine will not invent an emission factor, and an incomplete total is reported as incomplete.",
      },
      {
        q: "Which stages are covered?",
        a: "What the configured factors cover. If your data is cradle to gate, the result is cradle to gate, and the boundary is stated with the number.",
      },
      {
        q: "Can I compare two specifications?",
        a: "Yes. Change the materials in the estimate and the carbon total moves, which makes the comparison between two build ups straightforward.",
      },
      {
        q: "Is this a certification?",
        a: "No. It is an indicative calculation from configured factors. Formal assessment needs a recognised methodology and verified data.",
      },
    ],
    article: {
      summary:
        "Kilograms of carbon dioxide equivalent per estimate line, from sourced factors.",
      description:
        "An embodied carbon calculation laid over the estimate. Each line's quantity is multiplied by a configured factor, the results are summed, and any line without a factor is named, never estimated.",
      functions: [
        "Multiplies quantity by carbon factor for every configured line.",
        "Sums the result into a total with the system boundary stated.",
        "Lists the lines excluded for want of a factor.",
        "Recalculates when the underlying specification changes.",
      ],
      advantages: [
        "Factors carry source references, so a total can survive scrutiny.",
        "Excluded lines are declared instead of being absorbed as zero.",
        "Comparing two specifications takes one change and a reload.",
      ],
      limits: [
        "It is not a certified carbon assessment.",
        "It covers what the factors cover and nothing beyond that boundary.",
        "Operational energy and end of life emissions need separate data.",
      ],
    },
  },
  {
    slug: "circular-reuse",
    route: "/circular-reuse",
    name: "Demolition Recovery",
    category: "commercial",
    questions: [
      {
        q: "What does the recovery tool calculate?",
        a: "Recovered, reused, recycled and landfilled quantities for a strip out, plus the landfill diversion rate and what the reclaimed material is worth.",
      },
      {
        q: "Where do recovery rates come from?",
        a: "From configured material reuse factors. A material without a factor is refused with a warning, because an assumed recovery rate is a made up quantity.",
      },
      {
        q: "Why does the split matter?",
        a: "Reuse, recycling and landfill are three different destinations with three different costs and three different values. One blended rate hides all of them.",
      },
      {
        q: "Can I show a client the diversion rate?",
        a: "Yes, and it comes out of the quantities, so it is a calculation and not a claim. It is the kind of figure a sustainability submission asks for.",
      },
      {
        q: "Does it handle hazardous material?",
        a: "No. Contamination, asbestos and special waste need survey and separate handling before any recovery calculation is meaningful.",
      },
    ],
    article: {
      summary:
        "Reused, recycled and landfilled quantities with the diversion rate they produce.",
      description:
        "A demolition recovery calculation. Materials from a strip out are split by configured reuse factors into recovered, reused, recycled and landfilled quantities, giving a diversion rate and a value for what can be sold on.",
      functions: [
        "Applies recovery and reuse factors to each material quantity.",
        "Splits the result into reuse, recycle and landfill destinations.",
        "Calculates the landfill diversion rate from those quantities.",
        "Values reclaimed material from configured figures.",
      ],
      advantages: [
        "Three destinations instead of one blended rate, because the costs follow the destination.",
        "The diversion rate is derived, so it can be defended in a submission.",
        "Unconfigured materials are refused, so no plausible recovery share is invented.",
      ],
      limits: [
        "It does not survey for contamination or hazardous materials.",
        "It does not arrange haulage, processors or buyers.",
        "Values are configured figures, not live scrap prices.",
      ],
    },
  },
  {
    slug: "warranty-certificate",
    route: "/warranty-certificate",
    name: "Warranty Certificate",
    category: "commercial",
    questions: [
      {
        q: "What does a warranty certificate contain?",
        a: "A frozen snapshot of the estimate: inputs, calculated quantities and per line price snapshots, with a configuration hash computed over the set.",
      },
      {
        q: "Why freeze the configuration?",
        a: "So a claim made a year later can be replayed against what was actually quoted, not against today's prices or today's settings.",
      },
      {
        q: "What does the hash prove?",
        a: "That the record has not changed since it was issued. The same estimate always produces the same hash, so tampering shows.",
      },
      {
        q: "Is this a legal warranty?",
        a: "No. It is an evidence record of what was estimated and priced. Warranty terms themselves are contractual.",
      },
      {
        q: "When should one be issued?",
        a: "At handover, or whenever a priced scope is agreed. The useful moment is before anyone needs it.",
      },
    ],
    article: {
      summary:
        "A frozen, hashed snapshot of an estimate that a claim can be replayed against.",
      description:
        "An evidence record, not a contract. It captures the estimate exactly as issued, including inputs, quantities and line prices, then hashes that configuration so a later dispute has a fixed reference point.",
      functions: [
        "Freezes inputs, calculated quantities and price snapshots into a certificate.",
        "Computes a deterministic hash over the frozen configuration.",
        "Replays the estimate from the snapshot when a dispute arises.",
        "Shows the configuration the issued price depended on.",
      ],
      advantages: [
        "A claim is answered from the record that produced the price, not from memory.",
        "The hash makes any later change to the record detectable.",
        "Price snapshots protect both sides from drift between quote and delivery.",
      ],
      limits: [
        "It is not a legal warranty or contract document.",
        "It records what was estimated, not what was installed.",
        "It does not arbitrate a dispute or assign liability.",
      ],
    },
  },
  {
    slug: "contractor-credit",
    route: "/contractor-credit",
    name: "Contractor Credit Check",
    category: "commercial",
    questions: [
      {
        q: "How is the credit score calculated?",
        a: "From verified job statistics: completion, punctuality, error rates and history, combined into a score out of one hundred.",
      },
      {
        q: "What if a contractor has no history?",
        a: "The score is refused with insufficient verified history. Zero would read as bad, and no record is not a bad record.",
      },
      {
        q: "Where do the statistics come from?",
        a: "From admin verified records. The engine will not score from self reported numbers, and invalid statistics are rejected, not smoothed over.",
      },
      {
        q: "Who uses the score?",
        a: "Clients weighing a contractor, and lenders or suppliers considering terms. Both need the same underlying record.",
      },
      {
        q: "Does a low score mean avoid?",
        a: "No. It describes a record. A new firm with little history scores nothing because it can score nothing, and that is a different statement from a poor record.",
      },
    ],
    article: {
      summary:
        "A score out of one hundred from verified job history, refused when there is no history to score.",
      description:
        "A trust score built from verified job statistics. Completion rates, punctuality and error records combine into a number a client or a lender can read, and a contractor with no verified work is refused instead of being scored zero.",
      functions: [
        "Combines verified completion, punctuality and error statistics into a score.",
        "Rejects invalid statistics instead of correcting them silently.",
        "Refuses a score when there is no verified job history.",
        "Shows the components behind the score.",
      ],
      advantages: [
        "An absent record is distinguished from a bad one, which is the difference between a new firm and a poor one.",
        "Components are shown, so a score can be discussed instead of simply quoted.",
        "Only verified records count, which keeps the number meaningful.",
      ],
      limits: [
        "It does not assess financial standing or creditworthiness.",
        "It does not verify workmanship quality beyond recorded errors.",
        "It is not a guarantee of performance on a future job.",
      ],
    },
  },
  {
    slug: "measurement-converter",
    route: "/unit-converter",
    name: "Measurement Converter",
    category: "commercial",
    questions: [
      {
        q: "Which units does the converter handle?",
        a: "Length, area, volume and mass units in metric and imperial systems. Pressure and temperature conversions are not part of this converter.",
      },
      {
        q: "Why does area conversion go wrong so often?",
        a: "Because the squared factor is squared again. One metre is 3.281 feet, one square metre is 10.764 square feet, and the converter applies the squared factor, not a scaled single length.",
      },
      {
        q: "Can I convert a material quantity?",
        a: "Yes for the units themselves. Converting tonnes to bags needs the bag weight, and converting litres to gallons depends on which gallon the supplier means, so those stay your input.",
      },
      {
        q: "Does it round the answer?",
        a: "The converter returns a numeric result from the configured unit factors and labels any geometry, depth or density assumption. It does not expose a factor readout for every conversion, so verify critical figures against the project specification.",
      },
      {
        q: "Where is it most useful?",
        a: "At the join between a design in metres and a supplier quoting in feet and inches, which is where most quantity errors start.",
      },
    ],
    article: {
      summary:
        "Metric and imperial conversion for construction measurements, with cross-dimension assumptions stated.",
      description:
        "A measurement converter for construction drawings, delivery notes and quotations. Length, area, volume and mass use registered metric and imperial unit factors; geometry, depth and density assumptions are identified when dimensions differ.",
      functions: [
        "Converts registered length, area, volume and mass units between metric and imperial systems.",
        "Offers explicit geometry assumptions for eligible length, area and volume pairs.",
        "Requires a supplied depth or density for conversions that need one.",
        "Includes construction-focused material, plot and paint bucket tools with editable assumptions.",
      ],
      advantages: [
        "The factor is visible, so an error can be found in the arithmetic instead of guessed at.",
        "Area and volume conversions are handled correctly, which is where most hand conversions fail.",
        "One tool covers the units a site actually meets in a week.",
      ],
      limits: [
        "It does not convert a material quantity without the unit weight or density.",
        "It does not decide which gallon or ton a supplier means.",
        "It does not validate the dimension you type in.",
      ],
    },
  },
  {
    slug: "paint-comparison",
    route: "/paint-comparison",
    name: "Paint Comparison",
    category: "finishes",
    questions: [
      {
        q: "What does the paint comparison show?",
        a: "Products side by side on coverage, price and suitability for the surface you have, so the cost per square metre is visible next to the tin price.",
      },
      {
        q: "Why compare cost per square metre?",
        a: "Because a cheaper tin with lower coverage can cost more on the wall. Comparing tin prices compares packaging, not paint.",
      },
      {
        q: "Where do the product figures come from?",
        a: "From the product records behind the estimator. A product without coverage data is listed without it, never filled with an average.",
      },
      {
        q: "Does it tell me which paint to buy?",
        a: "It ranks the options on the numbers you give it. Suitability for a damp wall or a metal surface is a judgement the comparison informs, not one it makes.",
      },
      {
        q: "Do prices include tax?",
        a: "No. Tax is not determined here, and each product's price is shown as the supplier states it.",
      },
    ],
    article: {
      summary:
        "Two or more paints compared on coverage and cost per square metre, not tin price.",
      description:
        "A comparison surface for paint products. Coverage, tin size and price are placed side by side and reduced to a cost per square metre, which is the figure that decides a purchase once a wall area is known.",
      functions: [
        "Compares coverage and tin size across selected products.",
        "Reduces each option to a cost per square metre.",
        "Shows how much a given wall area requires of each product.",
        "Leaves products without coverage data visible but unpriced per area.",
      ],
      advantages: [
        "Cost per square metre makes a cheap tin with thin coverage look as expensive as it is.",
        "The comparison uses the same product data as the estimator, so the two cannot disagree.",
        "Missing coverage data is shown as a gap instead of an average.",
      ],
      limits: [
        "It does not judge suitability for a particular substrate.",
        "It does not include tax, labour or preparation.",
        "It compares only the products loaded in the system.",
      ],
    },
  },
  {
    slug: "finish-estimator",
    route: "/finish-estimator",
    name: "Finish Comparison",
    category: "finishes",
    questions: [
      {
        q: "What is being compared here?",
        a: "Wall finishing options for the same area: paint, screeding, tiling or POP, with the material quantity and cost each one implies.",
      },
      {
        q: "Why compare finishes at all?",
        a: "Because a client asks what a different finish would cost, and answering from four separate tools takes long enough that the question goes unanswered.",
      },
      {
        q: "Are preparation and labour included?",
        a: "No. Each option gives its materials from the same area, so the comparison is like for like on materials. Labour follows the method you choose.",
      },
      {
        q: "Does it pick a finish for me?",
        a: "No. It puts the numbers side by side. Durability, maintenance and appearance decide the choice, and none of those are quantities.",
      },
      {
        q: "Can I compare a partial area?",
        a: "Yes. Change the area and every option recalculates, which is how a single room and a whole building get answered in the same conversation.",
      },
    ],
    article: {
      summary:
        "Paint, screed, tile and POP priced from one wall area so a client can choose.",
      description:
        "A finishing options comparison. One wall area is run through each finishing method, giving the quantity of material and the cost each implies, so a specification decision can be made on numbers instead of impressions.",
      functions: [
        "Runs the same area through paint, screeding, tiling and POP.",
        "Reports material quantity and cost per option.",
        "Recalculates every option when the area changes.",
        "Keeps the options on the same basis so the comparison holds.",
      ],
      advantages: [
        "One area, several answers, which is the shape of the question a client actually asks.",
        "Options stay on the same basis, so the cheapest is genuinely cheapest on materials.",
        "Each option links to its own tool when the detail is needed.",
      ],
      limits: [
        "It compares materials only, not labour or preparation.",
        "It does not assess durability, maintenance or appearance.",
        "It does not price a mix of finishes on one elevation.",
      ],
    },
  },
  {
    slug: "increte-flooring-calculator",
    route: "/increte-flooring-calculator",
    name: "Decorative Concrete Flooring",
    category: "finishes",
    questions: [
      {
        q: "What does the decorative concrete tool measure?",
        a: "The topping and sealer for a given floor area, with a separate allowance for borders and stencilled edges where the pattern changes the rate.",
      },
      {
        q: "Why measure topping separately from concrete?",
        a: "Because a decorative topping is thin and spread over an area, so it is bought by coverage, not by the cubic metre of the slab underneath.",
      },
      {
        q: "How is a border handled?",
        a: "As its own band with its own width, because a pattern edge consumes material at a different rate from the field.",
      },
      {
        q: "Is the substrate included?",
        a: "No. The slab, its reinforcement and its finish are separate concrete work. This tool covers what goes on top.",
      },
      {
        q: "Does it allow for waste?",
        a: "Yes, as a percentage you set, and it is a visible line, not a loading buried in a rate.",
      },
    ],
    article: {
      summary:
        "Topping and sealer quantities for a decorative concrete floor, with borders as their own band.",
      description:
        "A quantity takeoff for decorative concrete flooring. Floor area and topping coverage give the material, borders and stencilled bands are measured as separate runs, and sealer follows the area it protects.",
      functions: [
        "Calculates topping quantity from floor area and coverage rate.",
        "Measures borders and pattern bands as their own runs.",
        "Adds sealer from the area it covers.",
        "Applies your waste percentage as a stated line.",
      ],
      advantages: [
        "Border bands are priced as bands, which is where a decorative floor usually goes over budget.",
        "Topping is bought by coverage, matching how it is sold.",
        "The substrate stays out of the number, so the concrete slab is not counted twice.",
      ],
      limits: [
        "It does not design or price the structural slab.",
        "It does not cover surface preparation or repair of the base.",
        "Colour, pattern and finish quality are specification choices, not quantities.",
      ],
    },
  },
  {
    slug: "wall-finish-estimator",
    route: "/wall-finish-estimator",
    name: "Wall Finish Estimator",
    category: "finishes",
    questions: [
      {
        q: "What does the wall finish estimator cover?",
        a: "Screeding, skimming and texturing on the wall areas you identify, with the material each method consumes and the thickness it assumes.",
      },
      {
        q: "Why is thickness an input?",
        a: "Because a twelve millimetre skim and a twenty millimetre render differ by two thirds of the material. Treating thickness as a fixed trade assumption is how depth gets lost from a quotation.",
      },
      {
        q: "Are ceilings included?",
        a: "Only when you add them as their own surface, since ceilings are coated differently and usually with a different product.",
      },
      {
        q: "Does it account for openings?",
        a: "Yes. Deduct the doors, windows and vents you list and the areas come out of the wall total instead of being estimated around.",
      },
      {
        q: "What about corner beads and reveals?",
        a: "They are linear items. The estimator covers surface area, so beads and trims are a separate count.",
      },
    ],
    article: {
      summary:
        "Screed, skim and texture quantities from the wall areas you identify, at the thickness you set.",
      description:
        "A wall finishing takeoff. Walls, ceilings and openings are measured as separate surfaces, thickness is your input per method, and the material follows from area, depth and the coverage the product provides.",
      functions: [
        "Calculates finish material from wall area, method and thickness.",
        "Treats ceilings as their own surface with their own rate.",
        "Deducts the openings you list from the total area.",
        "Prices beads and trims as separate linear items.",
      ],
      advantages: [
        "Thickness is an input, so a deeper render shows up as more material.",
        "Openings come out of the measurement instead of being guessed around.",
        "Ceilings are separated, which keeps products and rates from being blended.",
      ],
      limits: [
        "It does not assess the condition or suction of the substrate.",
        "It does not include scaffolding, access or protection.",
        "It does not decide the specification, only the quantity it implies.",
      ],
    },
  },
  {
    slug: "blueprint-takeoff",
    route: "/blueprint-takeoff",
    name: "Blueprint and Plan Takeoff",
    category: "commercial",
    questions: [
      {
        q: "How does the plan takeoff work?",
        a: "You take dimensions off a drawing and enter them, and the tool converts them into quantities through the same engines as the calculators. The measuring stays with you, the arithmetic does not.",
      },
      {
        q: "Can it read a PDF for me?",
        a: "Where extraction is available it proposes figures, and every proposed figure is shown for you to accept or correct. Nothing enters a quantity without your confirmation.",
      },
      {
        q: "Why not measure the drawing automatically?",
        a: "Because a scale bar, a scan and a revision cloud all look like geometry. An unverified dimension in a takeoff is worse than a missing one.",
      },
      {
        q: "Which quantities does it produce?",
        a: "Whatever the downstream engine measures: concrete, blockwork, finishes, roofing. Each line keeps the dimension it came from.",
      },
      {
        q: "Is the drawing stored?",
        a: "Only as part of the estimate you build from it. The takeoff is a record of what you measured, and that record is what answers a client question.",
      },
    ],
    article: {
      summary:
        "Dimensions taken off a plan, converted into quantities with every figure traceable.",
      description:
        "A plan based takeoff. Dimensions read from a drawing are entered once and converted by the same deterministic engines that power the calculators, with each line keeping the measurement that produced it. Extracted figures are proposals you confirm, not silent inputs.",
      functions: [
        "Converts entered plan dimensions into quantities per trade.",
        "Shows every extracted figure for confirmation before it is used.",
        "Keeps the source dimension on each takeoff line.",
        "Feeds the estimate and the bill of quantities downstream.",
      ],
      advantages: [
        "The measurement is yours and the arithmetic is the engine's, which is the split that keeps a takeoff defensible.",
        "Every line can be traced back to a dimension on a drawing.",
        "Extraction accelerates entry without ever adding an unconfirmed number.",
      ],
      limits: [
        "It does not measure a drawing automatically without your confirmation.",
        "It does not check the drawing for completeness or revision.",
        "It does not design anything from the plan.",
      ],
    },
  },
  {
    slug: "global-site-safety-estimator",
    route: "/global-site-safety-estimator",
    name: "Global Site Safety & PPE Estimator",
    category: "sitework",
    questions: [
      {
        q: "Does this estimator certify that my site complies with OSHA, HSE or ISO requirements?",
        a: "No. It produces planning quantities from the assumptions you enter and names relevant framework references. It is not a risk assessment, legal interpretation, safety plan or compliance certificate.",
      },
      {
        q: "Why doesn't the tool automatically use a 6 ft or 2 m fall threshold?",
        a: "Fall-protection duties depend on the governing jurisdiction, task, exposure and available controls. The familiar figures are not universal triggers, so the estimator asks you to identify fall hazards and enter the workers requiring controls, and it does not declare compliance from building height.",
      },
      {
        q: "How are perimeter signs calculated?",
        a: "The perimeter length is divided by your chosen sign-spacing assumption and rounded up. That is a planning count only; visibility, access points, hazards and local sign rules determine the actual placement.",
      },
      {
        q: "Are first-aid kit ratios regulatory requirements?",
        a: "No universal worker-per-kit ratio is asserted. The displayed quantity uses the planning allowance you enter; first-aid coverage, kit contents, trained responders and access to medical care must be assessed for the actual site and local rules.",
      },
      {
        q: "What does ISO 7010 contribute?",
        a: "ISO 7010 specifies registered safety-sign symbols. The selected reference helps identify the sign framework, but local adoption and applicable workplace law still need confirmation. The tool does not reproduce or approve sign artwork.",
      },
    ],
    article: {
      summary:
        "A transparent, adjustable inventory for construction-site PPE and safety logistics, with regulatory references kept separate from site-specific judgement.",
      description:
        "The Global Site Safety & PPE Estimator converts user-entered crew, perimeter and hazard information into a planning list. OSHA construction, UK HSE/CDM and ISO 7010 references provide context without pretending that one formula can determine whether a real site is safe or legally compliant.",
      functions: [
        "Counts perimeter signs from the perimeter and sign-spacing assumption entered by the user.",
        "Plans basic PPE quantities from the active crew and the reserve allocation selected by the user.",
        "Adds fall-control worker counts, excavation barrier/sign quantities and hot-work extinguisher quantities only when the corresponding site condition is selected.",
        "Shows framework references and exports the resulting planning quantities to CSV.",
      ],
      advantages: [
        "Every ratio and count is visible and adjustable, and none is presented as an unsupported statutory rule.",
        "The selected jurisdiction reference is separated from the site hazard assessment, so a label does not masquerade as certification.",
        "The inventory can be downloaded and reviewed alongside the site-specific safety plan.",
      ],
      limits: [
        "It does not assess hazards, select protective systems, design fall arrest, determine sign placement, or verify training and emergency arrangements.",
        "It does not interpret local legislation, state-plan rules, CDM duties or ISO adoption for a specific project.",
        "A competent local safety professional must confirm controls and quantities before procurement or work begins.",
      ],
    },
  },
  {
    slug: "material-price-index",
    route: "/material-price-index",
    name: "Live Material Price Index",
    category: "commercial",
    questions: [
      {
        q: "What does the price index show?",
        a: "How material prices have moved over time by market, as a series, not a single figure, so a quote can be read against the trend it sits in.",
      },
      {
        q: "Where do the prices come from?",
        a: "From verified price records with their dates and sources. A series without a source is not published.",
      },
      {
        q: "Can I use it to price a job?",
        a: "It shows the direction and size of movement. A quotation still needs a current supplier figure for the quantity you need.",
      },
      {
        q: "Why does the index matter to a contractor?",
        a: "Because a fixed price held for three months is exposed to the trend. Seeing the movement makes a validity period a decision, not a habit.",
      },
      {
        q: "Does it cover every material?",
        a: "It covers what has been recorded. Coverage is stated with the series, and gaps are visible instead of interpolated.",
      },
    ],
    article: {
      summary:
        "How material prices have moved by market, from sourced and dated records.",
      description:
        "A price movement index. Each material carries a series built from verified, dated price records, so a contractor can see whether the figure in a quotation sits above or below the recent trend and how quickly it is moving.",
      functions: [
        "Plots price movement per material over time and by market.",
        "Shows the date and source behind each recorded price.",
        "Reports coverage so gaps are visible.",
        "Compares a quoted figure against the current series.",
      ],
      advantages: [
        "A trend makes a price validity period a decision with evidence behind it.",
        "Sources and dates travel with each point, so a figure can be checked.",
        "Missing coverage is shown, not filled by interpolation.",
      ],
      limits: [
        "It is not a live supplier quotation.",
        "It does not forecast future prices.",
        "It does not adjust a quotation automatically.",
      ],
    },
  },
  {
    slug: "code-reference",
    route: "/code-reference",
    name: "International Code Reference",
    category: "commercial",
    questions: [
      {
        q: "What does the code reference contain?",
        a: "Reference notes on the standards that govern materials and methods in each market, with the jurisdiction they apply to named on every entry.",
      },
      {
        q: "Is this the standard itself?",
        a: "No. It is a pointer to the clause that matters, with a summary. The published standard is the authority and the tool says so.",
      },
      {
        q: "Why does jurisdiction matter so much?",
        a: "Because a mix ratio, a cover to reinforcement or a fall on a roof changes at a border. A note without its jurisdiction is a note you cannot rely on.",
      },
      {
        q: "Does the calculator check compliance?",
        a: "No. The estimators measure quantities. Compliance is a design and inspection activity, and this reference supports reading a drawing, not certifying it.",
      },
      {
        q: "How current is it?",
        a: "Each entry carries the edition it refers to, so a superseded standard is visible as superseded instead of quietly wrong.",
      },
    ],
    article: {
      summary:
        "Reference notes on the standards behind each method, with jurisdiction and edition stated.",
      description:
        "A standards reference indexed by trade and market. Each entry names the jurisdiction, the edition and the clause it summarises, so a specification can be checked against the right document instead of a remembered rule of thumb.",
      functions: [
        "Indexes reference notes by trade and jurisdiction.",
        "Names the edition and clause each note summarises.",
        "Links a note to the calculator that applies it.",
        "Flags a superseded edition where one is recorded.",
      ],
      advantages: [
        "Jurisdiction sits on every entry, so a rule is never applied in the wrong country.",
        "Editions are dated, which keeps a superseded standard visible.",
        "Notes are tied to the tools that use them, so reading and calculating stay together.",
      ],
      limits: [
        "It summarises standards, it does not replace them.",
        "It does not certify compliance with any code.",
        "It does not interpret a standard for a specific design.",
      ],
    },
  },
  {
    slug: "material-advisor",
    route: "/material-advisor",
    name: "Climate Material Advisor",
    category: "commercial",
    questions: [
      {
        q: "What does the material advisor do?",
        a: "It narrows material choices for a climate and exposure, so a specification starts from what suits the conditions instead of from what was last used.",
      },
      {
        q: "What does it base the advice on?",
        a: "On the climate zone and exposure you select, matched against recorded performance notes, with the reasoning shown instead of a verdict.",
      },
      {
        q: "Does it price anything?",
        a: "No. It guides selection. Once a material is chosen, the calculators price it with their own inputs.",
      },
      {
        q: "Is this engineering advice?",
        a: "No. It is a starting point for specification. Structural and waterproofing design decisions remain with the designer.",
      },
      {
        q: "What about availability locally?",
        a: "Availability changes and is market specific, so the advisor flags suitability and leaves sourcing to you and your supplier.",
      },
    ],
    article: {
      summary:
        "Material choices narrowed by climate and exposure, with the reasoning shown.",
      description:
        "A specification aid. Climate zone and exposure conditions are matched against recorded material performance, giving a shortlist that suits the conditions with the reasoning visible, so a specification starts from suitability instead of habit.",
      functions: [
        "Matches climate zone and exposure to suitable material classes.",
        "Shows the reasoning behind each suggestion.",
        "Links a chosen material to the calculator that measures it.",
        "Keeps unsuitable options visible with the reason they were excluded.",
      ],
      advantages: [
        "Reasoning is shown, so a suggestion can be argued with instead of obeyed.",
        "A shortlist replaces a blank page at the start of a specification.",
        "Excluded options stay visible, which is useful when local stock forces a second choice.",
      ],
      limits: [
        "It is not engineering advice and does not design anything.",
        "It does not check local availability or lead times.",
        "It does not price the materials it suggests.",
      ],
    },
  },
  {
    slug: "regional-cost-index",
    route: "/regional-cost-index",
    name: "Regional Cost Index",
    category: "commercial",
    questions: [
      {
        q: "What does the regional index do?",
        a: "It expresses how costs differ between locations, so an estimate built for one market can be read against another without pretending the prices are the same.",
      },
      {
        q: "Where do the indexes come from?",
        a: "From configured regional factors with their basis recorded. A region without a factor stays unpriced instead of taking the default.",
      },
      {
        q: "Does it convert currency too?",
        a: "Currency and cost level are separate questions. The index handles the cost level; exchange rates are a displayed figure, not a hidden multiplier.",
      },
      {
        q: "Why not just use one national price?",
        a: "Because transport, labour availability and local materials move a price by a wide margin. A single national figure is accurate nowhere in particular.",
      },
      {
        q: "Can I apply it to a saved estimate?",
        a: "The factor applies to the estimate it is used with, and the factor is shown so the adjusted figure can be explained.",
      },
    ],
    article: {
      summary: "How costs differ by location, from recorded regional factors.",
      description:
        "A regional cost comparison. Each location carries a factor with its basis recorded, which lets an estimate built in one market be read in another with the adjustment visible instead of buried in new rates.",
      functions: [
        "Applies recorded regional factors to an estimate.",
        "Shows the factor and its basis beside the adjusted figure.",
        "Keeps currency conversion distinct from cost level adjustment.",
        "Leaves a region without a configured factor unpriced.",
      ],
      advantages: [
        "The adjustment is stated, so a client can see why a price moved between towns.",
        "Currency and local cost level stay separate, which prevents double counting.",
        "A missing region shows as missing instead of inheriting a national default.",
      ],
      limits: [
        "It does not produce local supplier prices.",
        "It does not handle exchange rate movement or hedging.",
        "It does not account for site specific access and transport.",
      ],
    },
  },
  {
    slug: "defect-diagnosis",
    route: "/defect-diagnosis",
    name: "Defect Diagnosis",
    category: "commercial",
    questions: [
      {
        q: "What does the defect diagnosis do?",
        a: "It takes the symptoms you describe, such as damp patches, cracking or paint blistering, and lists the causes that commonly produce them, with the checks that separate one from another.",
      },
      {
        q: "Does it tell me what is wrong?",
        a: "It narrows the field and names the test that settles it. Diagnosis from a description alone is a guess, and the tool is explicit about that.",
      },
      {
        q: "Why give several causes?",
        a: "Because a damp patch can be a leak, a bridged damp course, condensation or a failed seal. Naming one cause from a sentence is how a remedial job gets done twice.",
      },
      {
        q: "Does it price the repair?",
        a: "No. It identifies what to check. Once the cause is established, the relevant estimator prices the work.",
      },
      {
        q: "Where does the knowledge come from?",
        a: "From recorded cause and symptom pairs with their sources, so an entry can be traced to the guidance behind it.",
      },
    ],
    article: {
      summary:
        "Symptoms mapped to likely causes, with the check that tells them apart.",
      description:
        "A diagnostic aid for building defects. Symptoms are matched against recorded cause and symptom pairs, giving a shortlist of likely causes each paired with the inspection that confirms or eliminates it, so a repair follows a finding, not an assumption.",
      functions: [
        "Matches described symptoms to recorded causes.",
        "Pairs each cause with the check that distinguishes it.",
        "Links a confirmed cause to the estimator that prices the repair.",
        "Shows the source behind each recorded entry.",
      ],
      advantages: [
        "A shortlist with tests beats a single confident guess, which is how the same defect gets repaired twice.",
        "Checks are named, so the next site visit has a purpose.",
        "Entries trace to a source, so the reasoning can be reviewed.",
      ],
      limits: [
        "It cannot diagnose from a description alone.",
        "It does not replace a site inspection or a specialist survey.",
        "It does not price remedial work.",
      ],
    },
  },
  {
    slug: "bim-ifc-import",
    route: "/bim-ifc-import",
    name: "BIM and IFC Import",
    category: "commercial",
    questions: [
      {
        q: "What does the IFC import do?",
        a: "It reads element quantities from an IFC model and maps them to the trade engines, so a model becomes an estimate without retyping dimensions.",
      },
      {
        q: "What happens to elements it cannot map?",
        a: "They are listed as unmapped with their type and quantity, so a gap in the model is visible instead of silently missing from the total.",
      },
      {
        q: "Are the model quantities trusted directly?",
        a: "They are shown before use. A model carries its own modelling conventions and errors, so quantities are presented for confirmation and the source element stays attached.",
      },
      {
        q: "Which quantities come through?",
        a: "Whatever the model states for area, volume and length per element, mapped to the engine that measures that trade. Derived design quantities are not invented.",
      },
      {
        q: "Does it validate the model?",
        a: "No. It reads what the model says. Model quality and coordination are a design review activity.",
      },
    ],
    article: {
      summary:
        "Model element quantities mapped to trade engines, with unmapped elements listed.",
      description:
        "An IFC import path into estimating. Element area, volume and length are read from the model, mapped to the engine that measures each trade, and presented with the source element attached, while anything unmapped is listed, not dropped.",
      functions: [
        "Reads element quantities from an uploaded IFC model.",
        "Maps element types to the trade engines that measure them.",
        "Lists unmapped elements with their type and quantity.",
        "Keeps the source element reference on each resulting line.",
      ],
      advantages: [
        "Dimensions transfer from model to estimate without retyping.",
        "Unmapped elements are declared, so a missing trade is noticed before the quote is sent.",
        "Source references make a model based estimate as auditable as a manual takeoff.",
      ],
      limits: [
        "It does not validate or coordinate the model.",
        "It does not invent quantities the model does not carry.",
        "It does not design anything from the geometry it reads.",
      ],
    },
  },
  {
    slug: "field-sync",
    route: "/field-sync",
    name: "Field Sync",
    category: "commercial",
    questions: [
      {
        q: "What does field sync do?",
        a: "It brings measurements and notes recorded on site back into the estimate, so a dimension taken at the wall does not have to be remembered and retyped later.",
      },
      {
        q: "What happens if a sync clashes with a stored figure?",
        a: "The clash is shown and you choose which value stands. Nothing is overwritten quietly, because the site figure and the drawing figure are both evidence.",
      },
      {
        q: "Does it work offline?",
        a: "Records can be captured and sent when a connection returns. The state of each record is shown so an unsent measurement is not mistaken for a saved one.",
      },
      {
        q: "Is it a project management tool?",
        a: "No. It moves measurements and notes between site and estimate. Task tracking and document control are separate.",
      },
      {
        q: "Who can see a synced record?",
        a: "Whoever has access to the estimate it belongs to, under the same permissions as the rest of the project.",
      },
    ],
    article: {
      summary:
        "Site measurements and notes returned to the estimate, with conflicts shown instead of overwritten.",
      description:
        "A link between the site and the estimate. Measurements and notes captured on site are returned to the project record, each with its state visible, and a value that disagrees with a stored figure is presented as a choice instead of being resolved silently.",
      functions: [
        "Returns site measurements and notes to the estimate they belong to.",
        "Shows the sync state of every captured record.",
        "Presents a conflicting value as a decision instead of overwriting.",
        "Keeps the site record alongside the figure it replaced.",
      ],
      advantages: [
        "Dimensions reach the estimate without a retyping step and its errors.",
        "Conflicts are explicit, so the drawing and the wall can both be considered.",
        "Unsent records are visible, which prevents a measurement being lost quietly.",
      ],
      limits: [
        "It is not project management, task tracking or document control.",
        "It does not resolve a conflict for you.",
        "It does not validate a measurement against a tolerance.",
      ],
    },
  },
  {
    slug: "material-prices",
    route: "/material-prices",
    name: "Material Prices",
    category: "commercial",
    questions: [
      {
        q: "What does the material price page show?",
        a: "Current recorded prices per material and market, each with the date it was captured and the source it came from.",
      },
      {
        q: "Are these prices guaranteed?",
        a: "No. They are recorded figures with dates. A supplier quotation for your quantity is the authority, and the page says so.",
      },
      {
        q: "Why does the date matter?",
        a: "Because a price without a date cannot be judged. A figure from six months ago is history, and showing its date is what stops it being used as current.",
      },
      {
        q: "Can I see where a price came from?",
        a: "Yes. Each recorded price carries its source reference, so a figure can be checked against the supplier or the survey it came from.",
      },
      {
        q: "How does this relate to the calculators?",
        a: "The estimators use configured price data. Where a material has no verified price, the calculator asks you to enter one instead of assuming it.",
      },
    ],
    article: {
      summary:
        "Recorded material prices by market, each with a date and a source.",
      description:
        "A price record, not a price list. Every material carries the figure recorded for it, the date it was captured and the source behind it, so a reader can judge whether the number is current and where it came from.",
      functions: [
        "Lists recorded prices per material and market.",
        "Shows the capture date and source reference beside each price.",
        "Marks materials with no verified price as unpriced.",
        "Links a priced material to the calculators that use it.",
      ],
      advantages: [
        "A date on every figure prevents an old price being read as today's.",
        "Source references make a price checkable.",
        "Unpriced materials are declared, which keeps a quotation honest.",
      ],
      limits: [
        "It is not a supplier quotation or a commitment to supply.",
        "It does not include delivery, tax or quantity breaks.",
        "It does not update itself from a supplier feed.",
      ],
    },
  },
  {
    slug: "borehole-water-system-estimator",
    route: "/borehole-water-system-estimator",
    name: "Borehole Water System Estimator",
    category: "services",
    questions: [
      {
        q: "How does the engine calculate pump depth and total dynamic head from drilling yield?",
        a: "Pump setting depth is calculated below the pumping dynamic water level with adequate submerged submergence. Total dynamic head combines static water lift, the elevated tower height, pipe friction calculated using the Hazen-Williams equation, and fitting losses.",
      },
      {
        q: "Why is sanitary surface casing grouting necessary and how is its volume estimated?",
        a: "Surface casing grouting seals the annular space between the drill hole and casing wall to prevent surface runoff and latrine leachate from entering the aquifer. The engine calculates grout volume from drill diameter, casing diameter, and seal depth.",
      },
      {
        q: "How does the system determine whether iron removal, water softening, or UV disinfection is required?",
        a: "The treatment selector checks your laboratory water test inputs against health and aesthetic thresholds. Elevated turbidity triggers sediment filtration, high iron prompts catalytic oxidation media, hardness adds ion exchange softening, and microbial risks trigger ultraviolet disinfection.",
      },
      {
        q: "Why does the elevated water tower buffer peak demand instead of using direct pumping?",
        a: "A borehole pump operates at a steady, energy-efficient duty point to fill elevated storage. The overhead tank then buffers simultaneous domestic peak usage through gravity flow, preventing pump short-cycling, motor overheating, and pressure spikes.",
      },
      {
        q: "How are solar photovoltaic array wattage and generator sizes calculated for submersible pumps?",
        a: "Motor shaft power and electrical demand are calculated from flow rate and head. The engine sizes an AC generator with starting surge headroom to handle inductive inrush current, or calculates a solar photovoltaic DC array based on peak sun hours and inverter derating.",
      },
    ],
    article: {
      summary:
        "Calculates borehole hydraulics, casing, pumping plant, water treatment, storage tower and gravity distribution.",
      description:
        "An end to end water supply engineering estimator. You enter aquifer depth, pumping water level, yield and daily demand, and the tool calculates casing and screen schedules, total dynamic head, pump sizing, treatment stages, storage capacity, and gravity delivery pressure.",
      functions: [
        "Calculates dynamic drawdown, total dynamic head, and required motor power from water levels and yield.",
        "Sizes sanitary grout volume, gravel pack, casing pipes, and intake slotted screen lengths.",
        "Selects water filtration, catalytic iron removal, softening, and ultraviolet treatment from lab test inputs.",
        "Calculates elevated storage tank volume to buffer peak domestic usage and emergency reserves.",
        "Calculates hydrostatic distribution head and residual pressure at ground level and fixture tap points.",
      ],
      advantages: [
        "Pumping plant horsepower is calculated from hydraulic physics instead of rule of thumb guesses.",
        "Sanitary annular grout volume is explicitly quantified to prevent groundwater contamination.",
        "Multi-barrier water treatment stages are tied to entered laboratory test parameters.",
        "Solar photovoltaic and generator power options include realistic starting surge allowances.",
        "Storage buffering avoids pump motor short-cycling and maintains reliable gravity pressure.",
      ],
      limits: [
        "It does not replace an on-site geophysical hydrogeological resistivity survey.",
        "It does not perform certified laboratory chemical or microbiological assays.",
        "It does not replace certified structural engineering calculations for high wind or seismic tower foundations.",
        "It does not guarantee groundwater yield, recharge rate, or seasonal aquifer sustainability.",
        "It does not grant drilling permits, abstraction licenses, or environmental compliance approvals.",
      ],
    },
  },
  {
    slug: "defs-calculator",
    route: "/defs-calculator",
    name: "DEFS Exterior Finish Takeoff",
    category: "finishes",
    questions: [
      {
        q: "How many square metres of mesh and base coat does a DEFS wall need?",
        a: "The wall is measured length by height, openings are deducted, and the reveal returns are added back because the board wraps into the opening. That net figure, plus the wastage you set, drives the mesh, base coat and primer quantities, so a wall with three windows is not priced as a solid rectangle.",
      },
      {
        q: "How much does a direct applied finish cost per square metre?",
        a: "Each layer is priced from the market book by its own role: backing board, mesh, base coat, primer and finish. Where a role has no recorded price in your market the line is shown as a quantity and the page says so, instead of borrowing another market's currency.",
      },
      {
        q: "How to estimate a DEFS wall?",
        a: "Enter the wall length and height, choose the substrate, list the openings with their reveal depth, set the finish texture and the wastage allowance, then read the layer-by-layer takeoff. Nothing is assumed on your behalf: every figure traces back to a dimension you supplied.",
      },
      {
        q: "Does the substrate change the quantities?",
        a: "Yes. A cement board substrate takes a different fixing pattern and base coat build-up from a masonry wall, so the substrate choice changes the accessory lines as well as the layer schedule.",
      },
      {
        q: "Is DEFS the same as EIFS?",
        a: "No. DEFS is applied directly to a substrate with no insulation board, so it carries no insulation R-value. If you need the insulated system, the EIFS estimator adds the foam board and its adhesive or mechanical fixing.",
      },
    ],
    article: {
      summary:
        "A layer-by-layer exterior finish takeoff for walls finished without insulation board.",
      description:
        "A direct applied exterior finish system measured from your wall dimensions. The engine returns the backing board, reinforcing mesh, base coat, primer and finish coat the wall consumes, with openings deducted and reveal returns added, and prices each layer from the market book where a price exists. A market that has no recorded price for a layer still returns the quantity, so the takeoff stays usable before the price book is complete.",
      functions: [
        "Measures the wall from length and height, deducts the openings you list and adds the reveal returns back.",
        "Applies your wastage allowance to the net area so cutting loss is visible instead of hidden in a rate.",
        "Converts the net area into mesh, base coat, primer and finish quantities using the published consumption for each layer.",
        "Prices every layer through its own material role so a market with no recorded price reports quantities only.",
        "Keeps the layer schedule itemised, so a change to the texture or substrate does not hide in a bulk figure.",
      ],
      advantages: [
        "The takeoff separates layers, so you can buy mesh from one supplier and finish from another without reworking the numbers.",
        "Openings and reveals are handled explicitly, which is where a simple area calculation usually overstates the work.",
        "Unpriced markets are stated plainly instead of being filled with a converted figure.",
      ],
      limits: [
        "It does not design the system: wind loading, substrate suitability and movement joints remain an engineer's decision.",
        "It does not include scaffolding, access equipment or labour rates.",
        "It carries no insulation value, because no foam board is part of a direct applied system.",
      ],
    },
  },
  {
    slug: "four-view-envelope",
    route: "/four-view-envelope",
    name: "4-View Envelope and Plan Generator",
    category: "project",
    questions: [
      {
        q: "How do four photographs become wall areas?",
        a: "Each elevation is flattened with a homography so the perspective stops distorting it, corners are dragged onto the real wall edges, and the one length you state sets the scale. The four scaled elevations are then reconciled into a footprint, a perimeter and a net wall area.",
      },
      {
        q: "How many square metres of wall does a building have?",
        a: "The generator sums the four elevations, deducts the openings you mark and reports the net wall area, which is the figure a paint, render or cladding estimate starts from. The roof is measured separately as true area, not plan area, because a pitched roof is larger than its footprint.",
      },
      {
        q: "How accurate is a photo-based takeoff?",
        a: "Accuracy rests on the one length you supply and on the corners you place, so a tape measure across a real wall matters more than the camera. Every dimension is shown with its working, which lets you check the shell against the site instead of trusting an opaque number.",
      },
      {
        q: "What does the plan export contain?",
        a: "A DXF plan of the reconciled shell, so the footprint can be opened in CAD and measured again by someone who was not there when the photos were taken.",
      },
      {
        q: "When should I not use it?",
        a: "When the building cannot be photographed square on, when a wall is obscured, or when the job needs a surveyed boundary. A four-view takeoff measures the envelope above ground, not the site, and it is not a substitute for a measured survey on a contract that depends on exact areas.",
      },
    ],
    article: {
      summary:
        "Four elevations, one known length, and a reconciled envelope with an exportable plan.",
      description:
        "A photo-based measuring tool for buildings you can walk around. Front, back, left and right photographs are flattened, scaled from one length you state, and reconciled into a footprint, perimeter, net wall area and true roof area, with a DXF plan you can reopen in CAD. Where two elevations disagree about the same wall, the difference is shown instead of being averaged away, so the person holding the tape decides which measurement to trust.",
      functions: [
        "Flattens each elevation with a homography so perspective distortion is removed before anything is measured.",
        "Scales all four views from the single length you enter, so one tape measurement sets the whole model.",
        "Reconciles the elevations into a footprint and perimeter, then derives net wall area with openings deducted.",
        "Measures the roof as true area, not plan area, so pitch is not lost.",
        "Exports the reconciled shell as a DXF plan for CAD review.",
      ],
      advantages: [
        "A building can be measured from the ground in minutes without a ladder or a total station.",
        "Every dimension carries its working, so the takeoff can be audited instead of accepted.",
        "The DXF export lets a second person check the shell without repeating the survey.",
      ],
      limits: [
        "It measures the envelope above ground, not the site or the boundary.",
        "Obscured or heavily angled walls cannot be reconciled reliably.",
        "It does not replace a measured survey where exact areas carry contractual weight.",
      ],
    },
  },
  {
    slug: "beam-analysis",
    route: "/beam-analysis",
    name: "Beam Analysis",
    category: "structure",
    questions: [
      {
        q: "What beam support conditions can I model?",
        a: "You can analyse simply supported spans with pin and roller ends or cantilevers fixed at the left end. The formulas adapt reactions, shear distributions, bending moments and deflection curves for the selected condition.",
      },
      {
        q: "How does the tool combine uniform and point loads?",
        a: "The engine uses the principle of superposition across linear elastic equations. The effects of distributed loading and discrete point loads are evaluated individually at each section and combined for final totals.",
      },
      {
        q: "Where is the maximum bending moment located?",
        a: "For uniform loads on simply supported spans the maximum moment occurs at midspan. When point loads are applied, the peak moment occurs directly under a concentrated load or where the shear force crosses zero.",
      },
      {
        q: "Does this tool design or size the beam automatically?",
        a: "No. This tool carries out structural analysis for specified section properties and loads. Sizing members against allowable stresses, lateral torsional buckling or building code safety factors requires our structural calculator.",
      },
      {
        q: "How is deflection evaluated along the span?",
        a: "Closed-form deflection formulas compute vertical sag at one hundred points along the clear span. Peak sag is evaluated and checked against span over two hundred and fifty or span over one hundred and eighty deflection benchmarks.",
      },
    ],
    article: {
      summary:
        "Closed-form beam analysis calculating reactions, shear, bending moment and deflection.",
      description:
        "A transparent beam analysis calculator for single span beams and cantilevers. It solves exact reactions, peak shear forces, maximum bending moments and vertical deflections from closed-form elastic formulas with accompanying distribution charts.",
      functions: [
        "Computes vertical reaction forces and fixed-end restraining moments for the span.",
        "Generates shear force and bending moment diagrams across one hundred span intervals.",
        "Determines maximum sagging or hogging moment and pinpoints its exact location.",
        "Evaluates elastic deflection curves and compares peak sag against standard serviceability limits.",
      ],
      advantages: [
        "Results match hand calculations directly because closed-form formulas are evaluated without numerical approximations.",
        "Interactive diagrams illustrate shear force, bending moment and deflection profiles along the entire span.",
        "Allows superposition of uniform area loads and concentrated point loads at arbitrary positions.",
      ],
      limits: [
        "Analysis is restricted to linear elastic response and does not cover plastic collapse mechanisms.",
        "Continuous multispan beams with intermediate supports are not modelled by this single span engine.",
        "Does not replace certified engineering verification by a registered structural professional.",
      ],
    },
  },
  {
    slug: "section-properties",
    route: "/section-properties",
    name: "Section Properties & Buckling",
    category: "structure",
    questions: [
      {
        q: "Which cross-sectional shapes can be evaluated?",
        a: "You can calculate geometric properties for solid rectangles, solid circles, hollow rectangular structural sections and standard I-sections using exact geometric formulations.",
      },
      {
        q: "What is the difference between elastic section modulus and radius of gyration?",
        a: "Elastic section modulus measures resistance to bending stress at outer fibres. Radius of gyration indicates how cross-sectional area is distributed relative to the neutral axis to govern buckling resistance.",
      },
      {
        q: "How does end restraint affect column buckling capacity?",
        a: "Effective length factor K scales the physical height. Pinned ends use K of one, fixed ends use K of zero point five, fixed-pinned uses zero point seven, and free-standing cantilevers use K of two.",
      },
      {
        q: "What happens when Euler critical stress exceeds material yield strength?",
        a: "When Euler critical stress exceeds yield strength, squash failure and material yielding govern before elastic buckling occurs. The calculator clearly flags when yielding governs over buckling.",
      },
      {
        q: "Can I use these properties directly for structural steel design?",
        a: "Geometric section properties and Euler loads provide theoretical baselines. Practical steel column design also accounts for initial out-of-straightness, residual stresses and national limit-state codes.",
      },
    ],
    article: {
      summary:
        "Geometric section properties and Euler column buckling loads for common structural profiles.",
      description:
        "Calculates cross-sectional area, second moment of area, elastic section modulus and radius of gyration for common engineering shapes, then evaluates the Euler buckling capacity and slenderness ratio for specified column lengths and end conditions.",
      functions: [
        "Determines cross-sectional area, inertia, section modulus and radius of gyration from dimensions.",
        "Supports solid rectangles, circles, hollow structural rectangular tubing and I-beams.",
        "Computes effective column length and slenderness ratio based on standard boundary conditions.",
        "Calculates Euler critical buckling load and highlights whether compressive yielding governs.",
      ],
      advantages: [
        "Unifies geometric section analysis and column stability checks in a single calculation workflow.",
        "Provides exact analytical formulas without relying on proprietary supplier shape tables.",
        "Identifies stocky columns governed by material yielding versus slender columns governed by buckling.",
      ],
      limits: [
        "Torsional buckling and lateral-torsional buckling modes are not evaluated by this tool.",
        "Local plate buckling of slender thin-walled elements must be verified separately under design codes.",
        "Does not substitute for detailed structural code verification by a licensed engineer.",
      ],
    },
  },
  {
    slug: "steel-weight",
    route: "/steel-weight",
    name: "Steel Weight & Units",
    category: "structure",
    questions: [
      {
        q: "What default density is used for structural steel?",
        a: "The calculator uses seven thousand eight hundred and fifty kilograms per cubic metre, which is the international reference density for carbon steel under standard EN 10025.",
      },
      {
        q: "Can I adjust density for stainless steel or aluminium?",
        a: "Yes. You can edit the density field directly to eight thousand for stainless steel grades or two thousand seven hundred for aluminium alloys to obtain accurate weights.",
      },
      {
        q: "Which steel product forms are supported?",
        a: "You can calculate piece weight and linear mass for flat plates and sheets, flat bars, solid round bars, solid square bars, equal structural angles, and round pipes or tubes.",
      },
      {
        q: "How is weight per linear metre determined?",
        a: "Weight per metre is the cross-sectional area multiplied by material density. This enables fabricators and quantity surveyors to price schedules without re-entering cut piece lengths.",
      },
      {
        q: "Are unit conversions exact?",
        a: "Yes. Conversions between millimetres, inches and feet, as well as kilograms and imperial pounds, use legal metrology constants such as twenty-five point four millimetres per inch.",
      },
    ],
    article: {
      summary:
        "Calculates steel piece weight, mass per linear metre, and verified imperial and metric conversions.",
      description:
        "Determines the mass, cross-sectional area, volume and weight per linear metre for plates, bars, angles and tubes. Designed for estimators, fabricators and logistics planners to price, hoist and ship structural steelwork accurately.",
      functions: [
        "Calculates cross-sectional area, total volume and piece mass from geometric dimensions.",
        "Provides mass per linear metre to assist procurement schedules and transport planning.",
        "Supports plates, flat bars, round bars, square bars, equal angles and circular hollow pipes.",
        "Includes bidirectional unit conversion between metric millimetres or kilograms and imperial units.",
      ],
      advantages: [
        "Full arithmetic expressions are displayed alongside each calculated weight for complete auditability.",
        "Adjustable density allows direct adaptation between mild carbon steel, alloy steel and non-ferrous metals.",
        "Instant mass per metre avoids repeated dimensional entry across repetitive cut lists.",
      ],
      limits: [
        "Rolling tolerances, corner root radii on hot-rolled profiles and galvanized coatings are excluded.",
        "Complex built-up welded sections or asymmetrical shapes require decomposition into individual plates.",
        "Excludes freight transport regulations, crane rigging capacities and permits.",
      ],
    },
  },
  {
    slug: "steel-framing",
    route: "/steel-framing-calculator",
    name: "Steel Framing Calculator",
    category: "structure",
    questions: [
      {
        q: "What does the steel framing calculator count?",
        a: "Common, king, jack, corner and junction studs, headers, cripples above and below openings, top, bottom, head and sill track, bridging, floor joists, rim track, web stiffeners, rafters, ridge and ceiling joists, screws, anchors and boards, each with its cut length and how it was counted.",
      },
      {
        q: "How are studs laid out?",
        a: "At your centres from one end of the run with a stud at the far end, so a 6 m wall at 600 mm centres has 11 positions. Positions strictly inside an opening are removed and replaced by a king stud each side, plus a jack stud each side on a load-bearing wall.",
      },
      {
        q: "Which sections can I choose?",
        a: "North American markets get SSMA designations such as 362S162-54 on their design thickness. Australasian and other metric markets get generic lipped C and track sizes in base metal thickness. Confirm any section against the manufacturer's table before ordering.",
      },
      {
        q: "How is the steel weight worked out?",
        a: "Each section's square-corner centreline area times its base metal thickness times 7,850 kg per cubic metre, plus the zinc or zinc-aluminium coating mass. Published tables with corner radii are usually a few percent lower.",
      },
      {
        q: "Does it design the frame?",
        a: "No. It is a quantity takeoff. Stud and joist capacity, header spans, bracing, shear walls and hold-downs are decided by a licensed engineer or the manufacturer's span tables, and the page carries the Engineer Review badge on every result.",
      },
    ],
    article: {
      summary:
        "Cold-formed steel studs, track, headers, bridging, joists, rafters, screws, anchors and boards from your wall runs, with cut lengths and mass.",
      description:
        "A light gauge steel framing takeoff. You enter the wall runs with their heights and openings, pick the stud, track and header sections for your market, set the centres and the bridging, and optionally add a floor and a gable roof. The calculator frames each run the way a steel framer does and reports a member schedule with cut lengths, a total by section with mass and stock bars, and the screws, anchors and boards that go with it. Nothing is priced unless you enter a rate.",
      functions: [
        "Lays studs out at your centres with an end stud and removes the positions inside openings.",
        "Adds king and jack studs, headers, cripples, head track and sill track at every opening.",
        "Cuts the bottom track out at doors and places anchors on each track segment.",
        "Places bridging rows as flat strap with blocking or as channel with clips.",
        "Counts floor joists, rim track, web stiffeners, blocking and subfloor sheets.",
        "Cuts gable rafters on the slope with ridge members and ceiling joists.",
        "Totals length and mass by section and nests pieces into stock lengths with a kerf.",
      ],
      advantages: [
        "Every member line states the rule and the arithmetic that produced it.",
        "Market-aware sections, centres, units and stock lengths for North America, Australasia and metric markets.",
        "CSV export of the full schedule for a fabricator, supplier or bill of quantities.",
      ],
      limits: [
        "Does not size or check studs, joists, headers, rafters, connections, bracing, shear walls or hold-downs.",
        "Mass uses square-corner geometry, so manufacturer tables with corner radii can differ by a few percent.",
        "Trusses, fire and acoustic ratings and thermal bridging are outside its scope.",
      ],
    },
  },
  {
    slug: "stormwater-soakaway",
    route: "/stormwater-soakaway",
    name: "Stormwater & Soakaway Calculator",
    category: "sitework",
    questions: [
      {
        q: "How is the peak runoff from a roof calculated?",
        a: "By the rational method: runoff coefficient times rainfall intensity times area. A 200 m² roof at 0.95 and a 100 m² yard at 0.8 act like 270 m² of fully sealed surface, so 75 mm/h of rain gives about 5.6 litres a second.",
      },
      {
        q: "Why does the calculator not supply a rainfall intensity?",
        a: "Design rainfall changes from town to town and with the return period your authority sets. A global figure would be wrong almost everywhere, so the page asks for the intensity from your local rainfall data and refuses to size a pipe without it.",
      },
      {
        q: "How is the pipe bore chosen?",
        a: "Manning's equation gives each bore's full bore capacity at your gradient and roughness. The page picks the smallest bore in your list that carries the design flow and checks the velocity stays between 0.75 and 3 m/s.",
      },
      {
        q: "How big should a soakaway be?",
        a: "Big enough to store the storm that falls on the surfaces less what soaks away through its sides during the storm. The page grows a square pit until the void holds that volume, using the infiltration rate measured on your site.",
      },
      {
        q: "What does half emptying in 24 hours mean?",
        a: "After the storm the soakaway must drain half its stored water within a day, so it is ready for the next one. Slow ground fails this check, and an attenuation tank with a controlled outfall is the usual answer.",
      },
    ],
    article: {
      summary:
        "Sizes a surface water drain and a soakaway from your own rainfall and infiltration data, and counts the drainage quantities.",
      description:
        "A preliminary stormwater design for small sites: rational method runoff from the surfaces you list, the smallest pipe bore that carries it at your gradient, the gullies, chambers and trench work that come with the pipe, and a soakaway balanced against the infiltration rate measured on site.",
      functions: [
        "Adds each surface's area times its runoff coefficient into an effective sealed area.",
        "Converts the local design rainfall intensity into a peak flow in litres per second.",
        "Sizes the pipe full bore with Manning's equation and checks self-cleansing and scour velocities.",
        "Counts gullies, inspection chambers, pipe lengths, excavation, bedding and backfill.",
        "Balances a square soakaway against a measured infiltration rate and checks it half empties within a day.",
      ],
      advantages: [
        "Never invents a rainfall figure: the design storm comes from local data the user enters.",
        "Every quantity prints the arithmetic behind it, so a drainage engineer can check it line by line.",
        "Exports a CSV that BOQ Studio imports beside the rest of the project.",
      ],
      limits: [
        "Full bore sizing only: part full flow, surcharge and hydraulic grade lines are not modelled.",
        "Not a substitute for the drainage authority's method, climate allowance or approval.",
        "The soakaway result is only as good as the infiltration test behind it.",
      ],
    },
  },
  {
    slug: "air-conditioning-load",
    route: "/air-conditioning-load-calculator",
    name: "Air Conditioning Load Calculator",
    category: "services",
    questions: [
      {
        q: "How many BTU does a room need?",
        a: "It depends on the heat coming in, not on the floor area alone. A 24 m² living room with a west window and a metal roof above needs about 20,800 BTU/h at 35 °C outside, so a 24,000 BTU/h unit, while a 14 m² bedroom with an east window needs about 11,100 BTU/h, so a 12,000 BTU/h unit.",
      },
      {
        q: "Why does the calculator ask for my outdoor design temperature?",
        a: "The design temperature and humidity change from city to city, and they drive most of the load. A single world figure would oversize units in mild places and undersize them in hot ones, so the page takes both figures from your local climate data.",
      },
      {
        q: "Why does the direction of the windows matter?",
        a: "Sun through glass is often the largest single gain. A square metre of clear glass facing west in the afternoon can let in about 500 W of sun, against about 120 W on the side facing away from the equator, so the same window adds very different loads.",
      },
      {
        q: "What is latent load?",
        a: "It is the moisture the unit has to take out of the air, from humid outdoor air and from people breathing. In humid climates it can be a third of the total, and a unit sized on temperature alone leaves the room cool but clammy.",
      },
      {
        q: "How much electricity will the air conditioner use?",
        a: "Cooling output divided by the unit's COP gives the electrical input. 9.3 kW of cooling at a COP of 3.2 draws about 2.9 kW at peak, which is the figure to give your inverter, generator or solar designer.",
      },
    ],
    article: {
      summary:
        "Sizes a split air conditioner for each room from the heat that enters it, using your own climate data.",
      description:
        "A room by room cooling load for homes and small offices. It adds the heat conducted through walls, roof and glass, the sun through each window, the outside air that leaks or is let in, and the heat from people, lights and equipment, then rounds each room up to the next unit size on sale.",
      functions: [
        "Conducts heat through walls, roof and glass with U-values and the design temperature difference.",
        "Adds a sol-air allowance for sun striking the outside of walls and an exposed roof.",
        "Counts sun through glass by orientation, glass type and shading.",
        "Splits outdoor air into the heat and the moisture the unit must remove.",
        "Rounds each room up to the next unit size and gives tons, pipe sets and electrical input.",
      ],
      advantages: [
        "Takes the design temperature and moisture from local data, so the size fits your climate.",
        "Shows where the heat comes from in each room, so shading or a better roof can be weighed against a bigger unit.",
        "Exports a CSV that BOQ Studio imports beside the rest of the project.",
      ],
      limits: [
        "A peak hour estimate: hourly simulation and diversity between rooms are not modelled.",
        "Duct design, central plant and commercial ventilation rates need a mechanical engineer.",
        "U-values and solar gains are typical figures that you should replace with data for your materials and latitude.",
      ],
    },
  },
  {
    slug: "swimming-pool",
    route: "/swimming-pool-calculator",
    name: "Swimming Pool Calculator",
    category: "sitework",
    questions: [
      {
        q: "How many litres of water does a pool hold?",
        a: "Length times width times the average depth. A 10 by 5 metre pool that runs from 1.0 to 2.0 metres averages 1.5 metres, so it holds 75 cubic metres, which is 75,000 litres.",
      },
      {
        q: "How much concrete does a pool shell take?",
        a: "The walls are their centreline length times the average wall height times the thickness, and the floor is the slab measured along its slope. The 10 by 5 metre pool with 200 mm walls and floor takes about 21.5 cubic metres of concrete.",
      },
      {
        q: "What size pump does a pool need?",
        a: "Divide the volume by the turnover time your pool standard sets. 75 cubic metres turned over every 6 hours needs 12.5 cubic metres an hour at the working head of your pipework and filter.",
      },
      {
        q: "How big should the sand filter be?",
        a: "Divide the pump flow by the filtration rate the filter is rated for. 12.5 cubic metres an hour at 35 cubic metres per square metre needs at least 0.36 square metres of sand bed.",
      },
      {
        q: "How many tiles does a pool need?",
        a: "The floor along its slope plus all four walls up to the coping, with waste for cuts. The example pool has about 100 square metres of surface, so about 110 square metres of tiles with 10 per cent waste.",
      },
    ],
    article: {
      summary:
        "Measures a rectangular in-ground pool from the dig to the finishes and sizes its pump, filter and pipes.",
      description:
        "A preliminary takeoff for a concrete pool with a floor that slopes from a shallow end to a deep end. It measures the water, the excavation, the shell, the waterproofing and tiling, and sizes the circulation from the turnover time and filtration rate you enter.",
      functions: [
        "Works out the water volume from the length, width and the average of the two depths.",
        "Measures the dig with working space, the blinding, the sloped floor slab and the walls up to the coping.",
        "Turns the shell concrete into a reinforcement weight with a planning ratio you can change.",
        "Measures waterproofing, tiles with waste, the waterline band and the coping.",
        "Sizes pump flow, sand filter area and the smallest suction and return bores within your velocity limits.",
      ],
      advantages: [
        "Shows the measurement behind every line, so a quantity surveyor can check it quickly.",
        "Takes the turnover time and filtration rate from your own standard or filter maker.",
        "Exports a CSV that BOQ Studio imports beside the rest of the project.",
      ],
      limits: [
        "Rectangular pools with one even floor slope only; freeform and overflow pools need a pool designer.",
        "The shell thickness and steel ratio are planning figures until an engineer designs the shell.",
        "Pump head, balance tanks, heating and chemical dosing are not sized here.",
      ],
    },
  },
  {
    slug: "lift-traffic",
    route: "/lift-traffic-calculator",
    name: "Lift Traffic Calculator",
    category: "services",
    questions: [
      {
        q: "How many lifts does an office building need?",
        a: "Enough that the group moves the share of people arriving in the busiest five minutes, with a lift leaving the entrance often enough. Ten floors of 80 people with 13 person cars at 1.6 m/s needs 5 lifts for 12 per cent arrival and a 30 second interval.",
      },
      {
        q: "What is round trip time?",
        a: "The time a lift takes to load at the entrance, run up making its stops, reach the highest floor and come back. It adds the travel at rated speed, the time lost at each stop for slowing and the doors, and the time for passengers to get in and out.",
      },
      {
        q: "What is handling capacity?",
        a: "The number of people the group can carry up in five minutes, as a share of the building population. It is 300 times the passengers per trip times the number of lifts, divided by the round trip time.",
      },
      {
        q: "What interval should lifts have?",
        a: "Your design guide sets it for the building type. Offices often aim for 30 seconds or less between lifts leaving the entrance, and homes accept longer.",
      },
      {
        q: "Does this replace a lift consultant?",
        a: "No. It is a preliminary up-peak check with one entrance and equal floors. Lunch time traffic, zoning, destination control and the final layout need a lift consultant and the maker.",
      },
    ],
    article: {
      summary:
        "Checks whether a lift group moves the morning peak, by the round trip time method.",
      description:
        "A preliminary up-peak traffic analysis for a group of passenger lifts serving floors of equal population above one entrance. It works out the round trip time, interval, handling capacity and average wait, and the number of lifts that meets the targets you set.",
      functions: [
        "Works out passengers per trip from the car size and loading.",
        "Calculates probable stops and the highest floor reached on an average trip.",
        "Adds travel, stopping, door and passenger times into a round trip time.",
        "Gives the interval, five minute handling capacity and average waiting time.",
        "Finds the smallest number of lifts that meets your arrival rate and interval.",
      ],
      advantages: [
        "Uses the classical method published in CIBSE Guide D and ISO 8100-32.",
        "Takes the targets from your own design guide for the building type.",
        "Tests car size, speed and lift count quickly before the core is fixed.",
      ],
      limits: [
        "Up-peak only, with one entrance and equal floor populations.",
        "Zoned, express, double deck and destination controlled groups need simulation.",
        "Shaft sizes, pits and headroom come from the chosen maker.",
      ],
    },
  },
  {
    slug: "soil-bearing-pile-capacity",
    route: "/soil-bearing-pile-capacity",
    name: "Soil Bearing and Pile Capacity",
    category: "structure",
    questions: [
      {
        q: "Does this tool tell me the bearing capacity of my land?",
        a: "No. The ground can only be known from a site investigation. You enter the soil strengths and unit weights from the soil report and the tool does the capacity arithmetic.",
      },
      {
        q: "How is the footing bearing capacity worked out?",
        a: "By the general bearing capacity equation with Vesić bearing factors, De Beer shape factors and Hansen depth factors. A 2 m square footing at 1.5 m in sand with φ' of 30 degrees gives about 389 kPa allowable net at a factor of safety of 3.",
      },
      {
        q: "How is bored pile capacity worked out from the borehole log?",
        a: "Shaft friction is added layer by layer, α cu in clay and β times the effective stress in sand, and the base adds 9 cu in clay, or in sand the Nq from your report times the effective stress, capped at the report's limit. The total divided by the factor of safety is the allowable load.",
      },
      {
        q: "What factor of safety should I use for footings and piles?",
        a: "The one your code or geotechnical engineer sets. Footings commonly use 2.5 to 3 and piles 2 to 3, lower only where load tests prove the pile.",
      },
      {
        q: "Does the soil and pile calculator check settlement?",
        a: "No. Many footings and piles are governed by settlement before bearing failure, so the geotechnical engineer must check settlement separately.",
      },
    ],
    article: {
      summary:
        "Works footing bearing and bored pile capacity from the soil values in a site investigation report.",
      description:
        "A transparent capacity calculator for engineers. It applies the general bearing capacity equation to a pad or strip footing and the α and β methods to a bored pile through clay and sand layers, using the values and factors of safety you enter.",
      functions: [
        "Calculates Vesić bearing factors from the friction angle.",
        "Applies De Beer shape and Hansen depth factors and reduces the width term for a high water table.",
        "Gives ultimate and allowable net bearing and checks a column load.",
        "Adds pile shaft friction layer by layer and the base resistance at the toe.",
        "Gives the allowable pile load and checks a working load.",
      ],
      advantages: [
        "Never invents soil strength: every value is taken from the soil report.",
        "Shows the factors and the friction in each layer for checking.",
        "Adds plate load and pile load testing to the bill of quantities.",
      ],
      limits: [
        "Vertical centric loads on level ground only.",
        "Settlement, pile groups and negative skin friction are not checked.",
        "Driven piles and limit state partial factors need the engineer's own method.",
      ],
    },
  },
  {
    slug: "roof-covering",
    route: "/roof-covering-calculator",
    name: "Roof Covering Calculator",
    category: "structure",
    questions: [
      {
        q: "How many long-span aluminium sheets do I need for my roof?",
        a: "Long-span is counted by cover width, not by area. Each slope takes the eave length divided by the 0.9 m cover width, rounded up, and every sheet is cut to the slope length. A 12 by 10 m gable with a 0.6 m overhang at 25° takes 30 sheets cut to 6.18 m, 32 with 5% waste.",
      },
      {
        q: "How are stone-coated tiles, GI sheets and shingles counted?",
        a: "They are fixed-size pieces, so the sloped roof area plus waste is divided by the cover area of one piece and rounded up once. A 163 m² roof in stone-coated tiles at 0.46 m² cover each needs 373 tiles with 5% waste.",
      },
      {
        q: "How long are the ridge and the hips?",
        a: "A gable ridge runs the full eave length, the building length plus both overhangs. A hip ridge is the difference between length and width, and each of the four hips rises from the eave corner to the ridge end along the pitch. Both get a 5% trim allowance.",
      },
      {
        q: "How many roofing screws should I buy?",
        a: "Ten fixings per 1.52 m² panel, applied as a density to the area of covering actually ordered, plus 5% for drops. A long-span roof with 178 m² of sheet ordered needs about 1,230 screws with washers.",
      },
      {
        q: "Does it match the full Build-to-Roof estimate?",
        a: "Yes. The page uses the same plane decomposition, cover widths, sheet coverages, trim allowance and screw density as Build-to-Roof's roofing stage, so the same roof gives the same sheet, ridge and hip counts on both.",
      },
    ],
    article: {
      summary:
        "Counts the sheets or tiles, ridge and hip caps, screws and fascia for a rectangular gable, hip, mono-pitch or flat roof.",
      description:
        "A roof covering takeoff for a rectangular building: the sloped area plane by plane, long-span sheets cut to the slope or fixed pieces by cover area, ridge and hip trims, roofing screws and fascia, with a 3D view of the roof being counted.",
      functions: [
        "Splits the roof into its planes and adds their sloped areas.",
        "Counts long-span aluminium by 0.9 m cover widths per slope and cuts each sheet to the slope length.",
        "Counts stone-coated tiles, GI sheets, shingles or a custom piece by cover area with one rounding.",
        "Measures the ridge and hips with a trim allowance, and the fascia round the eaves.",
        "Applies the screw density to the area actually ordered.",
      ],
      advantages: [
        "Same rules as the whole-building estimate, so the two never disagree.",
        "Long-span is ordered the way suppliers sell it: lengths cut to the slope.",
        "Exports a CSV that BOQ Studio imports beside the rest of the project.",
      ],
      limits: [
        "Rectangular footprints with one pitch only; valleys and dormers need the 3D Roof Geometry Editor or a drawing.",
        "Timber rafters and purlins are counted in the Roof Framing calculator.",
        "Minimum pitches are manufacturer rules: the warnings are a prompt to check, not an approval.",
      ],
    },
  },
  {
    slug: "roof-geometry-editor",
    route: "/roof-geometry-editor",
    name: "3D Roof Geometry Editor",
    category: "structure",
    questions: [
      {
        q: "What does the 3D roof editor measure?",
        a: "The sloped and plan area of every roof plane, the eaves, verges, ridge, hips and fascia, the rise from eave to ridge and the common rafter length. A 12 by 10 m hip roof with a 0.6 m overhang at 25° has 163.12 m² of sloped roof, a 2.61 m rise and 33.36 m of hips.",
      },
      {
        q: "How do I measure a roof that is not a simple rectangle?",
        a: "Trace each part on the canvas as its own section, a main roof, a wing or a porch, set how many metres the canvas width represents, and give each section its own pitch. The page returns the plan area, perimeter and sloped area of every section.",
      },
      {
        q: "How is the sloped area of a traced section worked out?",
        a: "The plan area comes from the traced outline by the shoelace formula, scaled to metres. Dividing by the cosine of the section's pitch gives the sloped area, so a 10 by 5 m porch at 30° covers 57.74 m² of roof.",
      },
      {
        q: "Why does the 3D model show a different area from my traced sections?",
        a: "The model is the rectangle you typed in; the traced sections are what you drew. The page shows both side by side, and a large gap usually means the tracing scale or a pitch needs checking.",
      },
      {
        q: "Can I rotate the roof and see it from any side?",
        a: "Yes. Drag to orbit the model, scroll or pinch to zoom, and it redraws as soon as a dimension, the roof type or the pitch changes. Devices without WebGL get the measurements without the 3D view.",
      },
    ],
    article: {
      summary:
        "Models a gable, hip, mono-pitch or flat roof in 3D, measures its planes and edges, and traces irregular sections with their own pitch.",
      description:
        "A roof geometry tool: a rotatable 3D model of a rectangular roof with its planes, edges, rise and rafter measured, and a tracing canvas for irregular wings and porches, each with its own pitch, scaled to metres.",
      functions: [
        "Draws the roof in 3D from the plan size, overhang, eave height, roof type and pitch.",
        "Measures the sloped and plan area of every plane.",
        "Measures eaves, verges, ridge, hips, fascia, rise and common rafter.",
        "Traces any number of sections on a scaled canvas, each with its own pitch.",
        "Returns plan area, perimeter and sloped area for every traced section.",
      ],
      advantages: [
        "See the roof before measuring it, so a wrong pitch or overhang shows at once.",
        "Measures the parts a single rectangle cannot describe.",
        "Exports the measurements as a CSV for BOQ Studio.",
      ],
      limits: [
        "The 3D model is a single rectangular roof; traced sections are measured in plan, not drawn in 3D.",
        "Tracing accuracy depends on the scale you set and on how carefully the outline follows the drawing.",
        "Geometry only: covering, framing and structure are counted by the roofing and framing tools.",
      ],
    },
  },
  {
    slug: "suspended-slab-stair",
    route: "/suspended-slab-stair-takeoff",
    name: "Suspended Slab & Stair Takeoff",
    category: "structure",
    questions: [
      {
        q: "How thick should a suspended floor slab be?",
        a: "Thick enough to pass the span to effective depth check for the panel size. The page splits the floor into panels no larger than the beam grid allows, 4.5 m by default, and a 12 by 10 m floor on 4 by 3.33 m panels comes out at 150 mm to Eurocode 2 and BS 8110.",
      },
      {
        q: "How many steps does a stair need for a 3 m floor height?",
        a: "Enough risers to keep each one inside the code range. To the Approved Document K rules used in Nigeria and the UK, 3 m divides into 15 risers of 200 mm with 225 mm goings, a 2R + G of 625 mm and a 41.6° pitch, in two flights with a half landing.",
      },
      {
        q: "How much concrete and cement does an upper floor take?",
        a: "The net slab area less the stair opening times the slab thickness, plus the stair waist, steps and landing, plus waste. A 12 by 10 m floor and its stair place 18.64 m³; with 5% waste, 19.57 m³ batched at 1:1.5:3 needs 158 bags of cement.",
      },
      {
        q: "How is the reinforcement counted?",
        a: "The bar diameter and spacing come from the slab and stair design. Every bar is measured with its anchorage and laps, converted to mass by diameter, given a waste allowance and divided into the 12 m stock lengths your market sells.",
      },
      {
        q: "How many props and how much formwork do I need?",
        a: "Formwork covers the slab soffit and edges, the stair soffit, risers, strings and landing. Props sit on a 1.2 m grid under every soffit and one set is re-used floor to floor, so the 12 by 10 m example needs 86 props and 135 m² of formwork.",
      },
    ],
    article: {
      summary:
        "Designs and measures an upper-floor slab and its dog-leg stair to your market's codes: concrete, mix materials, bars, formwork and props.",
      description:
        "The suspended floor and stair takeoff from the Build-to-Roof estimate on its own page: slab thickness and stair geometry checked against the market's codes, then concrete, cement, sand and aggregate, bars by diameter in stock lengths, binding wire, formwork, props and labour measures.",
      functions: [
        "Splits the floor into panels no larger than the beam grid allows and sizes the slab by deflection.",
        "Lays out a dog-leg stair to the market's riser, going, 2R + G, pitch and width rules.",
        "Measures slab and stair concrete and batches it by the market's nominal mix.",
        "Counts bars by diameter with anchorage and laps, in the market's stock lengths.",
        "Measures formwork, props, binding wire and labour quantities.",
      ],
      advantages: [
        "The same engine as Build-to-Roof's suspended floors stage, so the figures agree.",
        "Market-aware: concrete grades, stair rules, bag weights and bar lengths follow the selected country.",
        "Every line prints its arithmetic and exports to BOQ Studio.",
      ],
      limits: [
        "A preliminary design on an assumed beam grid: a structural engineer's drawings replace it.",
        "Beams, columns and punching shear at columns are not designed here.",
        "One dog-leg stair per floor with a half landing.",
      ],
    },
  },
  {
    slug: "building-typology-comparison",
    route: "/building-typology-comparison",
    name: "Building Typology Comparison",
    category: "structure",
    questions: [
      {
        q: "Which wall system is thinnest: block, timber frame, steel frame or cavity wall?",
        a: "Light-gauge steel at about 114 mm finished, then light timber frame at about 164 mm, 9-inch block in an RC frame at 255 mm with render and plaster, and an insulated brick and block cavity wall at about 316 mm.",
      },
      {
        q: "How much floor area do thick walls take?",
        a: "The external wall length times the wall thickness. On a 12 by 10 m house, 44 m of wall takes 11.2 m² as 9-inch block, 7.2 m² as timber frame, 5.0 m² as steel frame and 13.9 m² as a cavity wall.",
      },
      {
        q: "What materials does each system need?",
        a: "The RC frame needs concrete, bars, formwork, blocks, mortar and plaster. Timber and steel frames need studs, plates or tracks, sheathing, insulation and boards. The cavity wall needs facing bricks, blocks, insulation boards, wall ties, DPC, mortar and lintels. Each is measured on the same house.",
      },
      {
        q: "Is the RC frame in the comparison an engineered design?",
        a: "No. It assumes 225 mm columns at the corners and at bays up to 3.6 m, a 225 mm band over every wall, four Y12 bars with R8 links and 1:2:4 concrete, so the materials can be compared. A structural engineer's frame design replaces it.",
      },
      {
        q: "Why are some systems marked insulated, combustible or wet trades?",
        a: "Those three flags summarise what changes on site and in use: whether the wall carries insulation, whether its frame burns, and whether it needs concrete, mortar or plaster that has to cure. They help choose a system; they are not a fire or energy rating.",
      },
    ],
    article: {
      summary:
        "Compares the walls of one house in RC frame with block infill, light timber, light-gauge steel and insulated cavity wall, side by side.",
      description:
        "A side-by-side wall comparison for one building: each selected system measured on the same walls, with its build-up, finished thickness, floor area taken, materials and the standards it follows.",
      functions: [
        "Measures gross and net wall areas once and applies them to every system.",
        "Counts each system's wall materials with waste and the arithmetic behind them.",
        "Reports the finished wall thickness and the floor area it takes.",
        "Flags insulation, combustible frames and wet trades for each system.",
      ],
      advantages: [
        "One house, four systems, the same assumptions: differences come from the system, not the inputs.",
        "Shows the floor area a thick wall costs before the plan is fixed.",
        "Exports every system's wall materials to BOQ Studio.",
      ],
      limits: [
        "Walls only: foundations, floors and roofs are outside the comparison.",
        "The RC frame baseline is assumption-based, not an engineered frame.",
        "Quantities only: compare prices in your market's price book.",
      ],
    },
  },
  {
    slug: "us-framing-drywall",
    route: "/us-framing-drywall",
    name: "US Framing & Drywall Takeoff",
    category: "structure",
    questions: [
      {
        q: "How are studs counted for a wood-frame wall?",
        a: "Studs are the wall length in inches divided by the stud spacing, rounded up, plus one for the closing stud, plus any extra studs you add for corners, intersections and cripples around openings. At 16 inches on centre a 20 foot wall needs 16 studs before extras.",
      },
      {
        q: "Why three plates for one wall?",
        a: "A wall has a sole plate at the floor and a double top plate at the ceiling, so the plate length is three times the wall length. The double top plate is what ties intersecting partitions together.",
      },
      {
        q: "How many 4x8 sheets does a wall need?",
        a: "Wall area multiplied by one plus the waste allowance, divided by 32 square feet per 4 by 8 sheet, rounded up. Boarding both faces doubles the area and the ceiling applies once to the doubled figure, so 160 square feet one face at 10 per cent waste is 6 sheets and both faces is 11, not 12.",
      },
      {
        q: "What counts as a roofing square?",
        a: "One square is 100 square feet of roof measured on the slope. Bundles are three per square for three-tab and architectural shingles, underlayment comes in 400 square foot rolls, and hand nailing takes about 320 nails per square.",
      },
      {
        q: "Does the calculator adjust labour for a US ZIP code?",
        a: "Not yet. It applies your own labour rate at the national baseline and states that no local adjustment was made. A reviewed city index dataset has not been seeded, and the page does not invent one.",
      },
    ],
    article: {
      summary:
        "Counts studs, plates, 4x8 board, tape, compound, screws and asphalt shingles for US wood-frame work.",
      description:
        "The US version of the framing and roofing takeoff: studs at 16 or 24 inches on centre, plates, board with its tape, compound and screws, and asphalt shingles by the square, bundle, underlayment roll and nail count, each printed with the expression it came from.",
      functions: [
        "Counts studs, plates and 4x8 sheets for a wall measured in feet, on one or both faces.",
        "Derives joint tape, joint compound and screws from the boarded area at stated coverage rates.",
        "Converts roof area on the slope into squares, shingle bundles, underlayment rolls, nails and ridge cap.",
        "Applies the estimator's own labour rate and reports whether the basis was national or local.",
      ],
      advantages: [
        "Uses US assemblies and terminology instead of masonry-first methods: studs, drywall, shingles.",
        "Every coverage constant is printed beside the quantity and can be overridden by the estimator.",
        "Refuses to invent a city labour index, so a quote never carries a fabricated local adjustment.",
      ],
      limits: [
        "Does not price material: quantities only, no retail or supplier rates.",
        "Labour is the estimator's own rate at the national baseline until a reviewed ZIP dataset exists.",
        "Framing counts exclude engineered lumber design, shear and hold-down requirements, and code checks.",
      ],
    },
  },
  {
    slug: "excavation",
    route: "/excavation",
    name: "Excavation Volumes",
    category: "sitework",
    questions: [
      {
        q: "Why is dug volume greater than the concrete footing volume?",
        a: "Trenches and pits require additional working space on each side so workers can position formwork, lay reinforcement, and ensure safe access. This increases the total excavated width.",
      },
      {
        q: "What is the bulking factor in soil excavation?",
        a: "Bulking accounts for the expansion in volume when undisturbed earth is broken up. Excavated loose spoil occupies significantly more volume in trucks and spoil heaps than in the ground.",
      },
      {
        q: "How does backfill volume affect disposal requirements?",
        a: "Backfill is the portion of excavated material returned and compacted around footings. Only the net surplus spoil that cannot be reused on site must be carted away in tippers.",
      },
      {
        q: "How are tipper truck loads calculated?",
        a: "The total loose cart-away volume is divided by nominal truck capacity and rounded up to the nearest whole integer, ensuring adequate hauling capacity is reserved.",
      },
      {
        q: "Can I enter custom working space allowances?",
        a: "Yes. Working space defaults to zero point three metres per side for footing construction, but can be set to zero for machine bulk cuts or increased for deeper shored trenches.",
      },
    ],
    article: {
      summary:
        "Excavation volume calculator for bank volume, bulked spoil, backfill and tipper disposal loads.",
      description:
        "Calculates true excavation volumes by accounting for necessary perimeter working space, soil bulking factors, backfill retention, and net cart-away volume converted to whole tipper loads for site groundwork planning.",
      functions: [
        "Computes net trench or pit plan area and overall excavated width including working space.",
        "Calculates undisturbed bank volume and bulked loose spoil volume across common soil classes.",
        "Determines backfill volume requirements and net surplus material for off-site disposal.",
        "Converts loose disposal volumes into tipper truck loads and equivalent cubic yards.",
      ],
      advantages: [
        "Prevents under-ordering muck-away trucks by distinguishing in-situ bank volume from bulked spoil.",
        "Incorporates realistic working space margins without assuming vertical trench walls match footing sizes.",
        "Reports output in both cubic metres and cubic yards for international estimating standards.",
      ],
      limits: [
        "Does not account for trench battering, benching or sheet piling in deep excavations.",
        "Groundwater dewatering, rock breaking plant and hazardous soil disposal fees are excluded.",
        "Site soil conditions must be verified through geotechnical investigation instead of visual inspection.",
      ],
    },
  },
  {
    slug: "site-clearance",
    route: "/site-clearance",
    name: "Site Clearance",
    category: "sitework",
    questions: [
      {
        q: "How is topsoil strip volume computed?",
        a: "Topsoil strip volume is calculated by multiplying site clearance area by the specified strip depth, producing in-situ bank volume that is then adjusted for organic soil bulking.",
      },
      {
        q: "Why does topsoil have a high bulking allowance?",
        a: "Topsoil contains loose organic matter and root networks that aerate significantly when stripped by a dozer or excavator, creating thirty percent volume expansion in spoil piles.",
      },
      {
        q: "What factors influence clearing machine productivity?",
        a: "Vegetation density determines daily output, ranging from two thousand square metres daily for light grass down to three hundred square metres for heavy tree and stump removal.",
      },
      {
        q: "How are required muck-away tipper loads estimated?",
        a: "Bulked topsoil volume is divided by nominal truck capacity and rounded up to whole numbers, preventing under-allocation of haulage vehicles during initial site possession.",
      },
      {
        q: "Can I adjust the strip depth to match project specifications?",
        a: "Yes. While one hundred and fifty millimetres is standard for residential and commercial building footprints, the depth input can be adjusted or set to zero for clearing without stripping.",
      },
    ],
    article: {
      summary:
        "Estimates site clearance area, machine operating days, stripped topsoil volume and cart-away.",
      description:
        "Assesses site preparation requirements before setting out work begins. Calculates machine clearing days based on vegetation class, alongside stripped topsoil volume, loose bulked spoil and required tipper haulage loads.",
      functions: [
        "Calculates site clearing surface area in both metric square metres and imperial square feet.",
        "Estimates required machine days across grass, light shrub, medium bush and heavy tree classifications.",
        "Computes undisturbed topsoil strip volume and loose volume applying thirty percent bulking.",
        "Determines the count of tipper lorry loads needed to cart stripped organic material away.",
      ],
      advantages: [
        "Links clearing timeline directly to vegetation density classes for realistic site mobilisation programmes.",
        "Separates area clearing productivity from topsoil cart-away logistics for itemised billing.",
        "Provides clear mathematical audit trail supporting bill of quantities groundwork preliminaries.",
      ],
      limits: [
        "Tree preservation orders, environmental permits and protected species surveys are not covered.",
        "Rock outcroppings, underground obstructions and buried concrete foundations require separate pricing.",
        "Tipping fees and municipal waste disposal tariffs vary by locality and are not included.",
      ],
    },
  },
  {
    slug: "scaffolding",
    route: "/scaffolding",
    name: "Scaffolding Quantities",
    category: "sitework",
    questions: [
      {
        q: "How is scaffolding face area determined?",
        a: "Face area is the total building perimeter covered multiplied by the working elevation height. This represents the primary billing quantity used by scaffold hire and erection contractors.",
      },
      {
        q: "What defines the number of lifts and bays?",
        a: "Lifts are vertical working levels calculated from height divided by lift spacing. Bays are horizontal modular divisions calculated from perimeter divided by bay length.",
      },
      {
        q: "How are standards, ledgers and boards counted?",
        a: "Standards are vertical tubes providing inner and outer support, two rows at every bay boundary, so 2 x (bays + 1). Ledgers span between standards: one tube per bay, per row, per lift. Transoms span the width at every standard position, once per lift. Decking boards are calculated per bay across every working lift.",
      },
      {
        q: "Why are facade ties included in the calculation?",
        a: "Facade ties anchor the scaffold structure securely to the permanent building fabric, preventing outward tipping or wind-induced instability in accordance with safety standards.",
      },
      {
        q: "Can I calculate rental costs over project duration?",
        a: "Yes. By supplying weekly hire rates per square metre and duration in weeks, the calculator computes complete hire charges across the specified deployment period.",
      },
    ],
    article: {
      summary:
        "Calculates scaffolding facade area, component piece counts and weekly equipment hire costs.",
      description:
        "Generates scaffolding schedules from perimeter and working height. Produces face area for hire billing alongside itemised counts of vertical standards, horizontal ledgers, deck boards and structural ties.",
      functions: [
        "Calculates gross scaffold face area in square metres and square feet for hire rate pricing.",
        "Determines required working lifts and modular bay spans from configurable site conventions.",
        "Estimates component tube counts for inner and outer standards, horizontal ledgers and ties.",
        "Computes weekly equipment hire totals based on area rates and specified hire duration.",
      ],
      advantages: [
        "Unifies square metre hire metrics with physical component counts for erectors and logistics.",
        "Allows full customization of bay widths, lift heights and board deck counts for system scaffolds.",
        "Includes building facade ties on standard anchor grids to promote safe site practice.",
      ],
      limits: [
        "Specialist design for loading bays, cantilevered fans, stair towers and debris netting is excluded.",
        "Foundation sole plate bearing capacity and ground settlement checks must be verified on site.",
        "Local regulatory scaffolding licences and pavement permits are not included.",
      ],
    },
  },
  {
    slug: "mobilisation",
    route: "/mobilisation",
    name: "Mobilisation Cost",
    category: "project",
    questions: [
      {
        q: "What costs are included in mobilisation?",
        a: "Mobilisation covers plant and equipment transport from yard to site across required round trips, together with initial site establishment including temporary offices, storage, and utilities.",
      },
      {
        q: "How is the haulage transport cost calculated?",
        a: "Haulage is calculated from one-way distance doubled for round trips, multiplied by the planned number of trips and the quoted freight rate per kilometre in your currency.",
      },
      {
        q: "What is the standard establishment percentage?",
        a: "Establishment allowances typically range from one to three percent of overall contract value for building works. The calculator provides a default of two point five percent with an optional floor.",
      },
      {
        q: "Why is a minimum establishment fee option provided?",
        a: "On small or compact contracts, a flat percentage may generate an allowance insufficient to cover baseline fencing and temporary power setup. The floor ensures fixed site costs remain covered.",
      },
      {
        q: "Are statutory permits and local tax included in the estimate?",
        a: "No. Statutory highway permits, oversized load escorts and local commercial tax assessments sit outside the calculation and must be accounted for according to your jurisdiction.",
      },
    ],
    article: {
      summary:
        "Estimates site mobilisation costs by combining haulage transport and site establishment allowances.",
      description:
        "Structures project mobilisation into transport logistics and site establishment. Calculates equipment haulage based on road distance and trips, alongside a contract percentage establishment allowance with a minimum fee floor.",
      functions: [
        "Computes haulage transport expenses based on round-trip road distance, trip frequency and rates.",
        "Applies a commercial establishment percentage against contract sum with minimum fee protection.",
        "Reports total mobilisation budget as both a monetary sum and a percentage of the total contract.",
        "Shows full arithmetic breakdown so transport assumptions and establishment allowances remain transparent.",
      ],
      advantages: [
        "Separates variable transport logistics from contract-scale site establishment allowances.",
        "Protects small projects from unrealistic establishment budgets using minimum monetary floors.",
        "Operates directly in the selected market currency without applying unverified foreign conversions.",
      ],
      limits: [
        "Local statutory taxes and municipal road permits must be evaluated per jurisdiction.",
        "Demobilisation and end-of-contract site clearance should be priced under separate preliminary lines.",
        "Does not provide haulier price indexation or fuel surcharge adjustments during project delivery.",
      ],
    },
  },
  {
    slug: "preliminaries",
    route: "/preliminaries",
    name: "Preliminaries Build-Up",
    category: "project",
    questions: [
      {
        q: "Why should preliminaries be built up instead of applying a lump percentage?",
        a: "A lump percentage obscures cost drivers. Time-related preliminary costs escalate directly when programmes are delayed, while fixed and percentage items behave independently.",
      },
      {
        q: "What are time-related preliminaries?",
        a: "Time-related preliminaries include site supervision payroll, temporary site office welfare facilities, and standing plant equipment that incur costs for every week on site.",
      },
      {
        q: "How are fixed and percentage items calculated?",
        a: "Insurance and performance bonds are calculated as percentages of the measured works value, while final site cleaning and handover allowances are budgeted as fixed one-off sums.",
      },
      {
        q: "Does this structure follow professional standard methods of measurement?",
        a: "Yes. Grouping preliminaries into time-related, fixed and percentage-based categories follows standard quantity surveying practice under international frameworks including NRM2 and BESMM4.",
      },
      {
        q: "How does contract duration affect total preliminary costs?",
        a: "Adjusting programme weeks automatically recalculates weekly staff, welfare and plant costs, illustrating the direct financial impact of schedule extensions.",
      },
    ],
    article: {
      summary:
        "Builds up itemised preliminaries across time-related, fixed and percentage-based project costs.",
      description:
        "Replaces vague percentage preliminaries with an itemised build-up. Distinguishes time-related site staff, welfare facilities and plant standing from fixed handover costs and percentage-based insurances and performance bonds.",
      functions: [
        "Itemises time-related expenses including supervisory staff, welfare facilities and plant hire.",
        "Calculates contract insurances and performance bonds as proportional shares of measured works.",
        "Incorporates one-off fixed allowances for site handover preparation and professional cleaning.",
        "Displays itemised cost schedules alongside preliminaries totals as a share of measured works.",
      ],
      advantages: [
        "Provides clear commercial defense during tender evaluation and client valuation meetings.",
        "Enables rapid financial modeling of programme delays by isolating time-sensitive weekly expenditure.",
        "Follows standard quantity surveying principles established in international measurement rules.",
      ],
      limits: [
        "Statutory planning fees, building control tariffs and local taxes must be added separately.",
        "Staff wage rates and welfare hire costs reflect user inputs instead of local market indices.",
        "Client-side financing charges, interest during construction and head-office overheads are excluded.",
      ],
    },
  },
];

export const ENGINE_FAQ_GROUPS: ToolFaqGroup[] = ENGINE_FAQ_ENTRIES.map(
  ({ article: _article, ...group }) => group,
);

/** Article bodies for the engine groups above, keyed by slug. */
export const ENGINE_FAQ_ARTICLES: Record<string, FaqArticle> =
  Object.fromEntries(
    ENGINE_FAQ_ENTRIES.map((group) => [group.slug, group.article]),
  );

export type EngineFaqCategory = FaqCategoryId;
