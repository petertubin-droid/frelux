import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the soil bearing and pile capacity calculator. The page ships
 * with every soil value blank; the worked example uses illustrative soil
 * report values only, and its figures are the engine's output for them.
 */
export const soilBearingPileCapacityGuide: CalculatorGuide = {
  slug: "soil-bearing-pile-capacity",
  heading: "How the soil bearing and pile capacity calculator works",
  howItWorks: [
    "Start from your site investigation report. The page does not estimate the ground: every soil strength, unit weight, friction coefficient and factor of safety starts blank and the page waits until you enter it.",
    "For a footing, enter its width, length and founding depth with the effective cohesion, friction angle and unit weight of the founding soil, the water table depth if the borehole struck water, and the factor of safety your code sets.",
    "The calculator applies the general bearing capacity equation with Vesić bearing factors, De Beer shape factors and Hansen depth factors, reduces the width term for a high water table, and gives the ultimate and allowable net bearing pressure. A column load, if entered, is checked against it.",
    "For a bored pile, enter the diameter, length and the layers from the borehole log. Each clay layer asks for its undrained strength and adhesion factor α, each sand layer for its friction angle and shaft coefficient β. Only when the toe lands in sand does the page ask for the base bearing factor Nq and the base limit from the report.",
    "The shaft friction is added layer by layer and the base resistance at the toe, and the total divided by the factor of safety is the allowable pile load. The ground profile drawing shows your layers, water table and foundations with the results.",
  ],
  workedExample: {
    intro:
      "Illustrative report values. A 2 m square pad founded 1.5 m down in sand: c′ 0, φ′ 30°, γ 18 kN/m³, water well below, factor of safety 3, with a 1,200 kN column. And a 0.6 m bored pile 15 m long with the water table at 2 m: 6 m of clay (γ 18, cu 40 kPa, α 0.6) over sand (γ 19, φ′ 32°, β 0.35), base Nq 40 and limit 4,000 kPa from the report, factor of safety 2.5.",
    steps: [
      { label: "Vesić factors at 30°: Nc, Nq, Nγ", value: "30.14, 18.40, 22.40" },
      { label: "Footing ultimate bearing", value: "1,195 kPa" },
      { label: "Allowable net, (1,195 − 27) ÷ 3", value: "389 kPa" },
      { label: "Column load on the pad, 1,200 ÷ 4", value: "300 kPa, passes" },
      { label: "Pile shaft in clay, 24 kPa over 6 m", value: "271 kN" },
      { label: "Pile shaft in sand, 38.5 kPa over 9 m", value: "654 kN" },
      { label: "Pile base, capped at 4,000 kPa", value: "1,131 kN" },
      { label: "Allowable pile load, 2,056 ÷ 2.5", value: "822 kN" },
    ],
    result:
      "The pad can take about 389 kPa net, so the 1,200 kN column passes. The pile's allowable load is about 822 kN, enough for an 800 kN working load.",
    note: "Without the 4,000 kPa limit the sand base would compute at over 6,000 kPa, more than a bored pile base mobilises at working settlement. That is why the base factor and its limit come from the soil report, not from the shallow footing formula.",
  },
  ratioTable: {
    caption:
      "Typical ranges reported for bored piles, for checking that report values are in the usual band. Use the figures in your own soil report.",
    columns: ["Value", "Typical range", "Used for"],
    rows: [
      ["Adhesion factor α, clay", "0.4 to 0.6", "Clay shaft friction α cu"],
      ["Shaft coefficient β, sand", "0.25 to 0.5", "Sand shaft friction β σ′v"],
      ["Footing factor of safety", "2.5 to 3", "Allowable bearing"],
      ["Pile factor of safety", "2 to 3", "Allowable pile load"],
    ],
  },
  faqs: [
    {
      question: "Can I use this without a soil test?",
      answer:
        "No. The capacity depends entirely on the soil values, and those come only from boreholes, trial pits and tests on your site. The page leaves them blank so a borrowed number is never used.",
    },
    {
      question: "Why does the page ask for Nq only for some piles?",
      answer:
        "A pile toe in clay uses 9 times the undrained strength. A toe in sand needs a deep foundation bearing factor and a limit on base resistance, which the soil report gives, so the page asks for them only when your layer log puts the toe in sand.",
    },
    {
      question: "Is allowable bearing the same as safe bearing?",
      answer:
        "Allowable net bearing here is the pressure with your factor of safety against shear failure. The safe bearing for design must also keep settlement within limits, which the geotechnical engineer checks.",
    },
    {
      question: "What about pile groups?",
      answer:
        "The result is for one pile. Groups can carry less than the sum of single piles, settle more, and can be loaded by settling soil around them. A geotechnical engineer checks the group.",
    },
  ],
  limits:
    "Vertical, centric load on level ground for one footing or one bored pile. Settlement, eccentric or inclined load, slopes, layered soil under footings, pile groups, negative skin friction, driven piles and code partial factors are outside this check. A licensed geotechnical engineer confirms the design and piles are proved by load testing.",
};
