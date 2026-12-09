import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/** Cost-focused guide for the screeding estimator: volume, mix and labour. */
export const screedingCostEstimatorGuide: CalculatorGuide = {
  slug: "screeding-cost-estimator",
  heading: "How the screeding cost estimator works",
  howItWorks: [
    "Measure the area to be screeded, then decide the finished thickness. A bonded screed over a sound slab is usually 25 to 50 mm. A screed that carries underfloor services or insulation needs 50 to 75 mm, because it has to cover them and still have cover above.",
    "Multiply area by thickness to get the volume in cubic metres. One hundred square metres at 40 mm is four cubic metres, which is the number everything else comes from.",
    "Convert volume to materials with the mix ratio. A 1:4 cement to sand screed needs roughly six to seven 50 kg bags of cement per cubic metre and about half a cubic metre of sharp sand, more if the sand is damp and bulks.",
    "Add waste for spillage, uneven substrate and the edges, usually 5 to 10 per cent. Screed is not a material you want to run short of halfway across a room, because a cold joint shows in the finished floor.",
    "Labour is quoted per square metre and depends on access, whether the screed is pumped or barrowed, and whether a curing membrane or polythene is needed underneath.",
  ],
  workedExample: {
    intro:
      "A 100 m² ground floor being screeded at 40 mm over a slab, mixed 1:4 on site, with no underfloor heating.",
    steps: [
      { label: "Area", value: "100 m²" },
      { label: "Thickness", value: "40 mm" },
      { label: "Volume", value: "4 m³" },
      { label: "Cement at 6.5 bags per m³", value: "26 bags of 50 kg" },
      { label: "Sharp sand at 0.5 m³ per m³", value: "2 m³, about 3 tonnes" },
      {
        label: "Waste at 5 per cent",
        value: "add 2 bags of cement and 0.1 m³ sand",
      },
    ],
    result:
      "So 100 m² at 40 mm comes to 4 m³ of screed, which is about 28 bags of cement and 2.1 m³ of sharp sand once waste is included.",
    note: "Screed needs curing, not drying. Keep it damp for the first few days and stay off it for at least a week before tiling, longer for a thick screed.",
  },
  ratioTable: {
    caption:
      "Volume per 100 m² at common thicknesses, and the materials that follow from a 1:4 mix.",
    columns: ["Thickness", "Volume per 100 m²", "Cement, 1:4", "Sharp sand"],
    rows: [
      ["25 mm", "2.5 m³", "16 to 18 bags", "1.3 m³"],
      ["40 mm", "4.0 m³", "26 to 28 bags", "2.0 m³"],
      ["50 mm", "5.0 m³", "32 to 35 bags", "2.5 m³"],
      ["75 mm", "7.5 m³", "49 to 53 bags", "3.8 m³"],
    ],
  },
  faqs: [
    {
      question: "What is the minimum screed thickness?",
      answer:
        "About 25 mm for a bonded screed directly on a prepared slab. Below that it tends to break up under foot traffic. If the screed has to cover pipes or insulation, 50 mm is the practical minimum, and 65 to 75 mm is safer.",
    },
    {
      question: "Do I need a polythene membrane under the screed?",
      answer:
        "Over a ground bearing slab, yes, as a damp proof membrane, and it also stops the slab sucking water out of the screed before it cures. Over an upper floor, a separating layer is still usual so the screed can move independently.",
    },
    {
      question: "How long before I can tile on new screed?",
      answer:
        "A week is the usual answer for a thin screed, and longer for thick or unbonded work, roughly a day per 10 mm in cool conditions. Tiling too early traps moisture and pops the tiles.",
    },
    {
      question: "Is a self levelling compound cheaper than screed?",
      answer:
        "Per square metre at 3 to 5 mm, often yes, because it is fast and needs no barrowing. It is not a substitute for screed where you need to build up 40 mm or cover services, and it costs far more per millimetre.",
    },
    {
      question: "Does the estimate include labour?",
      answer:
        "Material and labour are shown separately. Screeding labour depends heavily on access: a pumped mix to a first floor costs more than a barrowed ground floor.",
    },
  ],
  limits:
    "This is a volume and cost estimate for screed. It does not design the mix for a structural slab, does not include the damp proof membrane or insulation, and cannot tell whether your slab needs repair first. Confirm bag yields against your supplier.",
};
