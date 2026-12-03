import type { LongFormArticle } from "@/config/faq-longform";

/**
 * Long form copy for the specialist tools: stormwater, metalwork, joinery,
 * air conditioning, pools, lifts, ground capacity and formwork. Each article
 * keeps the tool honest about what it is: a preliminary design and takeoff aid
 * whose inputs come from site data and whose results a qualified professional
 * confirms against the local code.
 */
export const SPECIALIST_LONGFORM: Record<string, LongFormArticle> = {
  "stormwater-soakaway": {
    description:
      "Rain that lands on a roof or a yard has to go somewhere, and on most small sites it goes into a pipe and then into the ground. Two numbers decide the design. The first is how hard it rains during the storm the drain must survive, which is a local fact from rainfall records for a return period the authority chooses. The second is how fast the ground swallows water, which is a site fact from an infiltration test dug where the soakaway will sit. Neither can be looked up globally, and a calculator that pretends otherwise produces pipes that flood and soakaways that never empty.\n\nThis page takes both numbers from the user and does the arithmetic around them. Each surface goes in with its plan area and a runoff coefficient that says how much of the rain runs off it. The rational method turns that into a peak flow. Manning's equation then tests each pipe bore you can buy, full bore at your gradient, and the page picks the smallest one that carries the flow, checking that the water moves fast enough to carry silt and slow enough not to scour the pipe. The gullies, chambers, pipe lengths and trench volumes follow from the layout, and the optional soakaway is sized by the storage balance in BRE Digest 365, with a check that it drains half its water within a day.",
    functions: [
      "Adds every surface's plan area multiplied by its runoff coefficient into one effective sealed area.",
      "Converts the design rainfall intensity you enter into a peak flow with the rational method, Q equals C times i times A.",
      "Tests each available pipe bore full bore with Manning's equation and selects the smallest one that carries the flow.",
      "Checks the full bore velocity against a self-cleansing floor of 0.75 metres a second and a scour ceiling of 3 metres a second.",
      "Counts gullies, inspection chambers and pipe lengths, and measures trench excavation, granular bed and surround, and backfill.",
      "Grows a square soakaway until its void stores the storm less the outflow through its sides, then checks the half emptying time.",
    ],
    worked:
      "Take a house with a 200 square metre roof at a runoff coefficient of 0.95 and a 100 square metre paved yard at 0.8. The effective sealed area is 190 plus 80, which is 270 square metres. With a local design intensity of 75 millimetres an hour, the peak flow is 270 times 75 divided by 3,600, about 5.63 litres a second. A 100 millimetre uPVC pipe with a Manning n of 0.010 laid at 1 in 100 carries 6.72 litres a second full bore, so it is the bore chosen, and its full bore velocity of 0.85 metres a second passes the self-cleansing check. A 40 metre run at one gully per 50 square metres gives six gullies, two inspection chambers at 45 metre spacing, and seven 6 metre pipe lengths once five per cent is added for cuts. A trench 0.6 metres wide and 0.9 metres deep is 21.6 cubic metres of excavation. For the soakaway, a 60 minute storm of 40 millimetres on 270 square metres sends 10.8 cubic metres to the pit. With plastic crates at a porosity of 0.95, a measured infiltration rate of 0.00001 metres a second and an effective depth of 1.5 metres, a pit 2.8 metres square stores what the sides cannot shed during the storm, and the stored water half empties in about 17 hours, inside the 24 hour limit.",
    advantages: [
      "Takes the design storm and the infiltration rate from the user, so no invented figure reaches the drawing.",
      "Picks from the bores you can actually buy when you list them, and says so plainly when none of them is big enough.",
      "Prints the expression behind every quantity, so a drainage engineer can check the bill in minutes.",
      "Shows the velocity checks beside the bore, so a pipe that will silt up is caught before it is laid.",
      "Exports a CSV that BOQ Studio imports with descriptions, units and sections already in place.",
    ],
    limits: [
      "Sizes pipes full bore; part full flow, surcharge, backwater and hydraulic grade lines need a drainage model.",
      "Gully spacing, chamber spacing and trench sizes are planning defaults that local regulations override.",
      "The soakaway ignores the base of the pit as it silts up, following BRE 365, and assumes a square plan.",
      "An infiltration rate below about 0.000001 metres a second usually rules a soakaway out altogether.",
      "Large catchments, attenuation tanks with flow controls and sewer connections need a qualified drainage engineer.",
    ],
    answers: [
      "Peak runoff comes from the rational method: the runoff coefficient times the rainfall intensity times the area. The coefficient says what share of the rain runs off, about 0.95 for a roof and 0.8 for concrete. A 200 square metre roof and a 100 square metre yard act like 270 square metres of sealed surface, so 75 millimetres an hour gives about 5.6 litres a second at the outfall.",
      "Design rainfall changes from one town to the next and with the return period the drainage authority sets, from one storm in two years for a yard gully to one in a hundred for flood routing. A single global figure would be wrong almost everywhere, so the page asks for the intensity from your local intensity, duration and frequency data and will not size a pipe until it has one.",
      "Manning's equation gives the full bore capacity of each pipe from its diameter, its gradient and the roughness of its wall. The page tries the bores in order, smallest first, and keeps the first one that carries the design flow. It then checks the full bore velocity: below 0.75 metres a second silt settles, above 3 metres a second the flow starts to scour joints and fittings.",
      "A soakaway has to hold the storm that falls on the surfaces draining to it, less whatever soaks away through its sides while the storm lasts. The page follows the BRE 365 balance, counting the side area up to half the effective depth, and grows a square pit until its void holds the difference. The infiltration rate must come from a test pit on your site at the soakaway depth.",
      "Once the storm is over the soakaway must shed half its stored water within 24 hours, so it has room for the next storm. The page divides half the stored volume by the outflow through the sides at half depth. Clay and other slow ground fail this check, and the answer there is usually an attenuation tank that releases water to a sewer or watercourse at a controlled rate.",
    ],
  },
};
