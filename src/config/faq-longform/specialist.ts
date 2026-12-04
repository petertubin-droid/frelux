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
  "air-conditioning-load": {
    description:
      "Air conditioners are usually sold by rule of thumb: so many BTU per square metre, or one horsepower per bedroom. That works until a room has a big west window, a hot metal roof straight above the ceiling, or a crowd of people, and then the unit runs flat out all afternoon without bringing the temperature down. The opposite mistake is common too: a unit far too big for the room cools it quickly, switches off before it has removed the moisture, and leaves the air cold and damp.\n\nThis page works out the heat that actually enters each room at the hottest hour. It needs two local facts that no calculator can supply honestly for the whole world: the outdoor design temperature and the outdoor moisture content for the design condition your code or engineer uses. With those, it conducts heat through the walls, roof and glass, adds the sun striking the outside surfaces and shining through each window according to its direction, counts the outside air leaking in and the fresh air people need, and adds people, lights and equipment. Each room is then rounded up to the next unit size on sale, and the total is given in kilowatts, BTU per hour, tons of refrigeration and the electrical input at peak.",
    functions: [
      "Multiplies each wall's net area by its U-value and the design temperature difference, plus a sol-air allowance of 5 kelvin for sun on the outside surface.",
      "Adds the roof or ceiling above when it is exposed to the sky, with a sol-air allowance of 15 kelvin for a sunlit roof.",
      "Conducts heat through the glass and adds the sun shining through it: area times peak irradiance for the orientation times the solar heat gain coefficient times the shading factor.",
      "Turns air leakage and fresh air per person into a flow in litres per second, then splits it into sensible heat, 1.23 times the flow times the temperature difference, and latent heat, 3.01 times the flow times the moisture difference.",
      "Adds 75 watts of heat and 55 watts of moisture per person, lighting per square metre and the equipment you list, then the safety margin.",
      "Rounds each room up to the next unit size in your list and divides the cooling by the COP to give the electrical input.",
    ],
    worked:
      "Take a living room of 24 square metres with a 3 metre ceiling, 10 metres of outside wall, 4 square metres of single glazing facing west with blinds at a shading factor of 0.7, and a metal roof over the ceiling. Outside it is 35 degrees with 20 grams of moisture per kilogram of air; inside the target is 24 degrees and 9.3 grams. The temperature difference is 11 kelvin. The 26 square metres of solid wall at a U-value of 2.0 conduct 2.0 times 26 times 16, which is 832 watts once the 5 kelvin sun allowance is added. The roof at a U-value of 1.0 adds 24 times 26, or 624 watts. The glass conducts 5.8 times 4 times 11, about 255 watts, and the sun through it adds 4 times 500 times 0.7 times 0.7, which is 980 watts. Half an air change an hour of the 72 cubic metre room is 10 litres a second, and four people at 7.5 litres a second each add 30, so 40 litres a second of outside air brings 541 watts of heat and 1,288 watts of moisture. Four people add 300 watts of heat and 220 of moisture, lighting 192 watts and the television and fan 300 watts. The sensible load is 4,024 watts and the latent load 1,508, so 5,533 watts in all, and 6,086 watts with a 10 per cent margin. That is about 20,800 BTU per hour, so the unit to buy is 24,000 BTU per hour.",
    advantages: [
      "Uses the climate figures you enter, so the same room is sized correctly in Lagos, Dubai or Houston.",
      "Breaks the load down by source, which shows when blinds, roof insulation or a smaller west window would save a unit size.",
      "Separates moisture from heat, so humid climates get a unit that dehumidifies as well as cools.",
      "Gives the electrical input at peak for sizing the inverter, generator or solar system behind the air conditioners.",
      "Exports a CSV that BOQ Studio imports with the units, pipe sets and electrical load in place.",
    ],
    limits: [
      "A peak hour heat balance: thermal mass, time lag and hourly simulation are not modelled, so heavy walls are treated conservatively.",
      "Room loads are added without diversity, so the building total suits a set of split units, while central plant can usually be smaller.",
      "Default U-values, solar gains and internal gains are typical figures to replace with data for your materials, latitude and use.",
      "Ducted systems, commercial ventilation rates, server rooms and kitchens need a mechanical engineer's calculation.",
    ],
    answers: [
      "Work it out from the heat entering the room. A 24 square metre living room with a west window and a metal roof above needs about 20,800 BTU per hour at 35 degrees outside, so the next size up is 24,000. A 14 square metre bedroom with an east window needs about 11,100 BTU per hour, so a 12,000 unit covers it. Floor area alone misses the window, the roof and the people.",
      "The design temperature and humidity vary widely: a coastal tropical city and a desert city can share a temperature but differ by 10 grams of moisture per kilogram of air, and the moisture alone can change the unit size. The page asks for both from your local climate data for the design condition your code uses, and refuses to size without them.",
      "Sun through glass is often the largest gain in a room. Clear glass facing west can let in about 500 watts per square metre on a summer afternoon, east glass about 450 in the morning, glass facing the equator about 350, and glass facing the pole about 120. Blinds, tinted glass or an overhang cut this, and the page shows exactly how much.",
      "Latent load is the moisture the unit must condense out of the air. It comes from humid outside air and from people. In the worked living room it is 1,508 of 5,533 watts, more than a quarter. A unit that is too large cools the air quickly, switches off before removing the moisture, and leaves the room cold and clammy.",
      "Divide the cooling output by the COP. The two rooms in the example need 9.3 kilowatts of cooling, and at a COP of 3.2 that draws about 2.9 kilowatts of electricity at peak. An inverter unit with a higher COP draws less, which matters when the power comes from a generator or batteries.",
    ],
  },
};
