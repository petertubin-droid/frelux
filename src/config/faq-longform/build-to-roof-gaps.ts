import type { LongFormArticle } from "@/config/faq-longform";

/**
 * Long form copy for the four tools that used to live only inside the
 * Build-to-Roof estimator: roof covering, the 3D roof geometry editor, the
 * suspended slab and stair takeoff and the building typology comparison. The
 * worked examples are the engines' own outputs for the figures quoted, and the
 * tests beside the engines pin the same numbers.
 */
export const BUILD_TO_ROOF_GAPS_LONGFORM: Record<string, LongFormArticle> = {
  "roof-covering": {
    description:
      "The roof covering is usually the largest single line on the roof, and it is also the easiest to over-order. The mistake is nearly always the same: treating every material as if it were sold by the square metre. Stone-coated tiles, GI sheets and shingles are fixed pieces, so dividing the roof area by the cover of one piece is right for them. Long-span aluminium is not a fixed piece. It is rolled to order, cut to the length of the slope, and laid side by side along the eave, so what matters is how many cover widths fit along the eave and how long each sheet has to be.\n\nThis page counts each material the way it is bought. It splits the roof into its planes, two rectangles for a gable, two trapezoids and two triangles for a hip, one plane for a mono-pitch or a flat roof, and adds their sloped areas. For long-span it counts 0.9 metre cover widths along each slope, adds the hip-end sheets for a hip roof, and gives the slope length every sheet is cut to and the linear metres to order. For fixed pieces it adds the waste to the measured area and rounds up once, so two roundings never stack. The ridge and hips get their trim allowance, the screws follow the area of covering actually ordered, and the fascia runs round the eaves. The rules are the same ones the Build-to-Roof estimate uses for its roofing stage, so a roof counted here and a roof counted inside the whole-building estimate give the same answer.",
    functions: [
      "Splits a gable, hip, mono-pitch or flat roof into its planes and adds the sloped area of each one, overhang included.",
      "Counts long-span aluminium as cover widths of 0.9 metres along each slope, plus the hip-end sheets on a hip roof, each cut to the slope length.",
      "Gives the long-span linear metres to order, which is how most suppliers quote and roll the sheet.",
      "Counts stone-coated tiles, GI sheets, shingles or a custom piece by adding waste to the area and dividing by the cover of one piece, rounded up once.",
      "Measures the ridge and the four hips with a five per cent trim allowance and the fascia round the full eave perimeter.",
      "Works out roofing screws from ten fixings per 1.52 square metre panel, applied to the area of covering actually ordered.",
      "Draws the roof in 3D so the overhang, pitch and roof type can be checked by eye before the order goes out.",
    ],
    worked:
      "Take a bungalow 12 metres long and 10 metres wide with a 0.6 metre overhang all round and a 25 degree gable roof in long-span aluminium. With the overhang the eave is 13.2 metres long and the roof is 11.2 metres across, so each slope runs 5.6 metres in plan. Divided by the cosine of 25 degrees, the slope length is 6.18 metres, which is the length every sheet is cut to. Along each eave, 13.2 metres divided by the 0.9 metre cover width is 14.67, so 15 sheets per slope and 30 for the roof. Five per cent waste takes that to 31.5, rounded up to 32 sheets, or 197.73 linear metres. The two planes together have 163.12 square metres of sloped area. The ridge runs the full eave length of 13.2 metres, 13.86 metres with the trim allowance. The 32 sheets cover 177.95 square metres, which at 6.58 fixings per square metre is 1,171 screws, 1,230 with five per cent for drops. The fascia round the eaves is 48.8 metres, 51.24 metres with waste. The same building with a hip roof in stone-coated tiles keeps the 163.12 square metres; at 0.46 square metres of cover per tile that is 373 tiles with waste, a 2 metre ridge and 33.36 metres of hips.",
    advantages: [
      "Uses the same plane decomposition, cover widths, coverages, trim allowance and screw density as Build-to-Roof, so the two never disagree.",
      "Orders long-span as lengths cut to the slope instead of as imaginary square panels, which used to inflate the count several times over.",
      "Rounds a fixed-piece order once, after waste, rather than rounding the count and then rounding again.",
      "Warns when shingles or stone-coated tiles are specified below their usual minimum pitch.",
      "Exports a CSV that BOQ Studio imports with descriptions, units and sections already in place.",
    ],
    limits: [
      "Rectangular footprints with one pitch only. Valleys, dormers and L-shaped plans need the 3D Roof Geometry Editor or a measured drawing.",
      "Rafters, purlins and trusses are counted by the Roof Framing calculator, not here.",
      "Long-span on a flat roof falls back to a panel count with a warning; flat roofs normally take a membrane.",
      "Minimum pitches and screw patterns vary by manufacturer, so the warnings are a prompt to check the product data sheet.",
      "Gutters, downpipes, valley troughs and flashings beyond the ridge and hips are not counted.",
    ],
    answers: [
      "Long-span aluminium is laid side by side along the eave, so the count is the number of cover widths that fit along each slope. The page divides the eave length, overhang included, by the 0.9 metre cover width and rounds up, doubles it for a gable, and cuts every sheet to the slope length. A 12 by 10 metre gable with a 0.6 metre overhang at 25 degrees takes 30 sheets cut to 6.18 metres, and 32 once five per cent waste is added.",
      "Stone-coated tiles, GI sheets and shingles come in fixed sizes, so the area method is right for them. The page takes the sloped roof area, adds the waste first and divides by the cover area of one piece, then rounds up once. A 163 square metre roof in stone-coated tiles, each covering 0.46 square metres, needs 373 tiles. Rounding the net count and then adding waste would round twice and over-order.",
      "On a gable the ridge runs the whole eave length, the building length plus both overhangs, because the gable ends are open. On a hip roof the ends slope too, so the ridge is only the difference between length and width, and four hips run from each eave corner up to the ends of the ridge along the pitch. Both lengths get a five per cent trim allowance for laps and cuts at the ends.",
      "The usual rule is ten fixings for a 1.52 square metre GI panel. That is really a density, about 6.6 screws per square metre, so the page applies it to the area of covering actually ordered rather than counting ten per piece. That matters for long-span, where one sheet can cover more than five square metres. A long-span roof with 178 square metres of sheet ordered needs about 1,230 screws once five per cent is added for drops.",
      "Yes. The page calls the same functions Build-to-Roof's roofing stage calls: the same plane split, the same cover width for long-span, the same coverage per piece, the same trim allowance and the same screw density. The tests run both on the same roofs, gable, hip and mono-pitch in several materials, and check that the sheet, ridge and hip counts are identical.",
    ],
  },
  "roof-geometry-editor": {
    description:
      "Every roof quantity starts with geometry. The covering, the ridge caps, the fascia, the timber and even the scaffold all come from a handful of measurements: how big each plane is on the slope, how long the eaves, verges, ridge and hips are, and how far the roof rises. On a simple rectangle those numbers follow from the length, width, overhang and pitch. Most houses are not quite that simple. A wing sticks out, a porch has its own lower pitch, a garage roof steps down, and the rectangle no longer describes what is being built.\n\nThis page handles both cases. The 3D model draws a rectangular gable, hip, mono-pitch or flat roof from the plan size, overhang, eave height and pitch, and measures every plane and edge. You can orbit it, zoom in and change any input and watch it redraw, which catches a wrong pitch or a forgotten overhang at a glance. For the parts a rectangle cannot describe there is a tracing canvas. Draw each section of the roof as its own outline, tell the page how many metres the canvas width represents, and give each section its own pitch. The page measures the plan area and perimeter of every traced outline and turns the plan area into the sloped area for that section's pitch. The model and the traced total are shown side by side, so a big difference flags a scale or pitch that needs another look before the numbers go anywhere else.",
    functions: [
      "Draws a rotatable 3D model of a gable, hip, mono-pitch or flat roof over its walls from the plan size, overhang, eave height and pitch.",
      "Splits the model roof into its planes and gives each plane's plan area and sloped area.",
      "Measures the eaves, verges, ridge, hips and fascia, the rise from eave to ridge, and the common rafter from eave to ridge.",
      "Provides a tracing canvas where any number of roof sections are drawn as outlines, each named and kept separately.",
      "Scales the canvas to metres from the width it represents and measures each traced section's plan area by the shoelace formula and its perimeter.",
      "Converts each traced section's plan area to its sloped area with that section's own pitch, and totals the traced roof.",
    ],
    worked:
      "Take a building 12 metres long and 10 metres wide with a 0.6 metre overhang and a 25 degree hip roof. With the overhang the roof covers 13.2 by 11.2 metres, a plan area of 147.84 square metres. The hip roof splits into two trapezoids, each with a 13.2 metre eave, a 2 metre ridge and a 5.6 metre plan depth, so 42.56 square metres in plan and 46.96 square metres on the slope, and two triangular ends, each 11.2 metres along the eave and 5.6 metres deep, so 31.36 square metres in plan and 34.6 on the slope. Together that is 163.12 square metres of sloped roof. The roof rises 5.6 metres times the tangent of 25 degrees, about 2.61 metres, and the common rafter from eave to ridge is 5.6 metres divided by the cosine of 25 degrees, 6.18 metres. The eaves run 48.8 metres round the building, the ridge is 2 metres and the four hips add up to 33.36 metres. Now add a porch on the tracing canvas. With the canvas set to 30 metres across its 600 pixels, a traced rectangle 200 by 100 pixels is 10 by 5 metres, 50 square metres in plan with a 30 metre perimeter. At its own pitch of 30 degrees, the porch covers 57.74 square metres of roof.",
    advantages: [
      "Shows the roof in 3D before anything is measured, so a wrong pitch, overhang or roof type is obvious.",
      "Measures the edges that drive trims and fascia as well as the areas that drive covering.",
      "Lets each traced section carry its own pitch, which a single-pitch calculator cannot do.",
      "Keeps the model and the traced sections side by side as a cross-check on scale and pitch.",
      "Exports every plane, edge and section as a CSV for BOQ Studio.",
    ],
    limits: [
      "The 3D model is a single rectangular roof; traced sections are measured in plan and on the slope but not drawn in 3D.",
      "A traced section's accuracy depends on the scale you enter and on how closely the outline follows the drawing.",
      "Valley lines where sections meet are not measured; check them on the drawing.",
      "Geometry only: covering, framing and structural design are done by the roofing and framing tools.",
      "Without WebGL the measurements still work but the 3D view is replaced by a message.",
    ],
    answers: [
      "For the model roof it measures every plane on the slope and in plan, the eaves, verges, ridge, hips and fascia, the rise from eave to ridge and the length of a common rafter. A 12 by 10 metre hip roof with a 0.6 metre overhang at 25 degrees has 163.12 square metres of sloped roof on 147.84 square metres of plan, rises about 2.61 metres and has 33.36 metres of hips. For traced sections it gives plan area, perimeter and sloped area.",
      "Use the tracing canvas. Draw each part of the roof as its own section, for example the main roof, a wing and a porch, and name them. Set how many metres the full width of the canvas represents, taken from a dimension on your drawing, and give each section its own pitch. The page measures every outline separately and adds the sloped areas into one traced total that sits beside the model.",
      "The traced outline gives a plan area in pixels by the shoelace formula, which works for any polygon whose sides do not cross. The scale you set turns pixels into metres. A sloped roof is larger than its plan, by one over the cosine of the pitch, so the page divides the plan area by the cosine of that section's pitch. A 10 by 5 metre porch at 30 degrees is 50 square metres in plan and 57.74 on the slope.",
      "Because they are two different descriptions of the roof. The model is the rectangle you typed in, with one pitch. The traced sections are the outlines you drew, each with its own pitch. On a simple rectangular roof they should agree closely. A large gap usually means the canvas scale is wrong, a pitch has been left at the default, or the tracing includes or misses a part of the roof.",
      "Yes. Drag on the model to orbit round it, scroll or pinch to zoom in and out, and change any dimension, the roof type or the pitch to see it redraw at once. The roof, the walls and the ridge and hip lines are drawn separately so the shape is easy to read. On devices that cannot run WebGL the page says so and keeps all the measurements working.",
    ],
  },
  "suspended-slab-stair": {
    description:
      "Going up a floor changes the concrete work completely. The ground floor sits on hardcore and needs little more than a mesh. An upper floor spans between beams, carries its own weight and everything on it, and has to be designed: a thickness that will not sag, bars of the right size at the right spacing, and a stair that people can climb safely. Then it has to be measured, because the slab and stair are one of the biggest pours on the building and need formwork and props that stay in place until the concrete can carry itself.\n\nThis page does both jobs with the same engine the Build-to-Roof estimate uses for its suspended floors stage. The floor is split into panels no larger than the beam grid allows, and the slab is sized by the span to effective depth rule of the code that applies in your market, with the bar diameter and spacing from the slab design. The stair is laid out as a dog-leg with a half landing: the number of risers that keeps each riser and going inside the market's stair rules, the 2R plus G step rule, the maximum pitch and the minimum width, with a waist thick enough for its span. The page then measures the slab and stair concrete, batches it by the market's nominal mix where the grade allows, counts the bars by diameter in the market's stock lengths, and measures binding wire, formwork, props and the labour quantities, printing the arithmetic behind every line.",
    functions: [
      "Divides each suspended floor into equal panels no larger than the maximum span the beam grid allows, 4.5 metres unless you set another.",
      "Sizes the slab thickness by the span to effective depth check of the market's code, and takes the bar diameter and spacing from the slab design.",
      "Lays out a dog-leg stair with a half landing to the market's riser, going, 2R plus G, pitch and width rules, and sizes its waist.",
      "Measures slab concrete on the net area less the stair opening, and the stair's waists, steps and landing, then adds waste.",
      "Batches concrete into cement bags, sand and aggregate at the market's nominal mix when the grade allows, or reports ready-mix volume when it does not.",
      "Counts every bar with its anchorage and laps by diameter and divides it into the market's stock lengths, with binding wire on top.",
      "Measures slab and stair formwork and the props needed on a 1.2 metre grid, re-used floor to floor.",
    ],
    worked:
      "Take a 12 by 10 metre upper floor, one suspended floor, 3 metres floor to floor, in Nigeria. With a 4.5 metre maximum span the floor divides into panels 4 by 3.33 metres, and a 150 millimetre slab passes the deflection check to Eurocode 2 and BS 8110, reinforced with 10 millimetre bars at 300 millimetres. The stair rules followed in Nigeria are those of Approved Document K for a private stair, so 3 metres divides into 15 risers of 200 millimetres with 225 millimetre goings, a 2R plus G of 625 millimetres and a pitch of 41.6 degrees, in flights of eight and seven risers with a half landing, 900 millimetres wide, on a 150 millimetre waist. The stair opening takes 2.99 square metres out of the slab, leaving 117.01 square metres, which at 150 millimetres is 17.55 cubic metres. The stair adds 1.09 cubic metres, so 18.64 cubic metres are placed and 19.57 cubic metres are ordered with five per cent waste. Batched at 1:1.5:3 that is 158 bags of cement, 8.22 cubic metres of sand and 16.44 cubic metres of granite. The bars come to 1,006.8 kilograms with waste, mostly 133 lengths of 10 millimetre bar at 12 metres, with 20.1 kilograms of binding wire. Formwork totals 135.23 square metres, and 86 props hold up the slab and stair.",
    advantages: [
      "Runs the same suspended floor and stair engine as Build-to-Roof, so a floor measured here matches the whole-building estimate.",
      "Follows the selected market's concrete standard, grades, stair rules, cement bag weight and bar stock length.",
      "Checks the stair geometry against the code before measuring it, so a stair that cannot be built is caught early.",
      "Orders bars in whole stock lengths and concrete with waste, the way the site actually buys them.",
      "Prints every quantity with its arithmetic and exports a CSV that BOQ Studio imports.",
    ],
    limits: [
      "The slab is designed on an assumed beam grid; the structural engineer's drawings and bar schedule replace it.",
      "Beams, columns and punching shear at columns are outside this page.",
      "One dog-leg stair with a half landing per floor; straight, spiral and cantilever stairs are not modelled.",
      "Grades above about C25/30 are reported as ready-mix volume rather than batched by nominal mix.",
      "Props are counted on a planning grid; the formwork contractor's design and striking times govern on site.",
    ],
    answers: [
      "The slab has to be thick enough that it will not deflect too far under load, which the codes check as a ratio of span to effective depth. The page splits the floor into equal panels no larger than the beam grid allows, 4.5 metres by default, works out the governing span and finds the thickness that passes. A 12 by 10 metre floor on panels of 4 by 3.33 metres comes out at 150 millimetres to Eurocode 2 and BS 8110.",
      "The floor-to-floor height is divided into equal risers, and the page chooses the number that keeps each riser and going inside the market's rules, with the 2R plus G step rule and the pitch limit checked too. With the Approved Document K rules followed in Nigeria and the UK, 3 metres divides into 15 risers of 200 millimetres with 225 millimetre goings, a 625 millimetre step rule and a 41.6 degree pitch, in two flights with a half landing.",
      "The slab is the net floor area, less the stair opening, times the thickness. The stair adds its two inclined waists, the triangular steps and the half landing. A 12 by 10 metre floor and its stair place 18.64 cubic metres of concrete. With five per cent waste, 19.57 cubic metres are ordered, and batched at 1:1.5:3 that needs 158 bags of cement, 8.22 cubic metres of sand and 16.44 of granite.",
      "The slab and stair designs give the bar diameter and spacing in each direction. The page measures every bar with the anchorage at its ends and the laps where one length joins the next, then converts the length to mass by diameter. A waste and offcut allowance is added, and the total length of each diameter is divided into the stock lengths your market sells, usually 12 metres, so the order is in whole bars. Binding wire is two per cent of the bar mass.",
      "Formwork covers the slab soffit and its edges, including round the stair opening, and the stair soffit, risers, strings and landing edges. Props are spaced on a 1.2 metre grid under every soffit, and because one set is struck and re-used on the next floor up, the count does not multiply with the number of floors. The 12 by 10 metre example needs 135.23 square metres of formwork and 86 props.",
    ],
  },
  "building-typology-comparison": {
    description:
      "The choice of building system is made early and is hard to undo. Block in a reinforced concrete frame is the default across much of Africa, light timber frame dominates North American housing, light-gauge steel is common in Australia and growing elsewhere, and the insulated brick and block cavity wall is the British standard. Each one changes what arrives on site, how many trades are needed, how long the walls take to dry, and how much of the floor the walls swallow. Comparing them usually means reading four different specifications that measure four different houses.\n\nThis page measures one house four ways. You enter the footprint, floor height, number of floors, internal wall length and the openings, and pick the systems to compare. The page works out the wall areas once and runs each system's assembly on exactly those walls, so every difference in the result comes from the system and not from the inputs. For each system it lists the wall materials with waste and the arithmetic behind them, the build-up from outside to inside, the finished wall thickness and the floor area that thickness takes, and three flags: whether the wall is insulated, whether its frame is combustible, and whether it needs wet trades. The timber, steel and cavity wall assemblies are the same ones the Build-to-Roof estimate attaches to every result. Build-to-Roof's own walls are block in a concrete frame, so for that baseline the page measures a preliminary frame of columns and a band beam with block infill, mortar and plaster, and states every assumption it makes.",
    functions: [
      "Measures the gross and net external wall area once and applies the same walls to every system compared.",
      "Runs the light timber frame, light-gauge steel and insulated cavity wall assemblies used by Build-to-Roof on those walls.",
      "Measures an RC frame with block infill baseline: columns at corners and bays, a band beam, bars, links, formwork, blocks, mortar and plaster.",
      "Lists each system's wall materials with waste and the formula behind every quantity.",
      "Reports each system's build-up, finished wall thickness and the floor area the wall takes along the external perimeter.",
      "Flags insulation, combustible frame and wet trades for each system and names the standards it follows.",
    ],
    worked:
      "Take a bungalow 12 by 10 metres with 3 metre walls, 22 metres of internal walls and 20 square metres of doors and windows. The external walls are 2 times 22 times 3, which is 132 square metres gross and 112 square metres net. As 9-inch block in a concrete frame, rendered outside and plastered inside, the wall is 255 millimetres thick and takes 11.22 square metres of floor along its 44 metre perimeter. The baseline frame has 14 columns and a band beam over every wall, 5.74 cubic metres of concrete with waste, 432 kilograms of Y12 and 192 kilograms of R8 links, then 862 external and 568 internal blocks and 356 square metres of plaster and render. As a light timber frame with 2 by 6 studs, the wall is about 164 millimetres and takes 7.22 square metres: 149 exterior studs, 42 OSB sheets, 121 square metres of batt insulation and 91 drywall sheets. As light-gauge steel the wall is about 114 millimetres and takes 5.02 square metres: 150 structural C-studs, 43 fibre-cement panels and mineral wool. As an insulated cavity wall it is about 316 millimetres and takes 13.9 square metres: 7,056 facing bricks, 1,176 inner leaf blocks, PIR boards and 536 wall ties. Between the thinnest and the thickest, 8.88 square metres of floor change hands.",
    advantages: [
      "One house and one set of inputs for every system, so the comparison is fair.",
      "Puts a number on the floor area a thick wall costs, which matters most on tight plots.",
      "Uses the same assemblies as Build-to-Roof, so a choice made here carries straight into the full estimate.",
      "States every assumption behind the RC frame baseline instead of hiding them.",
      "Exports every system's wall materials as a CSV that BOQ Studio imports.",
    ],
    limits: [
      "Walls only: foundations, floors, roofs, services and finishes beyond the wall linings are outside the comparison.",
      "The RC frame baseline is a preliminary, assumption-based frame, not a structural design.",
      "The timber assembly also counts its roof; those items are named on its column but left out of the bill.",
      "Above three storeys, timber, steel and loadbearing masonry usually need engineered fire, racking and loadbearing checks.",
      "Quantities only: prices, labour rates and programme come from your market's price book and your builder.",
    ],
    answers: [
      "Of the four systems compared, light-gauge steel is the thinnest at about 114 millimetres with fibre-cement outside and fire-rated board inside. Light timber frame with 2 by 6 studs is about 164 millimetres. A 9-inch block wall in a concrete frame, with 15 millimetres of render and plaster each side, is 255 millimetres. An insulated cavity wall of facing brick, a 100 millimetre insulated cavity and a 100 millimetre block inner leaf is about 316 millimetres.",
      "Every millimetre of wall thickness along the outside of the house is floor you cannot use. The page multiplies the external wall length by each system's finished thickness. On a 12 by 10 metre house, 44 metres of external wall takes 11.2 square metres as 9-inch block, 7.2 square metres as timber frame, 5.0 square metres as steel frame and 13.9 square metres as an insulated cavity wall, close to the size of a small bedroom between the extremes.",
      "Each system is a different list. The RC frame needs concrete, cement, sand, granite, main bars, links and formwork for the columns and band, then blocks, mortar and plaster. Timber and steel frames need studs, plates or tracks, sheathing, a weather barrier or board, insulation, internal boards and fixings. The cavity wall needs facing bricks, inner leaf blocks, cavity insulation, wall ties, DPC, mortar, lintels and weep vents. All are measured on the same walls.",
      "No. To compare materials it needs a frame, so it assumes 225 millimetre square columns at every corner and at bays of up to 3.6 metres, a 225 millimetre band beam over every wall that also spans the openings, four Y12 bars per member with R8 links at 200 millimetres, and 1:2:4 concrete. Every one of those assumptions is printed on the page. A structural engineer's frame design, with its own column layout and bar schedule, replaces it.",
      "The flags summarise three things that change how a building goes up and how it behaves. Insulated means the wall carries insulation in its build-up. Combustible frame means the structure itself burns, which affects fire separation and spacing. Wet trades means concrete, mortar or plaster that must cure, which adds drying time to the programme. They help choose a system, but they are not a fire rating, an energy rating or a code approval.",
    ],
  },
};
