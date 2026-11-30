/**
 * Market-scoped wall methodology profiles for the sequence planner.
 *
 * Each profile describes the load-bearing wall system that is standard
 * practice in a market, with the source that verifies it. Profiles marked
 * verified=false are generic masonry placeholders that MUST be disclosed
 * to users as unverified for that market (never silently treated as
 * Nigerian practice).
 */

export interface WallComponent {
  /** Human description used directly in plan text. */
  description: string;
  /** Nominal thickness in mm where meaningful (0 = n/a for frame walls). */
  thicknessMm: number;
  /** Unit label for materials lists. */
  unitLabel: string;
}

export interface WallMethodologyProfile {
  marketCode: string;
  /** Wall system from footing to DPC level. */
  foundationWall: WallComponent;
  /** External/load-bearing wall above DPC. */
  externalWall: WallComponent;
  /** Internal partition wall. */
  partitionWall: WallComponent;
  /** Optional framing note for frame-based markets. */
  framingNote: string | null;
  /** One-line methodology summary. */
  methodSummary: string;
  /** Provenance. */
  source: string;
  verified: boolean;
  confidence: "verified" | "industry_standard" | "pending_verification";
}

const NG_PROFILE: WallMethodologyProfile = {
  marketCode: "NG",
  foundationWall: {
    description:
      "9-inch (225mm) hollow sandcrete blocks, the standard for Nigerian foundation walls",
    thicknessMm: 225,
    unitLabel: "9-inch hollow blocks (225mm), mandatory for foundations",
  },
  externalWall: {
    description:
      "9-inch (225mm) hollow sandcrete blocks for external load-bearing walls",
    thicknessMm: 225,
    unitLabel: "9-inch hollow blocks (external load-bearing walls)",
  },
  partitionWall: {
    description:
      "6-inch (150mm) blocks for internal non-load-bearing partitions",
    thicknessMm: 150,
    unitLabel: "6-inch blocks (internal partitions, hollow or solid)",
  },
  framingNote: null,
  methodSummary: "Hollow sandcrete blockwork with RC columns and lintels",
  source:
    "Established Frelux NG methodology baseline (verified through NG supplier price books)",
  verified: true,
  confidence: "verified",
};

const PROFILES: Record<string, WallMethodologyProfile> = {
  NG: NG_PROFILE,
  US: {
    marketCode: "US",
    foundationWall: {
      description:
        "8-inch (203mm) CMU on spread footings, or poured concrete foundation walls",
      thicknessMm: 203,
      unitLabel: "8-inch CMU (203mm) or cast-in-place concrete foundation wall",
    },
    externalWall: {
      description:
        "8-inch (203mm) CMU load-bearing walls; wood-frame construction is the residential norm",
      thicknessMm: 203,
      unitLabel: "8-inch CMU (203mm) or lumber framing per design",
    },
    partitionWall: {
      description: "4-inch (102mm) CMU or wood/metal stud partitions",
      thicknessMm: 102,
      unitLabel: "4-inch CMU (102mm) or stud framing",
    },
    framingNote:
      "Most US homes are light wood-frame; masonry is typical for foundations and fire walls",
    methodSummary: "CMU/poured foundations with wood-frame superstructure",
    source:
      "CMU standard face 8x16 in, thicknesses 4-16 in (bartleby civil engineering; up.codes 722.3)",
    verified: true,
    confidence: "verified",
  },
  GB: {
    marketCode: "GB",
    foundationWall: {
      description: "Strip footing with 215mm blockwork inner leaf up to DPC",
      thicknessMm: 215,
      unitLabel: "215mm solid blockwork inner leaf to DPC",
    },
    externalWall: {
      description:
        "Cavity wall: 102.5mm facing brick outer leaf + 100mm block inner leaf with 50-75mm cavity",
      thicknessMm: 275,
      unitLabel: "102.5mm facing brick + 100mm block + cavity insulation",
    },
    partitionWall: {
      description: "100mm blockwork or stud partitions",
      thicknessMm: 100,
      unitLabel: "100mm blocks or timber/metal stud partitions",
    },
    framingNote:
      "Brick-and-block cavity construction; wall ties and cavity closers required",
    methodSummary: "Brick-and-block cavity wall construction",
    source:
      "MPA Masonry Easy Guide to cavity walls; Kingspan GB cavity guide (102.5mm brick + 100mm block + 50-75mm cavity)",
    verified: true,
    confidence: "verified",
  },
  DE: {
    marketCode: "DE",
    foundationWall: {
      description:
        "Cast-in-place reinforced concrete strip foundation (Ortbeton) to DPC level",
      thicknessMm: 240,
      unitLabel: "Cast-in-place RC foundation walls",
    },
    externalWall: {
      description:
        "Monolithic insulated masonry: 17.5cm or 24cm Poroton/clay blocks (or aerated concrete)",
      thicknessMm: 175,
      unitLabel: "17.5cm or 24cm clay block masonry (Poroton/H LZ)",
    },
    partitionWall: {
      description: "11.5cm to 17.5cm clay or aerated concrete blocks",
      thicknessMm: 115,
      unitLabel: "11.5cm-17.5cm partition blocks",
    },
    framingNote:
      "Monolithic single-leaf masonry with integrated insulation is the residential norm",
    methodSummary: "Monolithic insulated clay-block masonry on RC foundations",
    source:
      "Schlagmann Poroton S-Pz Planziegel datasheet (17.5/24/30cm walls); European Technical Assessment ETA-25/0604 masonry table",
    verified: true,
    confidence: "verified",
  },
  IN: {
    marketCode: "IN",
    foundationWall: {
      description:
        "9-inch (230mm) burnt clay brick masonry in foundation, stone masonry common in regions",
      thicknessMm: 230,
      unitLabel: "230mm (9-inch) burnt clay bricks",
    },
    externalWall: {
      description: "9-inch (230mm) burnt clay brick load-bearing walls",
      thicknessMm: 230,
      unitLabel: "230mm (9-inch) burnt clay bricks",
    },
    partitionWall: {
      description: "4.5-inch (115mm) half-brick partitions",
      thicknessMm: 115,
      unitLabel: "115mm (4.5-inch) bricks",
    },
    framingNote: "Load-bearing brickwork with RCC columns and slabs",
    methodSummary: "230mm burnt clay brick masonry with RCC frame",
    source:
      "BIS Handbook on Masonry Design (IS:SP 20); WeHouse brick masonry guide (230mm single-brick, 115mm half-brick walls)",
    verified: true,
    confidence: "verified",
  },
  AU: {
    marketCode: "AU",
    foundationWall: {
      description: "Concrete slab-on-ground with brick pier/strip footings",
      thicknessMm: 110,
      unitLabel: "Concrete slab and strip footings",
    },
    externalWall: {
      description:
        "Brick veneer: one external 90mm brick skin over a load-bearing timber or steel frame",
      thicknessMm: 90,
      unitLabel: "90mm external brick skin (veneer)",
    },
    partitionWall: {
      description: "Timber or steel stud partitions, plasterboard lined",
      thicknessMm: 90,
      unitLabel: "Stud framing with plasterboard",
    },
    framingNote:
      "The frame carries the loads; the brick skin is non-structural veneer",
    methodSummary: "Brick veneer over timber/steel frame on slab",
    source:
      "Admired Building Services and homeone.com.au brick-veneer guides (single brick skin over timber/steel frame)",
    verified: true,
    confidence: "verified",
  },
  JP: {
    marketCode: "JP",
    foundationWall: {
      description:
        "Reinforced concrete foundation (housing foundations are typically polished cast RC)",
      thicknessMm: 200,
      unitLabel: "Reinforced concrete foundation walls",
    },
    externalWall: {
      description:
        "RC walls in apartment/urban construction; ALC (autoclaved lightweight concrete) panels are ubiquitous",
      thicknessMm: 100,
      unitLabel: "RC walls or ALC panels",
    },
    partitionWall: {
      description: "ALC partition panels or stud partitions",
      thicknessMm: 100,
      unitLabel: "ALC panels",
    },
    framingNote:
      "Traditional houses use timber post-and-beam; urban buildings RC + ALC",
    methodSummary: "RC structure with ALC panel walls",
    source:
      "ALC panel ubiquity in Japanese construction (industry sources, 2026); RC standard for urban buildings",
    verified: true,
    confidence: "industry_standard",
  },
  BR: {
    marketCode: "BR",
    foundationWall: {
      description:
        "Reinforced concrete foundation with ceramic block masonry baldrames (foundation walls)",
      thicknessMm: 115,
      unitLabel: "Ceramic blocks (baldrames) for foundation walls",
    },
    externalWall: {
      description:
        "9x19x29cm ceramic hollow blocks laid on edge (alvenaria de bloco ceramico)",
      thicknessMm: 90,
      unitLabel: "9x19x29cm ceramic blocks",
    },
    partitionWall: {
      description: "9x19x29cm ceramic blocks on edge for partitions",
      thicknessMm: 90,
      unitLabel: "9x19x29cm ceramic blocks",
    },
    framingNote: "Structural masonry (NBR 15812) or RC frame with block infill",
    methodSummary: "Ceramic block structural masonry per NBR 15812",
    source:
      "Sodimac BR retail listing bloco ceramico 9x19x29cm; verbas CAG masonry block specs",
    verified: true,
    confidence: "verified",
  },
  ZA: {
    marketCode: "ZA",
    foundationWall: {
      description:
        "Concrete strip footing with 140mm concrete masonry foundation walls",
      thicknessMm: 140,
      unitLabel: "140mm concrete masonry units",
    },
    externalWall: {
      description:
        "140mm concrete masonry external walls (190mm series in some regions)",
      thicknessMm: 140,
      unitLabel: "140mm concrete masonry units",
    },
    partitionWall: {
      description: "90mm concrete masonry or drywall partitions",
      thicknessMm: 90,
      unitLabel: "90mm blocks or drywall",
    },
    framingNote:
      "Double-storey homes often brick veneer or cavity; 140mm blockwork is the single-storey norm",
    methodSummary: "140mm concrete masonry walling on strip footings",
    source:
      "Topblock masonry design guide (140mm external walls); Adbri masonry guide (190mm series)",
    verified: true,
    confidence: "verified",
  },

  CA: {
    marketCode: "CA",
    foundationWall: {
      description:
        "8-inch (200mm) poured concrete foundation walls, the standard in Canadian plan sets",
      thicknessMm: 200,
      unitLabel: "8-inch (200mm) poured concrete foundation walls",
    },
    externalWall: {
      description:
        "2x6 wood-frame studs at 16in o.c. with R-20 batt insulation, sheathing and cladding",
      thicknessMm: 140,
      unitLabel: "2x6 stud frame (140mm assembly) with R-20 insulation",
    },
    partitionWall: {
      description: "2x4 wood stud partitions with drywall",
      thicknessMm: 90,
      unitLabel: "2x4 stud partitions (90mm assembly)",
    },
    framingNote:
      "Wood frame carries all loads; masonry is a veneer, not the structure",
    methodSummary:
      "Platform wood-frame construction with poured concrete foundations",
    source:
      "Canadian residential plan sets ('ALL WALLS ARE 8\" CONCRETE', '2X6 STUDS AT 16\" O.C., R-20 BATT'); National Building Code of Canada",
    verified: true,
    confidence: "verified",
  },
  FR: {
    marketCode: "FR",
    foundationWall: {
      description:
        "Solid concrete block (bloc plein) or poured concrete foundation walls",
      thicknessMm: 200,
      unitLabel: "bloc plein / béton foundation walls (200mm)",
    },
    externalWall: {
      description:
        "200mm hollow concrete block (parpaing de béton 20cm) with external insulation (isolation par l'extérieur); exterior walls typically 20-40cm total",
      thicknessMm: 200,
      unitLabel: "parpaing 20cm blocks with external insulation",
    },
    partitionWall: {
      description:
        "100mm blocks or plaster tiles (carreaux de plâtre) for internal partitions",
      thicknessMm: 100,
      unitLabel: "bloc 10cm / carreaux de plâtre partitions",
    },
    framingNote:
      "Load-bearing masonry with RC floors; brique monomur (30-50cm insulating block) is an alternative system",
    methodSummary: "Parpaing masonry with external insulation and RC floors",
    source:
      "Qualitel wall thickness guide (exterior walls 20-40cm); Gedimat/Qualitel block wall guides; parpaing-brique-béton cellulaire comparatif (Hektor Services)",
    verified: true,
    confidence: "verified",
  },
  IT: {
    marketCode: "IT",
    foundationWall: {
      description:
        "Reinforced concrete foundation walls or full brick/concrete block (muratura piena) below grade",
      thicknessMm: 250,
      unitLabel: "RC / full masonry foundation walls",
    },
    externalWall: {
      description:
        "Fired-clay hollow blocks (laterizio forato, e.g. 20x25x25) for load-bearing or infill masonry with thermal insulation coat (cappotto termico)",
      thicknessMm: 250,
      unitLabel: "laterizio forato blocks (250mm) with cappotto insulation",
    },
    partitionWall: {
      description: "Hollow brick partitions (tramezze in laterizio forato)",
      thicknessMm: 80,
      unitLabel: "tramezze partition blocks (80-100mm)",
    },
    framingNote:
      "Traditional load-bearing or infill masonry with RC frame; insulated cavity or monolithic insulating blocks in colder zones",
    methodSummary:
      "Laterizio hollow-block masonry with cappotto insulation and RC frame",
    source:
      "Wienerberger Italia blocchi forati 20x25x25 datasheet; Poroton Italia muratura isolante / cappotto guide; T2D mattoni forati guide",
    verified: true,
    confidence: "industry_standard",
  },
  SA: {
    marketCode: "SA",
    foundationWall: {
      description: "Poured concrete or solid block foundation walls",
      thicknessMm: 200,
      unitLabel: "poured/solid-block foundation walls",
    },
    externalWall: {
      description:
        "Concrete block masonry external walls (typically 200mm), increasingly AAC blocks (autoclaved aerated concrete) for thermal performance",
      thicknessMm: 200,
      unitLabel: "concrete blocks (200mm) or AAC blocks",
    },
    partitionWall: {
      description: "100-150mm concrete block or AAC internal partitions",
      thicknessMm: 100,
      unitLabel: "100-150mm blocks / AAC partitions",
    },
    framingNote:
      "Load-bearing blockwork with RC columns and ring beams; red clay bricks traditional, AAC growing",
    methodSummary: "Concrete block / AAC masonry with RC frame",
    source:
      "Benna Saudi concrete block masonry procurement guide (types, specs, AAC usage); AAC vs red brick comparisons (Saudi market)",
    verified: true,
    confidence: "industry_standard",
  },
  AE: {
    marketCode: "AE",
    foundationWall: {
      description: "Poured concrete foundation walls on raft/strip footings",
      thicknessMm: 200,
      unitLabel: "poured concrete foundation walls",
    },
    externalWall: {
      description:
        "Hollow concrete block work (block masonry) for villa external walls (typically 200mm)",
      thicknessMm: 200,
      unitLabel: "hollow concrete blocks (200mm)",
    },
    partitionWall: {
      description: "Hollow block or drywall internal partitions",
      thicknessMm: 100,
      unitLabel: "100mm blocks / drywall partitions",
    },
    framingNote:
      "RC frame villas with block infill; 'block work' is the standard trade term in UAE construction",
    methodSummary: "RC frame with hollow concrete block work",
    source:
      "UAE block works suppliers (Abu Dhabi hollow concrete block works listings); standard UAE villa block-work practice",
    verified: true,
    confidence: "industry_standard",
  },
  CN: {
    marketCode: "CN",
    foundationWall: {
      description: "Poured concrete foundation walls or masonry strip footings",
      thicknessMm: 240,
      unitLabel: "poured concrete / masonry foundation walls",
    },
    externalWall: {
      description:
        "Brick-concrete masonry (砖混结构): clay brick or concrete block load-bearing walls, typically 240mm; RC shear walls in high-rise",
      thicknessMm: 240,
      unitLabel: "240mm brick / concrete block masonry",
    },
    partitionWall: {
      description: "120-180mm brick or aerated block partitions",
      thicknessMm: 120,
      unitLabel: "120-180mm partitions",
    },
    framingNote:
      "砖混 (brick-concrete) masonry is the standard low-rise residential system; cast-in-place RC dominates high-rise",
    methodSummary: "Brick-concrete masonry (low-rise) or RC frame (high-rise)",
    source:
      "ArchDaily China / brick masonry practice; Topcrete China concrete block product listings; 砖混结构 low-rise house design references",
    verified: true,
    confidence: "industry_standard",
  },
  ID: {
    marketCode: "ID",
    foundationWall: {
      description:
        "Stone rubble (batu kali) foundation walls, the traditional Indonesian footing",
      thicknessMm: 300,
      unitLabel: "batu kali stone rubble foundation",
    },
    externalWall: {
      description:
        "Red brick (bata merah) masonry external walls; Hebel AAC lightweight blocks increasingly used for speed and insulation",
      thicknessMm: 150,
      unitLabel: "bata merah red bricks / Hebel AAC blocks",
    },
    partitionWall: {
      description:
        "Red brick (bata merah) partitions, or Hebel AAC for faster construction",
      thicknessMm: 100,
      unitLabel: "red brick / AAC partitions",
    },
    framingNote:
      "Masonry infill with RC frame and sloof/column structure per SNI practice",
    methodSummary: "Red brick or AAC masonry with RC frame",
    source:
      "Bata merah vs Hebel comparisons (Indonesian building materials market, 2026); Indonesian architect brick wall practice (Andy Rahman)",
    verified: true,
    confidence: "industry_standard",
  },
  MX: {
    marketCode: "MX",
    foundationWall: {
      description:
        "Poured concrete or stone masonry foundation walls with castillos (RC confining columns)",
      thicknessMm: 200,
      unitLabel: "concrete / stone foundation with castillos",
    },
    externalWall: {
      description:
        "15cm concrete block (block de concreto 15x20x40) or fired clay (tabique rojo) with castillos y dalas confining reinforcement",
      thicknessMm: 150,
      unitLabel: "15cm blocks (15x20x40) / tabique rojo",
    },
    partitionWall: {
      description: "10cm tabique rojo or block partitions",
      thicknessMm: 100,
      unitLabel: "10cm tabique / block partitions",
    },
    framingNote:
      "Confined masonry: block or tabique walls tied with castillos (columns) and dalas (bond beams) per Mexican practice",
    methodSummary: "Confined masonry with castillos and dalas",
    source:
      "Scribd MX wall cost sheets (block de concreto 15x20x40, escalerilla reinforcement); tabique/tabicón/block type guides; tabique rojo process videos",
    verified: true,
    confidence: "industry_standard",
  },
  KR: {
    marketCode: "KR",
    foundationWall: {
      description:
        "Reinforced concrete basement/foundation walls (walls-and-slab RC construction)",
      thicknessMm: 250,
      unitLabel: "RC foundation walls",
    },
    externalWall: {
      description:
        "Reinforced concrete wall-panel structure (the standard for Korean apartments) with insulation and finish",
      thicknessMm: 200,
      unitLabel: "RC wall panels (200mm typical)",
    },
    partitionWall: {
      description: "Lightweight drywall partitions within RC structure",
      thicknessMm: 100,
      unitLabel: "drywall partitions (100mm)",
    },
    framingNote:
      "Monolithic RC wall-slab structure dominates Korean apartments; PC modular emerging",
    methodSummary: "Reinforced concrete wall-panel apartment construction",
    source:
      "Korean apartment construction history (Chungjeong 1937 first RC apartment; Hyundai apartment heritage); MDPI apartment typology analysis; PC modular news (and-rb)",
    verified: true,
    confidence: "verified",
  },
  GH: {
    marketCode: "GH",
    foundationWall: {
      description:
        "9-inch (225mm) sandcrete blocks for foundation walls, the Ghanaian standard",
      thicknessMm: 225,
      unitLabel: "9-inch sandcrete blocks (foundation)",
    },
    externalWall: {
      description:
        "9-inch (225mm) sandcrete blocks for external load-bearing walls",
      thicknessMm: 225,
      unitLabel: "9-inch sandcrete blocks (external walls)",
    },
    partitionWall: {
      description: "6-inch (150mm) sandcrete blocks for internal partitions",
      thicknessMm: 150,
      unitLabel: "6-inch sandcrete blocks (partitions)",
    },
    framingNote:
      "Sandcrete blockwork dominates Ghanaian wall construction; interlocking blocks studied for affordable housing",
    methodSummary: "Hollow sandcrete blockwork with RC columns and lintels",
    source:
      "ResearchGate sandcrete block studies (Ghana external walls, load and non-load-bearing use); Sunyani interlocking block study (Ghana industry dominated by conventional sandcrete)",
    verified: true,
    confidence: "verified",
  },
  KE: {
    marketCode: "KE",
    foundationWall: {
      description:
        "Foundation stones / rough quarry stone below grade, stepped strip footings",
      thicknessMm: 225,
      unitLabel: "foundation stones (9-inch course)",
    },
    externalWall: {
      description:
        "Machine-cut stones (Ndarugo stone, 9x9 or 6x9 inch) for external walls",
      thicknessMm: 225,
      unitLabel: "9x9 machine-cut stones (walls)",
    },
    partitionWall: {
      description:
        "6-inch (150mm) machine-cut stones or blocks for internal partitions",
      thicknessMm: 150,
      unitLabel: "6-inch stones / blocks (partitions)",
    },
    framingNote:
      "Machine-cut quarry stone walling is the Kenyan standard; rough stone for foundations, cut stone above grade",
    methodSummary: "Machine-cut quarry stone walling with RC ring beam",
    source:
      "Kenya stone market listings (9x9 Ndarugo 35-45 KSH, 6x9 28 KSH; foundation vs superstructure split per Kenyan builders)",
    verified: true,
    confidence: "verified",
  },
  ET: {
    marketCode: "ET",
    foundationWall: {
      description:
        "Solid concrete blocks or RC stem walls on continuous strip / pad footings",
      thicknessMm: 200,
      unitLabel: "solid concrete foundation blocks",
    },
    externalWall: {
      description:
        "200 mm Hollow Concrete Blocks (HCB Class A/B) with two-coat cement-sand plaster",
      thicknessMm: 200,
      unitLabel: "400x200x200mm HCB blocks (external)",
    },
    partitionWall: {
      description: "150 mm or 100 mm HCB blocks for interior partition walls",
      thicknessMm: 150,
      unitLabel: "400x150x200mm HCB blocks (partitions)",
    },
    framingNote:
      "Cast-in-situ RC frame carries vertical loads; HCB blockwork is non-load-bearing infill tied with wire mesh",
    methodSummary: "RC frame with 200mm HCB blockwork infill per EBCS",
    source:
      "Ethiopian Building Code Standard EBCS 2; Addis Ababa Construction Bureau HCB specification (400x200x200mm)",
    verified: true,
    confidence: "industry_standard",
  },
  EG: {
    marketCode: "EG",
    foundationWall: {
      description:
        "Solid cement blocks or RC foundation walls with semlat tie beams to raft/footings",
      thicknessMm: 250,
      unitLabel: "solid cement foundation blocks",
    },
    externalWall: {
      description:
        "250 mm double-leaf or 200 mm perforated red clay brick with cement plaster",
      thicknessMm: 250,
      unitLabel: "250x120x60mm red clay bricks (external)",
    },
    partitionWall: {
      description:
        "120 mm single-leaf perforated clay brick partitions with plaster",
      thicknessMm: 120,
      unitLabel: "single-leaf clay bricks (partitions)",
    },
    framingNote:
      "Skeletal RC frame; walls are non-load-bearing infill tied with semlat tie beams",
    methodSummary: "Skeletal RC frame with 250mm clay brick infill per ECP 203",
    source:
      "Egyptian Code of Practice ECP 203/204; CAPMAS construction material standards (250x120x60mm bricks)",
    verified: true,
    confidence: "industry_standard",
  },
  TZ: {
    marketCode: "TZ",
    foundationWall: {
      description:
        "150 mm (6-inch) solid sand-cement blockwork to DPC level on strip footings",
      thicknessMm: 150,
      unitLabel: "solid sand-cement foundation blocks",
    },
    externalWall: {
      description:
        "150 mm (6-inch) sand-cement blocks with 1:4 cement-sand render",
      thicknessMm: 150,
      unitLabel: "6-inch sand-cement blocks (external)",
    },
    partitionWall: {
      description:
        "125 mm (5-inch) or 100 mm sand-cement blocks for internal partitions",
      thicknessMm: 125,
      unitLabel: "5-inch sand-cement blocks (partitions)",
    },
    framingNote:
      "RC ring beams and columns provide structural tying for blockwork masonry per TBS",
    methodSummary: "150mm sand-cement blockwork with RC ring beams per TBS",
    source:
      "Tanzania Bureau of Standards TZS 283; National Housing Corporation (NHC) residential building specifications",
    verified: true,
    confidence: "industry_standard",
  },
  CI: {
    marketCode: "CI",
    foundationWall: {
      description:
        "Parpaings pleins de 20cm (solid concrete blockwork) en soubassement sur semelle filante",
      thicknessMm: 200,
      unitLabel: "parpaings pleins de 20cm (fondation)",
    },
    externalWall: {
      description:
        "Parpaings creux de 15cm ou 20cm (150-200mm) avec enduit ciment taloché",
      thicknessMm: 150,
      unitLabel: "parpaings creux de 15cm (murs)",
    },
    partitionWall: {
      description: "Parpaings creux de 10cm ou cloisons sèches BA13",
      thicknessMm: 100,
      unitLabel: "parpaings creux de 10cm (cloisons)",
    },
    framingNote:
      "Structure poteaux-poutres béton armé avec remplissage en maçonnerie de parpaings",
    methodSummary: "Ossature poteaux-poutres BA et maçonnerie de parpaings",
    source:
      "Ministère de la Construction et de l'Urbanisme de Côte d'Ivoire; mercuriale des prix Abidjan (parpaing 15x20x40)",
    verified: true,
    confidence: "industry_standard",
  },
  ES: {
    marketCode: "ES",
    foundationWall: {
      description:
        "Muro de hormigón armado o fábrica de bloque macizo de hormigón (250 mm)",
      thicknessMm: 250,
      unitLabel: "muro de hormigón / bloque macizo",
    },
    externalWall: {
      description:
        "Doble hoja: ladrillo exterior (115 mm) + aislamiento térmico + tabique interior (70 mm) o Termoarcilla 24 cm",
      thicknessMm: 250,
      unitLabel: "fábrica de ladrillo cara vista / Termoarcilla",
    },
    partitionWall: {
      description:
        "Tabiquería de ladrillo hueco sencillo/doble (70 mm) o placas de yeso laminado (Pladur)",
      thicknessMm: 70,
      unitLabel: "tabicón de ladrillo hueco (70 mm)",
    },
    framingNote:
      "Estructura aporticada de hormigón con forjados de vigueta y bovedilla; la fábrica es cerramiento",
    methodSummary:
      "Estructura de hormigón armado con cerramiento de doble hoja según CTE",
    source:
      "Código Técnico de la Edificación (CTE); Guía de la Construcción CSCAE; CYPE Generador de Precios España",
    verified: true,
    confidence: "verified",
  },
  NL: {
    marketCode: "NL",
    foundationWall: {
      description:
        "Gewapend betonnen funderingsbalken op prefab heipalen (pile foundations with RC grade beams)",
      thicknessMm: 300,
      unitLabel: "betonnen funderingsbalken",
    },
    externalWall: {
      description:
        "Spouwmuur: 100 mm baksteen buitenspouwblad + 140 mm PIR isolatie + 100-120 mm kalkzandsteen binnenblad",
      thicknessMm: 360,
      unitLabel: "Waalformaat gevelsteen + kalkzandsteen spouwmuur",
    },
    partitionWall: {
      description:
        "70-100 mm kalkzandsteen vellingkantblokken of gipsblokken / metal stud wanden",
      thicknessMm: 100,
      unitLabel: "kalkzandsteen vellingkantblokken (100 mm)",
    },
    framingNote:
      "Kalkzandsteen inner leaf carries floors and roofs; outer brick leaf is non-load-bearing rainscreen",
    methodSummary:
      "Baksteen-kalkzandsteen spouwmuur met kanaalplaatvloeren conform BBL",
    source:
      "Bouwbesluit / BBL richtlijnen; Vereniging Nederlandse Kalkzandsteenindustrie (VNK); KNB Baksteen richtlijnen",
    verified: true,
    confidence: "verified",
  },
  PL: {
    marketCode: "PL",
    foundationWall: {
      description:
        "Ławy fundamentowe z bloczkami betonowymi (solid concrete foundation blockwork, 240 mm)",
      thicknessMm: 240,
      unitLabel: "bloczki betonowe B20 (fundament)",
    },
    externalWall: {
      description:
        "Ściana dwuwarstwowa: pustak ceramiczny 25 cm lub gazobeton 24 cm + ocieplenie styropianem 20 cm",
      thicknessMm: 450,
      unitLabel: "pustak Porotherm 25 P+W / gazobeton + ETICS",
    },
    partitionWall: {
      description:
        "Ściany działowe z bloczków z betonu komórkowego 11.5 cm lub cegły dziurawki 12 cm",
      thicknessMm: 115,
      unitLabel: "bloczki z betonu komórkowego (11.5 cm)",
    },
    framingNote:
      "Ściany murowane spięte wieńcami żelbetowymi; stropy gęstożebrowe typu Teriva lub monolityczne",
    methodSummary:
      "Mur dwuwarstwowy z pustaków ceramicznych/gazobetonu z ociepleniem ETICS",
    source:
      "Warunki Techniczne WT 2021; Stowarzyszenie Producentów Ceramiki Budowlanej; Wytyczne ITB Warszawa",
    verified: true,
    confidence: "verified",
  },
  SE: {
    marketCode: "SE",
    foundationWall: {
      description:
        "Isolerad betongplatta på mark med kantelement (slab-on-grade with perimeter insulation)",
      thicknessMm: 300,
      unitLabel: "isolerad betongplatta / kantelement",
    },
    externalWall: {
      description:
        "Träregelstomme 45x195 mm med 45 mm installationsskikt och 240-300 mm mineralullsisolering",
      thicknessMm: 290,
      unitLabel: "träregelstomme 45x195 mm + träpanel",
    },
    partitionWall: {
      description:
        "45x70 mm eller 45x95 mm trä- eller stålreglar med dubbla gipsskivor",
      thicknessMm: 120,
      unitLabel: "gipsskivor på trä-/stålreglar",
    },
    framingNote:
      "Platform timber frame carries all structural loads; continuous airtight vapour barrier is mandatory",
    methodSummary:
      "Prefabricerad eller platsbyggd träregelstomme med isolerad platta på mark",
    source:
      "Boverkets Byggregler BBR; TräGuiden (Svenskt Trä timber construction specifications)",
    verified: true,
    confidence: "verified",
  },
  CH: {
    marketCode: "CH",
    foundationWall: {
      description:
        "Wasserdichte Stahlbetonwanne (Weisse Wanne, 250 mm) für Untergeschosse",
      thicknessMm: 250,
      unitLabel: "Stahlbeton Weisse Wanne",
    },
    externalWall: {
      description:
        "200 mm Backstein oder Stahlbeton mit 200 mm Aussenwärmedämmung (Kompaktfassade)",
      thicknessMm: 400,
      unitLabel: "Backstein SwissModul + Kompaktfassade",
    },
    partitionWall: {
      description:
        "125-150 mm Backstein-Trennwände oder Leichtbauwände mit Gipsfaserplatten (Fermacell)",
      thicknessMm: 125,
      unitLabel: "Backstein-Trennwände (125-150 mm)",
    },
    framingNote:
      "Massivbau mit tragenden Ortbeton- und Backsteinwänden; hohe Luftdichtheit und Schallschutz",
    methodSummary:
      "Massivbauweise mit Kompaktfassade und Weisse-Wanne-Untergeschoss nach SIA",
    source:
      "Schweizerischer Ingenieur- und Architektenverein (SIA Normen 262/266); Verband Schweizerischer Ziegelindustrie",
    verified: true,
    confidence: "verified",
  },
  SG: {
    marketCode: "SG",
    foundationWall: {
      description: "RC pile caps and grade beams over bored piles",
      thicknessMm: 350,
      unitLabel: "RC grade beams over bored piles",
    },
    externalWall: {
      description:
        "150 mm precast RC panels or 150 mm AAC masonry with multi-coat waterproof skim",
      thicknessMm: 150,
      unitLabel: "150 mm precast RC panel / AAC block",
    },
    partitionWall: {
      description:
        "100 mm lightweight concrete blocks (AAC) or dry wall with rockwool acoustic core",
      thicknessMm: 100,
      unitLabel: "100 mm AAC block / acoustic drywall",
    },
    framingNote:
      "RC shear wall / column system; BCA CONQUAS strict tolerance rules apply",
    methodSummary:
      "Precast/cast-in-place RC structural frame with AAC block infill per BCA SS",
    source:
      "Singapore Building and Construction Authority (BCA) Design Guide; Singapore Standards SS EN 1992",
    verified: true,
    confidence: "verified",
  },
  TR: {
    marketCode: "TR",
    foundationWall: {
      description:
        "Radye temel üzerinde betonarme perde duvarlar (RC foundation shear walls on mat)",
      thicknessMm: 300,
      unitLabel: "betonarme perde duvar (temel)",
    },
    externalWall: {
      description:
        "190 mm delikli tuğla veya gazbeton üzeri EPS mantolama (exterior ETICS)",
      thicknessMm: 250,
      unitLabel: "190 mm yatay delikli tuğla + mantolama",
    },
    partitionWall: {
      description:
        "100 mm veya 135 mm delikli tuğla / gazbeton iç bölme duvarları",
      thicknessMm: 100,
      unitLabel: "100 mm bölme tuğlası / gazbeton",
    },
    framingNote:
      "Sünek betonarme çerçeve ve perde sistemi; dolgu duvarlar kiriş-kolon arasına örülür",
    methodSummary:
      "TBDY 2018 uyumlu perdeli betonarme karkas ve tuğla dolgu duvar",
    source:
      "Türkiye Bina Deprem Yönetmeliği (TBDY 2018); Çevre, Şehircilik ve İklim Değişikliği Bakanlığı Rayiçleri; TS 500",
    verified: true,
    confidence: "verified",
  },
  NZ: {
    marketCode: "NZ",
    foundationWall: {
      description:
        "Concrete slab with thickened footing edge beam or timber piles",
      thicknessMm: 300,
      unitLabel: "engineered RibRaft edge beam / timber piles",
    },
    externalWall: {
      description:
        "90 mm SG8 timber stud frame + 20 mm cavity + 70 mm brick veneer or weatherboard",
      thicknessMm: 200,
      unitLabel: "90 mm SG8 studs + 70 mm brick veneer",
    },
    partitionWall: {
      description:
        "90x45 mm timber stud framing lined with 10 mm GIB plasterboard",
      thicknessMm: 110,
      unitLabel: "90x45 timber studs + 10 mm GIB board",
    },
    framingNote:
      "Timber frame carries gravity and lateral earthquake/wind loads via GIB bracing panels",
    methodSummary:
      "NZS 3604 timber platform frame with cavity cladding and ribraft slab",
    source:
      "Standards New Zealand NZS 3604:2011; BRANZ appraisal guides; Winstone Wallboards GIB EzyBrace",
    verified: true,
    confidence: "verified",
  },
  AT: {
    marketCode: "AT",
    foundationWall: {
      description:
        "Ortbeton-Streifenfundamente oder Stahlbeton-Bodenplatte (250-300 mm)",
      thicknessMm: 300,
      unitLabel: "Ortbeton-Streifenfundament / Bodenplatte",
    },
    externalWall: {
      description:
        "38 cm oder 50 cm gedämmter Ziegel (Porotherm W.i) oder 25 cm Ziegel mit WDVS",
      thicknessMm: 380,
      unitLabel: "38 cm Porotherm Planziegel",
    },
    partitionWall: {
      description: "10-12 cm Ziegel-Zwischenwand oder Trockenbau-Ständerwand",
      thicknessMm: 120,
      unitLabel: "12 cm Zwischenwandziegel",
    },
    framingNote:
      "Monolithisches Ziegelmauerwerk trägt Decken und Dach; WDVS nur bei schlankeren Ziegeln nötig",
    methodSummary: "Monolithischer Ziegelbau nach ÖNORM und OIB-Richtlinien",
    source:
      "Österreichisches Institut für Bautechnik (OIB-Richtlinien); Wienerberger Österreich Ziegeldatenblätter; ÖNORM B 1996",
    verified: true,
    confidence: "verified",
  },
  BE: {
    marketCode: "BE",
    foundationWall: {
      description:
        "Betonblokken van 29 cm (solid concrete blockwork) op betonzool tot vorstvrije diepte (80 cm)",
      thicknessMm: 290,
      unitLabel: "volle betonblokken van 29 cm (fundering)",
    },
    externalWall: {
      description:
        "Spouwmuur: 90 mm baksteen + 120-140 mm PIR isolatie + 140 mm snelbouwsteen binnenblad",
      thicknessMm: 360,
      unitLabel: "gevelsteen + snelbouwsteen spouwmuur",
    },
    partitionWall: {
      description:
        "90 mm of 140 mm snelbouwsteen bepleisterd met gips (pleisterwerk)",
      thicknessMm: 140,
      unitLabel: "snelbouwsteen (140 mm)",
    },
    framingNote:
      "Snelbouwsteen inner leaf carries welfsels (slabs) and roof timber; outer facing brick is non-structural",
    methodSummary:
      "Traditionele baksteen spouwmuur met snelbouwsteen en welfsels",
    source:
      "Belgisch Wetenschappelijk en Technisch Centrum voor het Bouwbedrijf (WTCB / Buildwise); NBN EN 1996",
    verified: true,
    confidence: "verified",
  },
  DK: {
    marketCode: "DK",
    foundationWall: {
      description:
        "Fundament i beton med Leca-blokke op til sokkelhøjde (90 cm frostdybde)",
      thicknessMm: 350,
      unitLabel: "stribefundament med Leca-sokkelblokke",
    },
    externalWall: {
      description:
        "108 mm facadetegl + 190 mm mineraluld + 100 mm porebeton / kalksandsten",
      thicknessMm: 410,
      unitLabel: "dansk tegl + porebeton hulmur",
    },
    partitionWall: {
      description:
        "100 mm porebeton / gasbeton elementer eller gipsplader på stålskellet",
      thicknessMm: 100,
      unitLabel: "100 mm porebeton elementer",
    },
    framingNote:
      "Porebeton eller betonelementer udgør den bærende konstruktion; facadetegl er klimaskærm",
    methodSummary: "Tegl- og porebeton hulmur opført efter BR18 krav",
    source:
      "Bygningsreglementet BR18; Danske Tegl tekniske vejledninger; DS/EN 1996 Nationalt Anneks",
    verified: true,
    confidence: "verified",
  },
  FI: {
    marketCode: "FI",
    foundationWall: {
      description:
        "Lämpöeristetty reunavahvistettu betonilaatta (insulated perimeter slab, frost depth 1.5-2.0m)",
      thicknessMm: 300,
      unitLabel: "lämpöeristetty reunavahvistettu laatta",
    },
    externalWall: {
      description:
        "Puurunko 48x198 mm + 48 mm asennuskerros + tuulensuojalevy (250 mm eristys)",
      thicknessMm: 290,
      unitLabel: "48x198 mm puurunko + puuverhous",
    },
    partitionWall: {
      description:
        "42x66 mm tai 42x92 mm puu- tai teräsrankaseinät kipsilevyillä",
      thicknessMm: 118,
      unitLabel: "kipsilevyt rankaseinällä (118 mm)",
    },
    framingNote:
      "Timber frame carries roof loads; continuous plastic vapour barrier prevents interior moisture penetration",
    methodSummary:
      "Erittäin energiatehokas puurunko ja konesauma-/peltikatto RakMk mukaisesti",
    source:
      "Ympäristöministeriön asetukset rakentamisesta; Puuinfo puurakenteiden suunnitteluohjeet; SFS-EN 1995",
    verified: true,
    confidence: "verified",
  },
  IE: {
    marketCode: "IE",
    foundationWall: {
      description:
        "215 mm solid blockwork rising walls on strip footings to DPC",
      thicknessMm: 215,
      unitLabel: "solid concrete rising blocks (215 mm)",
    },
    externalWall: {
      description:
        "Cavity wall: 100 mm block outer leaf + 150 mm PIR cavity insulation + 100 mm inner leaf",
      thicknessMm: 350,
      unitLabel: "100 mm concrete block cavity wall",
    },
    partitionWall: {
      description:
        "100 mm concrete blockwork or metal stud partitions with 12.5 mm plasterboard",
      thicknessMm: 100,
      unitLabel: "100 mm concrete blocks (partitions)",
    },
    framingNote:
      "Cavity blockwork carries precast or timber joist floors; stainless steel wall ties at 2.5 per m²",
    methodSummary:
      "Masonry cavity wall construction certified to TGD Part A and L",
    source:
      "Department of Housing Building Regulations TGD A/L; Irish Concrete Federation blockwork guidelines; IS EN 1996",
    verified: true,
    confidence: "verified",
  },
  MY: {
    marketCode: "MY",
    foundationWall: {
      description:
        "RC ground beams and stump columns on pad footings or bakau/concrete piles",
      thicknessMm: 250,
      unitLabel: "RC ground beams / stump columns",
    },
    externalWall: {
      description:
        "115 mm half-brick clay or cement brick wall with 20 mm cement plaster",
      thicknessMm: 155,
      unitLabel: "115 mm half-brick clay wall with plaster",
    },
    partitionWall: {
      description: "115 mm half-brick wall or 75 mm dry gypsum board partition",
      thicknessMm: 115,
      unitLabel: "115 mm half-brick partition wall",
    },
    framingNote:
      "RC frame carries all roof and floor loads; brickwork is non-load-bearing infill anchored with hoop iron / brick ties",
    methodSummary:
      "Reinforced concrete frame with clay/cement brick infill per UBBL",
    source:
      "Uniform Building By-Laws (UBBL 1984); Master Builders Association Malaysia (MBAM); CIDB standard specifications",
    verified: true,
    confidence: "verified",
  },
  NO: {
    marketCode: "NO",
    foundationWall: {
      description:
        "Støpt betongsåle med ringmurselementer på telefri sprengsteinsfylling",
      thicknessMm: 300,
      unitLabel: "ringmurselementer / betongsåle",
    },
    externalWall: {
      description:
        "48x198 mm trebindingsverk med 48 mm påfôring og vindsperre (250 mm isolasjon)",
      thicknessMm: 290,
      unitLabel: "48x198 bindingsverk + kledning",
    },
    partitionWall: {
      description: "48x68 mm eller 48x98 mm bindingsverk kledd med gipsplater",
      thicknessMm: 124,
      unitLabel: "gipsplater på 48x98 bindingsverk",
    },
    framingNote:
      "Bindingsverk av tre bærer alle tak- og etasjelaster; kontinuerlig dampsperre hindrer kondens",
    methodSummary:
      "Trebindingsverk med TEK17 isolasjonskrav og luftet kledning",
    source:
      "Direktoratet for byggkvalitet (DiBK TEK17); Byggforskserien (SINTEF Community); NS-EN 1995",
    verified: true,
    confidence: "verified",
  },
  PH: {
    marketCode: "PH",
    foundationWall: {
      description:
        "RC grade tie beams connecting isolated column footings with CHB dwarf walls",
      thicknessMm: 200,
      unitLabel: "RC grade tie beams with CHB walls",
    },
    externalWall: {
      description:
        "150 mm (6-inch) concrete hollow blocks with vertical/horizontal 10 mm rebars",
      thicknessMm: 150,
      unitLabel: "150 mm (6-inch) reinforced CHB blocks",
    },
    partitionWall: {
      description:
        "100 mm (4-inch) concrete hollow blocks with 10 mm rebars at 600 mm o.c.",
      thicknessMm: 100,
      unitLabel: "100 mm (4-inch) reinforced CHB blocks",
    },
    framingNote:
      "RC column-and-beam frame carries structural loads; CHB infill is reinforced and plastered on both faces",
    methodSummary:
      "Seismic ductile RC frame with reinforced CHB masonry per NSCP 2015",
    source:
      "National Structural Code of the Philippines (NSCP 2015); Association of Structural Engineers of the Philippines (ASEP); DPWH Standard Specifications",
    verified: true,
    confidence: "verified",
  },
  PK: {
    marketCode: "PK",
    foundationWall: {
      description:
        "Stepped brick masonry in cement mortar over 1:4:8 lean concrete footing to plinth level",
      thicknessMm: 340,
      unitLabel: "stepped burnt clay brick foundation",
    },
    externalWall: {
      description:
        "9-inch (228 mm) load-bearing or infill solid burnt clay brickwork with cement plaster",
      thicknessMm: 228,
      unitLabel: "9-inch solid burnt clay bricks",
    },
    partitionWall: {
      description:
        "4.5-inch (114 mm) half-brick partition walls with wire reinforcement",
      thicknessMm: 114,
      unitLabel: "4.5-inch half-brick partition walls",
    },
    framingNote:
      "RC plinth beams and lintels tie the brickwork; columns and slabs form the skeletal gravity system",
    methodSummary:
      "Brick masonry with RCC skeletal frame and mud-phuska roof per BCP",
    source:
      "Building Code of Pakistan (BCP 2021); National Engineering Services Pakistan (NESPAK) specifications; PEC standards",
    verified: true,
    confidence: "verified",
  },
  PT: {
    marketCode: "PT",
    foundationWall: {
      description:
        "Muros de betão armado ou blocos de cimento maciços (250 mm) em fundação",
      thicknessMm: 250,
      unitLabel: "muros de betão armado em fundação",
    },
    externalWall: {
      description:
        "Alvenaria de tijolo cerâmico térmico de 24 cm com sistema ETICS (capoto de 6 cm)",
      thicknessMm: 320,
      unitLabel: "tijolo térmico 24 cm + capoto ETICS",
    },
    partitionWall: {
      description:
        "Alvenaria de tijolo cerâmico de 11 furos (110 mm) com reboco de gesso projetado",
      thicknessMm: 110,
      unitLabel: "tijolo 11 furos (110 mm)",
    },
    framingNote:
      "Estrutura de pórticos de betão armado; a alvenaria térmica com capoto assegura o REH",
    methodSummary:
      "Estrutura de betão armado com tijolo térmico e capoto segundo o RGEU/REH",
    source:
      "Laboratório Nacional de Engenharia Civil (LNEC); Ordem dos Engenheiros de Portugal; Regulamento Geral das Edificações Urbanas (RGEU)",
    verified: true,
    confidence: "verified",
  },
  TH: {
    marketCode: "TH",
    foundationWall: {
      description:
        "RC ground beams and pile caps over prestressed concrete I-piles",
      thicknessMm: 250,
      unitLabel: "RC ground beams over I-piles",
    },
    externalWall: {
      description:
        "75-100 mm AAC lightweight block (Itt Muan Bao) with special skim render",
      thicknessMm: 100,
      unitLabel: "AAC lightweight block (Itt Muan Bao)",
    },
    partitionWall: {
      description:
        "75 mm AAC lightweight block or gypsum board on galvanized steel studs",
      thicknessMm: 75,
      unitLabel: "75 mm AAC block / gypsum drywall",
    },
    framingNote:
      "RC post-and-beam frame carries all dead and live loads; lightweight blocks provide heat insulation",
    methodSummary:
      "RC post-and-beam with AAC lightweight block infill per EIT standards",
    source:
      "Engineering Institute of Thailand (EIT Standard); Department of Public Works and Town & Country Planning (DPT); SCG Building Materials",
    verified: true,
    confidence: "verified",
  },
};

/** Generic fallback for markets not yet profiled — explicitly UNVERIFIED. */
function genericProfile(marketCode: string): WallMethodologyProfile {
  return {
    marketCode,
    foundationWall: {
      description:
        "Locally standard masonry or cast concrete foundation walls — verify with your engineer",
      thicknessMm: 0,
      unitLabel: "Locally standard foundation wall units",
    },
    externalWall: {
      description:
        "Locally standard external wall system — verify with your engineer",
      thicknessMm: 0,
      unitLabel: "Locally standard wall units",
    },
    partitionWall: {
      description: "Locally standard partition system",
      thicknessMm: 0,
      unitLabel: "Locally standard partition units",
    },
    framingNote: null,
    methodSummary: "Generic masonry methodology (unverified for this market)",
    source: "No market-specific wall methodology verified yet",
    verified: false,
    confidence: "pending_verification",
  };
}

export function resolveWallMethodology(
  marketCode: string,
): WallMethodologyProfile {
  return PROFILES[marketCode] ?? genericProfile(marketCode);
}

export function listWallMethodologyMarkets(): {
  code: string;
  verified: boolean;
}[] {
  return Object.keys(PROFILES).map((code) => ({
    code,
    verified: PROFILES[code].verified,
  }));
}
