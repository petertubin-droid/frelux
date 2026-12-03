import { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

export const slabPropFormworkCalculatorGuide: CalculatorGuide = {
  slug: "slab-prop-formwork-calculator",
  heading:
    "Slab props and formwork: how the prop count, bearer timber and plywood area are worked out",
  howItWorks: [
    "A suspended slab is poured onto a temporary deck. That deck is a stack of four things, from the concrete down: plywood sheeting, secondary joists, primary bearers, and steel props standing on the slab below. Each layer spans a shorter distance than the one under it, which is why the props are at a wider spacing than the joists: a prop carries a bearer, the bearer carries several joists, and the joists carry the plywood between them.",
    "The plywood area is the slab's contact surface, not its plan area. The soffit is length times width; the edges are the perimeter times the slab thickness wherever the edge is formed. A 6 m by 4 m slab at 150 mm thick has 24 m² of soffit and 3 m² of edge, so 27 m² in contact with concrete. Cutting waste is added on top, and the answer is converted into whole 2440 by 1220 mm sheets, because plywood is bought in sheets and not in fractions of one.",
    "Props are counted at grid intersections. A 1.2 m grid over a 6 m span sets out props at 0, 1.2, 2.4, 3.6, 4.8 and 6.0 m: six positions, not five. Dividing the area by the square of the grid (24 ÷ 1.44 = 17) under-orders the frame badly, because the perimeter rows are where half the props actually stand. The prop grid is the same 1.2 m default used by the FRELUX suspended slab design calculator, so a quick takeoff and a design takeoff prop the same slab the same way.",
    "Primary bearers run the length of the slab, one line under every row of props, so their total length is the number of prop columns times the slab length. Secondary joists span across the width between bearers at a closer spacing, usually 400 mm for an 18 mm ply deck, so their length is the number of joist lines times the slab width. Both are ordered as timber in linear metres, which is how a timber merchant sells it.",
    "The prop grid is a starting figure, not a design. What a prop actually carries depends on the slab thickness, the concrete's weight while wet (about 24 kN/m³), the construction load of people and barrows, and the capacity of the prop at the height it is extended to. A prop extended far has a much lower capacity than the same prop nearly closed. Where the slab is thick, the span is long, or the props are tall, the spacing belongs to a temporary works designer.",
    "Striking time is not a calculation in this tool, and it is the most common way a propped slab is damaged. Props stay until the concrete has reached the strength the designer specified for striking, which is normally checked with cubes cured alongside the slab, not by counting days. Soffit formwork to slabs is typically struck later than the edges of beams; a slab propped for a week in cool weather may need far longer than one propped for three days in the heat.",
  ],
  workedExample: {
    intro:
      "A suspended slab 6.0 m long by 4.0 m wide, 150 mm thick, with the edges formed. Props on the standard 1.2 m grid, joists at 400 mm centres, 7.5% cutting waste, and 2440 x 1220 mm plywood sheets.",
    steps: [
      {
        label: "Soffit area (6.0 m x 4.0 m)",
        value: "24.00 m² of plywood in contact with the underside",
      },
      {
        label: "Edge formwork (20.0 m perimeter x 0.15 m deep)",
        value: "3.00 m² of edge board",
      },
      {
        label: "Total contact area and cutting waste",
        value:
          "24.00 + 3.00 = 27.00 m²; 27.00 x 1.075 = 29.03 m² of plywood to order",
      },
      {
        label: "Plywood sheets (29.03 m² ÷ 2.98 m² per 2440 x 1220 sheet)",
        value: "10 sheets, each expected to survive about 4 pours",
      },
      {
        label: "Props on a 1.2 m grid (6 rows x 5 columns)",
        value: "30 adjustable steel props at every intersection",
      },
      {
        label: "Primary bearers (5 prop columns x 6.0 m)",
        value: "30.0 m of bearer timber",
      },
      {
        label: "Secondary joists (16 lines x 4.0 m at 400 mm centres)",
        value: "64.0 m of joist timber",
      },
    ],
    result:
      "Slab propping and formwork takeoff: 29.03 m² of formwork (10 sheets of 2440 x 1220 mm plywood), 30 steel props on a 1.2 m grid, 30.0 m of primary bearer and 64.0 m of secondary joist timber for one pour.",
    note: "At Nigerian reference rates the material value of this takeoff is about ₦1.43 million, of which the props are the largest line because they are priced as a purchase. On a single job they are usually hired, which costs a fraction of that.",
  },
  ratioTable: {
    caption:
      "Typical slab propping and formwork proportions, with what each figure is decided by",
    columns: [
      "Element",
      "Common proportion or spacing",
      "What decides it",
    ],
    rows: [
      [
        "Prop grid",
        "1.2 m x 1.2 m for slabs up to about 200 mm",
        "Slab thickness and the capacity of the prop at its extended height",
      ],
      [
        "Primary bearers",
        "One line under every row of props",
        "Prop spacing, and the span the bearer has to cross",
      ],
      [
        "Secondary joists",
        "400 mm to 500 mm centres under 18 mm ply",
        "Plywood thickness: thinner sheets need closer joists",
      ],
      [
        "Plywood sheets",
        "2440 x 1220 mm, reused 4 to 8 times if sealed and handled well",
        "Sheet condition, sealing of the edges, and how carefully it is stripped",
      ],
      [
        "Edge formwork",
        "Depth equal to the slab thickness",
        "Whether the slab edge is exposed or sits inside a wall",
      ],
      [
        "Cutting waste",
        "5% to 10%",
        "Plan shape: a rectangular slab wastes less than one with openings and re-entrant corners",
      ],
      [
        "Striking time",
        "Set by cube strength, not by days",
        "The strength the designer specified for striking at the slab's span",
      ],
    ],
  },
  faqs: [
    {
      question: "How many props do I need per square metre of slab?",
      answer:
        "On a 1.2 m grid, a rectangular slab works out at roughly one prop per 1.4 m² to 1.7 m², but the honest answer is that props are not counted per square metre. They are set out on a grid, with a prop at both ends of every row, so a small slab has proportionally more props per square metre than a large one. A 6 m by 4 m slab on a 1.2 m grid needs 30 props, which is one per 0.8 m²; a 20 m by 20 m slab on the same grid needs 324, which is one per 1.23 m². Counting the grid is the only way to get the number an erector will actually set out.",
    },
    {
      question: "Why does dividing the area by the prop grid give the wrong count?",
      answer:
        "Because it counts the bays between props instead of the props. A grid is a set of lines, and a prop stands at every place two lines cross, including the four edges of the slab. Area divided by the square of the spacing gives the number of squares, and each square is bounded by four props that it shares with its neighbours. The shortfall is the whole perimeter row, which on a small slab is a third of the props.",
    },
    {
      question: "How long can formwork props stay in place?",
      answer:
        "Until the concrete has reached the strength the designer specified for striking, which is verified from cubes cured alongside the slab. It is not a fixed number of days: the same slab poured in cold weather reaches striking strength far more slowly than in hot weather, and a long span needs a higher strength than a short one. Props left too long are a scheduling cost; props removed too early are a structural failure, often visible as a sagging soffit months later.",
    },
    {
      question: "Can I reuse the plywood sheets on the next floor?",
      answer:
        "Yes, and most sites do. A sealed 18 mm sheet handled carefully typically survives four to eight pours, which is why the calculator shows both the sheets needed for this pour and the number of pours a sheet is expected to last. Reuse lowers the cost per pour, not the number of sheets you need to buy for the first one. Sheets should be cleaned and the cut edges sealed after every strip, because water into an unsealed edge is what destroys a sheet in two pours.",
    },
    {
      question: "Is 1.2 m the right prop spacing for my slab?",
      answer:
        "For a domestic slab around 150 mm to 200 mm thick, 1.2 m is a common starting point, and it is the spacing FRELUX's design calculator uses. It is not a rule that can be scaled up: a 250 mm slab, a prop extended to 4 m, or a slab carrying a block wall above needs closer spacing and heavier bearers, and the calculation belongs to a temporary works designer. The calculator warns when the spacing you enter is wider than the usual grid, and it will not present a wider grid as if it were safe.",
    },
    {
      question: "Do I need to form the slab edges as well as the soffit?",
      answer:
        "Yes, wherever the slab edge will be visible. The edge formwork is what stops the wet concrete running out sideways, and its depth is the slab thickness. Only a slab edge that is cast into a wall or a beam can be left unformed, which is why the calculator has a switch for it rather than assuming either way.",
    },
    {
      question: "What is the difference between a bearer and a joist?",
      answer:
        "A bearer is the heavier member that carries the joists and is itself carried by the props; a joist is the lighter member that sits on the bearers and carries the plywood. The load path runs concrete, plywood, joist, bearer, prop, slab below. Bearers therefore run in fewer, heavier lines under the prop rows, and joists run across them at a closer spacing, which is exactly how the two lengths in the takeoff are counted.",
    },
    {
      question: "Does this calculator design the propping?",
      answer:
        "No. It produces the material takeoff for a prop layout you choose, and it tells you what each figure is based on. Prop spacing, bearer sizes, prop capacity at the extended height, the load path through the slab below, and striking time are temporary works engineering, and they depend on the slab, the building and the sequence of pours. Use the numbers here to price and order, not to decide that the propping is adequate.",
    },
  ],
  limits:
    "Preliminary material takeoff for one suspended slab pour. It does not design the propping or the formwork, does not check prop capacity, bearer strength, deflection or the load carried into the slab below, and does not set striking times. Props are priced as purchase items; hire rates, erection labour, concrete, reinforcement, pumps and release agents are outside the total.",
};
