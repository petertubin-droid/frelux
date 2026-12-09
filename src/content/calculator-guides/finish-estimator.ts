import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/** Wall finish guide: the system, its coats, and the labour between them. */
export const finishEstimatorGuide: CalculatorGuide = {
  slug: "finish-estimator",
  heading: "How the wall finish estimator works",
  howItWorks: [
    "Measure the wall area you are finishing, per room, and deduct openings. A door is about 1.8 m² and a standard window about 1.5 m². On a small room the deductions are worth making, because they also reduce the number of angles you have to cut around.",
    "Choose the system, not just the material. A painted plaster wall is a different job from a skimmed one, a textured finish, or a tyrolene coat, and each has its own number of coats and its own coverage per kilogram.",
    "Multiply the area by the coats. Two coats of emulsion over a primer is the normal wall finish; a texture finish is usually one heavy coat over a primer, and a skim coat is a thin 2 to 4 mm layer that is then painted.",
    "Convert to bags or tins with the coverage on the pack. Skim and plaster are sold by the 25 kg bag and cover roughly 6 to 8 m² per bag at 3 mm, while texture covers less per kilogram because it is applied thicker.",
    "Labour is quoted per square metre and depends on the state of the wall. A new block wall needs filling and skimming; a previously painted wall may only need washing and two coats. The estimator keeps material and labour as separate lines because they move independently.",
  ],
  workedExample: {
    intro:
      "A 100 m² of internal wall in a new build: fill and skim at 3 mm, then a primer and two coats of emulsion.",
    steps: [
      { label: "Wall area, openings deducted", value: "100 m²" },
      { label: "Skim at 3 mm, 7 m² per 25 kg bag", value: "15 bags" },
      { label: "Primer, one coat at 10 m² per litre", value: "10 litres" },
      { label: "Emulsion, two coats at 11 m² per litre", value: "19 litres" },
      {
        label: "Waste and touch up at 10 per cent",
        value: "1 to 2 litres extra",
      },
    ],
    result:
      "So 100 m² of new wall comes to about 15 bags of skim, 10 litres of primer and 19 litres of emulsion, before labour.",
    note: "The skim is the expensive part of the wall, not the paint. A wall that only needs paint costs a fraction of one that needs skimming, so establish which you have before comparing quotes.",
  },
  ratioTable: {
    caption:
      "Planning figures per square metre of wall. Coverage belongs to the product, so confirm against the bag or tin you buy.",
    columns: ["Finish", "Coverage", "Coats", "Notes"],
    rows: [
      [
        "Skim coat at 3 mm",
        "6 to 8 m² per 25 kg bag",
        "One, then paint",
        "New or patched plaster",
      ],
      [
        "Gypsum plaster at 10 mm",
        "1.5 to 2 m² per 25 kg bag",
        "One",
        "Thicker build up, cheaper per m²",
      ],
      [
        "Primer or sealer",
        "8 to 10 m² per litre",
        "One",
        "Stops suction, saves topcoat",
      ],
      ["Emulsion", "10 to 12 m² per litre", "Two", "More on a rough wall"],
      [
        "Texture finish",
        "2 to 3 m² per kg",
        "One heavy coat",
        "Applied thick, needs skill",
      ],
      [
        "Tyrolene",
        "1.5 to 2.5 m² per kg",
        "One",
        "Exterior, thickness dependent",
      ],
    ],
  },
  faqs: [
    {
      question: "Do I need to skim a wall before painting it?",
      answer:
        "Not always. A sound plastered wall can be painted directly after filling and sanding. A block wall, a patched wall or anything with a texture you want gone needs skimming first, and that is where the cost sits.",
    },
    {
      question: "Why deduct doors and windows from the area?",
      answer:
        "Because you do not paint them, and because cutting in around an opening takes longer than rolling a flat wall. Deducting the opening and pricing the cutting in separately is how most painters quote, and it is fairer than pretending the wall is solid.",
    },
    {
      question: "How long should I wait between coats?",
      answer:
        "Until the previous coat is dry, which is a few hours for emulsion and longer in humid weather. Painting over a tacky coat traps solvent and shows as a patch that never quite dries.",
    },
    {
      question: "Is a texture finish cheaper than plaster and paint?",
      answer:
        "Sometimes on a large external wall, because it hides unevenness and goes on in one coat. Indoors it is usually dearer than paint, and it is much harder to remove later, so it is a decision you live with.",
    },
    {
      question: "Does the estimate include scaffolding or access?",
      answer:
        "No. Interior work usually needs a trestle or a small tower, exterior work above the ground floor needs scaffolding, and both are priced separately from the finish itself.",
    },
  ],
  limits:
    "This is a material and labour estimate for wall finishes. It assumes a sound substrate, so it does not include repairing damp, filling deep holes or removing old texture, and it excludes access equipment, trims and any joinery that has to be protected or cut in.",
};
