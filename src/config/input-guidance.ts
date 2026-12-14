/**
 * Plain-language guidance for calculator inputs.
 *
 * Why this exists: the concrete takeoff asked for "Mix cement parts", "Mix
 * sand parts" and "Mix coarse aggregate parts" with the placeholder "Specified
 * mix". A visitor who is not a tradesperson has no idea what a "part" is, and
 * three blank boxes that look like a test they are about to fail is where a
 * calculator loses them. The same is true of a wastage percentage, a cement bag
 * size or a steel content: the field is obvious to the person who wrote it and
 * opaque to the person who needs it.
 *
 * So the guidance lives here as data, keyed by a stable field key. The same key
 * renders the same words on every calculator, which is the point: a reader who
 * learns what "parts" means on the concrete page recognises it on the parapet
 * page, and no page invents its own explanation of the same quantity.
 *
 * Rules for the copy:
 *  - Say what the field is in ordinary words, then give one worked example.
 *  - Give a typical value where one honestly exists, so the field can be
 *    answered in one click instead of guessed.
 *  - Never quote a price or a tax rate. Those belong to the market book.
 *  - Never promise a design. A typical value is a starting point, not advice.
 */

export type GuidanceKey =
  // Concrete mix
  | "mix-cement-parts"
  | "mix-sand-parts"
  | "mix-coarse-aggregate-parts"
  | "cement-bag-size"
  | "concrete-waste-allowance"
  // Measured dimensions
  | "element-length"
  | "element-width"
  | "element-thickness"
  | "parapet-run"
  | "parapet-height"
  | "stem-thickness"
  | "steel-content"
  | "soil-type"
  | "stem-construction"
  | "footing-width-override"
  | "eaves-overhang"
  | "prop-grid"
  | "scaffold-height"
  | "scaffold-system"
  | "scaffold-bay"
  | "lighting-points"
  | "socket-points"
  | "beam-span"
  | "steel-rate"
  | "renovation-contingency"
  | "paint-coats"
  | "room-length"
  | "room-width"
  | "workers-on-site"
  | "days-on-site"
  | "paint-volume"
  | "paint-bucket-size"
  | "tile-size"
  | "tiles-per-box"
  | "adhesive-coverage"
  | "opening-area"
  | "identical-rooms"
  | "doors-count"
  | "windows-count"
  | "floors"
  | "floor-to-floor-height"
  | "wall-thickness"
  | "foundation-type"
  | "bearing-capacity"
  | "wall-or-column-load"
  | "coping-projection"
  | "movement-joints"
  // Shared allowances
  | "waste-allowance"
  | "render-thickness"
  // Bolted connections
  | "bolt-diameter"
  | "bolt-pitch"
  | "bolt-property-class"
  | "bolt-nut-factor"
  // Cladding
  | "cladding-cover-width"
  | "cladding-end-lap"
  // Decking
  | "deck-board-width"
  | "deck-gap"
  | "deck-joist-spacing"
  // Water storage
  | "tank-occupants"
  | "tank-litres-per-person"
  | "tank-days-storage"
  // Rate build-up
  | "rate-overhead-pct"
  | "rate-profit-pct"
  // Steel sections
  | "steel-mass-per-metre"
  // Light gauge steel framing
  | "steel-stud-section"
  | "steel-stud-spacing"
  | "steel-bridging-interval";

export interface FieldGuidance {
  key: GuidanceKey;
  /** The field name as the page labels it, for the helper's own heading. */
  label: string;
  /** What the field is, in ordinary language. One or two sentences. */
  what: string;
  /** A concrete example with a unit, so the shape of the answer is obvious. */
  example: string;
  /** A defensible starting value, offered as a one-click fill. */
  typical?: string;
  /**
   * Whether `typical` is a measurement or the key of a choice. A select's
   * typical value is an option key, so it is not a number.
   */
  typicalKind?: "number" | "choice";
  /** What goes wrong if the field is left empty or set badly. */
  why?: string;
  /** Unit label shown next to the typical chip. */
  unit?: string;
}

export const INPUT_GUIDANCE: Record<GuidanceKey, FieldGuidance> = {
  "mix-cement-parts": {
    key: "mix-cement-parts",
    label: "Cement parts",
    what: "The number of cement parts in the concrete mix. A mix is written as cement : sand : aggregate, so 1:2:4 means one part cement, two parts sand and four parts aggregate. The parts are scoops or buckets of the same size, not bags.",
    example: "For 1:2:4, enter 1 here, 2 for sand and 4 for aggregate.",
    typical: "1",
    why: "Left blank, the takeoff cannot work out how much cement the pour needs and refuses to calculate.",
  },
  "mix-sand-parts": {
    key: "mix-sand-parts",
    label: "Sand parts",
    what: "The number of sand parts in the mix ratio. Sand is the fine aggregate that fills the gaps between the coarse stones.",
    example: "For 1:2:4, enter 2.",
    typical: "2",
    why: "Left blank, the sand quantity cannot be derived from the concrete volume.",
  },
  "mix-coarse-aggregate-parts": {
    key: "mix-coarse-aggregate-parts",
    label: "Coarse aggregate parts",
    what: "The number of coarse aggregate parts in the mix ratio: the crushed stone or granite that gives concrete its strength.",
    example: "For 1:2:4, enter 4.",
    typical: "4",
    why: "Left blank, the aggregate quantity cannot be derived from the concrete volume.",
  },
  "cement-bag-size": {
    key: "cement-bag-size",
    label: "Cement bag size",
    what: "The weight of one bag of cement where you are buying it. Bags are sold as 50 kg, 25 kg or 40 kg depending on the country and the brand.",
    example:
      "A Nigerian merchant usually sells 50 kg bags; a German merchant usually sells 25 kg bags.",
    typical: "50",
    unit: "kg",
    why: "A bag count taken from the wrong pack size sends you to the merchant for the wrong number of bags.",
  },
  "concrete-waste-allowance": {
    key: "concrete-waste-allowance",
    label: "Additional allowance",
    what: "Extra concrete allowed for spillage, uneven ground and the bit left in the mixer. It is a percentage of the measured volume.",
    example:
      "Enter 5 for five percent extra, which is the usual allowance on a slab.",
    typical: "5",
    unit: "%",
    why: "Zero allowance usually means a short pour and a cold joint while somebody runs for more cement.",
  },
  "element-length": {
    key: "element-length",
    label: "Length",
    what: "The overall length of the element you are pouring, measured along its longest side.",
    example: "A slab 6 m long: enter 6 with metres selected.",
    why: "This is one of the three dimensions the whole takeoff is multiplied from.",
  },
  "element-width": {
    key: "element-width",
    label: "Width",
    what: "The width of the element, measured across the shorter side of the same face as the length.",
    example: "A slab 4.5 m wide: enter 4.5 with metres selected.",
  },
  "element-thickness": {
    key: "element-thickness",
    label: "Thickness",
    what: "The depth of the concrete itself: slab thickness, beam depth or column side. This is the dimension that most often decides how much concrete you buy.",
    example:
      "A 150 mm slab: enter 150 with millimetres selected, or 0.15 with metres.",
    why: "A thickness entered in the wrong unit is the single largest source of a wrong concrete order.",
  },
  "parapet-run": {
    key: "parapet-run",
    label: "Parapet run",
    what: "The length of parapet you are building, measured along the edge of the roof, terrace or balcony, corner to corner.",
    example: "A roof edge 12 m long: enter 12 with metres selected.",
    why: "Every quantity on the page is derived from this run multiplied by the height.",
  },
  "parapet-height": {
    key: "parapet-height",
    label: "Parapet height",
    what: "How far the parapet stands above the finished roof or deck surface. Do not include any upstand hidden below the waterproofing.",
    example:
      "A guard-height parapet: about 1.0 m. A waterproofing upstand: about 0.15 m.",
    why: "Height drives the wall area, and on a masonry parapet it is also what makes the section a structural question.",
  },
  "stem-thickness": {
    key: "stem-thickness",
    label: "Stem thickness",
    what: "The thickness of the parapet wall itself. Leave it blank to use the usual thickness for the typology you chose.",
    example: "A 9-inch block wall is 225 mm; a cast parapet is usually 150 mm.",
    typical: "225",
    unit: "mm",
  },
  "steel-content": {
    key: "steel-content",
    label: "Steel content",
    what: "Kilograms of reinforcement per cubic metre of concrete. Use the figure on the engineer's drawing or bar schedule where you have one; the default is a stated assumption, not a design.",
    example:
      "Ordinary parapet and edge beam detailing lands around 90 to 110 kg per cubic metre.",
    typical: "90",
    unit: "kg/m³",
    why: "This drives the bar count, so an engineer's schedule should always replace the assumption.",
  },
  "coping-projection": {
    key: "coping-projection",
    label: "Coping projection",
    what: "How far the coping overhangs the wall on each side. The overhang is what makes water drip clear of the face instead of running back into the joint.",
    example: "A 25 mm projection each side is a common detail.",
    typical: "25",
    unit: "mm",
  },
  "movement-joints": {
    key: "movement-joints",
    label: "Movement joints",
    what: "The distance between movement joints along the run. A long wall needs somewhere to move, or it cracks where it wants to.",
    example:
      "Joints at 6 m centres on a 12 m run means one joint inside the run.",
    typical: "6",
    unit: "m",
  },
  "waste-allowance": {
    key: "waste-allowance",
    label: "Waste allowance",
    what: "Extra material allowed for cutting, breakage and site loss, as a percentage of the measured quantity.",
    example:
      "Enter 5 for five percent, the usual allowance on blockwork and boards.",
    typical: "5",
    unit: "%",
  },
  "render-thickness": {
    key: "render-thickness",
    label: "Render thickness",
    what: "The thickness of the render coat. Two coats are usually about 15 mm in total, not 15 mm each.",
    example: "A 15 mm finish coat: enter 15 with millimetres selected.",
    typical: "15",
    unit: "mm",
  },
  "soil-type": {
    key: "soil-type",
    label: "Soil type",
    what: "The ground the wall holds back, described as you would describe it on site.",
    example:
      "A wall against firm natural ground is stable soil. Ground that runs through your fingers when dry is loose sand.",
    why: "The soil decides how hard the ground pushes sideways, and the recommended footing width follows from it. If nobody has looked at the ground, treat the footing as provisional.",
  },
  "stem-construction": {
    key: "stem-construction",
    label: "Stem construction",
    what: "What the upright part of the wall is built from: blocks with a concrete core, or concrete poured in place.",
    example:
      "A garden wall 1 m high is usually blocks. A wall holding a driveway up is usually poured concrete.",
    typical: "block",
    typicalKind: "choice",
    why: "It changes the material list completely: blocks and mortar on one side, concrete, steel and formwork on the other.",
  },
  "footing-width-override": {
    key: "footing-width-override",
    label: "Footing width override",
    what: "The footing width you want to use, if it differs from the one the page recommends for the soil.",
    example:
      "Leave it empty to accept the recommendation. Enter 0.9 if the drawing says 900 mm.",
    why: "Anything you enter is shown as your figure, not as the recommendation, so a drawing can correct the page without hiding it.",
  },
  "eaves-overhang": {
    key: "eaves-overhang",
    label: "Eaves overhang width",
    what: "How far the roof edge sticks out past the wall, measured horizontally from the wall face to the fascia.",
    example:
      "A 600 mm overhang is the common domestic detail; 900 mm is used on wider eaves.",
    typical: "600",
    why: "The overhang is the soffit width, so it decides the soffit area and the gutter run, not the roof covering.",
  },
  "prop-grid": {
    key: "prop-grid",
    label: "Prop grid spacing",
    what: "The distance between prop lines in both directions, measured centre to centre.",
    example:
      "The domestic default is 1.2 m in both directions. Leave it empty to use the grid the slab design uses.",
    typical: "1.2",
    unit: "m",
    why: "Props are counted at the intersections of this grid, so a tighter grid means more props, more bearers and less clear floor to work in.",
  },
  "scaffold-height": {
    key: "scaffold-height",
    label: "Scaffold height",
    what: "The height from the ground to the top working platform, measured up the face.",
    example:
      "A single storey house needs about 4 m; a two storey wall to the eaves is around 6 m.",
    typical: "6",
    unit: "m",
    why: "The height sets the number of lifts, which multiplies the standards, ledgers, transoms and boards for the same run.",
  },
  "scaffold-system": {
    key: "scaffold-system",
    label: "Scaffold system",
    what: "What the frame is built from: steel tube and fittings, or lashed bamboo poles.",
    example:
      "Choose steel for a long hire on a commercial site. Bamboo is common on residential work across West Africa.",
    typical: "tube",
    typicalKind: "choice",
    why: "The geometry is the same either way, but the materials, the fixings and the way the price is built change completely.",
  },
  "scaffold-bay": {
    key: "scaffold-bay",
    label: "Bay length",
    what: "The distance between one standard and the next along the face.",
    example:
      "2.4 m bays suit 2.4 m boards with no cutting. Shorter bays carry more load but use more tube.",
    typical: "2.4",
    unit: "m",
    why: "Bays decide how many standards, transoms and boards the run needs, so this is the single biggest lever on the frame count.",
  },
  "lighting-points": {
    key: "lighting-points",
    label: "Lighting points",
    what: "Every light that needs its own wiring point, counted the way an electrician would count them.",
    example:
      "A three-bedroom flat is commonly 10 to 16 points: one per room, one per corridor, plus outside lights.",
    why: "Points drive cable, conduit and boxes. Counting rooms rather than fittings is the usual cause of a short order.",
  },
  "socket-points": {
    key: "socket-points",
    label: "Socket and outlet points",
    what: "Every socket, switch spur and appliance outlet that needs a point, including outdoor and dedicated circuits.",
    example:
      "Count two double sockets per bedroom, plus kitchen appliance outlets and any pump or air conditioner.",
    why: "Each point is a box, a drop of conduit and a share of cable, so the count matters more than the room size.",
  },
  "beam-span": {
    key: "beam-span",
    label: "Span length",
    what: "The clear distance the beam has to cross between its supports, not the length of steel you buy.",
    example:
      "A beam sitting on two walls 4 m apart has a 4 m span, even though the steel ordered is longer.",
    why: "Span is what the section has to carry. Ordering by the steel length rather than the span is a common and expensive mix-up.",
  },
  "steel-rate": {
    key: "steel-rate",
    label: "Steel rate per tonne",
    what: "What your supplier charges for a tonne of the section you chose.",
    example:
      "Leave it empty to see the tonnage and section only, and enter the rate when a quote comes back.",
    why: "The page will not invent a market rate. Without your figure it reports the weight and leaves the money blank.",
  },
  "renovation-contingency": {
    key: "renovation-contingency",
    label: "Contingency",
    what: "An allowance you add for what nobody can see until the walls are open.",
    example:
      "Ten to fifteen percent is common on an older building; a cosmetic refresh needs less.",
    typical: "10",
    why: "It is carried as your own allowance and labelled that way, so it is never mistaken for a measured quantity.",
  },
  "paint-coats": {
    key: "paint-coats",
    label: "Coats",
    what: "How many times the surface is painted, not how many tins you buy. One coat is a sealer or a refresh, two is the normal finish on a prepared wall, three covers a strong colour change or a repair.",
    example: "A bedroom repainted the same colour: 2 coats.",
    typical: "2",
    why: "Each extra coat adds paint, so the tins you buy rise with the number of coats, not with the wall area.",
  },
  "room-length": {
    key: "room-length",
    label: "Room length",
    what: "The longer internal wall of the room, measured wall face to wall face on the finished surface. Measure it, do not read it from a drawing that still shows blockwork.",
    example: "A 4.2 m by 3.6 m bedroom: length 4.2 m.",
    typical: "4",
    unit: "m",
    why: "Length times width is the area everything else is worked out from, so a wrong length moves every quantity on the page.",
  },
  "room-width": {
    key: "room-width",
    label: "Room width",
    what: "The shorter internal wall of the same room, measured the same way as the length. If the room is not a rectangle, split it into rectangles and price them one at a time.",
    example: "The same 4.2 m by 3.6 m bedroom: width 3.6 m.",
    typical: "3.6",
    unit: "m",
    why: "Width completes the area. On an L-shaped room a single width understates the work by the area of the leg you left out.",
  },
  "workers-on-site": {
    key: "workers-on-site",
    label: "Workers on site",
    what: "How many people will be working on this job at the same time. It is used for the labour line and for consumables that are shared between fitters.",
    example: "Two fitters on a two-day ceiling: 2.",
    typical: "2",
    why: "The number is people, not hours. Days are entered separately, so doubling it to mean a longer job doubles the labour.",
  },
  "days-on-site": {
    key: "days-on-site",
    label: "Days on site",
    what: "How many working days the crew expects to be on this job. Plant and tools are usually hired by the day, so this is what the hire and labour lines multiply.",
    example: "A single room ceiling: 2 days.",
    typical: "2",
    why: "It is working days, not calendar days. A weekend in the middle of the job does not add to the hire unless the plant stays on site.",
  },
  "paint-volume": {
    key: "paint-volume",
    label: "Paint quantity",
    what: "The litres of paint you already have, when you are pricing a top-up rather than a full job. Leave it empty and the page works the litres out from the area and the coats.",
    example: "Half a 20 litre drum left over: 10.",
    unit: "L",
    why: "Filling this in replaces the calculated volume. It does not add to it, so do not enter the litres you expect the job to need.",
  },
  "paint-bucket-size": {
    key: "paint-bucket-size",
    label: "Paint bucket size",
    what: "The tin size you can actually buy. Paint is sold in fixed tins, so the litres a job needs get rounded up to whole tins of this size.",
    example: "A paint sold in 4 L, 10 L and 20 L tins: pick the 20 L.",
    why: "A tin size the shop does not stock gives a tidy litres figure and a shopping list you cannot fill.",
  },
  "tile-size": {
    key: "tile-size",
    label: "Tile size",
    what: "The width and height of one tile, as printed on the box. A 600 by 600 tile is not the same purchase as a 300 by 300, even though both cover the same floor.",
    example:
      "A 600 mm by 600 mm floor tile: width 600, height 600, millimetres selected.",
    why: "Tile size decides how many tiles cover the area and how many boxes you buy, because boxes are packed by piece, not by area.",
  },
  "tiles-per-box": {
    key: "tiles-per-box",
    label: "Tiles per box",
    what: "How many tiles the supplier packs in one box. It is printed on the box, and it changes from one range to another even within the same shop.",
    example:
      "A 600 by 600 porcelain range often packs 4 tiles, which is 1.44 m² of floor.",
    typical: "4",
    why: "Boxes are what you buy. With the wrong count you either pay for tiles you do not need or stop short with a floor half laid.",
  },
  "adhesive-coverage": {
    key: "adhesive-coverage",
    label: "Adhesive coverage",
    what: "How many square metres one bag of tile adhesive covers at the trowel size the tile needs. Larger tiles need a deeper bed, so they cover less.",
    example:
      "A 20 kg bag at a 6 mm bed covers about 5 m²; a 10 mm bed for a large tile covers about 3 m².",
    typical: "5",
    unit: "m²/bag",
    why: "Coverage decides the bag count. Quoting the bag's best-case figure on a large tile leaves you short mid-job.",
  },
  "opening-area": {
    key: "opening-area",
    label: "Door and window opening area",
    what: "The total area of the doors and windows in the walls you are measuring, so the tiling or painting skips them instead of covering them twice.",
    example:
      "One door 0.9 m by 2.1 m plus a window 1.2 m by 1.2 m: about 3.3 m² in total.",
    why: "Openings are deducted from the wall area. Leaving them in overstates the tiles or paint by the area of every door and window in the room.",
  },
  "identical-rooms": {
    key: "identical-rooms",
    label: "Number of identical rooms",
    what: "How many rooms have exactly the same dimensions. Set it once instead of measuring the same bedroom three times.",
    example: "Three identical bedrooms: enter 3, having measured one.",
    typical: "1",
    why: "It multiplies the whole room, so a room that is only roughly the same size should be measured on its own line.",
  },
  "doors-count": {
    key: "doors-count",
    label: "Doors",
    what: "How many doors are in the walls you are measuring. Each one is an opening that is deducted from the wall area.",
    example: "A bedroom with one door to the corridor: 1.",
    typical: "1",
    why: "Counted doors remove their area from the wall. A door left in the count adds paint or tiles for a surface that is not there.",
  },
  "windows-count": {
    key: "windows-count",
    label: "Windows",
    what: "How many windows are in the walls you are measuring, counted the same way as doors.",
    example: "A living room with two windows: 2.",
    why: "Each window is deducted from the wall area. Wide windows make a large difference on a small room.",
  },
  floors: {
    key: "floors",
    label: "Number of floors",
    what: "How many floors the building has above the ground floor level you are measuring from.",
    example: "A ground plus two storey house: 2.",
    typical: "1",
    why: "It multiplies the floor area and the wall area, so a bungalow entered as two floors doubles the whole estimate.",
  },
  "floor-to-floor-height": {
    key: "floor-to-floor-height",
    label: "Floor-to-floor height",
    what: "The vertical distance from one finished floor level to the next, which includes the structure and the screed, not just the clear room height.",
    example:
      "A 3.0 m floor-to-floor gives about 2.7 m of clear room once slab and finishes are in.",
    typical: "3",
    unit: "m",
    why: "It sets the wall area on every floor. Using the clear room height instead of the floor-to-floor understates the walls and the blockwork.",
  },
  "wall-thickness": {
    key: "wall-thickness",
    label: "External wall thickness",
    what: "The total thickness of the external wall as built, including any cavity, insulation or render that is part of the wall.",
    example: "A 225 mm block wall with 15 mm render each side: about 255 mm.",
    typical: "225",
    unit: "mm",
    why: "Thickness is what turns wall area into blocks or concrete. A single-skin figure used on a cavity wall understates the material.",
  },
  "foundation-type": {
    key: "foundation-type",
    label: "Foundation type",
    what: "What the foundation carries. A strip footing runs under a wall, a pad footing sits under a column, and a raft is one slab under the whole footprint.",
    example:
      "A bungalow with block walls: strip. A framed building on columns: pad. Soft ground across the whole plan: raft.",
    why: "The three types are sized by different rules, so the same load gives a very different trench and concrete volume.",
  },
  "bearing-capacity": {
    key: "bearing-capacity",
    label: "Bearing capacity",
    what: "The pressure the ground can carry, from a soil report or a site test. It is the figure that decides the footing area for a given load.",
    example:
      "A firm sandy site might be tested at 150 kN/m²; soft clay can be a fraction of that.",
    why: "Halving the bearing capacity roughly doubles the footing area and the concrete, so a guessed figure can be out by a whole lorry load.",
  },
  "wall-or-column-load": {
    key: "wall-or-column-load",
    label: "Wall or column load",
    what: "The load the foundation has to carry, per metre of wall or at the base of a column, including the structure above it.",
    example:
      "A single storey block wall on a strip footing is commonly in the tens of kN per metre; a two storey column load is far larger.",
    why: "It is the other half of the footing size calculation. A load taken from the wrong floor, or per foot instead of per metre, changes the footing.",
  },

  "steel-stud-section": {
    key: "steel-stud-section",
    label: "Stud section",
    what: "The cold-formed C-section used for the studs: its web depth, flange width, lip and steel thickness. In North America it is named the SSMA way, for example 362S162-54.",
    example:
      "362S162-54 is a 3-5/8 in web, 1-5/8 in flange and 54 mil steel. C 100 x 50 x 10 x 1.2 is a 100 mm web, 50 mm flange, 10 mm lip and 1.2 mm steel.",
    why: "It sets the cut length deductions, the mass per metre and the track that fits it. Whether it is strong enough is a design decision for the engineer or the manufacturer's tables.",
  },
  "steel-stud-spacing": {
    key: "steel-stud-spacing",
    label: "Stud centres",
    what: "The distance from the centre of one stud to the centre of the next along the wall.",
    example:
      "16 or 24 in in North America; 400, 450 or 600 mm in metric markets. Load-bearing walls are often closer than partitions.",
    why: "It sets the stud count and must suit the board edges, which usually land on a stud every 600 mm (24 in) or less.",
  },
  "steel-bridging-interval": {
    key: "steel-bridging-interval",
    label: "Bridging interval",
    what: "The vertical distance between rows of bridging, the strap or channel that braces studs against twisting.",
    example: "A row about every 1.2 m (4 ft) of stud height is a common detail.",
    why: "It sets how many rows of strap, channel, blocks and clips are counted. The detail itself comes from the engineer or the manufacturer.",
  },
  "bolt-diameter": {
    key: "bolt-diameter",
    label: "Bolt diameter",
    what: "The nominal thread diameter of the bolt, the size it is called by rather than the width across the flats.",
    example: "An M20 bolt: enter 20.",
    why: "The stress area, and so the preload, is derived from this diameter and the pitch.",
  },
  "bolt-pitch": {
    key: "bolt-pitch",
    label: "Thread pitch",
    what: "The distance between adjacent threads. Leave it blank for the standard coarse pitch of that diameter.",
    example: "M20 coarse is 2.5 mm; a fine M20 x 1.5 would be entered as 1.5.",
  },
  "bolt-property-class": {
    key: "bolt-property-class",
    label: "Property class",
    what: "The strength grade stamped on the bolt head, which sets its proof stress.",
    example: "8.8 is the common structural grade; 10.9 is high strength.",
    why: "Two bolts of the same size carry very different loads at 4.6 and 10.9.",
  },
  "bolt-nut-factor": {
    key: "bolt-nut-factor",
    label: "Nut factor",
    what: "The friction factor that turns preload into torque. It depends on lubrication, not on the bolt.",
    example: "0.20 as-received, 0.16 waxed, 0.12 lubricated.",
    why: "Assuming 0.20 on a lubricated bolt over-torques the joint.",
    typical: "0.2",
  },
  "cladding-cover-width": {
    key: "cladding-cover-width",
    label: "Cover width",
    what: "The width one sheet actually covers once its side lap is made, not its overall width.",
    example: "A 1,000 mm sheet with a 40 mm side lap covers 960 mm.",
    typical: "1000",
  },
  "cladding-end-lap": {
    key: "cladding-end-lap",
    label: "End lap",
    what: "The overlap where one sheet meets the next in a vertical run.",
    example: "150 mm is common for a roof pitch above 15 degrees.",
    typical: "150",
  },
  "deck-board-width": {
    key: "deck-board-width",
    label: "Board face width",
    what: "The visible face width of one decking board, before the gap.",
    example: "A 145 mm board: enter 145.",
    typical: "145",
  },
  "deck-gap": {
    key: "deck-gap",
    label: "Gap between boards",
    what: "The drainage and expansion gap left between board edges.",
    example: "5 mm for dry timber, 3 mm for wet timber that will shrink.",
    typical: "5",
  },
  "deck-joist-spacing": {
    key: "deck-joist-spacing",
    label: "Joist centres",
    what: "The distance from the centre of one joist to the next.",
    example: "400 mm is standard for a domestic deck.",
    typical: "400",
  },
  "tank-occupants": {
    key: "tank-occupants",
    label: "Occupants",
    what: "The number of people the stored water has to serve.",
    example: "A household of five: enter 5.",
    typical: "5",
  },
  "tank-litres-per-person": {
    key: "tank-litres-per-person",
    label: "Litres per person per day",
    what: "The daily water use assumed per person, covering drinking, cooking, washing and sanitation.",
    example:
      "120 litres is a common design figure where there is piped supply.",
    why: "The whole requirement is this figure multiplied by people and days.",
    typical: "120",
  },
  "tank-days-storage": {
    key: "tank-days-storage",
    label: "Days of storage",
    what: "How many days of normal use the tank has to cover between deliveries or supply interruptions.",
    example: "Two days where a tanker can reach you; more where it cannot.",
    typical: "2",
  },
  "rate-overhead-pct": {
    key: "rate-overhead-pct",
    label: "Overheads",
    what: "Site overheads and administration as a percentage of the direct cost.",
    example: "10 percent covers supervision, site power and small plant.",
    typical: "10",
  },
  "rate-profit-pct": {
    key: "rate-profit-pct",
    label: "Profit",
    what: "The margin added on top of direct cost plus overheads.",
    example: "10 percent is a common tender margin on building work.",
    typical: "10",
  },
  "steel-mass-per-metre": {
    key: "steel-mass-per-metre",
    label: "Mass per metre",
    what: "The mass of one metre of the section, as published in the section tables.",
    example: "A 203 x 133 x 30 UB is 30 kg/m: enter 30.",
    typical: "30",
  },
};

export function guidanceFor(key: GuidanceKey): FieldGuidance {
  return INPUT_GUIDANCE[key];
}

/**
 * The mix ratios a specification actually names, so a reader can pick one
 * instead of being asked to translate a drawing into three numbers.
 */
export interface MixPreset {
  key: string;
  /** The ratio as it is written on a drawing. */
  ratio: string;
  /** Cement, sand, aggregate parts in that order. */
  parts: [string, string, string];
  use: string;
}

export const MIX_PRESETS: MixPreset[] = [
  {
    key: "1:1.5:3",
    ratio: "1 : 1.5 : 3",
    parts: ["1", "1.5", "3"],
    use: "Strong concrete, about C25: suspended slabs, columns and beams.",
  },
  {
    key: "1:2:4",
    ratio: "1 : 2 : 4",
    parts: ["1", "2", "4"],
    use: "The usual structural mix, about C20: footings, slabs on grade, general work.",
  },
  {
    key: "1:3:6",
    ratio: "1 : 3 : 6",
    parts: ["1", "3", "6"],
    use: "Lean concrete, about C10: blinding under a slab, mass fill.",
  },
  {
    key: "1:4:8",
    ratio: "1 : 4 : 8",
    parts: ["1", "4", "8"],
    use: "Very lean concrete for oversite fill where strength is not the driver.",
  },
];

export const DEFAULT_MIX_PRESET = "1:2:4";

/** The preset matching a set of parts, so a typed mix still selects its ratio. */
export function mixPresetForParts(
  cement: string,
  sand: string,
  aggregate: string,
): MixPreset | undefined {
  const asNumber = (value: string) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  };
  const c = asNumber(cement);
  const s = asNumber(sand);
  const a = asNumber(aggregate);
  if (c === null || s === null || a === null) return undefined;
  if (c <= 0) return undefined;
  return MIX_PRESETS.find((preset) => {
    const [pc, ps, pa] = preset.parts.map(Number);
    // Ratios are compared as proportions, so 2:4:8 matches 1:2:4.
    return Math.abs(s / c - ps / pc) < 0.01 && Math.abs(a / c - pa / pc) < 0.01;
  });
}

/**
 * Whether a stated mix is sane enough to calculate from. A mix with no cement,
 * or with parts outside 1 to 12, is a typo rather than a specification.
 */
export function mixProblem(
  cement: string,
  sand: string,
  aggregate: string,
): string | null {
  const values = [cement, sand, aggregate].map((value) => Number(value));
  if (values.some((n) => !Number.isFinite(n) || n <= 0)) {
    return "Enter the mix as three positive parts, for example 1 : 2 : 4.";
  }
  if (values.some((n) => n > 12)) {
    return "A mix part above 12 is almost certainly a typo. Check the ratio on the drawing.";
  }
  return null;
}
