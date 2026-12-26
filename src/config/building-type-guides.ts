/**
 * Quantity guides linked from house and flat building-type pages.
 *
 * People pricing a house ask trade questions ("how many blocks", "how many
 * roofing sheets", "how much paint"). Each guide below answers one of them
 * with the measurement method, and the page and its prerendered HTML both
 * read this list so a crawler and a visitor see the same links.
 */
export interface BuildingTypeGuide {
  label: string;
  path: string;
  /** The question the guide answers, shown beside the link. */
  answers: string;
}

export const RESIDENTIAL_QUANTITY_GUIDES: readonly BuildingTypeGuide[] = [
  {
    label: "Foundations and earthworks",
    path: "/learn/how-to-estimate-foundations-and-earthworks/",
    answers:
      "excavation, blinding, footing concrete and cement for the foundation",
  },
  {
    label: "Blockwork quantities",
    path: "/learn/how-to-calculate-blockwork-quantities/",
    answers:
      "how many blocks the walls need, with mortar and openings deducted",
  },
  {
    label: "Cement, sand and aggregate",
    path: "/learn/estimating-cement-sand-and-aggregate-with-visible-assumptions/",
    answers:
      "bags of cement and tonnes of sand from concrete and mortar volumes",
  },
  {
    label: "Reinforcement from a bar bending schedule",
    path: "/learn/how-to-estimate-rebar-from-a-bar-bending-schedule/",
    answers: "tonnes of iron rods by bar size and element",
  },
  {
    label: "Roofing sheets",
    path: "/learn/how-to-calculate-roofing-sheets/",
    answers: "how many sheets cover the roof, with laps and waste",
  },
  {
    label: "Electrical points and cable",
    path: "/learn/how-to-take-off-electrical-points-and-cable/",
    answers: "sockets, switches, lighting points and cable runs",
  },
  {
    label: "Plumbing first and second fix",
    path: "/learn/how-to-estimate-plumbing-first-and-second-fix/",
    answers: "pipework, fittings and sanitary items in two stages",
  },
  {
    label: "Plastering and rendering",
    path: "/learn/how-to-calculate-plastering-and-rendering-materials/",
    answers: "cement and sand to plaster the walls",
  },
  {
    label: "Floor screeding",
    path: "/learn/how-to-calculate-screeding-material-quantities/",
    answers: "cement and sand for the floor screed at your thickness",
  },
  {
    label: "Tile quantities",
    path: "/learn/how-to-estimate-tile-quantities-including-waste/",
    answers: "how many tiles and boxes each floor and wall needs",
  },
  {
    label: "POP ceilings",
    path: "/learn/how-to-calculate-pop-ceiling-material-quantities/",
    answers: "POP and board materials for the ceiling area",
  },
  {
    label: "Paint quantity",
    path: "/learn/how-to-calculate-paint-quantity-interior-walls/",
    answers: "litres and buckets of paint for the wall area and coats",
  },
  {
    label: "Labour",
    path: "/learn/labour-rates-versus-output-rates-in-construction/",
    answers: "how output rates turn quantities into labour days",
  },
  {
    label: "Bill of quantities",
    path: "/learn/how-to-build-a-bill-of-quantities-small-building/",
    answers: "how to set the quantities out as a priced bill",
  },
];
