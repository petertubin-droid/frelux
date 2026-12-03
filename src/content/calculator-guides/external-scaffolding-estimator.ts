import { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

export const externalScaffoldingEstimatorGuide: CalculatorGuide = {
  slug: "external-scaffolding-estimator",
  heading:
    "External scaffolding: how the standards, ledgers, boards, ties and bamboo poles are counted",
  howItWorks: [
    "Access scaffold is one geometry with two material answers. The geometry is a series of bays along the face and a series of lifts up the height. A bay is the distance between two adjacent standards along the building; a lift is the height between two working levels. Everything else follows from those two spacings: standards are the vertical tubes, ledgers are the horizontal tubes running along the face, transoms are the short tubes running out from the wall to carry the deck, and boards are the deck you stand on.",
    "The face area is the length of the elevation multiplied by its height, and it is what a scaffold is hired on. The member counts are what an erector is paid to handle, and they are counted from the same two spacings. With 2.4 m bays and 2.0 m lifts, a 30 m long elevation 6 m high gives 13 bays and 3 lifts: 28 standards (two per bay plus one at the end of each), 78 ledgers (one per bay, per row, per lift), 42 transoms (one per standard position, per lift), 156 boards and 16 wall ties on a 4 m by 4 m grid.",
    "Member lengths follow from how each member is cut. Standards carry the full height, so the tube they use is the number of standards times the height. Ledgers span one bay and transoms span the deck width, so their tube is counted at those lengths. In tube and fitting scaffold, couplers join the members: two at every ledger and transom end, because a tube that is not coupled at both ends carries nothing. That is why the coupler count is twice the sum of the ledgers and transoms.",
    "Bamboo scaffold uses exactly the same geometry and different materials. Standards, ledgers and transoms are bamboo poles rather than steel tube, the joints are lashed rather than coupled, and the deck is split bamboo planks rather than scaffold boards. Poles come in about 6 m lengths, so a standard taller than 6 m needs more than one pole: a 9 m standard is two poles, not one and a half. Lashings are counted at the joints, at about 1.5 m of rope each. Bamboo is the normal access method on a very large number of West African sites, and a takeoff that leaves it out is not a takeoff of what those sites build.",
    "Wall ties are what stop a scaffold falling away from the building, and they are counted on a grid rather than a total. Ties at 4 m horizontally and 4 m vertically are the common maximum spacing for a standard scaffold; the grid is an input because a scaffold on a tall or exposed elevation needs closer ties, and a designer will specify them. Netting, if used, adds wind load to the whole frame, which is why the calculator warns that the tie pattern must be checked before an elevation is wrapped.",
    "Scaffold is nearly always hired rather than bought. The materials in this takeoff are what an erection consumes or what a buyer would purchase to own a set; the weekly hire charge for the face area is a commercial quote and is deliberately not part of the material total. Erection and dismantling labour, sole boards and foundations, toe boards, guardrails above the working lift, and inspection or tagging are also outside the list, and each of them is usually a larger share of the invoice than the tube.",
  ],
  workedExample: {
    intro:
      "A 30.0 m long external elevation, 6.0 m high, scaffolded with 2.4 m bays, 2.0 m lifts, four boards per bay, a 1.05 m deck and wall ties on a 4 m by 4 m grid.",
    steps: [
      {
        label: "Face area (30.0 m x 6.0 m)",
        value: "180.00 m² (1,937 ft²) of elevation",
      },
      {
        label: "Lifts and bays",
        value: "6.0 m ÷ 2.0 m = 3 lifts; 30.0 m ÷ 2.4 m = 13 bays",
      },
      {
        label: "Standards (two per bay, plus one at the end)",
        value: "2 x (13 + 1) = 28 standards",
      },
      {
        label: "Ledgers and transoms",
        value:
          "2 rows x 13 bays x 3 lifts = 78 ledgers; 14 positions x 3 lifts = 42 transoms",
      },
      {
        label: "Steel tube (standards at full height, ledgers and transoms cut)",
        value:
          "28 x 6.0 m + 78 x 2.4 m + 42 x 1.05 m = 399.3 m of tube",
      },
      {
        label: "Couplers (two at every ledger and transom end)",
        value: "2 x (78 + 42) = 240 right-angle couplers",
      },
      {
        label: "Boards (four per bay, per lift)",
        value: "156 boards x 2.4 m = 374.4 m of scaffold board",
      },
      {
        label: "Wall ties (4 m x 4 m grid)",
        value: "8 positions along x 2 up = 16 ties",
      },
      {
        label: "Bamboo equivalent",
        value:
          "28 standards x 1 pole (6 m stock) + 78 + 42 = 148 poles; 240 lashings = 360 m of lashing rope; 374.4 m of bamboo plank",
      },
    ],
    result:
      "Tube and fitting takeoff for the elevation: 399.3 m of steel tube, 240 couplers, 374.4 m of scaffold board and 16 wall ties, or in bamboo: 148 poles, 360 m of lashing and 374.4 m of plank for the same 180 m² face.",
    note: "At Nigerian reference rates the tube and fitting material set comes to about ₦2.05 million and the bamboo set to about ₦0.86 million. Both are purchase values; the hire charge for 180 m² of face for the duration of the job is usually far less.",
  },
  ratioTable: {
    caption:
      "External access scaffold proportions, and what each one is decided by",
    columns: ["Element", "Common proportion", "What decides it"],
    rows: [
      [
        "Bay length",
        "2.0 m to 2.6 m for tube and fitting",
        "Deck loading and the board lengths available",
      ],
      [
        "Lift height",
        "2.0 m, never more than about 2.7 m between working platforms",
        "The height a person can work and step up safely",
      ],
      [
        "Deck width",
        "0.6 m to 1.0 m working platform, 1.05 m where materials are stacked",
        "Whether the platform only gives access or also holds materials",
      ],
      [
        "Wall ties",
        "4 m x 4 m maximum grid; closer on tall or exposed elevations",
        "Wind load, building height, and what the facade can be tied into",
      ],
      [
        "Standards per metre of face",
        "About one per 1.2 m of elevation (two per bay)",
        "Bay length: shorter bays mean more standards and a stronger frame",
      ],
      [
        "Bamboo pole stock",
        "About 6 m per pole; standards taller than 6 m need more poles",
        "Pole length available locally and the height of the scaffold",
      ],
      [
        "Lashing",
        "About 1.5 m of rope per joint, two joints per ledger and transom end",
        "Pole diameter and the tightness needed for a stiff frame",
      ],
    ],
  },
  faqs: [
    {
      question: "How many scaffold standards do I need per metre of elevation?",
      answer:
        "With 2.4 m bays, a scaffold has two standards at every bay boundary plus one at the end, which works out at roughly one standard per 1.2 m of face. A 30 m elevation needs 28 standards: 14 positions along the wall, each with an inner and an outer standard. Shorter bays increase the count, which is why the bay length is an input rather than a fixed rule: a 1.8 m bay scaffold is stronger and uses about a third more standards.",
    },
    {
      question: "Can bamboo scaffolding be used instead of steel tube?",
      answer:
        "On many sites in Nigeria, Ghana and across West Africa it is the standard method, and it can be a perfectly serviceable access scaffold when it is built properly: poles of sound bamboo, tightly lashed at every joint, braced diagonally, decked with planks wide enough to stand on, and inspected as the job goes up. What it is not is a designed structural system with a published capacity. It should not be loaded with stacked materials, it must be rebuilt rather than patched if a pole cracks, and a tall or exposed elevation needs the same engineering judgement a steel scaffold would get.",
    },
    {
      question: "Why do I need couplers as well as tube?",
      answer:
        "Tube alone is a pile of pipes. A coupler is the clamp that fixes a ledger or a transom to a standard, and it is the joint that makes the frame. Two are needed at each end of every ledger and transom, because a member gripped at one end only is a lever, not a brace. That is why the count is twice the number of ledgers and transoms, and why a takeoff that lists tube without couplers will stop the erector halfway up the elevation.",
    },
    {
      question: "How close together should the wall ties be?",
      answer:
        "For a standard access scaffold, ties on a 4 m by 4 m grid are the common maximum, and they must be fixed to something in the building that can take a pull as well as a push. Closer spacing is required on tall scaffolds, on exposed elevations, and wherever netting or sheeting is fitted, because all of those increase the wind load the ties have to resist. The tie pattern belongs to the scaffold design, not to a rule of thumb applied at the top of a ladder.",
    },
    {
      question: "Is scaffold hired or bought?",
      answer:
        "Nearly always hired, for any job shorter than a few months. Hire is charged on the face area for the weeks the scaffold stands, which is why the takeoff gives the face area as well as the members. Buying a set only makes sense for a contractor who erects scaffold continuously, and even then the hire of the boards and the transport usually beats owning them. The material total here is what a purchase would cost, and it is not what the invoice for this job will say.",
    },
    {
      question: "Does netting change the scaffold I need?",
      answer:
        "Yes, and this is the change people miss. Netting or sheeting turns a permeable frame into a sail: the wind load on the elevation rises sharply, and the ties, the standards and the foundations all have to resist it. That is why the calculator warns when netting is switched on. The netting itself is priced as an area, but whether the scaffold can carry it is a design question for the person who specified the tie pattern.",
    },
    {
      question: "How long does it take to erect a scaffold?",
      answer:
        "Roughly 20 m² to 40 m² of face per person per day for a straightforward tube and fitting scaffold with good ground access, which means a 180 m² elevation is typically two to four days for a small gang. Bamboo is often quicker on a simple elevation because the poles are lighter and no couplers are needed, but it needs more skill at the lashing. This calculator does not price erection time: it gives you the materials and the face area, and the labour rate is yours to apply.",
    },
    {
      question: "Why is the deck counted in metres of board rather than in boards?",
      answer:
        "Because scaffold boards are sold by length and cut on site, and because the same deck can be built from different board lengths. Four boards per bay on a 2.4 m bay is 9.6 m of board per bay per lift, which is the figure a supplier quotes against. The board count is shown as well, so an erector can check the number of pieces against the number of bays.",
    },
  ],
  limits:
    "Preliminary material takeoff for one external access scaffold erection. It does not design the scaffold, size the standards, check tie capacity, foundation bearing, wind loading or deck loading, and it does not cover internal, birdcage or suspended scaffolds. Hire charges, erection and dismantling labour, sole boards, guardrails, toe boards and inspection are outside the total.",
};
