import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

/**
 * Guide text for the steel framing calculator. The worked example is the
 * engine's output for one load-bearing 6 m wall, 2.4 m high, with one
 * 1200 x 1200 mm window, C100x50x10 x 1.2 mm studs at 600 mm centres in
 * U102x50 x 1.2 mm track and a box header of C150x50x15 x 1.5 mm. The table is
 * the engine's square-corner centreline mass per metre, coating included.
 */
export const steelFramingGuide: CalculatorGuide = {
  slug: "steel-framing",
  heading: "How the steel framing calculator works",
  howItWorks: [
    "Enter each wall run with its length, its frame height from the underside of the bottom track to the top of the top track, whether it is load-bearing or a partition, and how many identical walls there are. Add doors and windows with their rough opening width, height and sill height. A sill of zero is a door.",
    "Studs are laid out the way a framer marks a track: at your centres from one end of the run, with a stud at the far end. Layout positions that fall strictly inside an opening are removed, because the opening is framed instead.",
    "Every opening gets a full-height king stud each side. A load-bearing opening also gets a jack stud each side carrying a header made of two C-sections, boxed with two tracks or fixed back to back. A partition opening gets a head track that runs past each jamb instead of a header.",
    "Cripple studs fill the space above the header or head track and below a window sill, one for each layout position inside the opening. If the opening plus its header is taller than the wall, the calculator says so rather than cutting a negative length.",
    "Top track runs the full length. Bottom track is cut out at doors. Bridging rows are placed at the interval you set, either flat strap on both flanges with solid blocking, or channel through the stud punchouts with a clip at every stud.",
    "Anchors go within the end distance of each bottom track segment and at no more than your spacing between. Screws are counted at each stud end, along headers, at bridging and at board edges and fields. Boards cover the net wall face with an offcut allowance.",
    "Optional floor joists and gable rafters follow the same rules: joists at your centres across the floor width between rim tracks, with web stiffeners and blocking rows, and rafters cut on the slope from half the span plus the overhang divided by the cosine of the pitch.",
    "Each section is totalled by length and mass. Mass is the square-corner centreline area times 7,850 kg per cubic metre plus the zinc or zinc-aluminium coating. In stock mode every piece is nested into your stock length, first-fit decreasing with a saw kerf, so the bar count and the offcut share are real.",
  ],
  workedExample: {
    intro:
      "One load-bearing wall 6 m long and 2.4 m high, studs C100x50x10 at 1.2 mm in U102x50 track at 600 mm centres, one window 1,200 mm wide and 1,200 mm high on a 900 mm sill, a box header of C150x50x15 at 1.5 mm and one row of strap bridging.",
    steps: [
      { label: "Layout studs: ceil(6,000 / 600) + 1", value: "11" },
      { label: "Less layout positions inside the window: ceil(1,200 / 600) - 1", value: "1, so 10 common studs" },
      { label: "Stud length: 2,400 - 2 x 1.2 mm track", value: "2,397 mm" },
      { label: "King studs and jack studs", value: "2 at 2,397 mm and 2 at 2,098 mm" },
      { label: "Header: 2 C150 and 2 U152 tracks at 1,200 + 2 x 50 mm", value: "1,300 mm each" },
      { label: "Cripples: 1 above at 148 mm and 1 below at 897 mm", value: "2" },
      { label: "Track: top 6,000, bottom 6,000, sill 1,500 mm", value: "13.5 m" },
      { label: "Bridging: 1 row, strap both sides and 3 blocks of 550 mm", value: "12 m strap" },
      { label: "Screws and anchors", value: "124 screws, 6 anchors" },
    ],
    result:
      "The wall takes 19 pieces of C100 stud section totalling 35.66 m, 13.5 m of U102 track, the header steel and 12 m of strap, about 121.5 kg of galvanised steel before any site allowance.",
    note: "Section sizes, the header build-up, the bridging interval and the anchors in this example are inputs, not a design. A licensed engineer or the framing manufacturer's span tables decide them for a real building.",
  },
  ratioTable: {
    caption:
      "Mass per metre of common cold-formed sections, square-corner centreline geometry at 7,850 kg/m³ with the coating included. Manufacturer tables that include corner radii can be a few percent lower.",
    columns: ["Section", "Gross area", "Mass per metre"],
    rows: [
      ["362S162-33 (3-5/8 in, 33 mil)", "172.7 mm²", "1.392 kg (0.935 lb/ft)"],
      ["362S162-43 (3-5/8 in, 43 mil)", "224.0 mm²", "1.794 kg (1.205 lb/ft)"],
      ["362S162-54 (3-5/8 in, 54 mil)", "279.4 mm²", "2.229 kg (1.498 lb/ft)"],
      ["C 89 x 41 x 10 x 0.75 mm", "141.0 mm²", "1.135 kg"],
      ["C 100 x 50 x 10 x 1.2 mm", "258.2 mm²", "2.086 kg"],
      ["C 150 x 50 x 15 x 1.5 mm", "411.0 mm²", "3.302 kg"],
    ],
  },
  faqs: [
    {
      question: "How many metal studs do I need for a wall?",
      answer:
        "Divide the wall length by the stud spacing, round up and add one for the end stud. A 6 m wall at 600 mm centres needs 11 on the layout, and a 12 ft wall at 16 inches needs 10. Then remove the layout positions inside each opening and add two king studs per opening, plus two jack studs if the wall is load-bearing, and the extra studs at corners and junctions.",
    },
    {
      question: "What stud spacing should I use for steel framing?",
      answer:
        "The common centres are 16 or 24 inches in North America and 400, 450 or 600 mm in metric markets. Load-bearing walls are often at 16 inches or 400 to 450 mm, partitions at 24 inches or 600 mm. Board fixing usually limits spacing to 600 mm (24 inches). The structural spacing comes from the engineer or the manufacturer's tables.",
    },
    {
      question: "What do SSMA names like 362S162-54 mean?",
      answer:
        "The first number is the web depth in hundredths of an inch, so 362 is 3-5/8 inches. S is a stud or joist with lips and T is a track. 162 is the flange width, 1-5/8 inches. The last number is the minimum base steel thickness in mils, so 54 is 0.054 inches. The calculator uses the design thickness, which is the minimum divided by 0.95.",
    },
    {
      question: "Should I order stock lengths or have the steel roll-formed to length?",
      answer:
        "Both work. Prefabricated frames in Australia and many other markets are roll-formed to the exact cut length, so the schedule is ordered as pieces. Merchants elsewhere sell stock lengths such as 10 or 12 ft and 3, 3.6 or 6 m. Switch to stock lengths and the calculator nests every piece into bars and shows the offcut share.",
    },
    {
      question: "Is the steel weight exact?",
      answer:
        "It is the gross section with square corners, at 7,850 kg per cubic metre, plus the metallic coating. Real sections have bend radii, so a manufacturer's published weight is usually a little lower. Use the manufacturer's figure when it is available.",
    },
    {
      question: "Does the calculator design the frame?",
      answer:
        "No. It counts the members of the frame you describe. It does not check stud capacity, header spans, joist deflection, bracing, shear walls or hold-downs, and the reference documents it names for your market are for your engineer. Every result carries the Engineer Review badge.",
    },
  ],
  limits:
    "This is a quantity takeoff of cold-formed steel framing. It does not size or check members, connections, bracing, shear walls, hold-downs, trusses or fire and acoustic ratings, and it does not price anything unless you enter a rate. A licensed engineer, the framing manufacturer and the local authority decide what is built.",
};
