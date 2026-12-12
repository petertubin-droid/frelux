import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the air conditioning load calculator. The worked example is
 * the engine's output for the page's example rooms and example climate
 * (35 °C, 20 g/kg outside; 24 °C, 9.3 g/kg inside). The climate figures are an
 * example only: the page leaves both outdoor fields blank for local data.
 */
export const airConditioningLoadGuide: CalculatorGuide = {
  slug: "air-conditioning-load",
  heading: "How the air conditioning load calculator works",
  howItWorks: [
    "Enter your design climate: the outdoor temperature and moisture content at the cooling design condition your code or engineer uses, such as the 1% design day. There is no global default, so both outdoor fields start blank and the page waits for your local figures before it sizes anything.",
    "Add one row per room that will get its own indoor unit: floor area, ceiling height, length of outside wall, window area and which way the window faces, any shading, whether the roof above is exposed, how many people use the room and the wattage of equipment in it.",
    "For each room the calculator adds up the heat coming in: through walls, roof and glass by U-value times area times temperature difference, with an allowance for sun on the outside; sun through the glass by orientation; outdoor air leaking in; and the heat given off by people, lights and equipment. Moisture from outdoor air and people is added as latent load.",
    "It adds the safety margin, 10% by default, converts watts to BTU per hour, and picks the next split unit size on sale that covers the room. A room too big for the largest size is given more than one unit and a warning.",
    "Finally it totals the building, converts to refrigeration tons, and divides the cooling by the unit efficiency (COP) to estimate the electrical load at peak, which matters for generator and inverter sizing.",
  ],
  workedExample: {
    intro:
      "The page's example rooms: a 24 m² living room with 10 m of outside wall and 4 m² of west-facing glass, four people and 300 W of equipment, and a 14 m² bedroom with 2 m² of east glass and two people. Both have 3 m ceilings, an exposed roof and 70% shading on the glass. With an example humid tropical climate typed in: 35 °C and 20 g/kg outside, 24 °C and 9.3 g/kg inside.",
    steps: [
      { label: "Living room: walls, roof, glass and sun", value: "2,691 W" },
      {
        label: "Living room: outdoor air, people, lights, equipment",
        value: "1,333 W",
      },
      { label: "Living room: moisture (latent)", value: "1,508 W" },
      { label: "Living room with 10% margin", value: "6,086 W, 20,766 BTU/h" },
      { label: "Living room unit", value: "24,000 BTU/h" },
      { label: "Bedroom with 10% margin", value: "3,262 W, 11,130 BTU/h" },
      { label: "Bedroom unit", value: "12,000 BTU/h" },
      { label: "Building total", value: "9.35 kW, 2.66 tons" },
      { label: "Electrical input at COP 3.2", value: "2.92 kW" },
    ],
    result:
      "The living room needs a 24,000 BTU/h split unit and the bedroom a 12,000 BTU/h unit. Together they draw about 2.9 kW of electricity at peak.",
    note: "In the living room the west glass alone brings in 980 W of sun, more than the walls. Shading that window better, or using glass with a lower solar gain, is often cheaper than buying a bigger unit.",
  },
  ratioTable: {
    caption:
      "Common split unit sizes and the cooling they deliver. The calculator picks the smallest size at or above each room's load with margin.",
    columns: ["Unit size", "Cooling", "Common name"],
    rows: [
      ["9,000 BTU/h", "2.64 kW", "0.75 ton, 1 hp"],
      ["12,000 BTU/h", "3.52 kW", "1 ton, 1.5 hp"],
      ["18,000 BTU/h", "5.28 kW", "1.5 tons, 2 hp"],
      ["24,000 BTU/h", "7.03 kW", "2 tons, 2.5 hp"],
      ["36,000 BTU/h", "10.55 kW", "3 tons"],
    ],
  },
  faqs: [
    {
      question: "How many BTU do I need per square metre?",
      answer:
        "There is no single figure. In the example, the rooms come out at about 230 to 255 W per square metre, roughly 800 BTU/h per m², mostly because of exposed roofs, west glass and humid outdoor air. A shaded room under another floor in a dry climate can need half that. That is why the calculator works room by room.",
    },
    {
      question: "Where do I get the outdoor design temperature?",
      answer:
        "From local climate data for the cooling design condition your code uses, for example the ASHRAE 1% dry bulb for your nearest weather station, or your national building energy code. Do not use the hottest day on record; units sized for that run inefficiently most of the year.",
    },
    {
      question: "What is the horsepower rating on air conditioners?",
      answer:
        "It is a trade name, not a measurement of cooling. In many markets a 1 hp unit is about 9,000 BTU/h and a 1.5 hp unit about 12,000 BTU/h, but brands vary. Always compare units by BTU/h or kW of cooling.",
    },
    {
      question: "Why is the building total just the sum of the rooms?",
      answer:
        "Because each room has its own unit, and each unit must handle its own room's peak. A central ducted system can take advantage of rooms peaking at different times, which a mechanical engineer accounts for with a diversity factor.",
    },
  ],
  limits:
    "This is a preliminary peak-hour load for choosing split and multi-split units. It does not run an hourly simulation, apply diversity between rooms, design ducts, or apply commercial ventilation rates. Ducted, central and commercial systems need a mechanical engineer's load calculation.",
};
