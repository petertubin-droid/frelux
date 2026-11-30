/**
 * FRELUX International Construction Typologies Architecture
 *
 * Modular structural and foundation typologies for all 20 markets.
 * Replaces hardcoded Nigerian sandcrete/concrete defaults with modular typologies.
 *
 * Non-negotiable honesty rules:
 * - Preliminary quantity takeoff, NOT certified structural or civil engineering design.
 * - Requires site-specific engineering inputs (frost depth, soil bearing, seismic zone).
 * - Never claims automatic code compliance or structural safety.
 */

export interface ConstructionTypology {
  id: string;
  marketCodes: string[];
  name: string;
  regionalCategory:
    | "west_african_masonry"
    | "north_american_timber_frame"
    | "british_cavity_wall"
    | "european_masonry_concrete"
    | "asian_rcc_frame"
    | "middle_eastern_concrete"
    | "latin_american_masonry"
    | "general_rcc";
  primaryStructuralSystem: string;
  wallTypology: string;
  foundationTypology: string;
  roofTypology: string;
  applicableStandards: string;
  typicalFramingOrUnitSize: string;
  disclaimer: string;
}

export const CONSTRUCTION_TYPOLOGIES: Record<string, ConstructionTypology> = {
  NG: {
    id: "ng_sandcrete_concrete",
    marketCodes: ["NG"],
    name: "West African Sandcrete Blockwork & Reinforced Concrete Frame",
    regionalCategory: "west_african_masonry",
    primaryStructuralSystem:
      "Cast-in-situ reinforced concrete columns, beams, and slab floor plates",
    wallTypology:
      "225 mm (9-inch) external and 150 mm (6-inch) internal hollow sandcrete blocks with 1:4 cement-sand render",
    foundationTypology:
      "Strip foundation in mass concrete or raft foundation on expansive/waterlogged soils",
    roofTypology:
      "Hardwood timber roof trusses (0.45mm / 0.55mm aluminium corrugated or stone-coated step tiles)",
    applicableStandards:
      "Nigerian National Building Code & BS 8110 / Eurocode 2",
    typicalFramingOrUnitSize:
      "450 x 225 x 225 mm sandcrete blocks; 225 x 225 mm RC columns",
    disclaimer:
      "Preliminary material takeoff. Soil bearing capacity and structural member reinforcement must be designed by a registered COREN structural engineer.",
  },
  US: {
    id: "us_light_timber_frame",
    marketCodes: ["US"],
    name: "North American Light-Frame Wood Construction",
    regionalCategory: "north_american_timber_frame",
    primaryStructuralSystem:
      "Platform frame dimension lumber (2x4 / 2x6 studs at 16 in or 24 in o.c.) with engineered wood floor joists / I-joists",
    wallTypology:
      "2x6 exterior walls with OSB/plywood shear sheathing, housewrap (WRB), cavity insulation (R-20+), and 1/2 inch gypsum interior board",
    foundationTypology:
      "Poured concrete basement, ventilated crawlspace, or monolithic slab-on-grade per IRC R403",
    roofTypology:
      "Engineered timber roof trusses with 7/16 inch OSB sheathing, synthetic underlayment, and fiberglass asphalt architectural shingles",
    applicableStandards:
      "International Residential Code (IRC 2024) & IBC / NDS for Wood Construction",
    typicalFramingOrUnitSize:
      "2x6 studs (1.5 x 5.5 in) at 16 in o.c.; 4x8 ft OSB panels",
    disclaimer:
      "Preliminary material takeoff only. Local frost depth, wind exposure, seismic design category, and energy compliance (IECC) dictate actual required sections.",
  },
  CA: {
    id: "ca_light_timber_frame",
    marketCodes: ["CA"],
    name: "Canadian Cold-Climate Light-Frame Wood Construction",
    regionalCategory: "north_american_timber_frame",
    primaryStructuralSystem:
      "Platform-frame lumber with high-performance continuous thermal breaks",
    wallTypology:
      "2x6 wood framing with exterior continuous rigid insulation, 6 mil polyethylene air/vapour barrier, and interior 1/2 inch drywall",
    foundationTypology:
      "Deep frost-protected full basement with perimeter drainage weeping tile per NBC Part 9",
    roofTypology:
      "Engineered high-heel energy trusses allowing uncompressed attic insulation (R-60) with ice-and-water shield eaves protection",
    applicableStandards:
      "National Building Code of Canada (NBC 2020 Part 9 Housing and Small Buildings)",
    typicalFramingOrUnitSize:
      "2x6 studs at 16 in o.c.; continuous R-5/R-10 exterior insulation",
    disclaimer:
      "Preliminary material takeoff only. Cold-climate building envelope and deep frost depth (1.2m - 2.4m+) must comply with provincial building codes (OBC, BCBC, etc.).",
  },
  GB: {
    id: "gb_cavity_brick_block",
    marketCodes: ["GB"],
    name: "British Cavity Wall & Timber Floor Construction",
    regionalCategory: "british_cavity_wall",
    primaryStructuralSystem:
      "Masonry cavity wall (outer facing brick + insulated cavity + inner aerated/aggregate concrete block) or timber frame inner leaf",
    wallTypology:
      "102.5 mm facing brick + 100-150 mm fully filled cavity insulation + 100 mm concrete blockwork with plasterboard on dabs or timber battens",
    foundationTypology:
      "Trench fill or strip footing to Approved Document A/C, minimum 750 mm - 1000 mm depth depending on soil clay shrinkability",
    roofTypology:
      "Treated timber fink trusses or cut roof with breathable sarking membrane, counter-battens, and concrete interlocking or clay roof tiles",
    applicableStandards:
      "Building Regulations 2010 England & Wales (Approved Documents A, C, L) & BS EN 1996 Eurocode 6",
    typicalFramingOrUnitSize:
      "215 x 102.5 x 65 mm facing bricks; 440 x 215 x 100 mm concrete blocks",
    disclaimer:
      "Preliminary material takeoff only. Foundation depth in shrinkable clay soils influenced by nearby trees requires engineer verification.",
  },
  AU: {
    id: "au_brick_veneer_timber",
    marketCodes: ["AU"],
    name: "Australian Brick Veneer & Lightweight Timber Framing",
    regionalCategory: "british_cavity_wall",
    primaryStructuralSystem:
      "Timber or light gauge steel structural framing with external masonry non-structural veneer leaf",
    wallTypology:
      "110 mm clay brick veneer leaf + 40-50 mm cavity + 90 mm stud framing with reflective foil laminate (sarking) and plasterboard interior lining",
    foundationTypology:
      "Waffle raft slab (AS 2870) or traditional strip footings with suspended timber floor",
    roofTypology:
      "Prefabricated timber trusses with metal roof battens and corrugated Colorbond steel sheeting or concrete roof tiles",
    applicableStandards:
      "National Construction Code (NCC 2022) Building Code of Australia & AS 1684 / AS 2870",
    typicalFramingOrUnitSize:
      "90 x 45 mm or 70 x 45 mm MGP10 pine studs at 450/600 mm centers; standard 230 x 110 x 76 mm bricks",
    disclaimer:
      "Preliminary material takeoff only. Soil classification per AS 2870 (Class A, S, M, H1, H2, E, P) and wind classification (N1-N4, C1-C4) govern foundation and tie-down design.",
  },
  DE: {
    id: "de_masonry_eurocode",
    marketCodes: ["DE", "FR", "IT"],
    name: "Central European High-Efficiency Masonry & Concrete",
    regionalCategory: "european_masonry_concrete",
    primaryStructuralSystem:
      "Monolithic highly insulating clay block (Porenbeton / Poroton) or sand-lime brick (Kalksandstein) with reinforced concrete floor slabs",
    wallTypology:
      "365 mm monolithic insulating clay block or 175 mm Kalksandstein with 160 mm external thermal insulation composite system (WDVS)",
    foundationTypology:
      "Insulated concrete basement (Weiße Wanne waterproof tub) or frost-skirted insulated slab-on-grade (Bodenplatte)",
    roofTypology:
      "Rafter roof (Pfettendach/Sparrendach) with timber I-joists, on-roof insulation (Aufsparrendämmung), and ceramic clay pantiles",
    applicableStandards:
      "Eurocode 2 (DIN EN 1992), Eurocode 6 (DIN EN 1996) & Gebäudeenergiegesetz (GEG)",
    typicalFramingOrUnitSize:
      "248 x 365 x 249 mm Poroton blocks with thin-bed mortar (Dünnbettmörtel)",
    disclaimer:
      "Preliminary material takeoff only. Thermal envelope and structural statics calculation (Statik) must be prepared by a licensed structural engineer (Tragwerksplaner).",
  },
  IN: {
    id: "in_brick_rcc_frame",
    marketCodes: ["IN"],
    name: "Indian Reinforced Concrete Frame with Infill Masonry",
    regionalCategory: "asian_rcc_frame",
    primaryStructuralSystem:
      "Ductile moment-resisting RC frame (columns, plinth beams, tie beams, and 125-150 mm cast-in-place slabs)",
    wallTypology:
      "230 mm (9-inch) burnt clay brickwork or 200 mm AAC (Autoclaved Aerated Concrete) blockwork with 1:6 cement-sand plaster",
    foundationTypology:
      "Isolated RC spread footings with connected plinth beams, or pile foundation in black cotton expansive soils",
    roofTypology:
      "Cast-in-situ RC flat slab with waterproofing membrane, brick bat coba screed, and China mosaic reflective tiles",
    applicableStandards:
      "IS 456:2000 (Plain and Reinforced Concrete), IS 13920 (Ductile Detailing) & IS 1893 (Seismic Criteria)",
    typicalFramingOrUnitSize:
      "230 x 450 mm RC beams, 230 x 300 mm columns; 600 x 200 x 150/200 mm AAC blocks",
    disclaimer:
      "Preliminary material takeoff only. Black cotton soil SBC and seismic zone (Zone II to V per IS 1893) require certified structural design.",
  },
  GH: {
    id: "gh_sandcrete_concrete",
    marketCodes: ["GH"],
    name: "Ghanaian Sandcrete Blockwork & Reinforced Concrete Frame",
    regionalCategory: "west_african_masonry",
    primaryStructuralSystem:
      "Cast-in-situ reinforced concrete columns, ground tie beams, and suspended beam-and-slab floor plates",
    wallTypology:
      "225 mm (9-inch) external and 150 mm (6-inch) internal solid or hollow sandcrete blocks with 1:4 cement-sand render",
    foundationTypology:
      "Continuous mass concrete or reinforced concrete strip foundation, stepped on sloping terrain; raft in coastal Accra lagoon plains",
    roofTypology:
      "Timber roof trusses using local hardwoods (e.g. Dahoma/Wawa) clad with 0.45mm/0.50mm IBR/corrugated aluminium or stone-coated steel tiles",
    applicableStandards:
      "Ghana Building Code (GS 1209:2018), BRRI standards & Eurocode 2 (EN 1992)",
    typicalFramingOrUnitSize:
      "450 x 225 x 225 mm sandcrete blocks; 225 x 225 mm RC columns",
    disclaimer:
      "Preliminary material takeoff only. Geotechnical investigation in coastal clay/gravel and structural reinforcement design by a licensed GhIE engineer are mandatory.",
  },
  KE: {
    id: "ke_quarry_stone_rcc",
    marketCodes: ["KE"],
    name: "Kenyan Machine-Cut Quarry Stone & Reinforced Concrete Frame",
    regionalCategory: "general_rcc",
    primaryStructuralSystem:
      "Reinforced concrete skeletal frame with cast-in-situ columns, ring beams, and solid suspended RC slabs",
    wallTypology:
      "200 mm (8-inch) external and 150 mm (6-inch) internal machine-cut volcanic quarry stone bedded in 1:4 cement-sand mortar with key-jointed or plastered finish",
    foundationTypology:
      "Reinforced concrete strip foundation in red volcanic soil; pad footings with ground tie beams on expansive black cotton soil",
    roofTypology:
      "Cypress/pine treated timber roof trusses with 28-30 gauge pre-painted Box-profile / corrugated iron sheets or concrete interlocking roofing tiles",
    applicableStandards:
      "Kenya National Building Regulations, KS 02-1070 (Building Lime/Stones), KS 04-22 (Cement), and BS 8110 / Eurocode 2",
    typicalFramingOrUnitSize:
      "200 x 200 x 400 mm machine-cut stones; 200 x 200 mm or 200 x 300 mm RC columns",
    disclaimer:
      "Preliminary material takeoff only. Expansive black cotton soil depths and seismic considerations in the Rift Valley require formal geotechnical investigation and EBK structural engineering sign-off.",
  },
  ZA: {
    id: "za_cavity_brick_timber",
    marketCodes: ["ZA"],
    name: "South African Double-Skin Brick / Block Cavity Wall & Raft",
    regionalCategory: "british_cavity_wall",
    primaryStructuralSystem:
      "Load-bearing double-skin masonry with reinforced brick lintels and concrete bond beams, or light industrial portal frame",
    wallTypology:
      "222 mm cavity wall comprising 110 mm exterior face brick (or rendered stock brick), 50 mm cavity with wire ties, and 110 mm interior cement/clay stock brick",
    foundationTypology:
      "Stiffened reinforced concrete raft slab on expansive heaving clays (NHBRC Class H/C) or continuous strip footings on stable ground",
    roofTypology:
      "SABS-approved preservative-treated SA Pine prefabricated nail-plate trusses with concrete roof tiles or corrugated galvanized steel / Zincalume sheeting",
    applicableStandards:
      "SANS 10400 (The Application of the National Building Regulations), SANS 2001 (Construction Works), NHBRC Home Building Manual",
    typicalFramingOrUnitSize:
      "222 x 106 x 73 mm modular clay/cement stock bricks; standard 222 mm double-leaf wall",
    disclaimer:
      "Preliminary material takeoff only. NHBRC registration, geotechnical soil classification (SANS 10400-H), and structural engineer appointment (Form 2) are required for statutory approval.",
  },
  JP: {
    id: "jp_zairai_seismic_frame",
    marketCodes: ["JP"],
    name: "Japanese Post-and-Beam Timber Frame (Zairai) & Seismic RC",
    regionalCategory: "general_rcc",
    primaryStructuralSystem:
      "Zairai-kouhou traditional post-and-beam timber framing with metal connector plates, seismic shear walls (taishin-kabe), or reinforced concrete shear-wall structure",
    wallTypology:
      "105 mm or 120 mm square cedar/cypress posts with external fibre-cement ceramic siding boards (yogyo-siding) on breathable waterproof rainscreen membrane, insulated with glass wool and gypsum board interior",
    foundationTypology:
      "Betagiso (monolithic reinforced concrete mat/raft foundation) with continuous perimeter and internal foundation beams over gravel and moisture barrier",
    roofTypology:
      "Lightweight galvalume steel sheeting or traditional Japanese clay tiles (Kawara) over waterproofing underlayment (asphalt roofing) on structural plywood roof decking",
    applicableStandards:
      "Building Standard Law of Japan (BSL / Kenchiku Kijun-ho), Order for Enforcement of the BSL, JIS A 5406, JIS A 5530",
    typicalFramingOrUnitSize:
      "105 x 105 mm or 120 x 120 mm timber column modules; 910 mm traditional grid (shakkan-hou modular coordination)",
    disclaimer:
      "Preliminary material takeoff only. Japan Building Standard Law taishin (earthquake resistance) calculation, ground bearing assessment (suweden-shiki cone penetration test), and Kenchikushi licensed architect design are legally mandatory.",
  },
  FR: {
    id: "fr_parpaing_dallage",
    marketCodes: ["FR"],
    name: "French Concrete Masonry Unit (Parpaing) with RC Slabs",
    regionalCategory: "european_masonry_concrete",
    primaryStructuralSystem:
      "Load-bearing hollow concrete block masonry with cast-in-place reinforced concrete seismic chains (chaînages horizontaux et verticaux) and beam-and-pot slab floors (plancher poutrelles-hourdis)",
    wallTypology:
      "200 mm hollow aggregate concrete blocks (parpaing creux 20x20x50 cm) bedded in cement mortar, insulated internally (doublage isolant plâtre + PSE/laine minérale) with exterior monocouche hydraulic render (enduit)",
    foundationTypology:
      "Continuous reinforced concrete strip footings (semelles filantes) supporting a ventilated crawl space (vide sanitaire) or ground-supported concrete slab (dallage sur terre-plein)",
    roofTypology:
      "Treated timber truss framework (charpente industrielle fermettes ou charpente traditionnelle en chêne/sapin) clad with terracotta interlocking tiles (tuiles terre cuite) or natural slate (ardoise)",
    applicableStandards:
      "DTU 20.1 (Maçonnerie), DTU 13.1 (Fondations), Eurocode 2 (Béton) & Eurocode 6 (Maçonnerie), RE2020 environmental regulation",
    typicalFramingOrUnitSize:
      "500 x 200 x 200 mm hollow parpaing blocks; 600 mm joist/truss spacing",
    disclaimer:
      "Preliminary material takeoff only. Soil survey (étude de sol G2 AVP per Loi ELAN), RE2020 thermal calculations, and structural calculation notes must be validated by an insured design office.",
  },
  BR: {
    id: "br_alvenaria_estrutural",
    marketCodes: ["BR"],
    name: "Brazilian Structural Concrete Block Masonry & RC Frame",
    regionalCategory: "latin_american_masonry",
    primaryStructuralSystem:
      "Structural concrete block masonry with vertical reinforcement grouted in hollow cells (grauteamento), or cast-in-place reinforced concrete skeletal frame with ceramic block infill",
    wallTypology:
      "140 mm or 190 mm structural concrete blocks (blocos de concreto vazados para alvenaria estrutural) or 8-hole hollow clay bricks (tijolo cerâmico furado) with chapisco, emboço and reboco plaster finishing",
    foundationTypology:
      "Reinforced concrete isolated spread footings (sapatas isoladas) or small-diameter drilled shafts (estacas broca/tubulão) connected by reinforced foundation grade beams (vigas baldrame)",
    roofTypology:
      "Hardwood or galvanized light steel roof framing covered with colonial clay roof tiles (telhas cerâmicas tipo colonial/francesa) or thermo-acoustic zinc-aluminium sandwich panels",
    applicableStandards:
      "ABNT NBR 6118 (Concrete Structures), ABNT NBR 15961 (Structural Masonry), ABNT NBR 6122 (Foundations)",
    typicalFramingOrUnitSize:
      "390 x 140 x 190 mm concrete blocks; standard 140/190 mm wall thicknesses; 140 x 300 mm baldrame beams",
    disclaimer:
      "Preliminary material takeoff only. Structural engineering design, ART (Anotação de Responsabilidade Técnica) registered with CREA, and soil mechanical testing are required by Brazilian legislation.",
  },
  SA: {
    id: "sa_thermal_block_rcc",
    marketCodes: ["SA"],
    name: "Saudi Insulated Concrete Block & Skeletal RCC Frame",
    regionalCategory: "middle_eastern_concrete",
    primaryStructuralSystem:
      "Ductile reinforced concrete skeletal frame with cast-in-situ columns, drop beams, and cast-in-situ hollow-core / waffle slab floor systems",
    wallTypology:
      "250 mm or 300 mm double-skin concrete block wall with internal extruded polystyrene (XPS) insulation or integrated insulated thermal blocks, finished with cement-sand plaster and acrylic stucco",
    foundationTypology:
      "Monolithic reinforced concrete raft foundation (mat slab) or isolated pad footings with heavy ground tie beams, constructed using ASTM C150 Type V sulfate-resistant cement with bituminous tanking",
    roofTypology:
      "Reinforced concrete flat roof with rigid polyisocyanurate / XPS thermal insulation boards, foam concrete slope screed, and multi-layer elastomeric SBS torch-applied bitumen waterproofing",
    applicableStandards:
      "Saudi Building Code (SBC 301 structural, SBC 304 concrete, SBC 601 energy conservation), SASO standards",
    typicalFramingOrUnitSize:
      "400 x 200 x 200 mm concrete blocks; 200 x 600 mm RC columns; 300 mm insulated wall profile",
    disclaimer:
      "Preliminary material takeoff only. Geotechnical soil boreholes for sabkha soil presence and structural engineering verification stamped by a Saudi Council of Engineers registered bureau are mandatory.",
  },
  AE: {
    id: "ae_aac_skeletal_frame",
    marketCodes: ["AE"],
    name: "UAE Thermal Insulated AAC Block & Skeletal RCC Frame",
    regionalCategory: "middle_eastern_concrete",
    primaryStructuralSystem:
      "Cast-in-situ reinforced concrete frame with post-tensioned flat slabs or drop beams, designed for extreme thermal dilation and wind load",
    wallTypology:
      "200-250 mm autoclaved aerated concrete (AAC / Thermalite) blocks providing U-values <= 0.32 W/m²K per green building regulations (Al Sa'fat / Estidama), finished with polymer render",
    foundationTypology:
      "Reinforced concrete raft slab with heavy perimeter sheet waterproofing (SBS membrane), dewatering systems, and sulfate-resistant cement (SRC) designed for coastal saline groundwater",
    roofTypology:
      "Cast-in-place flat RC roof slab featuring an inverted roof system: combo waterproofing coating, 75 mm extruded polystyrene (XPS), geotextile, and precast concrete pavers on pedestals",
    applicableStandards:
      "Dubai Building Code (DBC 2021), Abu Dhabi International Building Code (ADIBC), Al Sa'fat Green Building System, BS EN 1992",
    typicalFramingOrUnitSize:
      "600 x 200 x 200/250 mm AAC blocks; 300 x 600 mm RC columns; post-tensioned 220-250 mm slabs",
    disclaimer:
      "Preliminary material takeoff only. Municipal statutory approval, Al Sa'fat thermal envelope compliance calculations, and design vetting by a licensed engineering consultant are mandatory.",
  },
  CN: {
    id: "cn_rc_shearwall_aac",
    marketCodes: ["CN"],
    name: "Chinese Reinforced Concrete Shear Wall & AAC Block Infill",
    regionalCategory: "asian_rcc_frame",
    primaryStructuralSystem:
      "Cast-in-situ reinforced concrete shear wall (Jian-li-qiang) structure or ductile RC frame with integrated concrete bond beams and structural columns (Gou-zao-zhu)",
    wallTypology:
      "200 mm autoclaved aerated concrete (AAC / Zheng-ya Jia-qi) lightweight precision blocks with thin-bed polymer mortar and external thermal insulation composite system (ETICS / Yan-mian)",
    foundationTypology:
      "Cast-in-situ reinforced concrete raft foundation (Fa-ban ji-chu) or bored cast-in-place pile foundation with tied pile-caps (Zhuang-ji-chu) over crushed stone bed",
    roofTypology:
      "Cast-in-situ reinforced concrete flat roof deck with SBS modified bitumen waterproof membrane layer, extruded polystyrene insulation board, and concrete protective paving",
    applicableStandards:
      "GB 50010 (Code for Design of Concrete Structures), GB 50003 (Code for Design of Masonry Structures), GB 50011 (Code for Seismic Design of Buildings)",
    typicalFramingOrUnitSize:
      "600 x 200 x 200 mm AAC blocks; 200 mm concrete shear walls; 120-150 mm floor slabs",
    disclaimer:
      "Preliminary material takeoff only. Seismic defense intensity rating (6 to 8 degrees per GB 50011) and certified construction drawing review (Tu-zhi Shen-cha) by a Grade-A design institute are mandatory.",
  },
  ID: {
    id: "id_beton_bertulang_bata",
    marketCodes: ["ID"],
    name: "Indonesian Reinforced Concrete Frame with Infill Masonry",
    regionalCategory: "asian_rcc_frame",
    primaryStructuralSystem:
      "Ductile reinforced concrete frame (Struktur Rangka Beton Bertulang Praktis) with cast-in-place columns (kolom praktis), ring beams (balok latai/ringbalk), and concrete floor slabs",
    wallTypology:
      "150 mm plastered red burnt clay brickwork (Bata Merah) or 100/125 mm lightweight aerated concrete blocks (Bata Ringan / Hebel) bedded in 1:4 cement-sand mortar with acian skim coat finish",
    foundationTypology:
      "Continuous mountain rock / river stone masonry foundation (Pondasi Batu Kali) with reinforced concrete tie beams (Sloof), combined with mini bored piles (Strauss Pile) or cakar ayam footings",
    roofTypology:
      "Lightweight galvanized steel roof truss (Rangka Atap Baja Ringan C75) clad with concrete interlocking roof tiles (Genteng Beton) or lightweight metal roof tiles (Genteng Metal Pasir)",
    applicableStandards:
      "SNI 03-2847-2019 (Persyaratan Beton Struktural), SNI 1726:2019 (Ketahanan Gempa / Seismic), SNI 8460:2017 (Geoteknik)",
    typicalFramingOrUnitSize:
      "Bata Merah 220 x 110 x 50 mm; Bata Ringan 600 x 200 x 100 mm; Kolom Praktis 150 x 150 mm; Sloof 150 x 200 mm",
    disclaimer:
      "Preliminary material takeoff only. High seismicity across Indonesian tectonic zones requires full seismic calculation per SNI 1726 and structural engineer certification (SKA/SIPPT).",
  },
  MX: {
    id: "mx_mamposteria_confinada",
    marketCodes: ["MX"],
    name: "Mexican Confined Masonry with RC Castillos & Dalas",
    regionalCategory: "latin_american_masonry",
    primaryStructuralSystem:
      "Confined masonry (Mampostería Confinada) enclosed by cast-in-situ reinforced concrete vertical tie columns (Castillos) and horizontal tie beams (Dalas de desplante y cerramiento)",
    wallTypology:
      "150 mm concrete hollow blocks (bloque de concreto hueco) or red baked clay bricks (tabique rojo recocido 7x14x28 cm) bedded in cement-lime mortar, finished with aplanado de mezcla and textured paint",
    foundationTypology:
      "Cyclopean stone masonry footing (Cimiento de piedra brasa en forma trapezoidal) with RC dala de desplante, or reinforced concrete slab-on-ground (Losa de cimentación)",
    roofTypology:
      "Lightweight joist and hollow block slab (Losa de vigueta y bovedilla de poliestireno o cemento-arena) with 50 mm concrete topping and welded wire mesh, waterproofed with elastomeric acrylic coating",
    applicableStandards:
      "Normas Técnicas Complementarias del RCDF (NTC-Mampostería 2023, NTC-Diseño por Sismo), ONNCE standards",
    typicalFramingOrUnitSize:
      "Bloque 150 x 200 x 400 mm; Tabique 70 x 140 x 280 mm; Castillos 150 x 150 mm; Dalas 150 x 200 mm",
    disclaimer:
      "Preliminary material takeoff only. High seismic risk in central and Pacific Mexico (Zones II and III of CDMX) requires certified structural review and sign-off by a registered Director Responsable de Obra (DRO).",
  },
  KR: {
    id: "kr_rc_byeoksik_ondol",
    marketCodes: ["KR"],
    name: "Korean RC Wall-Slab Structure & Infill with Ondol Heating",
    regionalCategory: "asian_rcc_frame",
    primaryStructuralSystem:
      "Cast-in-situ reinforced concrete bearing wall and slab (Byeoksik) structure or ductile RC column-beam frame designed for seismic performance and lateral wind resistance",
    wallTypology:
      "150-200 mm reinforced concrete structural core with autoclaved lightweight concrete (ALC) partition blocks or drywall with soundproofing insulation, finished with eco-friendly silk wallpaper (Silkeu Byeokji)",
    foundationTypology:
      "Monolithic reinforced concrete mat foundation (Mat Gi-cho) over anti-freeze gravel blanket (Dong-gyeol Bang-ji cheung) and thick extruded polystyrene perimeter thermal insulation",
    roofTypology:
      "Reinforced concrete flat slab roof with double-layer elastomeric urethane waterproofing coating, high-density insulation, and protective cement screed / rooftop green park pavers",
    applicableStandards:
      "Korean Design Standard (KDS 41 Structural), Korean Construction Specification (KCS 41), Building Act of Korea",
    typicalFramingOrUnitSize:
      "200 mm RC bearing walls; 600 x 200 x 100/150 mm ALC partition blocks; integrated 210 mm acoustic floor slab with Ondol pipes",
    disclaimer:
      "Preliminary material takeoff only. Frost penetration depth calculations, apartment acoustic floor vibration criteria, and registered Professional Engineer (Gisulsa) review are legally required.",
  },
  IT: {
    id: "it_poroton_laterocemento",
    marketCodes: ["IT"],
    name: "Italian Confined/Reinforced Poroton Masonry & Slab",
    regionalCategory: "european_masonry_concrete",
    primaryStructuralSystem:
      "Reinforced or confined clay masonry (Muratura armata o confinata) or ductile reinforced concrete frame with beam-and-pot clay hollow block slab (Solaio in latero-cemento)",
    wallTypology:
      "300 mm or 380 mm honeycomb clay thermal blocks (Blocchi termici tipo Poroton) with interlocking vertical joints and seismic grout pockets, rendered externally with breathable lime-cement plaster (Intonaco termico)",
    foundationTypology:
      "Continuous reinforced concrete strip footings (Travi rovesce di fondazione) or stiffened plate foundation (Platea in calcestruzzo armato) waterproofed against groundwater infiltration",
    roofTypology:
      "Pitched roof in precast RC joists with clay hollow pots or timber beams (Tetto in legno lamellare), insulated with mineral wool and finished with traditional terracotta tiles (Coppi o tegole portoghesi)",
    applicableStandards:
      "NTC 2018 (Norme Tecniche per le Costruzioni), Eurocodice 2, Eurocodice 6 e Eurocodice 8 (Progettazione antisismica)",
    typicalFramingOrUnitSize:
      "300 x 250 x 190 mm Poroton clay blocks; 120 x 40 mm precast concrete joists; 160 mm hollow clay floor blocks (Pignatte)",
    disclaimer:
      "Preliminary material takeoff only. Seismic classification (Zona sismica 1 to 4 per NTC 2018), geological site survey (Relazione geologica), and structural design registered with Genio Civile are mandatory.",
  },

  ET: {
    id: "et_hcb_concrete_frame",
    marketCodes: ["ET"],
    name: "Ethiopian HCB Infill & Reinforced Concrete Skeletal Frame",
    regionalCategory: "general_rcc",
    primaryStructuralSystem:
      "Cast-in-situ reinforced concrete frame (columns, beams, suspended ribbed/solid slabs) per EBCS 2",
    wallTypology:
      "200 mm Hollow Concrete Blocks (HCB class A/B) external walls and 100-150 mm internal partitions with 2-coat cement-sand plaster",
    foundationTypology:
      "Isolated reinforced concrete pad footings or combined continuous strip footings on volcanic basalt / black cotton clay",
    roofTypology:
      "Structural steel angle or timber trusses clad with EGA 28-32 gauge galvanized corrugated iron sheets (CIS)",
    applicableStandards:
      "Ethiopian Building Code Standard (EBCS EN 1992 / EBCS 2) & Ministry of Urban Development and Construction",
    typicalFramingOrUnitSize:
      "400 x 200 x 200 mm HCB exterior blocks; 400 x 150 x 200 mm interior partition blocks",
    disclaimer:
      "Preliminary material takeoff only. Expansive black cotton soil in Addis Ababa and Rift Valley seismic activity require site geotechnical testing and licensed EBCS structural design.",
  },
  EG: {
    id: "eg_rc_frame_clay_brick",
    marketCodes: ["EG"],
    name: "Egyptian Skeletal Reinforced Concrete Frame & Clay/Cement Brick Infill",
    regionalCategory: "general_rcc",
    primaryStructuralSystem:
      "Cast-in-place reinforced concrete skeletal frame with flat slabs or solid slabs with dropped beams per ECP 203",
    wallTypology:
      "Single or double leaf perforated red clay brick (250x120x60 mm) or cement blocks with cement mortar and exterior plastic render",
    foundationTypology:
      "Reinforced concrete raft (mat foundation) or isolated footings with tie beams (semlat) per ECP 203",
    roofTypology:
      "Reinforced concrete flat roof with bituminous waterproofing membrane, thermal insulation and cement screed tiles",
    applicableStandards:
      "Egyptian Code of Practice for Design and Construction of Concrete Structures (ECP 203) & ECP 204 Masonry",
    typicalFramingOrUnitSize:
      "250 x 120 x 60 mm perforated clay bricks; 400 x 200 x 200 mm cement blocks",
    disclaimer:
      "Preliminary material takeoff only. Foundation tie beams (semlat) and raft design must comply with local Egyptian soil mechanics reports and ECP 203.",
  },
  TZ: {
    id: "tz_sand_cement_block_rc",
    marketCodes: ["TZ"],
    name: "Tanzanian Sand-Cement Blockwork & Reinforced Concrete Frame",
    regionalCategory: "general_rcc",
    primaryStructuralSystem:
      "Reinforced concrete columns, ring beams, and ground slab with mass concrete footings",
    wallTypology:
      "150 mm (6-inch) and 125 mm (5-inch) solid/hollow sand-cement blocks with 1:4 cement-sand plaster and screed finish",
    foundationTypology:
      "Strip footings in mass concrete (1:3:6) with blockwork foundation walls to DPC level",
    roofTypology:
      "Treated timber trusses clad with pre-painted corrugated or IT5 box-profile galvanized iron sheets",
    applicableStandards:
      "Tanzania Bureau of Standards (TBS / TZS 283) & East African Standard EAS 18-1",
    typicalFramingOrUnitSize:
      "400 x 150 x 200 mm (6-inch) and 400 x 125 x 200 mm (5-inch) sand-cement blocks",
    disclaimer:
      "Preliminary material takeoff only. High water table in coastal Dar es Salaam and seismic considerations in the Rift Valley require certified engineering sign-off.",
  },
  CI: {
    id: "ci_parpaing_ossature_ba",
    marketCodes: ["CI"],
    name: "Ivorian Concrete Block (Parpaing) & RC Post-and-Beam Frame",
    regionalCategory: "west_african_masonry",
    primaryStructuralSystem:
      "Poteaux-poutres en béton armé (reinforced concrete post-and-beam frame) with cast-in-situ floor slabs",
    wallTypology:
      "Parpaings creux de 15 cm ou 20 cm (150/200 mm hollow cement blocks) with 2-coat cement-sand plaster (crépi)",
    foundationTypology:
      "Semelles filantes en béton armé (strip footings) with libage blockwork to arase étanche (DPC)",
    roofTypology:
      "Charpente en bois tropical avec bacs alu ou tôles ondulées galvanisées, ou dalle terrasse en béton armé",
    applicableStandards:
      "Code de la Construction et de l'Habitat de Côte d'Ivoire & Normes françaises homologuées (DTU / Eurocodes)",
    typicalFramingOrUnitSize:
      "Parpaings 15 x 20 x 40 cm (partitions/externes) et 20 x 20 x 40 cm (murs porteurs)",
    disclaimer:
      "Avant-métré indicatif. L'étude de sol géotechnique et le dimensionnement par un ingénieur en structure inscrit à l'OICI sont requis.",
  },
  ES: {
    id: "es_rc_frame_doble_hoja",
    marketCodes: ["ES"],
    name: "Spanish RC Frame & Double-Leaf Ceramic / Termoarcilla Construction",
    regionalCategory: "european_masonry_concrete",
    primaryStructuralSystem:
      "Pórticos de hormigón armado (RC frame) con forjados unidireccionales de vigueta y bovedilla cerámica o de hormigón",
    wallTypology:
      "Cerramiento de fachada de doble hoja: ladrillo cara vista o enfoscado (115 mm) + cámara con aislamiento térmico (60-100 mm) + tabique de ladrillo hueco (70 mm) o Termoarcilla 24/29 cm",
    foundationTypology:
      "Zapatas aisladas y corridas arriostradas con vigas centradoras, o losa de cimentación según CTE DB-SE-C",
    roofTypology:
      "Cubierta inclinada de teja cerámica mixta/árabe sobre tablero cerámico, o cubierta plana transitable/invertida a la catalana",
    applicableStandards:
      "Código Técnico de la Edificación (CTE DB-SE, DB-HE, DB-HS) & Eurocódigo 2 / UNE-EN 1996",
    typicalFramingOrUnitSize:
      "Ladrillo hueco doble 240 x 115 x 70 mm; Bloque Termoarcilla 290 x 140/190 x 190 mm",
    disclaimer:
      "Medición y presupuesto estimativo. El proyecto de ejecución debe estar visado por arquitecto y aparejador colegiado conforme a la LOE.",
  },
  NL: {
    id: "nl_cavity_kalkzandsteen",
    marketCodes: ["NL"],
    name: "Dutch Cavity Wall (Spouwmuur) & Precast Concrete Construction",
    regionalCategory: "british_cavity_wall",
    primaryStructuralSystem:
      "Prefabricated or in-situ concrete tunnelbouw / shear walls with hollow-core precast floor slabs (kanaalplaatvloeren)",
    wallTypology:
      "Traditionele spouwmuur: 100 mm baksteen gevelsteen + 120-160 mm spouwisolatie (PIR/steenwol, Rc ≥ 4.7) + 100-120 mm kalkzandsteen binnenspouwblad",
    foundationTypology:
      "Heipalen (precast concrete driven piles) met funderingsbalken due to soft peat/clay subsoils, or staal-fundering on sand per NEN-EN 1997",
    roofTypology:
      "Prefab geïsoleerde dakelementen (scharnierkap) met keramische of betonnen dakpannen",
    applicableStandards:
      "Besluit bouwwerken leefomgeving (BBL / Bouwbesluit 2024), NEN-EN 1996 (Eurocode 6) & NEN-EN 1992",
    typicalFramingOrUnitSize:
      "Waalformaat baksteen 210 x 100 x 50 mm; Kalkzandsteen blokken 437 x 100 x 198 mm",
    disclaimer:
      "Voorlopige materiaalstaat. Funderingsadvies met sonderingen (CPT) en constructieberekening volgens BBL zijn verplicht in Nederland.",
  },
  PL: {
    id: "pl_aerated_concrete_porotherm",
    marketCodes: ["PL"],
    name: "Polish Monolithic Autoclaved Aerated Concrete / Porotherm Masonry",
    regionalCategory: "european_masonry_concrete",
    primaryStructuralSystem:
      "Load-bearing ceramic or aerated concrete masonry walls with reinforced concrete ring beams (wieńce) and Teriva or monolithic RC slabs",
    wallTypology:
      "240 mm Porotherm clay hollow blocks or gazobeton (aerated concrete) + 150-200 mm EPS/mineral wool ETICS + thin-coat silicone plaster",
    foundationTypology:
      "Ławy fundamentowe (reinforced concrete strip footings) with bloczki betonowe (solid foundation blocks) to frost depth (0.8m - 1.2m)",
    roofTypology:
      "Drewniana więźba dachowa (timber roof truss/rafter structure) with vapour-permeable membrane, counter-battens and ceramic or metal tiles",
    applicableStandards:
      "Warunki Techniczne (WT 2021), Eurocode 2 (PN-EN 1992), Eurocode 6 (PN-EN 1996)",
    typicalFramingOrUnitSize:
      "Pustak ceramiczny Porotherm 250 x 373 x 249 mm; Bloczki z betonu komórkowego 240 x 590 x 240 mm",
    disclaimer:
      "Szacunkowy przedmiar robót. Obowiązkowy projekt budowlany z adaptacją fundamentów do lokalnej strefy przemarzania i warunków gruntowych.",
  },
  SE: {
    id: "se_timber_frame_passive",
    marketCodes: ["SE"],
    name: "Swedish High-Efficiency Timber Frame & Passive Envelope Construction",
    regionalCategory: "north_american_timber_frame",
    primaryStructuralSystem:
      "Precision-engineered timber platform frame (träregelstomme 45x195 / 45x220 mm) with glulam (limträ) load-bearing beams and engineered floor cassettes",
    wallTypology:
      "Multi-layer envelope: timber panel cladding + ventilating air gap + wind barrier board + 220 mm stud framing with mineral wool + 45 mm installation layer + vapour barrier + OSB + gypsum (U ≤ 0.15 W/m²K)",
    foundationTypology:
      "Platta på mark med underliggande cellplastisolering (insulated concrete slab-on-grade with 300 mm EPS) and frost protection per BBR",
    roofTypology:
      "Prefabricerade takstolar (timber roof trusses) with tongue-and-groove underlayment board (råspont), roofing felt, battens, and concrete/clay tiles",
    applicableStandards:
      "Boverkets byggregler (BBR 30) & EKS (Eurokoder med svenska nationella val)",
    typicalFramingOrUnitSize:
      "Konstruktionsvirke 45 x 195 / 45 x 220 mm C24; gipsskivor 1200 x 2400 x 13 mm",
    disclaimer:
      "Preliminär materialmängdning. Energiberäkning enligt BBR och konstruktionsritningar upprättade av certifierad konstruktör krävs.",
  },
  CH: {
    id: "ch_monolithic_backstein_beton",
    marketCodes: ["CH"],
    name: "Swiss Monolithic Clay Block (Backstein) & Cast Concrete Construction",
    regionalCategory: "european_masonry_concrete",
    primaryStructuralSystem:
      "Massivbauweise: Ortbeton (cast-in-situ RC walls and slabs) combined with load-bearing Backstein clay block masonry",
    wallTypology:
      "Monolithischer Backstein (36.5 cm insulating clay block) or Aussenwärmedämmung (Kompaktfassade 180-220 mm over 200 mm RC/brick) per SIA 380/1 (Minergie)",
    foundationTypology:
      "Wasserdichte Stahlbeton-Bodenplatte und Kellerwände (Weisse Wanne / waterproof concrete basement) per SIA 272",
    roofTypology:
      "Pult- oder Satteldach mit Holzdachstuhl, Aufsparrendämmung (PIR/Holzfaser), Unterdachbahn und Tondachziegeln",
    applicableStandards:
      "SIA Normen (SIA 261, SIA 262, SIA 266 Mauerwerk, SIA 380/1 Energie)",
    typicalFramingOrUnitSize:
      "Backstein SwissModul 290 x 150/175 x 190 mm; Poroton / Calmo Schallschutzsteine",
    disclaimer:
      "Provisorischer Materialauszug. Bauingenieur- und Bauphysik-Nachweise nach SIA-Normen und Minergie-Standard sind obligatorisch.",
  },
  SG: {
    id: "sg_precast_rc_ppvc",
    marketCodes: ["SG"],
    name: "Singapore Prefabricated Precast Concrete (PPVC / RC) Construction",
    regionalCategory: "asian_rcc_frame",
    primaryStructuralSystem:
      "Reinforced concrete shear wall and column frame with precast hollow core / cast-in-situ floor slabs and PPVC modular units",
    wallTypology:
      "150 mm precast concrete panels / lightweight concrete blocks (AAC) with skim coat and emulsion paint; exterior elastomeric waterproofing",
    foundationTypology:
      "Reinforced concrete bored cast-in-place piles or driven spun piles with RC pile caps and grade beams per SS EN 1997",
    roofTypology:
      "Reinforced concrete flat roof slab with torch-applied waterproofing membrane, thermal insulation panels, and concrete pavers / green roof",
    applicableStandards:
      "Singapore Building and Construction Authority (BCA) Building Regulations, SS EN 1992 (Eurocode 2 Singapore National Annex)",
    typicalFramingOrUnitSize:
      "600 x 200 x 150 mm autoclaved aerated concrete (AAC) blocks; precast panels to BCA CONQUAS standard",
    disclaimer:
      "Preliminary material takeoff only. Geotechnical soil profiling and structural design by a Singapore Professional Engineer (PE) are mandatory under BCA legislation.",
  },
  TR: {
    id: "tr_seismic_rc_shear_wall",
    marketCodes: ["TR"],
    name: "Turkish Ductile Reinforced Concrete Frame & Hollow Clay Tile Infill",
    regionalCategory: "middle_eastern_concrete",
    primaryStructuralSystem:
      "Ductile reinforced concrete frame with coupled RC shear walls (perde beton), beams, and two-way reinforced slabs designed for high seismic ductility",
    wallTypology:
      "190 mm hollow clay tile (yatay delikli tuğla) or AAC blocks (gazbeton) with external thermal insulation (mantolama 50-80 mm EPS) and mineral plaster",
    foundationTypology:
      "Reinforced concrete continuous footing (mütemadi temel) or thick solid mat foundation (radye jeneral temel) per TBDY 2018",
    roofTypology:
      "Reinforced concrete roof slab covered with timber pitch framing, OSB, waterproof bitumen membrane, and clay roof tiles (Marsilya kiremit)",
    applicableStandards:
      "Türkiye Bina Deprem Yönetmeliği (TBDY 2018 Turkish Seismic Code) & TS 500 (Concrete Structures)",
    typicalFramingOrUnitSize:
      "190 x 190 x 135 mm / 190 x 290 x 135 mm yatay delikli tuğla; Ytong gazbeton 600 x 250 x 200 mm",
    disclaimer:
      "Ön keşif ve metrajdır. TBDY 2018 Türkiye Bina Deprem Yönetmeliği'ne uygun statik ve geoteknik projeler yetkili inşaat mühendisi tarafından onaylanmalıdır.",
  },
  NZ: {
    id: "nz_timber_frame_brick_veneer",
    marketCodes: ["NZ"],
    name: "New Zealand Seismic Timber Frame & Brick Veneer Construction",
    regionalCategory: "british_cavity_wall",
    primaryStructuralSystem:
      "Light-frame timber construction (SG8/SG10 radiata pine at 400/600 mm crs) with high seismic bracing demands (BU ratings) per NZS 3604",
    wallTypology:
      "Timber framing with 70 mm clay brick veneer cladding or fiber cement weatherboards, 20 mm drained cavity, building wrap, and R2.8 insulation",
    foundationTypology:
      "Engineered concrete slab-on-ground (waffle pod / ribraft slab) or timber pile foundation per NZS 3604 Section 6",
    roofTypology:
      "Lightweight corrugated or trapezoidal long-run Zincalume / Colorsteel metal roofing over engineered timber trusses and building underlay",
    applicableStandards:
      "New Zealand Building Code (NZBC Clauses B1, E2, H1) & NZS 3604:2011 Timber-framed buildings",
    typicalFramingOrUnitSize:
      "90 x 45 mm framing studs (100x50 nominal); 70 mm brick veneer (230 x 70 x 76 mm)",
    disclaimer:
      "Preliminary material takeoff only. Specific Engineering Design (SED) required for sites in high wind/earthquake zones or exceeding NZS 3604 scope.",
  },
  AT: {
    id: "at_monolithic_clay_ziegel",
    marketCodes: ["AT"],
    name: "Austrian Monolithic Clay Block (Ziegelbau) & Solid Timber Construction",
    regionalCategory: "european_masonry_concrete",
    primaryStructuralSystem:
      "Monolithic ceramic clay block masonry (Planziegel) or reinforced concrete walls with precast Filigran element slabs",
    wallTypology:
      "38-50 cm insulating clay block masonry (Porotherm) without synthetic insulation, or 25 cm clay blocks + 16-20 cm mineral wool/EPS ETICS (WDVS)",
    foundationTypology:
      "Reinforced concrete strip foundation (Streifenfundamente) or monolithic insulated slab on XPS gravel per ÖNORM B 1997",
    roofTypology:
      "Timber rafters/trusses with full board sarking (Vollschalung), breathable underlayment, and clay/concrete tiles (Tondach)",
    applicableStandards:
      "ÖNORM B 1996 (Eurocode 6 Austrian Annex), ÖNORM B 1992 & OIB-Richtlinien 1-6",
    typicalFramingOrUnitSize:
      "Planziegel 500 x 250 x 249 mm (50 cm external wall) or 380 x 250 x 249 mm (38 cm)",
    disclaimer:
      "Vorläufiger Bauzeit- und Materialauszug. Einreichplanung und statische Berechnungen nach OIB-Richtlinien durch befugten Ziviltechniker/Baumeister erforderlich.",
  },
  BE: {
    id: "be_cavity_brick_snelbouw",
    marketCodes: ["BE"],
    name: "Belgian Traditional Cavity Wall (Spouwmuur) & Precast Slab Construction",
    regionalCategory: "british_cavity_wall",
    primaryStructuralSystem:
      "Heavy masonry cavity wall construction with load-bearing terracotta blocks and precast prestressed concrete hollow-core slabs (welfsels/hourdis)",
    wallTypology:
      "Traditionele spouwmuur / Mur creux: 90 mm gevelsteen (facing brick) + 30 mm ventilatiespouw + 120-140 mm PIR/PUR isolatie + 140 mm snelbouwsteen",
    foundationTypology:
      "Sleuffunderingen (trench fill) in mass concrete or gewapende zoolfunderingen with hollow concrete foundation blocks to frost line (80 cm)",
    roofTypology:
      "Hellend dak (pitched timber roof) with sarking insulation board, counter-battens, and clay tiles (Pottelberg / Koramic)",
    applicableStandards:
      "NBN EN 1996 (Eurocode 6 Belgian Annex) & NBN EN 1992, EPB/PEB Regional Thermal Regulations",
    typicalFramingOrUnitSize:
      "Moduul 50 gevelsteen 190 x 90 x 50 mm; Snelbouwsteen 290 x 140 x 140 mm",
    disclaimer:
      "Voorlopige meetstaat / Métré estimatif. Grondonderzoek (sondering) en stabiliteitsstudie door een erkend ingenieur vereist.",
  },
  DK: {
    id: "dk_cavity_brick_porebeton",
    marketCodes: ["DK"],
    name: "Danish Insulated Cavity Wall (Tung/Let) & Precast Concrete Construction",
    regionalCategory: "british_cavity_wall",
    primaryStructuralSystem:
      "Tungt byggeri (heavy cavity brick-and-aerated concrete or precast concrete sandwich panels) with precast concrete floor elements",
    wallTypology:
      "Klassisk hulmur: 108 mm tegl (outer facing brick) + 190 mm mineraluld hulmursisolering (U ≤ 0.18) + 100-150 mm porebeton (aerated concrete blocks)",
    foundationTypology:
      "Stribefundamenter (concrete strip footings) frost-protected to 90 cm depth with Leca lightweight aggregate foundation blocks",
    roofTypology:
      "Gitterspær (prefabricated timber roof trusses) with breathable underlayment, battens, and concrete or glazed clay roof tiles",
    applicableStandards:
      "Bygningsreglementet (BR18) & DS/EN 1996 (Eurocode 6 Danish National Annex)",
    typicalFramingOrUnitSize:
      "Dansk normalformat tegl 228 x 108 x 54 mm; Porebeton blokke 600 x 100/150 x 200 mm",
    disclaimer:
      "Foreløbig materialeberegning. Geoteknisk rapport og statiske beregninger ifølge BR18 skal udarbejdes af en certificeret statiker.",
  },
  FI: {
    id: "fi_arctic_timber_frame",
    marketCodes: ["FI"],
    name: "Finnish Cold-Climate Timber Frame & Insulated Precast Construction",
    regionalCategory: "north_american_timber_frame",
    primaryStructuralSystem:
      "Precision timber frame (puurunko 48x198 / 48x223 mm) or precast concrete sandwich panels with thick mineral wool thermal insulation",
    wallTypology:
      "Arctic envelope: timber cladding + 25-30 mm wind-barrier board + 200 mm stud cavity + 50 mm service cross-framing + vapour barrier + 13 mm interior gypsum (insulation 250-300 mm, U ≤ 0.14 W/m²K)",
    foundationTypology:
      "Reunavahvistettu maanvarainen teräsbetonilaatta (insulated slab-on-ground with 200-300 mm EPS) or tuulettuva alapohja (ventilated crawlspace)",
    roofTypology:
      "Prefabricated timber roof trusses (kattoristikot) with 400-500 mm blown cellulose/wool attic insulation and profiled steel roofing",
    applicableStandards:
      "Suomen maankäyttö- ja rakennuslaki (MRL / Rakentamismääräyskokoelma) & SFS-EN 1995 (Eurocode 5 Finnish Annex)",
    typicalFramingOrUnitSize:
      "Sahatavara 48 x 198 / 48 x 223 mm C24; Kipsilevyt 1200 x 2600 x 13 mm",
    disclaimer:
      "Alustava määrälaskelma. Rakennuslupa- ja rakennesuunnitelmat sekä energiaselvitys vaativat pätevöityneen pääsuunnittelijan ja rakennesuunnittelijan hyväksynnän.",
  },
  IE: {
    id: "ie_cavity_blockwork",
    marketCodes: ["IE"],
    name: "Irish Concrete Block Cavity Wall & Timber Frame Construction",
    regionalCategory: "british_cavity_wall",
    primaryStructuralSystem:
      "Concrete block cavity wall construction (twin leaf 100 mm block with full-fill PIR or pumped bead insulation) or engineered timber frame with masonry outer leaf",
    wallTypology:
      "102.5 mm brick or 100 mm rendered block outer leaf + 110-150 mm fully insulated cavity + 100 mm concrete block inner leaf plastered with hardwall & skim",
    foundationTypology:
      "Strip foundation or raft foundation designed to TGD Part A, with rising walls in solid 100 mm or 215 mm blocks up to DPC level",
    roofTypology:
      "Treated softwood timber roof trusses clad with vapour-permeable membrane, timber battens and concrete roof tiles (Roadstone)",
    applicableStandards:
      "Building Regulations Technical Guidance Documents (TGD A, C, L) & IS EN 1996 (Eurocode 6 Irish Annex)",
    typicalFramingOrUnitSize:
      "Standard Irish concrete block 440 x 215 x 100 mm; 215 x 102.5 x 65 mm bricks",
    disclaimer:
      "Preliminary material takeoff only. Compliance with Building Control (Amendment) Regulations (BCAR) and sign-off by an Assigned Certifier required.",
  },
  MY: {
    id: "my_rc_frame_clay_brick",
    marketCodes: ["MY"],
    name: "Malaysian RC Post-and-Beam Frame & Clay/Cement Brick Infill",
    regionalCategory: "asian_rcc_frame",
    primaryStructuralSystem:
      "Cast-in-place reinforced concrete post-and-beam frame with one-way/two-way suspended floor slabs designed to MS EN 1992",
    wallTypology:
      "115 mm (half-brick) red clay brick or cement sand brick masonry infill with 20 mm 1:3 cement-sand plaster on both sides and weather-resistant external paint",
    foundationTypology:
      "Reinforced concrete pad footings on firm ground or precast spun concrete piles with RC pile caps and ground beams in alluvial soils",
    roofTypology:
      "Lightweight cold-formed steel truss roof system with metal battens, double-sided aluminium foil insulation, and concrete roof tiles",
    applicableStandards:
      "Uniform Building By-Laws (UBBL 1984), MS EN 1992 (Eurocode 2) & Malaysian Standards MS 28",
    typicalFramingOrUnitSize:
      "Common clay brick 215 x 102.5 x 65 mm; cement sand brick 215 x 100 x 65 mm",
    disclaimer:
      "Preliminary material takeoff only. Structural drawings and soil investigation reports must be endorsed by a Registered Professional Engineer with Practising Certificate (PEPC).",
  },
  NO: {
    id: "no_arctic_timber_bindingsverk",
    marketCodes: ["NO"],
    name: "Norwegian Heavy Timber Frame (Bindingsverk) & TEK17 Envelope",
    regionalCategory: "north_american_timber_frame",
    primaryStructuralSystem:
      "Precision timber frame construction (trebindingsverk 48x198 mm) with glulam (limtre) headers, engineered I-joists, and structural wood-based shear panels",
    wallTypology:
      "Arctic envelope: exterior wood cladding + 20 mm vented cavity + 9 mm wind barrier board + 198 mm mineral wool in stud cavity + 48 mm cross-battening with 50 mm insulation + vapour barrier + 13 mm plasterboard (250 mm insulation, U ≤ 0.15 W/m²K)",
    foundationTypology:
      "Isolert såle på mark (insulated slab-on-ground with 250 mm EPS/XPS) or ringmur (perimeter footing wall) on crushed stone and bedrock",
    roofTypology:
      "Prefabrikerte takstoler (timber roof trusses) with 350-450 mm insulation, bitumen underlayment, battens, and concrete tiles or torvtak",
    applicableStandards:
      "Byggteknisk forskrift (TEK17) & NS-EN 1995 (Eurocode 5 Norwegian National Annex)",
    typicalFramingOrUnitSize:
      "Konstruksjonsvirke 48 x 198 mm C24; gipsplater 1200 x 2400 x 13 mm",
    disclaimer:
      "Foreløpig materialberegning. Ansvarlig søker og prosjekterende for konstruksjonssikkerhet (RIB) må godkjenne tegninger i henhold til Plan- og bygningsloven.",
  },
  PH: {
    id: "ph_seismic_rc_chb",
    marketCodes: ["PH"],
    name: "Philippine Ductile RC Frame & Concrete Hollow Block (CHB) Construction",
    regionalCategory: "asian_rcc_frame",
    primaryStructuralSystem:
      "Ductile reinforced concrete frame (columns, tie beams, suspended slabs) designed for extreme seismic Zone 4 and typhoon wind speeds per NSCP 2015",
    wallTypology:
      "150 mm (6-inch) external and 100 mm (4-inch) internal Concrete Hollow Blocks (CHB) with 10 mm deformed reinforcing rebars in every block cell",
    foundationTypology:
      "Reinforced concrete isolated spread footings tied with continuous grade tie beams (minimum 400 mm depth)",
    roofTypology:
      "Light steel C-purlin framing on structural steel angle trusses, clad with corrugated or rib-type pre-painted long-span GI sheets",
    applicableStandards:
      "National Structural Code of the Philippines (NSCP 2015 / 7th Edition) & National Building Code of the Philippines (PD 1096)",
    typicalFramingOrUnitSize:
      "Standard CHB 400 x 200 x 150 mm (6-inch) and 400 x 200 x 100 mm (4-inch)",
    disclaimer:
      "Preliminary material takeoff only. Soil bearing capacity and structural rebar detailing must be certified by a registered Civil/Structural Engineer under PRC regulations.",
  },
  PK: {
    id: "pk_rcc_frame_brick_masonry",
    marketCodes: ["PK"],
    name: "Pakistani RCC Skeletal Frame & Burnt Clay Brick Masonry",
    regionalCategory: "asian_rcc_frame",
    primaryStructuralSystem:
      "Cast-in-situ reinforced concrete skeletal frame (columns, beams, two-way solid slabs) designed for seismic zones per Building Code of Pakistan",
    wallTypology:
      "9-inch (228 mm) external burnt clay brick masonry and 4.5-inch (114 mm) internal half-brick partition walls with 1:4 cement-sand plaster on both sides",
    foundationTypology:
      "Reinforced concrete continuous strip footings with brick masonry stepping or isolated pad footings tied with plinth beams",
    roofTypology:
      "Reinforced concrete flat roof slab (125-150 mm thick) with bituminous mud-phuska thermal insulation layer and square clay tiles (khaprail/brick tiles)",
    applicableStandards:
      "Building Code of Pakistan (BCP 2021) & ACI 318 / Eurocode 2",
    typicalFramingOrUnitSize:
      "First class burnt clay brick 9 x 4.5 x 3 inches (228 x 114 x 76 mm)",
    disclaimer:
      "Preliminary material takeoff only. Structural rebar schedules and soil strata verification must be certified by a registered Pakistan Engineering Council (PEC) engineer.",
  },
  PT: {
    id: "pt_rc_frame_tijolo_termico",
    marketCodes: ["PT"],
    name: "Portuguese Reinforced Concrete Frame & Thermal Clay Brick (Tijolo Térmico)",
    regionalCategory: "european_masonry_concrete",
    primaryStructuralSystem:
      "Estrutura reticulada em betão armado (reinforced concrete frame with columns, beams, and lightweight precast concrete joist and clay pot slabs)",
    wallTypology:
      "Alvenaria de tijolo cerâmico térmico (240-290 mm) com isolamento térmico pelo exterior (sistema ETICS / capoto 60-80 mm) e reboco areado, ou parede dupla de tijolo (110+40+110 mm)",
    foundationTypology:
      "Sapatas isoladas ou contínuas em betão armado ligadas por vigas de travamento, dimensionadas segundo o Eurocódigo 7 e RSA",
    roofTypology:
      "Cobertura inclinada em estrutura de vigotas de betão ou madeira, subtelha ondulada e telha cerâmica lusa (Telha Lusa/Marselha), ou cobertura plana invertida",
    applicableStandards:
      "Regulamento Geral das Edificações Urbanas (RGEU), Eurocódigo 2 (NP EN 1992) e Regulamento de Desempenho Energético dos Edifícios (REH)",
    typicalFramingOrUnitSize:
      "Tijolo cerâmico térmico 300 x 240 x 190 mm; Tijolo de 11 furos 300 x 200 x 110 mm",
    disclaimer:
      "Médição e estimativa orçamental. O projeto de estabilidade e térmico deve ser assinado por engenheiro civil reconhecido pela Ordem dos Engenheiros.",
  },
  TH: {
    id: "th_rc_frame_aac_qcon",
    marketCodes: ["TH"],
    name: "Thai RC Post-and-Beam Frame & Autoclaved Aerated Concrete (Q-Con)",
    regionalCategory: "asian_rcc_frame",
    primaryStructuralSystem:
      "Cast-in-place reinforced concrete post-and-beam frame with precast plank slabs (solid concrete planks with 50 mm in-situ concrete topping)",
    wallTypology:
      "75 mm / 100 mm Autoclaved Aerated Concrete blocks (Itt Muan Bao / Q-Con) or traditional red clay bricks (Itt Mon) with polymer-modified cement rendering",
    foundationTypology:
      "Reinforced concrete footings over driven precast prestressed concrete I-section friction piles (I-22 / I-26) or spread footings on rock/gravel",
    roofTypology:
      "Lightweight cold-formed galvanized C-channel steel roof trusses with thermal insulation foil, metal battens, and CPAC Monier concrete roof tiles",
    applicableStandards:
      "Ministerial Regulations under the Building Control Act B.E. 2522 & Engineering Institute of Thailand (EIT Standard 1007/1008)",
    typicalFramingOrUnitSize:
      "AAC lightweight block (Itt Muan Bao) 600 x 200 x 75/100 mm; red clay brick (Itt Mon) 140 x 65 x 30 mm",
    disclaimer:
      "Preliminary material takeoff only. Structural engineering calculations and soil pile load test reports must be stamped by an engineer licensed by the Council of Engineers (COE) Thailand.",
  },
};

export function getConstructionTypology(
  marketCode: string,
): ConstructionTypology {
  const upper = marketCode.toUpperCase();
  if (CONSTRUCTION_TYPOLOGIES[upper]) {
    return CONSTRUCTION_TYPOLOGIES[upper];
  }
  for (const typology of Object.values(CONSTRUCTION_TYPOLOGIES)) {
    if (typology.marketCodes.includes(upper)) {
      return typology;
    }
  }
  // Default localized typology for remaining markets
  return {
    id: `${upper.toLowerCase()}_regional_typology`,
    marketCodes: [upper],
    name: `${upper} Local Construction Practice`,
    regionalCategory: "general_rcc",
    primaryStructuralSystem:
      "Reinforced concrete frame / load-bearing masonry according to local construction methods",
    wallTypology:
      "Standard localized masonry or modular wall system with rendered or drylined finish",
    foundationTypology:
      "Reinforced strip footings or pad footings designed for local ground conditions and frost line",
    roofTypology:
      "Pitched or flat roof system suited to local climatic rainfall and thermal loading",
    applicableStandards:
      "National Building Code & Applicable Structural Standards",
    typicalFramingOrUnitSize:
      "Standard local modular masonry units or framing members",
    disclaimer:
      "Preliminary material takeoff only. Geotechnical soil testing and structural design calculations are mandatory prior to construction.",
  };
}

export {
  calculateTypologyAssembly,
  resolveDefaultTypology,
  type StructuralTypologyType,
  type TypologyAssemblyInput,
  type TypologyAssemblyMaterialItem,
  type TypologyAssemblyResult,
} from "./typology-assemblies";
