/**
 * The article body behind each FAQ group.
 *
 * The questions answer one thing at a time, which a reader wants when
 * they are checking a figure. This is the long form: what the tool is, what it
 * actually calculates, why it is worth using, and what it deliberately refuses
 * to do. Rendered at /faq/:slug next to the group's own questions, so one page
 * holds description, function, advantage, limits and answers.
 *
 * Same rule as the question copy: nothing here invents a coverage rate, a price
 * or a design claim. If a tool does not price something, the limits say so.
 */

import { ENGINE_FAQ_ARTICLES } from "@/config/engine-faqs";
import { RENOVATION_FAQ_ARTICLES } from "@/config/faq-renovation";

export interface FaqArticle {
  /** One sentence standfirst under the page title. */
  summary: string;
  /** "What it is" */
  description: string;
  /** "What it calculates": three or more concrete steps. */
  functions: string[];
  /** "Why contractors use it" */
  advantages: string[];
  /** "What it leaves out" */
  limits: string[];
}

export const FAQ_ARTICLES: Record<string, FaqArticle> = {
  "slab-prop-formwork-calculator": {
    summary:
      "Counts the Acrow props, deck, bearers and column restraint for slabs, beams and columns, bought or rented.",
    description:
      "A suspended slab, its beams and its columns are cast in temporary formwork carried on adjustable steel props. This tool works the takeoff from the sizes and spacings you choose, picks the Acrow prop size for your headroom, screens the load on each prop, and prices every line from the shared material database, as a purchase or as daily or weekly hire.",
    functions: [
      "Counts slab props at every grid intersection, edges included, and beam props along each run with one at both ends.",
      "Picks the smallest BS 4074 prop size for the height each prop stands at, after the deck, bearers and forkhead.",
      "Checks the wet concrete load per prop against your supplier's working load or a published capacity table at that height.",
      "Counts plywood, marine boards or steel panels, bearers, joists, push-pull props, column clamps and release oil.",
      "Prices reusable steel items bought or hired, and compares buy, daily hire, weekly hire and bamboo poles.",
    ],
    advantages: [
      "Slab props use the same grid geometry as the quick slab takeoff and the suspended slab design calculator.",
      "Purchase prices and hire rates are separate price book entries, so the buy-or-rent comparison uses real quotes.",
      "A saved estimate imports into BOQ Studio under Concrete Works with its rates.",
    ],
    limits: [
      "This is a takeoff with a screening load check, not a propping design. Bracing, bearer sizes and striking time are temporary works decisions.",
      "Hire rates are supplier quotes; FRELUX does not survey them, so they show an entry box until recorded.",
      "Concrete, reinforcement, pumps and labour are outside the list. Tax is reported as not determined.",
    ],
  },
  "external-scaffolding-calculator": {
    summary:
      "Sizes the access scaffold for one elevation in steel tube and fitting or in lashed bamboo, with the deck, ties and netting.",
    description:
      "Scaffold is hired by face area and counted by the piece, so both figures are needed: the area a hire rate is applied to, and the standards, ledgers, transoms, boards and ties an erector handles. The frame geometry comes from the shared FRELUX scaffold engine, and the members are then mapped to the material of the system you choose, steel tube and couplers or bamboo poles and lashings.",
    functions: [
      "Works the face area from the run length and height you enter, and the lifts and bays from your lift height and bay length.",
      "Counts standards, ledgers, transoms, boards and wall ties with the same engine the temporary works takeoff calls.",
      "Converts the frame into cut lengths: standards at full height, ledgers at one bay, transoms at the deck width.",
      "Maps the frame to bamboo when you choose it, adding a second pole wherever a standard is taller than the 6 m pole stock and counting a lashing at every joint.",
      "Prices tube, couplers, boards, ties, poles, lashings, planks and netting from the market material book, and leaves any unconfigured line for your own supplier price.",
    ],
    advantages: [
      "Bamboo is a first-class option with its own material list, because on many West African sites it is the standard access method.",
      "The same engine serves the exterior finishing calculators, so a plastering or painting job and its scaffold cannot disagree about the elevation.",
      "Face area, member counts and money are shown separately, so a hire desk and an erector each read the figure they work with.",
    ],
    limits: [
      "This is an access scaffold takeoff, not a scaffold design. Tie patterns, bracing, loading and foundation belong to a competent person or a temporary works designer.",
      "Hire charges and labour are not included. The total is the material value of the list.",
      "Bamboo is not a designed structural system with a published capacity, so it is priced as the access method it is and not as a substitute for a designed frame on tall or exposed elevations.",
      "Netting is priced as debris netting by area and does not model wind loading.",
    ],
  },
  "borehole-water-system": {
    summary:
      "Sizes the well, the pump, the treatment train, the tank and the stand that carries it.",
    description:
      "A borehole is a chain of decisions that all have to agree: hole depth, drawdown under pumping, storage against the morning peak, treatment, and what holds the tank up. The tool works that chain on the numbers you enter and shows every step it took.",
    functions: [
      "Sizes casing, slotted screen, gravel pack and sanitary seal from the annular volume of the drilled hole.",
      "Estimates drawdown, sets the pump below the pumping water level and works riser friction by Hazen Williams.",
      "Turns head and flow into a motor rating, and warns when the duty needs more than the largest stocked size.",
      "Sizes storage against the morning peak plus a reserve, then rounds to a tank that is sold.",
      "Designs the stand under the tank: pads, ring beam, piers or columns, and a wind check with the tank empty.",
    ],
    advantages: [
      "Pump, tank and stand are sized together, so a tank the pump cannot fill or a stand that cannot carry the tank is caught before pouring.",
      "Assumptions are labelled: presumed bearing, modelled strata, a wind speed that is a market figure not a site study.",
      "Quantities are separate from money, so the same estimate travels between markets.",
    ],
    limits: [
      "Geology is modelled from depth and aquifer type, not logged from the hole.",
      "Structural quantities are a bill, not a signed design; the ring beam, pads and columns still need an engineer.",
      "Water quality is judged against standard limits from the figures you enter, not from a sample.",
    ],
  },

  "wallpaper-calculator": {
    summary:
      "Plans wallpaper rolls or mural panels from measured walls, product dimensions, pattern repeat and your own budget inputs.",
    description:
      "A wallpaper order starts with the wall, but the quantity depends on the product width, roll length, pattern match and the cuts that fit within each roll. This calculator works from those details and shows how the estimate is assembled, while keeping wall area and full height drops distinct.",
    functions: [
      "Counts full height drops across each wall from its measured width and the product width.",
      "Calculates cut lengths from wall height, trimming allowance and the pattern repeat you enter.",
      "Packs cut lengths against usable roll length, then rounds to whole rolls or priced packages.",
      "Estimates fixed mural panels separately, using their dimensions and panels per priced set.",
      "Shows opening area as a deduction while retaining full height drops across the wall for ordering.",
    ],
    advantages: [
      "Product dimensions and pattern repeat remain visible inputs, not hidden market assumptions.",
      "The roll takeoff and wall area are reported separately, so an opening deduction cannot conceal the ordering method.",
      "Material and fitting prices are entered by the user and are not labelled as live supplier prices.",
      "Multiple walls, package formats and mural panels can be planned in one estimate.",
    ],
    limits: [
      "It does not create a full installer cutting plan or use the positions of doors and windows to recover offcuts.",
      "Pattern direction, batch matching, substrate preparation and product hanging instructions require product and site checks.",
      "Example roll presets are not universal standards; verify usable dimensions on the package.",
      "Prices and fitting rates are manual inputs, not verified market data, and tax is not inferred.",
    ],
  },
  "window-blinds": {
    summary:
      "Prices a schedule of window blinds per window and per square metre, with the minimum charge and the waste allowance shown.",
    description:
      "Blinds are sold on two rules at once: a rate per square metre and a minimum charge per window that overrides it on small openings. Add the fabric that is cut away to clear the hardware and line up a pattern, and the rate on the shop wall stops predicting the invoice. The calculator prices each opening from its measured width and drop, applies the type's waste allowance, lifts the result to the market minimum, then totals the schedule.",
    functions: [
      "Converts the measured opening, in feet or metres, into square metres before any price is applied.",
      "Applies the waste allowance for that blind type, larger for folded fabric than for rigid slats.",
      "Prices the window from the market rate, then lifts it to the minimum charge per window when the opening is small.",
      "Multiplies by the count on each row and adds fitting, extras and the grade the job is specified in.",
      "Totals the schedule and reports a blended rate per square metre alongside the individual window prices.",
    ],
    advantages: [
      "The result is per window, which is how the customer signs off, and per square metre, which is how the shop buys.",
      "Every row shows the charged area, the rate and whether the minimum applied, so a quote can be defended line by line.",
      "The same schedule works in any market once a local rate is entered, because the arithmetic never changes.",
    ],
    limits: [
      "Rates come from the market book, not from this article; where a market has no verified band the calculator asks for a rate.",
      "Motors, cassette headrails and taking down old blinds are added only when you supply the figure.",
      "Tax is never assumed, and installation is a per window figure and not a surveyed labour rate.",
    ],
  },

  "eifs-wall-estimator": {
    summary:
      "Turns a facade into the boards, fixings, mesh, coats and flashings a drained exterior insulation system needs.",
    description:
      "A takeoff for walls finished with an exterior insulation and finish system. You give it the facade dimensions, the openings and the board you intend to use, and it returns the products the assembly consumes: the water-resistive barrier, the insulation boards with their cutting waste, the adhesive and the mechanical washers, the standard and high-impact mesh, the base coat, the finish, the starter track and the sealant.",
    functions: [
      "Measures the net facade from the dimensions you enter and deducts every opening.",
      "Counts insulation boards from the board size and adds the cutting waste as a visible figure.",
      "Counts the adhesive by coverage and the washers by the density the system requires.",
      "Measures the mesh over the field, then adds the diagonal patches at every opening corner.",
      "Lists the starter track, corner beads, backer rod and sealant as their own lines.",
    ],
    advantages: [
      "Every line is a product with a stated coverage, so the schedule can be ordered and checked.",
      "Openings are deducted from the field but kept as linear items, which is how they are meshed and sealed.",
      "Impact mesh is counted where it is required instead of being averaged across the facade.",
      "Prices come from the market you select, so the same takeoff works in any country.",
    ],
    limits: [
      "It does not design the system; board thickness, fixings and drainage details come from the manufacturer's literature and the governing code.",
      "It cannot verify the substrate, the fixing strength or the fire performance of the assembly.",
      "It assumes a drained and back-ventilated assembly; a barrier system is a different product and this takeoff would not describe it.",
      "It does not include scaffolding, access or labour.",
    ],
  },
  "icf-wall-estimator": {
    summary:
      "Turns a wall run into the blocks, concrete, steel and bracing an insulated concrete form wall consumes.",
    description:
      "A takeoff for walls built with insulated concrete forms. You give it the perimeter, the wall height and the core thickness, and it returns the physical materials the wall takes: straight form blocks, corner and splay pieces, the ready-mix concrete that fills the cores, the reinforcement schedule, and the bracing and bucking needed to place and finish it.",
    functions: [
      "Counts straight form blocks, 90 degree corner pairs and 45 degree splays from the perimeter and height you enter.",
      "Works out the concrete core volume and deducts the internal tie webs, so the pump order is the volume that actually fills the cores.",
      "Builds the reinforcement schedule by position: starter dowels, vertical grid, horizontal courses and lintel cages.",
      "Lists turnbuckle bracing, strongbacks and rough bucking as separate lines, because they are hired or cut, not bought with the blocks.",
      "Reports envelope thermal ratings for the core thickness you choose, labelled indicative, not certified.",
    ],
    advantages: [
      "Every block, cubic metre and bar traces back to a measurement, so the takeoff can be checked line by line.",
      "Corner and splay pieces are counted as their own products instead of being priced as cut straights.",
      "Concrete is ordered on the net core volume, which is the difference between a full pour and a short one.",
    ],
    limits: [
      "It does not design the wall. Reinforcement is scheduled to the arrangement you specify, not engineered for your loads.",
      "Thermal values are indicative for the core thickness entered and are not a certified assembly rating.",
      "Concrete, steel and block rates come from your market price book or the rate you enter; it never converts another market's figure.",
      "Openings, embedments and site access are outside it, and any quantity you leave out is reported as missing, not assumed.",
    ],
  },
  "paint-calculator": {
    summary:
      "Turns room measurements into the paint a repaint actually consumes, coat by coat.",
    description:
      "An area to litres estimator. You give it the room measurements and the openings you are not painting, and it decides the wall and ceiling area that remains, then the paint that area takes at the number of coats you choose.",
    functions: [
      "Works out wall and ceiling area from the dimensions you enter, then subtracts the doors and windows you exclude.",
      "Divides that area by the coverage stated on your tin and shows the litres for each coat separately.",
      "Keeps primer and undercoat as their own lines with their own quantities instead of folding them into the topcoats.",
      "Rounds the result to the tin sizes sold in your market, because paint is bought by the tin.",
    ],
    advantages: [
      "Every litre traces back to a measurement and a stated coverage, so a client can follow the arithmetic.",
      "Buying by tin, not by litre stops the quiet shortfall that appears on the second coat.",
      "A sound wall that only needs a refresh is not priced as new work, because primer stays optional.",
    ],
    limits: [
      "It does not judge surface condition. Bare plaster and heavy patching need products and quantities you decide.",
      "It uses the coverage figure you supply, not guessing a spread rate for a product it has not seen.",
      "Labour, access equipment and tax are outside it, and tax is reported as undetermined, not assumed.",
    ],
  },
  "tile-calculator": {
    summary:
      "Converts a measured area into the tiles and packs you have to buy, with the waste you choose.",
    description:
      "A tiling quantity estimator built on the area you measure and the tile size you are laying. It counts tiles for that area, adds the waste you allow for cuts, and rounds up to the packs the tiles are sold in.",
    functions: [
      "Calculates the area to be tiled from the dimensions you enter, not from a default room.",
      "Counts tiles from the area and the tile size, so a change of format changes the count immediately.",
      "Applies the waste percentage you choose for cuts, edges and breakages.",
      "Rounds to whole packs and shows the pack count, which is the number a supplier quotes against.",
    ],
    advantages: [
      "Waste is a visible line you set, not a hidden margin added at the counter.",
      "Changing tile size re-counts the order in front of the client, which settles the commonest argument.",
      "The pack count is what you actually hand to a merchant, so the estimate survives contact with the shop.",
    ],
    limits: [
      "It does not lay out a pattern. Herringbone, diagonal and feature bands need a setting out drawing.",
      "Adhesive, grout and trims follow the layout and substrate you plan, not the tile area alone.",
      "Surface preparation, waterproofing and tiling labour are separate items it does not price.",
    ],
  },
  "pop-ceiling-calculator": {
    summary:
      "Sizes a plaster of Paris ceiling from the area you are covering and the thickness you build.",
    description:
      "A ceiling plaster estimator. It takes the ceiling area and the build up thickness you are working to, then converts that into the plaster and backing material the ceiling consumes, shown as purchasable bags.",
    functions: [
      "Calculates the ceiling area from the dimensions you enter.",
      "Converts area and thickness into a volume of plaster, not a flat rate per square metre.",
      "Expresses the result in bags of the size you buy, so the shopping list is usable.",
      "Shows the step by step figures so the volume behind each bag count can be checked.",
    ],
    advantages: [
      "A thickness change is reflected honestly instead of being absorbed into a rule of thumb.",
      "The bag count is what a site foreman can order, not a theoretical mass.",
      "The arithmetic is printed, so a disagreement about quantities is settled from the page.",
    ],
    limits: [
      "It does not design the ceiling. Joists, noggins, hangers and fixings are structural decisions outside it.",
      "Decorative features, cornices and bulkheads are not measured from a flat area.",
      "Scaffolding, labour and tax are outside the quantity.",
    ],
  },
  "screeding-calculator": {
    summary:
      "Turns a floor area and a screed thickness into sand, cement and the bags behind them.",
    description:
      "A floor screed estimator. You give it the area and the thickness of the bed you are laying, and the mix you intend to use, and it returns the volume of screed together with the cement and sand that volume needs.",
    functions: [
      "Calculates the screed volume from the floor area and the thickness you enter.",
      "Splits the volume by the mix ratio you choose, not assuming one.",
      "Shows cement as bags of a fixed size and sand as a volume, which are the units both are sold in.",
      "Prints the wet and dry volumes behind the figures so the conversion is visible.",
    ],
    advantages: [
      "The mix you actually use is the mix that is priced, so a stronger bed does not appear free.",
      "Sand and cement are returned in the units a merchant sells them in.",
      "The dry volume conversion is stated, which is the step most site rules of thumb hide.",
    ],
    limits: [
      "It does not set levels, falls or movement joints, which are site decisions.",
      "Substrate preparation and any reinforcement mesh are separate items.",
      "It assumes the thickness you enter is uniform, which a thin patch repair is not.",
    ],
  },
  "foundation-calculator": {
    summary:
      "The materials a footing consumes: concrete ingredients, blockwork and formwork, from your own dimensions.",
    description:
      "A foundation material take off. From the footing geometry you enter it works out the concrete volume, converts that into cement, sand and granite, counts the blocks for the foundation courses, and accepts a formwork area where you are boxing the pour.",
    functions: [
      "Calculates footing concrete volume from the length, width and depth you set, including pads where there are pads.",
      "Converts wet concrete volume to cement bags, sand and granite using the mix ratio you choose.",
      "Counts blocks for the foundation courses, not for the whole wall above.",
      "Takes formwork as a contact area, and accepts zero when you are pouring directly against the soil.",
    ],
    advantages: [
      "Ingredient quantities follow the ratio you actually mix, so a stronger concrete shows up in the order.",
      "A trench poured against earth is not quietly priced as if it were boxed.",
      "The block count covers the courses that exist, not an assumed wall height.",
    ],
    limits: [
      "It does not check soil bearing capacity or decide a footing size for you; that is an engineer's job.",
      "Reinforcement is not designed here, and bar bending schedules stay outside the tool.",
      "Setting out, excavation plant and labour are separate, and tax is reported as undetermined.",
    ],
  },
  "build-to-roof-estimator": {
    summary:
      "One pass from substructure to roof covering, so the shell is priced as a single job.",
    description:
      "A build to roof estimator follows the structure from foundation through the walls to the roof covering. It is the tool for answering what the shell of a building costs in materials before any finish is chosen.",
    functions: [
      "Carries concrete quantities from the foundation stage and converts them into cement, sand and granite.",
      "Counts blockwork for the walls from the dimensions you enter.",
      "Prices roofing sheets from the roof area and pitch you set.",
      "Reports the eaves perimeter, which the soffit and gutter tool reuses so both tools agree.",
    ],
    advantages: [
      "The shell is answered as one figure instead of five separate shopping trips.",
      "The eaves perimeter is computed once, so the roof and the gutter band cannot disagree.",
      "Mix ratios and roof geometry stay visible, since a client questions those first.",
    ],
    limits: [
      "It stops at the roof covering. Finishes, electrical and plumbing are priced from different quantities.",
      "It does not size structural members or certify a design.",
      "Labour, plant and tax are outside it, and tax is reported as undetermined.",
    ],
  },
  "retaining-wall-calculator": {
    summary:
      "The buried footing and the stem, with soil type changing the geometry, not the opinion.",
    description:
      "A retaining wall estimator. Soil pushes sideways, so the buried footing is the part that matters. The tool takes the wall length, height and the soil you are holding back, and returns concrete for the footing, the stem in blocks or poured concrete, reinforcement, and the drainage points along the base.",
    functions: [
      "Calculates footing concrete from the length, width and thickness, which come from the soil rule.",
      "Counts the stem in blocks or in poured concrete, depending on the wall type you choose.",
      "Places weep holes along the base course at the spacing the wall run implies.",
      "Grows the recommended footing width for loose sand and wet clay, and leaves the figure editable.",
    ],
    advantages: [
      "A harder soil condition changes the footing geometry instead of a hidden safety margin.",
      "The footing width stays on screen, so a site investigation can correct it, not be ignored.",
      "Drainage points are part of the material list, which is the item most often forgotten on site.",
    ],
    limits: [
      "It is not a structural design. Surcharge loads, water tables and global stability need an engineer.",
      "Backfill, drainage blanket and geotextile are separate materials it does not size.",
      "Wall finishes, copings and labour are outside the quantity.",
    ],
  },
  "parapet-fascia-calculator": {
    summary:
      "The roof edge wall and the beam under it, bought as blocks, concrete, steel and formwork.",
    description:
      "A parapet and fascia estimator. The parapet is the low wall on a roof or balcony edge, and the fascia is the beam that closes the slab below it. The tool takes the run, the height and how the parapet is built, then returns blocks and mortar or concrete, steel, formwork, coping, damp proof course and render, with the standard cited for your market.",
    functions: [
      "Measures the parapet run as a face area, and both faces as the area render and formwork are counted on.",
      "Counts blockwork from the face area of the unit chosen, joint included, plus a stated waste allowance.",
      "Converts a cast stem, coping and fascia into concrete, then into cement, sand and aggregate through the mix.",
      "Turns steel content into 12 mm bar lengths, using your kg per cubic metre or the printed assumption.",
      "Counts movement joints from the spacing you set, and names the standard a designer in your market works to.",
    ],
    advantages: [
      "Three typologies are three different bills of quantities, not three skins on the same one.",
      "The market's cement pack size is used, so a 25 kg bag and a 50 kg bag give honest bag counts.",
      "A material with no configured price keeps its quantity and loses its money instead of being guessed.",
      "The standard cited is printed on the page, so the section can be checked against the right document.",
    ],
    limits: [
      "It is a takeoff, not a design. Wind uplift, overturning and anchorage need an engineer.",
      "Scaffold, edge protection, sealant, waterproofing and any railing are outside the list.",
      "Precast panels and precast fascia stay unpriced until a supplier rate is entered.",
    ],
  },
  "soffit-gutter-cost-estimator": {
    summary:
      "The roof to wall band: fascia, gutter run, soffit area and the downpipes that drain it.",
    description:
      "An estimator for the transition between roof and wall. The eaves perimeter becomes linear fascia and gutter, the overhang becomes soffit area, and the gutter run decides how many downpipes you buy.",
    functions: [
      "Takes the roof perimeter and adds a cutting allowance to give the fascia and gutter length to buy.",
      "Multiplies the perimeter by the overhang width to give soffit area.",
      "Divides the gutter run by the downpipe spacing you set and rounds up to whole downpipes.",
      "Runs through the same perimeter helper as the roof engine, so both tools return one number.",
    ],
    advantages: [
      "A contractor who already ran the roof gets the same perimeter, not a second, different one.",
      "Downpipe spacing stays a decision you make, because rainfall and roof area decide it.",
      "The cutting allowance is a stated line, so the waste is visible instead of being a surprise.",
    ],
    limits: [
      "It does not design the gutter. Profile capacity, fall and outlet sizing are outside the tool.",
      "Brackets, sealant, fascia boards and fixings depend on the system you buy.",
      "Installation labour and access equipment are not priced.",
    ],
  },
  "steel-beam-calculator": {
    summary:
      "Span to tonnage, because steel is bought and quoted by mass, not by length.",
    description:
      "A steel weight and cost estimator. You pick the profile or the situation it is for, enter the span and the number of beams, and it converts the length into kilograms and tonnes, then into money at the price per tonne you supply.",
    functions: [
      "Multiplies span by the profile's kilograms per metre to give the mass of one beam.",
      "Multiplies by the beam count for the total mass, expressed in both kilograms and tonnes.",
      "Applies your steel price per tonne to give a cost projection in the currency you work in.",
      "Warns when an open span passes eight metres without columns, because deflection then needs checking.",
    ],
    advantages: [
      "Mass is the unit a fabricator quotes in, so the estimate can be read straight back to a supplier.",
      "The profile weight is printed next to the total, which makes the tonnage checkable.",
      "The span warning puts a real limit in front of the user instead of leaving it to memory.",
    ],
    limits: [
      "It is not a structural check. Deflection, buckling and connection design need an engineer.",
      "Connections, base plates, bolts, painting and fire protection are separate purchases.",
      "Steel price is yours to enter, because there is no verified price book for it in most markets, and tax is reported as undetermined, not assumed.",
    ],
  },
  "doors-windows": {
    summary:
      "A schedule of openings turned into frames, leaves and the hardware that goes with them.",
    description:
      "A doors and windows estimator driven by counts. You enter how many of each type you are fitting and whether locksets are included, and it returns the leaves, frames and hardware for that schedule.",
    functions: [
      "Counts leaves by type, separating flush, panel and security doors and the window types you select.",
      "Follows the door count with one frame set per door.",
      "Applies a labelled hinge allowance per door instead of burying ironmongery in the leaf price.",
      "Includes locksets only when you switch them on, so a doors only order is not padded.",
    ],
    advantages: [
      "A blank schedule is reported as missing, so openings are never invented on your behalf.",
      "Hardware is visible as its own quantity, which is where cheap quotes usually hide.",
      "Counts come from your schedule, so a change of plan is a change of number, not a re-estimate.",
    ],
    limits: [
      "It does not specify sizes, glazing, ironmongery brands or fire ratings.",
      "Installation labour, sealants and finishing are separate items.",
      "It cannot price a schedule you have not counted, and it says so, not guessing.",
    ],
  },
  electrical: {
    summary:
      "A wiring material take off that refuses to size a cable category you have not measured.",
    description:
      "An electrical materials estimator for a building's wiring. Point counts and distribution board counts come from you, and so do the average cable run lengths, because a run length is a site measurement, not a number a calculator can know.",
    functions: [
      "Computes each cable category separately from the average run length you measure for it.",
      "Uses switch and distribution board counts you enter to set the accessory quantities.",
      "Applies verified planning rules for circuit grouping, conduit allowance, junction boxes and waste.",
      "Leaves a cable category unsized and flagged when you have not given it a run length.",
    ],
    advantages: [
      "Cable lengths are never invented, which is the failure that makes an electrical quote wrong.",
      "Circuit grouping comes from stored rules that can be inspected, not a rule of thumb.",
      "Each category is shown with its own steps, so an electrician can check the reel count.",
    ],
    limits: [
      "It is not electrical design. Load calculations, diversity and protective device selection are not performed.",
      "Volt drop and cable derating need the engineer's tables, not this tool.",
      "It produces a material list, not a certificate or a compliance sign off.",
    ],
  },
  "conduit-wiring-estimator": {
    summary:
      "A shopping list for a wiring loop: conduit, wire by the reel, and the boxes that join them.",
    description:
      "An empirical conduit and wiring estimator. It converts floor area and point counts into the physical materials an installation consumes, using the local trade's own multipliers, not a circuit schematic.",
    functions: [
      "Calculates conduit pipe length from the floor area and the trade multiplier you work to.",
      "Divides that length by the standard pipe length sold locally to give the number of pipes to buy.",
      "Converts lighting points and socket points into the reels of cable each circuit size needs.",
      "Multiplies outlet points by an allowance for junction and adaptor boxes.",
    ],
    advantages: [
      "The output is the list an electrician actually buys from, which is why it is used on a phone on site.",
      "Conduit is returned in pipes, not metres, matching how it is sold.",
      "Point counts drive the reels, so adding sockets visibly changes the order.",
    ],
    limits: [
      "It is an empirical material estimate, not a circuit calculation.",
      "It does not check volt drop, protective device ratings or earthing requirements.",
      "It cannot produce a distribution board schedule or a test certificate.",
    ],
  },
  plumbing: {
    summary:
      "Fixture counts and measured pipe runs turned into pipes, fittings and valves.",
    description:
      "A plumbing materials estimator. Fixture counts and the total pipe run you measured per category are the only sources of quantity, and the engine sizes each category separately from them.",
    functions: [
      "Takes fixture counts for taps, WC pans, showers, sinks, floor drains, tanks and pumps.",
      "Sizes cold, hot, waste and drainage runs separately from the lengths you measured.",
      "Applies the visible waste percentage and the fitting allowances per fixture connection.",
      "Counts valves per tap, which is the accessory most often left out of a materials list.",
    ],
    advantages: [
      "A missing run length leaves the line visibly unsized, not silently filled with a guess.",
      "Categories are sized separately, so a long drainage run does not distort the hot water order.",
      "Allowances are printed, which makes the fittings count arguable, not mysterious.",
    ],
    limits: [
      "It is not plumbing design. Pipe sizing, hydraulic calculations and gradients are outside it.",
      "It does not select fixtures, materials or sanitary ware.",
      "Installation labour, testing and certification are separate.",
    ],
  },
  quotes: {
    summary:
      "Where each quote stands, what came back, and which ones have gone quiet.",
    description:
      "The pipeline view of a contractor's quotes. Once a quote is out the question stops being what it costs and becomes where it is, so this reads the stored quote and the clock to show stage, value and age for everything you have sent.",
    functions: [
      "Shows one stage per quote: draft, sent, viewed, approved, changes requested or expired.",
      "Counts validity from the day the client first had the quote, and shows the days remaining.",
      "Groups open, draft and approved value by currency instead of blending them.",
      "Flags quotes for follow up after three days, and flags those close to expiry.",
    ],
    advantages: [
      "No exchange rate is invented, because naira and dollar quotes are never added together.",
      "The acceptance rate divides approvals by the quotes actually decided on, so a full inbox does not skew it.",
      "The chase list maintains itself from stored dates, so nothing depends on your memory.",
    ],
    limits: [
      "It does not send the follow up. It decides which quotes need one and shows them; the message is yours.",
      "It is not an e-signature or a contract, and approval here records a client's answer, not a signed agreement.",
      "It does not take payment or reconcile an invoice.",
    ],
  },
  "client-estimate": {
    summary:
      "The quote engine itself: costs in, markup applied once, and a record the client answers.",
    description:
      "The tool that builds and edits a client quote. Quantities decided by an estimator become cost lines here, a markup is applied once to the subtotal, and the saved quote is what the client sees when you share the link.",
    functions: [
      "Adds materials, labour, transport and miscellaneous to give a subtotal, then applies your markup percentage to that subtotal.",
      "Keeps the subtotal, the markup amount and the grand total as separate printed figures.",
      "Allows edits until the quote is approved, and stops there because an approved quote is the record.",
      "Shares a link to the stored quote, which the client can open without an account.",
    ],
    advantages: [
      "The markup is visible as its own amount, so a client can see what is being added, not inferring it.",
      "Editing a line changes that line only; it never re-runs a calculation behind your back.",
      "Approval locks the record, which keeps an agreed figure from drifting afterwards.",
    ],
    limits: [
      "Tax is never applied automatically, and the quote reports it as undetermined, not guessing a rate.",
      "Transport is a figure you enter, not a distance calculation.",
      "It does not collect payment, produce a signed contract, or replace your own terms of business.",
    ],
  },
  "using-frelux": {
    summary:
      "What FRELUX does, how the numbers are produced, and what it will never pretend to know.",
    description:
      "FRELUX is a construction estimating platform. The quantities come from deterministic engines that show their steps, and AI is restricted to extracting data from documents and photographs, not deciding quantities.",
    functions: [
      "Runs each discipline through its own engine, from finishes to structure to services, with the arithmetic printed.",
      "Prices materials from verified price books where they exist and asks you to enter prices where they do not.",
      "Reports tax as undetermined instead of applying a jurisdiction's rate on your behalf.",
      "Runs in a browser on a phone, so a quantity can be checked on site, not in an office.",
    ],
    advantages: [
      "Every figure can be traced to an input and a printed step, so a quote defensible.",
      "Manual price entry replaces invented fallbacks, so an unpriced market reads as unpriced.",
      "Estimates are not padded with mock data, so a blank section means missing input, not fiction.",
    ],
    limits: [
      "It is not a substitute for a structural, electrical or plumbing engineer's design.",
      "It estimates materials; labour rates, plant and programme remain your judgement.",
      "It cannot price a market with no verified price book without your own prices entered.",
    ],
  },
  "mathematical-plan-elevation": {
    summary:
      "Turns typed dimensions into an elevation, a geometry check and a preliminary quantity schedule.",
    description:
      "An elevation is a set of consequences that follow from four inputs: length, width, storey height and roof pitch. The page works those consequences line by line across five numbered levels, from the strip footing to the roof covering, and prints each figure beside the arithmetic that produced it.",
    functions: [
      "Derives footing width from an assumed line load and the bearing value you select, and compares the contact pressure with it.",
      "Calculates excavation, blinding, footing and slab volumes from the plan dimensions and the stated thicknesses.",
      "Measures wall area from the perimeter and storey height, then deducts the openings you list by wall side.",
      "Calculates ring beam concrete and main reinforcement from the beam length and its section.",
      "Calculates ridge rise, rafter length and true roof area from the span and the pitch for gable and hip roofs.",
      "Displays the same SI calculation in feet, square feet, cubic feet and pounds, and exports the schedule as CSV.",
    ],
    advantages: [
      "Geometry and quantities come from one set of dimensions, so the roof and the walls cannot disagree.",
      "Each result is shown with the step that produced it, so a reader can check the figure and see where it comes from.",
      "The unit system is a display choice, so switching to feet cannot change a quantity.",
      "The exported summary carries the assumption boundary and any screening flag with the numbers.",
    ],
    limits: [
      "It does not read, scale or measure an uploaded plan image or photograph.",
      "It does not design foundations, size reinforcement for a load case or check masonry capacity.",
      "It does not determine code compliance; bearing and wind values are planning assumptions.",
      "It does not price anything by itself, since unit rates are the ones you enter.",
    ],
  },
};

/** Base tool articles plus the wider engine family, in one lookup. */
export const ALL_FAQ_ARTICLES: Record<string, FaqArticle> = {
  ...FAQ_ARTICLES,
  ...ENGINE_FAQ_ARTICLES,
  ...RENOVATION_FAQ_ARTICLES,
  "plaster-render-calculator": {
    summary:
      "Calculates plaster, render, mesh and beads as layered systems, packaged the way each market sells them.",
    description:
      "Plaster is not one material, so the page asks for the system first and then builds it layer by layer. Interior gypsum plaster is sized from thickness at a published manufacturer rate, exterior render is sized from its aggregate grain because that is what sets consumption, and Tyrolene is sized as a cement backing plus a textured coat. Each layer is converted into the bags, pails, rolls and bead lengths sold in the market selected, and the substrate decides whether a bonding primer is required.",
    functions: [
      "Sizes interior gypsum plaster from net area and thickness at about 9.5 kg per square metre per 10 mm, then converts the total into the market's bag weight.",
      "Sizes exterior render topcoat by grain size, with the reinforcing mesh counted at net area plus ten per cent for the mandatory overlaps.",
      "Counts corner, stop and drip beads from the external corner heights and reveal perimeters entered.",
      "Applies a substrate rule: AAC, sandcrete, smooth concrete and insulation boards raise the primer requirement and multiplier, each with its reason stated.",
      "Delegates the sand and cement backing of a Tyrolene finish to the existing plastering engine instead of re-deriving the mix.",
      "Reads IfcCovering areas from an uploaded model, with the opening count reported so gross areas are not mistaken for net ones.",
    ],
    advantages: [
      "The finish is priced by the rule that governs it: thickness for plaster, grain for a topcoat, area for mesh.",
      "Bag, pail, roll and bead counts arrive in the sizes sold in the market selected, so the order can be placed from the result.",
      "A wet zone on gypsum raises a warning instead of a price, which keeps an unsuitable system out of an estimate.",
    ],
    limits: [
      "Rates are published manufacturer figures and vary by product, so the result states the range and treats the figure as product specific.",
      "Base coat over insulation is a system decision, so the page sizes the topcoat, mesh and primer and leaves the base coat to the chosen ETICS system.",
      "It does not design the render system: movement joints, weather sealing, substrate preparation and site conditions remain the applicator's responsibility.",
      "Opening deductions are entered or read from the model. The page does not measure reveals or window surrounds for you.",
    ],
  },
  "tall-building-structure": {
    summary:
      "Screens a high rise from entered geometry: the lateral system the height calls for, the wind and seismic shear it must resist, the drift that shear causes, and the raft and piles that carry it.",
    description:
      "The page takes the geometry of a tower, its concrete strength, the soil it stands on and the mapped spectral accelerations for its site, then works through the structural screening checks a tall building needs before an engineer is engaged. It selects a lateral system from the entered height, applies the ASCE 7 velocity pressure form for wind base shear and roof drift, computes a seismic base shear from the spectral values supplied, sizes a raft and a pile group for the combined demand, and rolls the result into concrete and reinforcement quantities and a build programme. Each step prints the terms it used and the assumptions behind them, and the page states that the output is a screening check and not a structural design.",
    functions: [
      "Selects the lateral system for the entered height: rigid frame, shear core, core with outriggers, tube in tube or a mega frame, and flags a height that sits outside the range for the chosen system.",
      "Computes wind base shear and roof drift from the velocity pressure form, printing the exposure and topographic factors so the figure can be traced term by term.",
      "Computes seismic base shear from the SDS and SD1 values entered and the occupancy category, and reports the period it used.",
      "Sizes a raft thickness and a pile group for the combined gravity, wind and seismic demand on the soil entered, with the bearing and capacity assumptions stated.",
      "Converts the geometry into concrete and reinforcement quantities and a floor by floor build programme.",
    ],
    advantages: [
      "The first structural conversation is cheaper: the framing system, the governing load case and the foundation type sit on one page before a consultant is booked.",
      "Every figure shows the term it came from, so a reviewer can check the arithmetic without chasing the source document.",
      "The same geometry can be screened at several heights to see the point where the lateral system, not the floor area, starts driving the cost.",
    ],
    limits: [
      "It is a screening check. Member design, reinforcement detailing, connection design and a site investigation are outside it, and a licensed structural engineer must sign off the building.",
      "The wind and seismic coefficients illustrate the form of the calculation for the site class and occupancy entered. They are not a site specific hazard study.",
      "Soil bearing and pile capacity are the values you enter. The page does not derive them from a borehole log.",
      "The lateral system ranges describe the framing types named at the heights where practice puts them. They are not code limits.",
    ],
  },
  "fence-block-calculator": {
    summary:
      "Sizes blocks, mortar, sand and cement for a boundary wall from the plot and the wall height.",
    description:
      "A boundary wall is priced from geometry: how long it runs, how many coaches high it stands, and which block it is built from. The calculator derives the run from the plot dimensions you enter, counts blocks by face area, and carries the same geometry through the mortar, the sand and the cement so the material order matches the wall that will be built.",
    functions: [
      "Derives the wall run from the plot or site dimensions you enter instead of asking for a length twice.",
      "Counts blocks by the face area of the block you select, then adds the breakage allowance.",
      "Sizes mortar for the joints and the rendering you choose from a stated mix and bag weight.",
      "Reports sand in cubic metres and in the tipper trips, barrows and head pans used on site.",
      "Carries piers and courses through the same geometry, so a taller wall costs more along its whole length.",
    ],
    advantages: [
      "The block count follows the wall that is actually being built, so a change of block size or height does not need a new estimate by hand.",
      "Sand and cement are printed with the mix and allowance they came from, which makes the figure checkable against a specification.",
      "Quantities arrive in the units materials are delivered and carried in, not only in cubic metres.",
    ],
    limits: [
      "The tool sizes materials. It does not design the wall: pier spacing, foundation width, reinforcement and wind resistance are engineering decisions.",
      "Soil conditions and site levels are not assessed, although both decide the foundation.",
      "Block strength class and mortar grade are taken as you enter them, not verified against the exposure.",
    ],
  },
  "german-floor-calculator": {
    summary:
      "Prices each layer of a ground floor separately: fill, blinding, membrane and slab.",
    description:
      "A ground floor is built in layers, and each one is bought in a different unit. Hardcore arrives by the trip, blinding sand by the cubic metre, the membrane by the roll and the slab by cement bags, sand and granite. The calculator holds the layers apart so a deeper fill adds fill, and a thicker slab adds concrete, without either one silently changing the other.",
    functions: [
      "Turns the floor area and the fill depth into a hardcore volume.",
      "Sizes the blinding layer from its own thickness and reports the sand it consumes.",
      "Reports the damp proof membrane as an area with a lap allowance, because it covers instead of fills.",
      "Converts slab volume to cement bags, sharp sand and granite at the mix and dry factor you set.",
      "Prints the dry factor and the mix ratio beside the quantities so the conversion can be checked.",
    ],
    advantages: [
      "Layers are independent, so deepening the fill no longer inflates the slab concrete.",
      "The dry factor and mix are visible, which is where a hand estimate usually undercounts cement.",
      "Deliveries are shown in the units used on site, including trips and bags.",
    ],
    limits: [
      "Compaction in layers, the suitability of the fill and the level the floor must reach are site decisions the calculator does not make.",
      "The structural thickness of the slab, and any reinforcement in it, come from the engineer, not from this tool.",
      "Raising a site above flood level is a drainage and levels problem that a material takeoff cannot answer.",
    ],
  },
  "tv-console-calculator": {
    summary:
      "Turns a console concept into a panel schedule, a sheet count and a cost roll-up from your own rates.",
    description:
      "A media unit is a set of rectangular panels before it is a piece of furniture. The calculator expands the concept you choose into that set, packs the panels into the sheet size you buy, adds the workshop allowance and prices the board, the banding and the hardware from the rates you enter, so the furniture quote rests on a schedule a joiner can read.",
    functions: [
      "Expands the chosen concept into sides, top, bottom, shelves, dividers, back and doors at the dimensions you set.",
      "Packs the panels into sheets of your size and reports the packed count before any allowance.",
      "Applies the workshop allowance to the packed count and rounds up, so a spare panel is bought where it is needed.",
      "Measures edge banding on the exposed edges and counts hinges per door from the door height.",
      "Prices board, banding, hardware and labour from the rates you enter and rolls the result into one total.",
    ],
    advantages: [
      "The schedule is stated in panels, so a joiner can check the arithmetic against the drawing.",
      "The sheet count names its packing method, which keeps the figure honest about what it does not simulate.",
      "Hardware follows the concept, so drawers, doors and open shelving are costed as the different jobs they are.",
    ],
    limits: [
      "The figure is a planning estimate. Grain direction, book matching, saw kerf and offcut reuse are not simulated, so a nested cutting list will differ.",
      "It is not a safety or fixing design. Wall anchors, stud finding and the weight the wall can carry are outside it.",
      "Sheet prices and labour rates are yours, so the total is only as current as the rates you enter.",
    ],
  },
  "water-tower-staging-estimator": {
    summary:
      "Sizes an overhead tank staging: dead load, wind stability, footing and the material bill.",
    description:
      "An elevated tank is a load path from the water down to the ground, with one load that pushes sideways and cannot be ignored. The calculator carries the tank capacity and the staging geometry through dead load, overturning, footing bearing and member quantities, and shows the build sequence the staging is assembled in.",
    functions: [
      "Converts tank capacity into water mass and adds the tank and frame above the legs, reported in kilonewtons.",
      "Reports a wind overturning factor from the pressure, the height and the leg spread you enter, with the bracing that resists it.",
      "Sizes the pad footing from the leg load and the bearing you assume.",
      "Reports leg section utilisation and the steel or concrete quantities for the tower material you selected.",
      "Shows the step by step build sequence from the pads through the legs to the tank.",
    ],
    advantages: [
      "Dead load, stability and quantities are worked from one set of geometry, so a taller tower moves every figure together.",
      "The empty tank case is exposed, because water is not ballast that can be relied on in a storm.",
      "Footing and member figures come with the assumptions printed beside them, so an engineer can check the inputs.",
    ],
    limits: [
      "The bearing value is an assumption about the soil, not a measurement of it.",
      "Member design to a code, weld and bolt details, and the tank manufacturer's loading requirements are not carried out.",
      "The result is an estimate for planning and enquiry, not a stamped structural design.",
    ],
  },
  "diaspora-budget-tracker": {
    summary:
      "Projects a cross-border build budget through exchange spreads and compound material inflation.",
    description:
      "A build funded from abroad is exposed twice: to the gap between the rate money arrives at and the rate it is spent at, and to the inflation that has accumulated by the time each milestone is paid. The tracker projects the forward budget from the rates and the inflation you can observe, and reports the variance against what the sponsor has available.",
    functions: [
      "Reports the spread between the official and parallel rates you enter, in currency terms.",
      "Compounds the annual inflation across the timeline and reports the multiplier it used.",
      "Projects a forward target budget milestone by milestone, applying the rate and the accumulated inflation to each.",
      "Compares available funds with the projection and reports variance health.",
      "Keeps each rate dated, so a figure can be traced to the day it was observed.",
    ],
    advantages: [
      "The two exposures are shown separately, so a sponsor can see whether the gap or the inflation is doing the damage.",
      "Compounding is applied year on year instead of one year's rate multiplied by the number of years.",
      "The projection is milestone by milestone, which is the order money is actually spent in.",
    ],
    limits: [
      "No live rate is quoted and no forecast is published. The rates and the inflation figure are the ones you record.",
      "It is a planning model, not financial or investment advice.",
      "A delay, a currency move or a repriced milestone after the projection will change the answer.",
    ],
  },
  "track-my-build": {
    summary:
      "Records what you pay on site against your budget, stage by stage, and warns you before the money runs out.",
    description:
      "Most builds that stall do so because money ran ahead of the work, or ran out before the roof. Track My Build sets a budget for each stage from your Frelux estimate, an agreed quote or your own figures, records every payment against its stage with a receipt, and compares what has been paid with how much of the work is actually done. It forecasts the final cost, works out the money still to find and how many months your funds will last.",
    functions: [
      "Starts the budget from your Frelux estimate, a quote checked in Quote Check, or figures you type in, with a contingency held back.",
      "Records each payment with its date, stage, type, who was paid, how and a receipt photo or PDF.",
      "Flags a stage as paid ahead of the work when more than a tenth of its budget has been paid beyond the work done.",
      "Forecasts each stage's final cost from its spending and progress, and the build's from the stages and the contingency.",
      "Works out the money still to find against the funds you recorded and how many months they last at your recent pace.",
    ],
    advantages: [
      "Payments are judged against the work done, not only against the budget, so overpaying a contractor shows up before the stage is over.",
      "Every warning states the figures it came from, so it can be checked and acted on.",
      "Signed in, builds and receipts are private to your account; signed out, they stay on your device. Spending downloads as a spreadsheet.",
    ],
    limits: [
      "The progress of each stage is what you set, so the paid-ahead check is only as good as your record of the work.",
      "The forecast follows the pace so far and cannot know about price rises, delays or changes still to come.",
      "It keeps your records; it does not hold money, pay contractors or verify their work.",
    ],
  },
  "quote-check": {
    summary:
      "Compares each quoted line with the market rate for the same item and shows where the gaps are.",
    description:
      "A quote arrives as a list of rates, and the only useful question about it is which of those rates are sitting away from the market for the same item. The check compares each line against the price book rate for that item, reports the lines inside a 10 percent band as fair, names the lines above and below it, and separates the lines that cannot be judged for want of a reference price.",
    functions: [
      "Compares the quoted rate for each line with the price book rate for the same item.",
      "Reports a line as fair when the rate sits within 10 percent either side of the reference rate.",
      "Names the lines above the band and the lines below it, with the rate difference and the money difference printed.",
      "Reads a quote uploaded as a PDF, photo, spreadsheet or WhatsApp message in your own browser, or typed in line by line.",
      "Checks the quote's own sums, double charges, vague lump sums, contingency and upfront payment terms.",
      "Compares each stage with the same stage of your Frelux estimate when you bring one from the Build-to-Roof estimator or Plan Studio.",
      "Gives a question to ask the contractor for every finding, ready to send on WhatsApp or download.",
      "Refuses to compare lines in a different unit from the reference; only spellings of the same unit are matched, never converted.",
      "Lists lines with no reference price separately, because a market rate cannot be invented for an item the price book does not hold.",
    ],
    advantages: [
      "The band is stated, so a verdict can be argued with instead of taken on trust.",
      "Money differences are printed beside rate differences, which separates a high rate from a large quantity.",
      "Unjudged lines are counted apart from fair ones, so silence is never reported as a pass.",
    ],
    limits: [
      "A fair line is a market check on the rate alone. It does not judge specification, quantity, wastage, preliminaries, labour or terms.",
      "The reference rates are the ones in your price book for your market, so an out of date price book produces a confident wrong answer.",
      "Lines without a reference are listed, not scored, and the comparison makes no claim about whether they are good value.",
    ],
  },
  "photo-estimator": {
    summary:
      "Reads building details from a photograph into the calculator form, then runs the engines on the figures you confirm.",
    description:
      "The photograph is a fast way to get measurements into a calculator and a poor way to decide them. This surface separates the two jobs: the image is read for building details such as overall dimensions, building type and roof type, those readings are put in front of you beside the defaults the engine would otherwise assume, and the estimate is generated from the figures you confirm.",
    functions: [
      "Extracts overall dimensions, building type and roof type from an uploaded photograph.",
      "Presents each reading beside the engine default, so assumptions and observations are not confused.",
      "Records the corrections you make, which is how the readings improve over time.",
      "Runs the FRELUX estimation engines on the confirmed figures and returns quantities and cost.",
      "Saves the estimate to a project, where a later recalculation can pick it up.",
    ],
    advantages: [
      "Extraction and arithmetic are separated, so a bad reading is corrected in the form instead of being buried in a total.",
      "Engine defaults are shown explicitly, which is the difference between an assumption and a measurement.",
      "Corrections are captured, so the same misreading is less likely to reach the next estimate.",
    ],
    limits: [
      "What a photograph can establish is limited by perspective, obstruction and the absence of a scale reference.",
      "A single view cannot reveal depth hidden behind a wall, and a site measurement remains the authority.",
      "The readings are an input to the engines, and the estimate inherits every assumption the engine makes about specification.",
    ],
  },
  "count-vision": {
    summary:
      "Counts stacked material from a photograph, and refuses to answer when the count is not reliable.",
    description:
      "Counting a stack by eye is the step that decides how much material is ordered, and it is the step nobody checks. Counter-Vision reads a photograph of the stacked material and returns a count with a verdict, a confidence and a reason, under rules for image size, count range and minimum confidence. A count that cannot be supported comes back as unclear, with the reason kept, and the page runs its own check on the answer before anything is shown.",
    functions: [
      "Reads a photograph of stacked material and returns a count with a confidence and a reason.",
      "Returns one of three verdicts: counted, unclear, or nothing to count.",
      "Refuses a count below the configured confidence floor, which defaults to 0.6.",
      "Enforces an 8 megabyte image ceiling and a count ceiling of 5,000 units, and asks for a smaller section when the stack is too large for one frame.",
      "Validates the returned answer independently on the page, rejecting unreadable shapes and impossible values.",
      "Keeps the answer and its diagnostics with the result, so a count can be traced to the photograph that produced it.",
    ],
    advantages: [
      "The verdict separates a count from a guess, which is the difference that matters at the point of ordering.",
      "The confidence floor is a configured rule, so the standard can be raised for expensive material without changing the page.",
      "The reason is preserved on a failure, which tells you whether to retake the photograph or count by hand.",
    ],
    limits: [
      "It counts what is visible. A partly obscured stack or material of mixed size undercounts, and the verdict may still read counted.",
      "It does not identify the material or price it. The count is an input to a takeoff, not a quote.",
      "A clean photograph is still not a measurement of what is in the store, and a physical count remains the authority for delivery.",
    ],
  },
  "surface-assessment": {
    summary:
      "Turns a surface condition into a preparation list, with the priorities a painter or screeder prices from.",
    description:
      "Paint fails on preparation far more often than on the coating, and preparation is decided by the condition of the wall instead of by the finish chosen. This page takes the condition you select, new wall, previously painted, rough, dirty, damp or cracked, and returns the preparation steps that condition needs, each carrying a priority of high, medium or low, so the work that decides the outcome is separated from the work that is merely tidy.",
    functions: [
      "Returns preparation steps for the selected surface condition from a fixed rule table.",
      "Marks each step with a priority of high, medium or low, so the order of work is visible.",
      "Records the condition, the room name and any notes with the project.",
      "Stores the preparation list with the assessment, so a painter or screeder can price from it.",
      "States plainly that the guidance is not a diagnosis of the wall.",
    ],
    advantages: [
      "The same condition always returns the same list, which makes the preparation a specification instead of an opinion.",
      "Priorities separate the steps that decide whether the finish holds from the ones that only improve the look.",
      "Saving the assessment with a project keeps the preparation tied to the surface it was written for.",
    ],
    limits: [
      "It does not read a photograph or run a model. The condition is the one you selected and the list comes from a rule table.",
      "It is not a diagnosis. Damp needs a source investigation and a moisture reading, and structural cracks need an engineer.",
      "The list covers preparation, not products, coverage or cost, and those come from the calculators that hold your rates.",
    ],
  },
  "estimate-refresh": {
    summary:
      "Reprices a saved estimate at today's active prices and reports what moved and what could not.",
    description:
      "An estimate is true on the day it was made and drifts from there. Refreshing it means repricing each line at the price that is active today through the reference the line already carries, and being explicit about the lines that have no current price. The refresh reports the movement line by line and in total, keeps stale lines at their snapshot price, and says which price it used and from when.",
    functions: [
      "Reprices each snapshot line at the currently active price for its reference.",
      "Reports snapshot price, current price, money difference and percentage for every line.",
      "Keeps the snapshot price and counts the line as missing when no price is active today.",
      "Reports lines that carry no price reference as impossible to refresh, with the reason.",
      "Flags a currency mismatch between a line and the price it was matched to.",
      "Prints the effective date of each price used, so a stale price is visible instead of assumed current.",
    ],
    advantages: [
      "Missing prices are named instead of extrapolated, so the total never gains a number nobody supplied.",
      "The line by line movement shows whether a rise is concentrated in one material or spread across the estimate.",
      "Currency and effective date checks catch the two ways a current price can still be the wrong price.",
    ],
    limits: [
      "It reprices. It does not re-measure quantities, so a changed scope still needs the calculator that produced the estimate.",
      "A line with no price reference has to be repriced by hand or rebuilt.",
      "A refresh is only as current as the price book behind it, and an unmaintained book refreshes to the wrong number with confidence.",
    ],
  },
  "smart-calculator": {
    summary:
      "Reads a described project into the right calculator, deterministically, and explains the cost afterwards.",
    description:
      "Describing a job in a sentence is how people actually hold it in their heads, and the hard part is getting that sentence into a calculator without quietly changing what it said. The Smart Calculator reads the work type, the dimensions and the counted items out of the description using deterministic rules, shows what it read, and lists what it could not find. The engine for that trade then does the arithmetic. A model is asked only afterwards to explain the resulting cost in the visitor's own terms.",
    functions: [
      "Matches the work type from the words used and names the calculator the project belongs in.",
      "Reads rectangles and stated floor areas, converting feet to metres and showing both figures.",
      "Takes room, door and window counts when they are stated, and reports them as missing when they are not.",
      "Shows each item it understood with the words that produced it, so the reading can be checked before it is priced.",
      "Refuses to assume a unit that the description did not state.",
      "Sends the confirmed figures to the engine that owns the trade, and asks a model only to explain the cost that comes back.",
    ],
    advantages: [
      "The reading is deterministic and inspectable, so the same sentence always produces the same estimate.",
      "Missing values are named instead of defaulted, which keeps the estimate tied to what was actually described.",
      "The cost comes from the same engines as the calculators, so the explanation cannot contradict the numbers.",
    ],
    limits: [
      "A vague description gets a vague estimate, and the tool states what it lacked instead of filling it in.",
      "It reads a description, not a drawing. Measurements on a plan still have to be entered where they belong.",
      "The explanation of the cost is prose about the engines' output, not a second opinion on the quantity.",
    ],
  },
  "conversational-estimator": {
    summary:
      "Builds an estimate from a conversation, showing each fact it took and asking for what is missing.",
    description:
      "A project arrives as a story before it arrives as a takeoff: the rooms, what is being done in them, the size of the place. The conversational estimator reads that story in order, keeps each fact it takes with the words that produced it, and asks for the essentials it is still missing. When there is enough to work with it routes to the calculator for the trade with the figures entered.",
    functions: [
      "Parses the thread deterministically, so the same messages always produce the same estimate.",
      "Shows every understood fact with the evidence that produced it.",
      "Asks for missing critical details instead of estimating around them.",
      "Detects the language of the thread and answers in it.",
      "Routes to the matching calculator, and for paint runs the same quantity chain as the paint calculator: litres, container sizes, paintable area and coats.",
      "Uses the market price book where one is configured, and states when engine defaults were used instead.",
    ],
    advantages: [
      "The estimate can be checked line by line against the words that produced it.",
      "A missing length is a question instead of an assumption, which keeps the total honest.",
      "The routing means the visitor finishes in a calculator they can adjust, not a dead-end answer.",
    ],
    limits: [
      "It is a parser, not a model, so it will not infer a size nobody mentioned.",
      "Descriptions that mix several trades are routed one trade at a time.",
      "Quantities come from the engine for that trade, and the estimate inherits the engine's own stated assumptions about specification.",
    ],
  },
  "color-assistant": {
    summary:
      "Suggests paint colours and combinations from a description of a room, as inspiration instead of specification.",
    description:
      "Choosing a colour is a decision people make badly in a shop, under fluorescent light, holding a fan deck. The colour assistant takes a description of the room, its light, its furniture and the mood wanted, and returns suggested colours and combinations with names and codes that can be looked up in the colour library. It is a starting point for a scheme, and the page says as much: the suggestion is inspiration, and the wall is the test.",
    functions: [
      "Returns suggested colours and combinations from a described room, lighting, furniture and mood.",
      "Gives each suggestion a name and code so the shade can be looked up properly in the colour library.",
      "Meters recommendations against a daily free allowance and states when that allowance is used up.",
      "States that the output is inspiration instead of a specification.",
      "Hands quantities to the paint calculator, which measures the surface and applies the product coverage.",
    ],
    advantages: [
      "The description carries the detail that decides a scheme: light direction, floor tone and existing furniture.",
      "Codes make the suggestion checkable against a real shade instead of a screen approximation.",
      "The allowance is stated plainly, so a limit is a rule instead of a surprise.",
    ],
    limits: [
      "It carries no quantity, coverage or price. A colour is not an order.",
      "A screen is not daylight, and a scheme that reads well in a description can fail on the wall.",
      "The suggestion is generated from what you wrote, so an incomplete description produces advice built on a guess.",
    ],
  },
  "color-preview": {
    summary:
      "Renders a room in the colours you chose, from a photograph or a description, before any paint is bought.",
    description:
      "Paint is the cheapest material to change and the dearest to get wrong, and the decision is usually made from a colour chip the size of a stamp. A preview puts the chosen colours onto a room you can see: upload a photograph or describe the room, add the colours, and the tool renders the result with the lighting, mood and style you selected taken into account.",
    functions: [
      "Renders a preview of the room with the chosen colours applied, from a photograph or a room description.",
      "Accepts one or more colours, validated as hex values, before anything is generated.",
      "Takes room type, lighting condition, mood and style as inputs to the render.",
      "Returns a description of the preview alongside the image.",
      "Keeps the page out of search indexing, because it is a working surface instead of an answer.",
    ],
    advantages: [
      "A scheme can be compared against the actual room instead of a colour chip.",
      "The lighting and mood inputs make the render respond to the space instead of to a generic sample.",
      "Being kept out of the index means a generated preview of a private room never appears in search results.",
    ],
    limits: [
      "A render is not a measurement, and it carries no quantity, coverage or price.",
      "It cannot measure how daylight falls in the room, so a colour that looks right here can read differently on the wall.",
      "A photograph improves the render without making it a colour match, and a sample pot on the wall remains the authority.",
    ],
  },
};

export function getFaqArticle(slug: string): FaqArticle | undefined {
  return ALL_FAQ_ARTICLES[slug];
}

/** Section headings, in the order the article page renders them. */
export const FAQ_ARTICLE_SECTIONS = [
  { key: "description", heading: "What it is" },
  { key: "functions", heading: "What it calculates" },
  { key: "advantages", heading: "Why contractors use it" },
  { key: "limits", heading: "What it leaves out" },
] as const;
