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
  "swimming-pool": {
    description:
      "A swimming pool is a concrete tank sunk in the ground, finished to hold water and fitted with a pump and filter that pass the whole volume through clean sand several times a day. Budgets go wrong on pools when they are priced from the water area alone: the tiles cover the walls as well as the floor, the dig is bigger than the pool because the shell and the working space sit outside it, and the floor is longer than the pool because it slopes.\n\nThis page measures a rectangular pool with a floor that falls evenly from the shallow end to the deep end. It gives the water volume, the dig with working space, the blinding, the sloped floor slab and the walls up to the coping, the steel at a planning ratio, the waterproofing and tiles, the waterline band, the coping and the backfill. It then sizes the circulation. The pump must turn the pool over in the time your pool standard sets, the filter must be big enough for that flow at its rated filtration rate, and the pipes must keep the water slow enough to avoid noise, wear and a starved pump. Each of those figures is an input, because they are set by local standards and equipment makers.",
    functions: [
      "Multiplies the length and width by the average of the shallow and deep water depths to give the volume of water.",
      "Measures the excavation as the shell plus the working space on every side, down to the underside of the blinding.",
      "Measures the floor slab along its slope and the walls from the centreline length times the average height to the coping.",
      "Converts shell concrete into steel weight with the ratio you enter, and measures the inner and outer wall faces for formwork.",
      "Measures the floor and walls for waterproofing and tiling, adds tile waste, and gives the waterline band and coping lengths.",
      "Divides the volume by the turnover time for the pump flow, and the flow by the filtration rate for the filter area, then picks pipe bores by velocity.",
    ],
    worked:
      "Take a pool 10 metres long and 5 metres wide, 1.0 metre deep at the shallow end and 2.0 metres at the deep end, with walls 0.15 metres above the water to the coping. The average depth is 1.5 metres, so the pool holds 10 times 5 times 1.5, which is 75 cubic metres of water. With 200 millimetre walls and floor, the outside of the shell is 10.4 by 5.4 metres, and 0.6 metres of working space makes the dig 11.6 by 6.6 metres. Its average depth is 1.5 plus 0.15 plus 0.2 plus 0.05 of blinding, which is 1.9 metres, so about 145.5 cubic metres come out. The walls measure 30.8 metres on the centreline by 1.65 metres average height by 0.2 metres, which is 10.16 cubic metres, and the floor slab measures 5.4 metres by 10.45 metres along the slope by 0.2 metres, 11.28 cubic metres. At 110 kilograms per cubic metre, the 21.45 cubic metres of shell take about 2,360 kilograms of steel. The floor along its slope is 50.25 square metres and the walls 49.5, so about 99.75 square metres are waterproofed and about 109.7 square metres of tiles are bought with 10 per cent waste. Turning 75 cubic metres over in 6 hours needs 12.5 cubic metres an hour. A sand filter rated at 35 cubic metres an hour per square metre needs 0.36 square metres of bed. At 1.5 metres a second the suction needs a 65 millimetre bore, and at 2 metres a second the return can be 50 millimetres.",
    advantages: [
      "Measures the floor along its slope and the walls to the coping, so the tile and waterproofing quantities are not short.",
      "Includes the working space and the shell in the dig, so the excavation and backfill are not underpriced.",
      "Takes the turnover time, filtration rate and velocity limits from the user, so the equipment matches the local standard.",
      "Flags shallow deep ends that should be marked no diving and steep floors in standing depth.",
      "Exports a CSV that BOQ Studio imports with each line in its section.",
    ],
    limits: [
      "Covers rectangular pools with one even floor slope; hopper bottoms, freeform shapes and overflow edges need a pool designer.",
      "The shell thickness and steel ratio are planning figures; a water-retaining shell needs an engineer's design for cracking, uplift and earth pressure.",
      "The pump is sized for flow only; the working head through the filter, fittings and heater must be added from the maker's data.",
      "Balance tanks, heating, chemical dosing, lighting and the pool house are outside this calculation.",
    ],
    answers: [
      "Multiply the length by the width by the average depth. For a pool whose floor slopes evenly, the average depth is halfway between the shallow and deep ends. A 10 by 5 metre pool from 1.0 to 2.0 metres averages 1.5 metres and holds 75 cubic metres. Each cubic metre is 1,000 litres, so that is 75,000 litres to fill.",
      "Measure the walls on their centreline, which is the inside perimeter plus one wall thickness on each side, and multiply by the average wall height to the coping and the thickness. Add the floor slab measured along its slope. The example pool with 200 millimetre walls and floor takes about 10.2 cubic metres in the walls and 11.3 in the floor, about 21.5 cubic metres in all before any wastage allowance.",
      "The pump must pass the whole pool through the filter in the turnover time. Divide the volume by that time: 75 cubic metres every 6 hours is 12.5 cubic metres an hour. Then choose a pump that delivers that flow at the working head of your filter, pipework, fittings and any heater, which comes from the maker's pump curve.",
      "A sand filter is rated for a flow per square metre of bed. Divide the pump flow by that rate: 12.5 cubic metres an hour at 35 per square metre needs at least 0.36 square metres. Filters are sold by vessel diameter, so pick the next size up whose bed area is at least that figure.",
      "Tile the floor along its slope and all four walls up to the coping. The example pool has 50.25 square metres of sloped floor and 49.5 square metres of wall, about 99.75 square metres in all. With 10 per cent waste for cuts and breakage that is about 110 square metres, plus a 30 metre waterline band if a different tile is used there.",
    ],
  },
  "lift-traffic": {
    description:
      "Lifts are fixed early, because the shafts sit in the core and the core is fixed before almost anything else. Too few lifts, or lifts that are too small or too slow, and the building queues every morning for its whole life. The standard first check is the up-peak calculation: everyone arrives at the ground floor in a short period and travels up.\n\nThis page uses the round trip time method published in CIBSE Guide D and ISO 8100-32. From the car capacity and loading it works out how many passengers board each trip. From the number of floors it works out how many stops the lift will probably make and how high it will probably go. It adds the time to run up and down at rated speed, the time lost at each stop for slowing, doors closing and opening, and the time for passengers to get in and out. That round trip time gives the interval between lifts and the number of people the group can carry in five minutes. The arrival rate and the interval you need are inputs, because they depend on the building type and the guide you design to.",
    functions: [
      "Multiplies the rated car capacity by the car loading to give the passengers carried on each trip.",
      "Works out the probable number of stops and the highest floor reached for that many passengers spread over the floors.",
      "Calculates the time lost at each stop from the one floor flight time, the door closing and opening times and the rated speed.",
      "Adds the travel, stopping and passenger transfer times into the round trip time.",
      "Divides by the number of lifts for the interval and gives the five minute handling capacity and the average waiting time.",
      "Tries one lift upwards until both your arrival rate and interval targets are met, and reports that number.",
    ],
    worked:
      "Take ten floors above the entrance, 3.5 metres apart, with 80 people on each, 800 in all. Four lifts of 13 persons run at 1.6 metres a second with 0.8 metres a second squared acceleration, doors that open in 2 seconds and close in 3, and 1.2 seconds per passenger. At 80 per cent loading each car carries 10.4 passengers. Spread over ten floors that gives 6.66 probable stops and a highest floor reached of 9.54. Passing one floor at rated speed takes 2.19 seconds, and each stop costs 7.0 seconds for slowing, doors and starting again. The round trip is 2 times 9.54 times 2.19, plus 7.66 times 7.0, plus 2 times 10.4 times 1.2, which is about 120.3 seconds. Four lifts leave the entrance every 30.1 seconds and carry 103.8 people in five minutes, 13 per cent of the population. That meets a 12 per cent arrival rate but just misses a 30 second interval, so the analysis says 5 lifts are needed. A fifth lift, or a faster or larger car, would close the gap.",
    advantages: [
      "Uses the published classical up-peak method, so the figures can be checked against CIBSE Guide D by hand.",
      "Reports the number of lifts needed against both the arrival rate and the interval.",
      "Lets the designer test larger cars, faster lifts or more lifts in seconds before the core is fixed.",
      "Flags tall buildings where the speed looks low and groups that cannot meet the targets at any size.",
      "Gives landing entrances and travel for the bill of quantities.",
    ],
    limits: [
      "Morning up-peak with a single entrance floor and equal populations on each floor only.",
      "Lunch time and down-peak traffic, zoned or express groups, double deck cars and destination control need a traffic simulation.",
      "The average waiting time relation holds for car loadings of about 50 to 80 per cent.",
      "Shaft dimensions, pits, headroom, machine rooms and fire fighting lifts come from the lift maker and local codes.",
    ],
    answers: [
      "Work out the people arriving in the busiest five minutes, from the population and the arrival rate your guide sets for the building type, and the longest interval you will accept. Then add lifts until the group carries that many and leaves the entrance often enough. For ten floors of 80 people with 13 person cars at 1.6 metres a second, 12 per cent arrival and a 30 second interval need five lifts.",
      "Round trip time is how long one lift takes for a full cycle in the morning peak: loading at the entrance, running up with its stops, reaching the highest floor and returning. It is the sum of twice the run to the highest floor at rated speed, the time lost at every stop plus the return to the entrance, and the time for each passenger to get in and out.",
      "Handling capacity is the number of people the whole group carries up in five minutes, usually quoted as a percentage of the building population. It is 300 seconds times the passengers per trip times the number of lifts, divided by the round trip time. It must be at least the arrival rate your design guide sets.",
      "The interval is the average time between lifts leaving the entrance, the round trip time divided by the number of lifts. Your design guide sets the target for the building type. Many office designs aim for 30 seconds or less, while residential buildings commonly accept longer intervals.",
      "No. This is the first check a designer makes to size the core. A lift consultant and the chosen maker confirm the group with a full traffic simulation covering all the day's traffic patterns, and set the car, shaft, pit and headroom dimensions under the local lift code.",
    ],
  },
  "soil-bearing-pile-capacity": {
    description:
      "The strength of the ground decides the size of every footing and the length of every pile, and it can only be known by investigating the site: boreholes, trial pits, in situ tests and laboratory tests on samples. Once the soil report gives the design values, the capacity arithmetic follows well known methods. This page does that arithmetic in the open, so the figures can be checked line by line.\n\nFor a pad or strip footing it uses the general bearing capacity equation on effective stresses. The bearing factors Nc, Nq and Nγ come from the friction angle by Vesić's expressions, shape factors from De Beer and depth factors from Hansen, and the width term is reduced when the water table rises near the footing. The ultimate pressure less the overburden, divided by the factor of safety, is the allowable net bearing pressure. For a bored pile it adds shaft friction layer by layer through the borehole log, α times the undrained strength in clay and β times the effective vertical stress in sand, and the base resistance at the toe. The factors of safety, the friction coefficients and the limits on shaft and base resistance are inputs, because they belong to the code and the geotechnical engineer.",
    functions: [
      "Calculates the bearing capacity factors Nc, Nq and Nγ from the effective friction angle by Vesić's expressions.",
      "Applies De Beer shape factors and Hansen depth factors, and the effective unit weight below a high water table.",
      "Gives the ultimate bearing pressure, the allowable net pressure at your factor of safety, and a check against a column load.",
      "Works out the effective vertical stress through the soil layers, allowing for the water table.",
      "Adds the shaft friction of each layer, α cu in clay and β σ'v in sand, capped at the shaft limit you set.",
      "Adds the base resistance, 9 cu in clay or, in sand, the Nq you enter from the report times σ'v capped at your limit, and divides by the factor of safety for the allowable pile load.",
    ],
    worked:
      "Take a 2 by 2 metre pad founded 1.5 metres down in sand with no cohesion, a friction angle of 30 degrees and a unit weight of 18 kN per cubic metre, with the water table well below. The overburden is 18 times 1.5, which is 27 kPa. Vesić's factors at 30 degrees are Nq 18.40 and Nγ 22.40. The square shape raises the Nq term by 1.577 and lowers the Nγ term to 0.6, and the depth of 0.75 times the width raises the Nq term by 1.217. The ultimate pressure is 27 times 18.40 times 1.577 times 1.217, about 953 kPa, plus half of 18 times 2 times 22.40 times 0.6, about 242 kPa, which is about 1,195 kPa. Less the 27 kPa overburden and divided by 3, the allowable net pressure is about 389 kPa, so a 1,200 kN column, 300 kPa on the pad, passes. For a 0.6 metre bored pile 15 metres long with the water table at 2 metres, the top 6 metres are clay with cu of 40 kPa and α of 0.6, giving 24 kPa of shaft friction and 271 kN. Below is sand with φ' of 32 degrees and β of 0.35. At its mid depth of 10.5 metres the effective stress is about 110 kPa, giving 38.5 kPa and 654 kN over 9 metres. At the toe the effective stress is about 151 kPa. With the base bearing factor Nq of 40 taken from the report, that is about 6,059 kPa, above the report's 4,000 kPa limit for a bored pile base, so the base carries 4,000 kPa over 0.283 square metres, 1,131 kN. The ultimate load is about 2,056 kN, and at a factor of safety of 2.5 the allowable load is about 822 kN, so an 800 kN working load passes.",
    advantages: [
      "Takes every soil value from the user's site investigation, so the ground is never guessed.",
      "Shows the bearing factors, shape and depth factors and the friction in each layer for the engineer to check by hand.",
      "Allows for the water table in both the footing and the pile calculations.",
      "Lets the user cap shaft friction and base resistance at the limits the code or local practice sets.",
      "Adds site testing and pile concrete and boring to the bill of quantities.",
    ],
    limits: [
      "Covers vertical, centric loads on level ground; inclined or eccentric loads and slopes need further factors.",
      "Assumes uniform soil under the footing; a weak layer within the stressed zone needs a layered analysis.",
      "Does not check settlement, pile group effects, negative skin friction or the structural strength of the pile.",
      "Uses factors of safety; codes based on partial factors, such as Eurocode 7, need the engineer to apply them to the inputs.",
    ],
    answers: [
      "No. No calculator can know your ground. The bearing capacity depends on the soil strength, its unit weight and the water table, which come from boreholes, trial pits and tests in the site investigation report. This tool takes those values and does the arithmetic that turns them into a capacity, so the engineer can see and check each step.",
      "It uses the general bearing capacity equation: cohesion times Nc, plus the overburden times Nq, plus half the unit weight times the width times Nγ, each with shape and depth factors. The factors come from the friction angle by Vesić's expressions. For a 2 metre square pad at 1.5 metres in sand at 30 degrees, the ultimate is about 1,195 kPa and the allowable net about 389 kPa at a factor of safety of 3.",
      "The shaft and the base share the load. In each clay layer the shaft friction is the adhesion factor α times the undrained strength, and in each sand layer it is β times the layer's average effective vertical stress, split at the water table so the average is exact. Each is multiplied by the pile perimeter and the layer thickness. The base adds 9 times cu in clay, or in sand the deep foundation bearing factor Nq from the report times the effective stress at the toe, capped at the report's limit, times the base area. The total divided by the factor of safety is the allowable load.",
      "Use the factor your code or geotechnical engineer specifies for the method and the level of investigation. Footings are commonly designed with 2.5 to 3 on ultimate bearing, and piles with 2 to 3 on ultimate capacity. Lower values are only used where load tests on the actual piles prove the capacity.",
      "No. Bearing failure and settlement are separate checks, and on many sites settlement governs: a footing can be safe against failure yet settle too much. The geotechnical engineer checks immediate and consolidation settlement, and pile settlement under working load, from the soil's stiffness and compressibility in the report.",
    ],
  },
};
