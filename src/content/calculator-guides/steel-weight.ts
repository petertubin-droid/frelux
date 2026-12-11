import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the steel weight calculator. The worked example is the
 * engine's output for the page's opening values: a 1000 mm × 1000 mm × 10 mm
 * plate at 7,850 kg/m³. The bar table is the engine's round-bar mass per metre.
 */
export const steelWeightGuide: CalculatorGuide = {
  slug: "steel-weight",
  heading: "How the steel weight calculator works",
  howItWorks: [
    "Pick the shape: plate, flat bar, round bar, square bar, equal angle or pipe. Each shape asks only for the dimensions it needs, in millimetres.",
    "The calculator works out the cross-section area. A plate or flat bar is width times thickness. A round bar is pi over four times the diameter squared. A pipe is the outer circle less the bore.",
    "Area times length gives the volume, converted from cubic millimetres to cubic metres.",
    "Volume times density gives the mass. The default is 7,850 kg per cubic metre, the standard figure for carbon steel. Change it for stainless steel, which is nearer 8,000, or for aluminium at about 2,700.",
    "It also shows the mass per metre, which is how merchants price bar and section, so you can multiply by your total run without recalculating.",
  ],
  workedExample: {
    intro:
      "A mild steel plate 1,000 mm long, 1,000 mm wide and 10 mm thick, at the carbon steel density of 7,850 kg/m³. These are the figures the page opens with.",
    steps: [
      { label: "Cross-section (1,000 mm × 10 mm)", value: "10,000 mm²" },
      { label: "Volume (10,000 mm² × 1,000 mm)", value: "0.01 m³" },
      { label: "Mass (0.01 m³ × 7,850 kg/m³)", value: "78.5 kg" },
      { label: "Mass per metre of this plate", value: "78.5 kg/m" },
    ],
    result:
      "A one metre square of 10 mm plate weighs 78.5 kg. Every millimetre of thickness adds 7.85 kg per square metre, which is a useful check on any plate quote.",
    note: "Reinforcing bar is rolled with ribs and sold by its nominal diameter. Its nominal mass, 0.00617 × d² kg per metre in BS 4449, matches the plain round bar figures in the table below to within rounding.",
  },
  ratioTable: {
    caption:
      "Mass per metre of round bar at 7,850 kg/m³. Multiply by the total length in your bar schedule to get the weight to order.",
    columns: ["Diameter", "Mass per metre", "12 m bar"],
    rows: [
      ["10 mm", "0.617 kg", "7.40 kg"],
      ["12 mm", "0.888 kg", "10.65 kg"],
      ["16 mm", "1.578 kg", "18.94 kg"],
      ["20 mm", "2.466 kg", "29.59 kg"],
      ["25 mm", "3.853 kg", "46.24 kg"],
    ],
  },
  faqs: [
    {
      question: "What density should I use for steel?",
      answer:
        "7,850 kg per cubic metre for carbon and mild steel, which covers rebar, plate, flat bar and most structural sections. Austenitic stainless steel is about 7,900 to 8,000. The calculator lets you type any density, so it also works for aluminium, brass or copper.",
    },
    {
      question: "How do I find the weight of a length of rebar?",
      answer:
        "Pick round bar, enter the bar diameter and the length. For a whole schedule, take the mass per metre from the table and multiply by the total metres of each diameter. Twenty 12 mm bars of 6 m is 120 m, or about 106.5 kg.",
    },
    {
      question: "Why does my supplier's section weight differ slightly?",
      answer:
        "Rolled sections such as angles have rounded roots and toes, and published tables include them. The calculator uses the plain geometry, so its figure can differ by a percent or two. For ordering a standard section, the supplier's table governs.",
    },
    {
      question: "Can I convert kg per metre to pounds per foot?",
      answer:
        "Yes. One kilogram per metre is 0.672 pounds per foot. The page has a converter for lengths and masses, and the dedicated steel unit converter handles section weights both ways.",
    },
  ],
  limits:
    "The calculator gives the theoretical mass from geometry and density. It does not include mill tolerances, coatings, galvanising, cutting losses or the root radii of rolled sections, and it does not check whether a member is strong enough for its load.",
};
