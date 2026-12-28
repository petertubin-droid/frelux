import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the staircase calculator.
 *
 * The figures in the worked example are the ones the engine returns for those
 * inputs, not rounded illustrations: a 3.0 m floor-to-floor, 1.0 m clear width
 * dog-leg stair in Nigeria gives 15 risers of 200 mm, a 225 mm going, a 41.6°
 * pitch and 1.24 m³ of concrete. Code limits in the table are the ones the
 * engine checks against for each market.
 */
export const stairCalculatorGuide: CalculatorGuide = {
  slug: "stair-calculator",
  heading: "How the staircase calculator works",
  howItWorks: [
    "Measure the total rise. The floor-to-floor height is what the stair has to climb, finished floor to finished floor, including the floor build-up. A storey measured as 3.0 m gives a stair of 3.0 m total rise, whatever the shape of the plan.",
    "Choose the fewest risers the code allows. Divide the rise by the maximum riser the market's stair code permits and round up. Fewer, taller steps are tiring and may be illegal; the calculator starts at that minimum and adds a riser whenever the going it implies falls outside the code.",
    "Set the going from the 2R + G rule. Twice the riser plus the going should land inside the comfort range the code sets (550 to 700 mm in the UK, Ireland, Nigeria and Australia; 590 to 650 mm in Germany). A 200 mm riser therefore wants a 225 mm going.",
    "Check the pitch and the clear width. The pitch is the angle of the flight (atan of riser ÷ going); UK practice caps it at 42°. The clear width is raised to the code minimum when you type a narrower stair, and reported as raised, not silently widened.",
    "Measure what it takes to build. The waist is designed as an inclined slab and its deflection checked, then the concrete (two inclined waists, the step triangles and the half landing), the cement, sand and granite at the market's nominal mix, the formwork, the props and the bars by diameter in stock lengths.",
  ],
  workedExample: {
    intro:
      "A dog-leg stair from ground floor to first floor in a Nigerian house: 3.0 m floor-to-floor, 1.0 m clear width, 25 mm cover, 1:1.5:3 concrete batched on site, 5% waste.",
    steps: [
      { label: "Total rise", value: "3.0 m" },
      {
        label: "Fewest risers at 220 mm maximum",
        value: "14 risers of 214.3 mm",
      },
      {
        label: "Going the 2R + G rule wants at 214 mm",
        value: "196 mm, below the 220 mm minimum",
      },
      {
        label: "One more riser, so the going fits",
        value: "15 risers of 200 mm",
      },
      { label: "Going at 200 mm riser, 2R + G = 625 mm", value: "225 mm" },
      { label: "Pitch", value: "41.6°" },
      {
        label: "Two flights and a half landing",
        value: "8 + 7 risers, 7 + 6 treads, landing 2.10 × 1.00 m",
      },
      { label: "Total going (both flights)", value: "3.15 m" },
      { label: "Waist, designed and deflection checked", value: "150 mm" },
      {
        label: "Concrete: waists + 13 step triangles + landing",
        value: "1.24 m³ (order 1.30 m³ with 5% waste)",
      },
      {
        label: "Cement, sand and granite at 1:1.5:3",
        value: "11 bags of 50 kg, 0.55 m³ sand, 1.09 m³ granite",
      },
      {
        label: "Formwork, props and reinforcement",
        value: "11.75 m², 5 props, 83.4 m of 10 mm bars (7 × 12 m lengths)",
      },
    ],
    result:
      "So a 3.0 m dog-leg stair, 1.0 m wide, needs 15 risers of 200 mm with 225 mm goings, a 150 mm waist, 1.24 m³ of concrete (about 11 bags of cement), 11.75 m² of formwork and 7 lengths of 10 mm bar.",
    note: "A steeper or narrower site changes the answer: raise the total rise and the calculator adds risers rather than exceeding the maximum; lower the clear width and it reports the width it raised you to. The stair it measures is one dog-leg flight pair per floor, not a straight flight or a spiral.",
  },
  ratioTable: {
    caption:
      "Stair code limits the calculator checks against, by market. The going is the tread depth and the pitch is the angle of the flight.",
    columns: ["Market", "Code", "Riser", "Going", "2R + G", "Maximum pitch"],
    rows: [
      [
        "Nigeria, UK, Ireland, Ghana, Kenya",
        "BS 8300 / Approved Document K practice",
        "150 to 220 mm",
        "220 to 300 mm",
        "550 to 700 mm",
        "42°",
      ],
      [
        "United States",
        "IRC R311.7",
        "up to 196 mm",
        "at least 254 mm",
        "not set",
        "not set",
      ],
      [
        "Australia",
        "NCC Volume Two",
        "115 to 190 mm",
        "240 to 355 mm",
        "550 to 700 mm",
        "not set",
      ],
      [
        "Germany",
        "DIN 18065",
        "140 to 200 mm",
        "230 to 370 mm",
        "590 to 650 mm",
        "not set",
      ],
    ],
  },
  faqs: [
    {
      question: "How many steps is a 3 metre staircase?",
      answer:
        "Fifteen risers of 200 mm for a 3.0 m floor-to-floor in Nigeria and the UK. Fourteen risers would need 214 mm steps, which leaves a going below the 220 mm minimum once the 2R + G rule is applied, so the calculator adds the fifteenth step rather than build a stair that fails the code.",
    },
    {
      question: "What is the 2R + G rule?",
      answer:
        "Twice the riser plus the going, which should sit between 550 and 700 mm for a comfortable stair. A 200 mm riser with a 225 mm going gives 2 × 200 + 225 = 625 mm. The calculator picks the going that puts this figure in the middle of the range and then keeps it inside the code's own going limits.",
    },
    {
      question: "What is a comfortable riser height?",
      answer:
        "Between 170 and 190 mm for most homes, inside the 150 to 220 mm the codes allow. Below about 150 mm the stair uses a lot of plan; above 200 mm it is tiring on a daily climb, and above 220 mm it is outside the code in the UK, Ireland, Nigeria and Australia.",
    },
    {
      question: "How much concrete does a staircase need?",
      answer:
        "About 1.24 m³ for a 3.0 m dog-leg stair 1.0 m wide with a 150 mm waist, made up of the two inclined waists, thirteen step triangles and the half landing. Order 1.30 m³ to allow 5% waste, which at a 1:1.5:3 mix is about 11 bags of 50 kg cement, 0.55 m³ of sharp sand and 1.09 m³ of granite.",
    },
    {
      question: "Does it work for a straight flight or a spiral stair?",
      answer:
        "No. It measures one dog-leg stair with a half landing per floor, which is the shape most houses are built with. A straight flight, winders, a spiral or a helical stair has different geometry and different code checks, and the calculator says so rather than approximating it.",
    },
  ],
  limits:
    "One dog-leg stair with a half landing per floor, in reinforced concrete. Straight flights, winders, spiral and helical stairs, steel and timber stairs, handrail design, the floor or landing slab that carries the stair, and the structural design of the stair itself are outside this tool: it is a layout and takeoff, and a structural engineer's drawings govern what is built.",
};
