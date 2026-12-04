import type { LongFormArticle } from "@/config/faq-longform";

/**
 * Long form copy for the two temporary works calculators: the quick slab prop
 * and formwork takeoff, and the external access scaffold estimator.
 *
 * Both pages answer questions an erector and a buyer ask on the same afternoon,
 * so the prose stays with what the tools actually count: grid intersections,
 * cut lengths, whole sheets and the frame geometry. Prop capacities, tie
 * patterns and striking strengths belong to the designer, and the copy says so
 * instead of implying a rule that would be wrong on the next building.
 */
export const TEMPORARY_WORKS_LONGFORM: Record<string, LongFormArticle> = {
  "slab-prop-formwork-calculator": {
    description: `A suspended slab is not poured onto air. It is poured onto a temporary deck, and that deck is a stack of four layers, each of which spans a shorter distance than the layer under it. From the concrete down: plywood sheeting, secondary joists, primary bearers, and steel props standing on the floor below. The props are the legs of the whole arrangement, and the plywood is the face that gives the concrete its soffit. Everything between them exists to carry the wet concrete from one prop line to the next.

The reason the takeoff is worth a tool is that the four layers are bought in four different units. Plywood is bought in sheets, timber by the linear metre, and props are counted as pieces, bought or hired by the day or week. A single figure in square metres hides all of that. This page turns the slab, beams and columns you are about to pour into the purchases an erector will actually make, and shows the arithmetic behind each one so a quantity surveyor can check it line by line before the order goes out.`,
    functions: [
      "Converts every entered size from the unit you choose into metres before any quantity is worked out.",
      "Counts slab props at every grid intersection, both perimeter rows included, and beam props along each run with one at both ends.",
      "Picks the smallest BS 4074 Acrow prop size for the height each prop stands at: headroom less the deck, bearers and forkhead, and less the downstand under a beam.",
      "Screens the wet concrete load on each prop against your supplier's working load, or a published manufacturer table at that extension, and gives the widest grid that passes.",
      "Counts plywood by area, or marine boards and steel panels as whole pieces, plus bearers, joists, push-pull props, column clamp sets and release oil.",
      "Prices the steel items bought, or hired by the day or week for the days the formwork stays in place, and compares all three with a bamboo pole alternative.",
    ],
    worked:
      `Take a suspended slab 6.0 m long by 4.0 m wide and 150 mm thick, with the edges formed and the soffit propped on the standard 1.2 m grid with joists at 400 mm centres. The soffit is 6.0 times 4.0, which is 24.00 square metres of plywood in contact with the underside of the concrete. The perimeter is 20.0 m, and the edge form is that perimeter times the 0.15 m depth, which adds 3.00 square metres. The contact area is therefore 27.00 square metres, and with 7.5 percent cutting waste the plywood to order is 29.03 square metres, which is ten sheets of 2440 by 1220 mm plywood at 2.98 square metres each, with the tenth sheet carrying the offcuts. On a 1.2 m grid, the 6.0 m span sets out prop lines at 0, 1.2, 2.4, 3.6, 4.8 and 6.0 m, which is six rows, and the 4.0 m width sets out five columns, so the frame needs 30 props at the intersections. The primary bearers run the length of the slab under each of the five prop columns, which is 30.0 m of bearer timber. The secondary joists run across the width on 16 lines at 400 mm centres, which is 64.0 m of joist timber. Four purchases come out of one slab: ten sheets, thirty props, thirty metres of bearer and sixty four metres of joist`,
    advantages: [
      "The prop count comes from the layout an erector sets out, so the figure on the page is the figure on the deck.",
      "Sheets, timber and props are separate lines in the units they are sold in, which keeps the order usable by a merchant and a hire desk.",
      "The prop grid default is imported from the suspended slab design calculator, so the quick takeoff and the design takeoff cannot prop the same slab at different spacings.",
      "Cutting waste and edge formwork are shown as their own steps, so a reader can see where the difference between plan area and order area comes from.",
      "Prices come from the market material book and are never invented, and a line without a price asks for your own supplier figure instead of guessing.",
    ],
    limits: [
      "It does not design the propping. The load check is a screening figure; bracing, bearer sections and striking time are temporary works engineering decisions.",
      "Purchase prices and hire rates are supplier quotes. FRELUX does not survey hire rates, so those lines ask for your figure.",
      "Concrete, reinforcement, pumps, labour and the cost of the pour itself are outside the list.",
      "It assumes a rectangular slab. Openings and re-entrant corners need the extra form area measured separately.",
      "Tax is reported as not determined, because a rate that is right in one jurisdiction would be wrong in the next.",
    ],
    answers: [
      "Props are set out on a grid, so they are counted at intersections and not per square metre. A 6 m by 4 m slab on a 1.2 m grid needs six rows by five columns, which is 30 props, because the lines at the slab edges carry props too. Dividing the 24 square metres of soffit by 1.44 gives 17, and that figure counts the spaces between props. The shortfall is the whole perimeter row, which on a slab this size is nearly half the frame, so a takeoff built on area division under orders the job badly. On a large slab the two methods converge, which is why the error survives long enough to reach a site.",
      "The plywood quantity follows the contact area, which is the soffit plus the formed edges, and not the plan area of the slab. The soffit is length times width, and each exposed edge adds the slab thickness times that edge's length. Cutting waste is added on top, between five and ten percent depending on the plan shape, and the total is then divided by the area of one sheet and rounded up to whole sheets. A slab with openings or re-entrant corners wastes more because the offcuts cannot be used elsewhere, which is why the waste figure is an input rather than a fixed allowance.",
      "Props stay until the concrete has reached the strength the designer specified for striking, and that strength is checked from cubes cured alongside the slab, not counted in days. Weather decides how fast the strength arrives: the same slab poured in cold, wet weather may need far longer than one poured in heat. Soffit formwork to a long span is normally struck later than the edges of beams, and a prop removed early shows up months later as a sagging soffit that cannot be corrected without breaking out the slab.",
      "The size follows the height the prop actually stands at, not the room height. Take the floor-to-soffit headroom and subtract the deck, joists, bearers and forkhead: on a 3.0 m floor with timber bearers that is about 2.63 m, which a Size 1 prop (1.75 to 3.12 m) covers. Under a beam the prop is shorter again by the beam's downstand. A prop also loses capacity as it is extended, so the calculator checks the load at that height and lets you enter your supplier's chart figure.",
      "It depends on how long the formwork stays up and how many pours are ahead. A slab propped for two or three weeks on one building is usually cheaper hired; a contractor pouring floor after floor may recover the purchase price. The calculator prices the same takeoff bought, hired per day and hired per week from the rates you enter, and marks the cheapest. Timber, boards and release oil are bought either way, and a bamboo comparison shows the pole cost for the same props, as cost only, because bamboo has no rated capacity.",
      "No, and the page says so next to the result. The tool prices the material for a prop layout you choose, which is the part that is arithmetic. What a prop actually carries depends on the wet concrete at roughly 24 kilonewtons per cubic metre, the construction live load of people and barrows, the thickness of the slab and the capacity of that prop at the height it is extended to. A prop extended far has a much lower capacity than the same prop nearly closed. Where the slab is thick, the span long or the props tall, the spacing belongs to a temporary works designer and not to a calculator.",
    ],
  },
  "external-scaffolding-calculator": {
    description: `An access scaffold is two things at once. It is a face area, which is the figure a hire desk charges against, and it is a pile of members, which is the figure an erector handles and a merchant or a pole supplier delivers. A takeoff that gives only one of those is either a hire quote with no material behind it or a material list with no idea what the hire will cost. This page gives both, from the elevation you are working on.

The frame follows from two spacings. Bays run along the face and lifts run up the height, and between them they set every member in the scaffold: a standard at each bay boundary, a ledger between two standards at each lift, a transom across the width at each standard position, a deck of boards on every lift, and wall ties on the grid the design requires. Change the bay length and the whole count changes, which is why bay length is an input rather than a rule.

Bamboo is treated as the first class method it is on many West African sites, not as a fallback. It uses the same geometry, because the frame is the same shape, and then maps the members to poles, lashings and planks. A standard taller than the pole stock needs more than one pole, and that shows up as a separate count instead of being hidden inside a total.`,
    functions: [
      "Works the face area from the run length and height you enter, which is the area a hire rate is applied to and the area a client is shown.",
      "Derives the lifts from the height and the lift height, and the bays from the run length and the bay length, both rounded up because a part bay still needs a full frame.",
      "Counts standards, ledgers, transoms, boards and wall ties with the shared FRELUX scaffold engine, the same one the temporary works takeoff calls.",
      "Converts the frame into cut lengths: standards at the full height, ledgers at one bay, transoms at the deck width, so tube is ordered in the lengths it is cut to.",
      "Maps the same frame to bamboo when that system is chosen, adding a second pole wherever a standard is taller than the 6 m pole stock and counting a lashing at every joint.",
      "Prices tube, couplers, boards, ties, poles, lashings, planks and netting from the market material book, leaving any unconfigured line for your own supplier price.",
    ],
    worked:
      `Take a 30 m elevation at 6 m high with bays at 2.4 m and lifts at 2.0 m. The face area is 180 square metres, which is the figure a hire desk quotes against. The height gives three lifts, and the run gives thirteen bays, because 30 divided by 2.4 is 12.5 and a part bay still needs a full frame. Standards are two per bay plus one at the end of each row, so twenty eight. Ledgers are one per bay per row per lift, which is 78. Transoms are one at every standard position on every lift, which is 42. Boards are four per bay per lift, which is 156 boards, and at 2.4 m each that is 374.4 m of board. Wall ties on a 4 m grid come to eight positions along the run by two up the height, which is sixteen. Steel tube works out at 399.3 m: standards at 6 m each, ledgers at 2.4 m and transoms at the 1.05 m deck width. Couplers come to 240, because every ledger and every transom needs two. The bamboo version of the same frame needs 148 poles, 240 lashings and 374.4 m of plank, since each 6 m standard is a single pole at this height`,
    advantages: [
      "Face area, member counts and money are shown separately, so a hire desk, an erector and a buyer each read the figure they work with.",
      "Bamboo has its own material list with poles, lashings and planks, priced from the same market book as steel.",
      "The frame comes from the shared scaffold engine, so the exterior finishing calculators and this page cannot disagree about the same elevation.",
      "Bay length, lift height, deck width, boards per bay and tie spacing are all inputs, which means a system scaffold gets its own answer instead of a standard one.",
      "Netting is priced by area as its own line, so a wrapped elevation is visible in the total instead of arriving as a surprise.",
    ],
    limits: [
      "It does not design the scaffold. Tie patterns, bracing, leg loads, foundations and the competence of the erector belong to a scaffold design and a competent person.",
      "Hire charges and labour are not included. The total is the material value of the list.",
      "Bamboo is priced as the access method it is, and it is not presented as a designed frame with a published capacity on tall or exposed elevations.",
      "Netting is priced as debris netting by area and does not model wind loading on a sheeted elevation.",
      "Tax is reported as not determined, and no rate is applied on your behalf.",
    ],
    answers: [
      "Standards are counted from the bays, because a standard stands at every bay boundary including both ends of the run. Two rows of standards, inner and outer, mean two per boundary, so a 30 m elevation at 2.4 m bays has thirteen bays, fourteen boundaries and twenty eight standards. Shortening the bays increases the count and stiffens the frame, which is why bay length is entered rather than assumed. A system scaffold with 3 m bays gives a different and entirely valid answer for the same elevation, and the tool will produce it without argument.",
      "On many West African sites bamboo is the standard access method and it can be perfectly sound when the poles are straight and dry, every joint is lashed tightly, the frame is braced diagonally and the deck is wide enough to stand on with a board thickness that does not bounce. What bamboo is not is a designed structural system with a published member capacity, so it should not be loaded with stacked blocks or tiles, and it should not be used as the working platform for heavy trades on a tall or exposed elevation without a competent person looking at it. A cracked pole is replaced, never patched.",
      "Tube alone is a pile of pipes with no way of holding together. Couplers clamp the ledgers and transoms to the standards, and each member end needs one, so the count follows the frame: two per ledger and two per transom. A takeoff that lists tube and boards but forgets couplers stops the erector partway up the elevation and sends someone back for a fitting that costs a fraction of the delivery. Swivel couplers are used where members meet at an angle and right angle couplers elsewhere, and the tool prices a single coupler line because that is how they are bought in bulk.",
      "Four metres by four metres is the common maximum tie grid for a standard access scaffold, and the tool uses it as the default while letting you enter a tighter one. Ties are needed closer on tall elevations, on exposed sites and wherever netting or sheeting is fitted, because the wind load on a wrapped scaffold is far higher than on an open one. The tie pattern belongs to the scaffold design: the ties hold the frame to the building, and a scaffold tied to a wall that cannot take the pull is not tied at all.",
      "Nearly always hired, for any job shorter than a few months, and charged on the face area for the weeks the scaffold stands. That is why this page reports the face area first: it is the number a hire desk works from. The material list is what the erector handles and what a merchant or pole supplier delivers, and it is the figure that matters when the scaffold is bought outright or when a site owns its own stock. Hire charges, transport, labour and the cost of ties left in the wall are commercial items and are deliberately outside the material total.",
    ],
  },
};
