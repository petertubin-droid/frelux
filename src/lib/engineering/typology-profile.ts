/**
 * Market-scoped residential building typologies for the timeline estimator
 * and estimator pages. The NG option list is preserved exactly (baseline).
 * Every other market gets the typologies that actually dominate its housing
 * stock, with the source that verifies it. Labels are the market's local
 * terminology (e.g. DE Einfamilienhaus, ID Rumah, BR Sobrado).
 */

export interface TypologyOption {
  typeCode: string;
  label: string;
}

export interface TypologyProfile {
  marketCode: string;
  typologies: TypologyOption[];
  defaultType: string;
  note: string;
  source: string;
  confidence: "verified" | "industry_standard" | "pending_verification";
}

const P = (
  marketCode: string,
  typologies: TypologyOption[],
  defaultType: string,
  note: string,
  source: string,
  confidence: TypologyProfile["confidence"],
): TypologyProfile => ({
  marketCode,
  typologies,
  defaultType,
  note,
  source,
  confidence,
});

const PROFILES: Record<string, TypologyProfile> = {
  NG: P(
    "NG",
    [
      { typeCode: "bungalow", label: "Bungalow" },
      { typeCode: "duplex", label: "Duplex" },
      { typeCode: "two_storey", label: "Two Storey" },
      { typeCode: "apartment", label: "Apartment" },
      { typeCode: "office", label: "Office" },
      { typeCode: "shop", label: "Shop" },
    ],
    "bungalow",
    "Standard Nigerian residential typologies (baseline, unchanged)",
    "Established Frelux NG methodology baseline",
    "verified",
  ),
  US: P(
    "US",
    [
      { typeCode: "single_family", label: "Single-family home" },
      { typeCode: "ranch", label: "Ranch (single storey)" },
      { typeCode: "two_storey", label: "Two-story home" },
      { typeCode: "townhouse", label: "Townhouse" },
      { typeCode: "condo", label: "Condominium / apartment" },
    ],
    "single_family",
    "Single-family detached homes dominate the US housing stock; ranch is the most-searched style",
    "US housing market references (ranch most requested style 2024; single-family detached dominant)",
    "verified",
  ),
  GB: P(
    "GB",
    [
      { typeCode: "semi_detached", label: "Semi-detached house" },
      { typeCode: "terraced", label: "Terraced house" },
      { typeCode: "detached", label: "Detached house" },
      { typeCode: "bungalow", label: "Bungalow" },
      { typeCode: "flat", label: "Flat / apartment" },
    ],
    "semi_detached",
    "Semi-detached and terraced houses dominate the UK housing stock",
    "UK housing stock structure (semi-detached 24.6%+ terraces; detached 17.9%; flats 22%; bungalows 7.7%)",
    "verified",
  ),
  DE: P(
    "DE",
    [
      {
        typeCode: "einfamilienhaus",
        label: "Einfamilienhaus (single-family house)",
      },
      { typeCode: "reihenhaus", label: "Reihenhaus (row house)" },
      {
        typeCode: "zweifamilienhaus",
        label: "Zweifamilienhaus (two-family house)",
      },
      {
        typeCode: "mehrfamilienhaus",
        label: "Mehrfamilienhaus (multi-family)",
      },
    ],
    "einfamilienhaus",
    "Single-family houses dominate the existing stock; multi-family is the majority of new builds (58%)",
    "German housing stock research (multi-family share of new builds rose to 58%); German housing vocabulary references",
    "verified",
  ),
  FR: P(
    "FR",
    [
      {
        typeCode: "maison_individuelle",
        label: "Maison individuelle / pavillon",
      },
      {
        typeCode: "maison_mitoyenne",
        label: "Maison mitoyenne (semi-detached)",
      },
      { typeCode: "appartement", label: "Appartement" },
    ],
    "maison_individuelle",
    "Individual ownership of detached pavillons accounts for the majority of French residential value",
    "French housing vocabulary and stock references (maison individuelle, pavillon; INSEE 38.4M units 2025)",
    "verified",
  ),
  IT: P(
    "IT",
    [
      { typeCode: "casa_indipendente", label: "Casa indipendente / villetta" },
      { typeCode: "casa_schiera", label: "Casa a schiera (row house)" },
      { typeCode: "appartamento", label: "Appartamento" },
    ],
    "casa_indipendente",
    "Villette and independent houses are the standard Italian residential build; apartments dominate city centres",
    "Italian residential practice (villetta/casa a schiera terminology; urban apartment stock)",
    "industry_standard",
  ),
  JP: P(
    "JP",
    [
      {
        typeCode: "detached_house",
        label: "Detached two-storey house (wooden)",
      },
      { typeCode: "mansion", label: "Mansion (condominium)" },
    ],
    "detached_house",
    "62.3% of Japanese own a detached two-storey house; ~61% of new homes are wooden",
    "Housing in Japan (62.3% detached two-storey); Brookings Japan rental housing (78% of new ownership units detached); Wood Central Japan housing starts (61% wood)",
    "verified",
  ),
  KR: P(
    "KR",
    [
      { typeCode: "apartment", label: "Apartment (RC wall-panel tower)" },
      { typeCode: "villa", label: "Villa (low-rise multi-family)" },
      { typeCode: "detached_house", label: "Detached house" },
    ],
    "apartment",
    "Apartments are the dominant Korean residential typology (RC wall-panel construction)",
    "Korean apartment typology analyses (MDPI; Hyundai apartment heritage; PC modular news)",
    "verified",
  ),
  CA: P(
    "CA",
    [
      { typeCode: "single_detached", label: "Single detached house" },
      { typeCode: "semi_detached", label: "Semi-detached house" },
      { typeCode: "row_house", label: "Row house" },
      { typeCode: "condo", label: "Condominium / apartment" },
    ],
    "single_detached",
    "Single detached houses dominate the Canadian housing stock",
    "NRCan residential housing stock by building type (single detached 8.4M of 15.6M dwellings)",
    "verified",
  ),
  AU: P(
    "AU",
    [
      { typeCode: "separate_house", label: "Separate house" },
      { typeCode: "townhouse", label: "Townhouse" },
      { typeCode: "apartment", label: "Apartment / unit" },
    ],
    "separate_house",
    "70% of Australian dwellings are separate houses; 13% townhouses, 17% apartments",
    "ABS Census 2021 dwelling structure (70% separate houses, 13% townhouses, 17% apartments)",
    "verified",
  ),
  IN: P(
    "IN",
    [
      { typeCode: "independent_house", label: "Independent house" },
      { typeCode: "bungalow", label: "Bungalow" },
      { typeCode: "duplex", label: "Duplex" },
      { typeCode: "row_house", label: "Row house" },
      { typeCode: "flat", label: "Flat / builder floor" },
    ],
    "independent_house",
    "Flats and independent houses dominate Indian urban housing; burnt brick the leading wall material (~45%)",
    "India housing type guides (flats, duplex, bungalow, row house); Census 2001 wall material distribution (45% burnt brick)",
    "industry_standard",
  ),
  BR: P(
    "BR",
    [
      { typeCode: "casa", label: "Casa (single-storey house)" },
      { typeCode: "sobrado", label: "Sobrado (two-storey house)" },
      { typeCode: "apartamento", label: "Apartamento" },
    ],
    "casa",
    "84.8% of Brazilians live in casas; 12.5% in apartments (Censo 2022)",
    "IBGE Censo 2022 dwelling types (59.6M casas, 84.8% of population in casas)",
    "verified",
  ),
  MX: P(
    "MX",
    [
      { typeCode: "casa", label: "Casa independiente" },
      { typeCode: "departamento", label: "Departamento" },
      { typeCode: "oficina", label: "Oficina / local" },
    ],
    "casa",
    "Independent houses are the dominant Mexican dwelling type; 59.4% of households own their home",
    "INEGI ENIGH 2024 (59.4% home ownership; dwelling stock references)",
    "industry_standard",
  ),
  ZA: P(
    "ZA",
    [
      { typeCode: "house", label: "House (separate stand)" },
      { typeCode: "townhouse", label: "Townhouse" },
      { typeCode: "duplex", label: "Duplex" },
      { typeCode: "flat", label: "Flat / apartment" },
    ],
    "house",
    "88.5% of households live in formal dwellings (2022); houses on separate stands dominate",
    "Stats SA (formal dwellings 88.5% in 2022); dwelling type distributions (Statista 2022)",
    "verified",
  ),
  ID: P(
    "ID",
    [
      { typeCode: "rumah_1", label: "Rumah 1 lantai (single-storey house)" },
      { typeCode: "rumah_2", label: "Rumah 2 lantai (two-storey house)" },
      { typeCode: "rumah_susun", label: "Rumah susun (apartment)" },
    ],
    "rumah_1",
    "Single-storey rumah dominates Indonesian residential construction; rumah susun is the urban multi-storey form",
    "Indonesian housing law UU 20/2011 (rumah susun); Indonesian residential practice (rumah 1-2 lantai)",
    "industry_standard",
  ),
  SA: P(
    "SA",
    [
      { typeCode: "villa", label: "Villa (detached house)" },
      { typeCode: "townhouse", label: "Townhouse" },
      { typeCode: "apartment", label: "Apartment" },
    ],
    "villa",
    "Villas are the standard Saudi residential build; apartments serve the urban multi-storey market",
    "Saudi housing market practice (villa-dominant residential construction; concrete block/AAC wall profiles)",
    "industry_standard",
  ),
  AE: P(
    "AE",
    [
      { typeCode: "villa", label: "Villa (detached house)" },
      { typeCode: "townhouse", label: "Townhouse" },
      { typeCode: "apartment", label: "Apartment" },
    ],
    "villa",
    "Villas are the standard UAE residential build (RC frame + block work)",
    "UAE residential construction practice (villa block work; Abu Dhabi block works listings)",
    "industry_standard",
  ),
  CN: P(
    "CN",
    [
      { typeCode: "apartment", label: "Apartment (commercial housing)" },
      {
        typeCode: "self_built_house",
        label: "Self-built house (砖混 masonry)",
      },
    ],
    "apartment",
    "Commercial apartments dominate urban China; self-built 砖混 masonry houses are the rural standard",
    "China housing practice (商品房 apartment stock; 砖混 brick-concrete self-built housing)",
    "industry_standard",
  ),
  GH: P(
    "GH",
    [
      { typeCode: "bungalow", label: "Bungalow" },
      { typeCode: "storey_building", label: "Storey building (multi-storey)" },
      { typeCode: "compound_house", label: "Compound house" },
      { typeCode: "apartment", label: "Apartment" },
    ],
    "bungalow",
    "Bungalows, storey buildings and compound houses are the standard Ghanaian residential forms",
    "Ghana housing style references (compound houses, bungalows, storey buildings; sandcrete block studies)",
    "industry_standard",
  ),
  KE: P(
    "KE",
    [
      { typeCode: "bungalow", label: "Bungalow" },
      { typeCode: "maisonette", label: "Maisonette" },
      { typeCode: "apartment", label: "Apartment" },
      { typeCode: "bedsitter_block", label: "Bedsitter block" },
    ],
    "bungalow",
    "Bungalows and maisonettes are the standard Kenyan build; apartments and bedsitter blocks serve urban rental",
    "Kenya real estate market references (maisonette/bungalow plans, apartments, bedsitters; machine-cut stone walling)",
    "industry_standard",
  ),
  ET: P(
    "ET",
    [
      { typeCode: "g_plus_one", label: "G+1 Residential house" },
      { typeCode: "villa", label: "Villa (single-family detached)" },
      { typeCode: "condo", label: "Condominium apartment (40/60 or 20/80)" },
      { typeCode: "service_quarter", label: "Service quarter / Annex" },
    ],
    "g_plus_one",
    "G+1 residential houses and villas dominate private residential construction; condominium apartments dominate urban housing in Addis Ababa",
    "Addis Ababa Master Plan and Ethiopian Housing Development Agency residential classifications",
    "industry_standard",
  ),
  EG: P(
    "EG",
    [
      {
        typeCode: "apartment",
        label: "Apartment in residential block (Omara)",
      },
      { typeCode: "villa", label: "Standalone villa" },
      { typeCode: "twin_house", label: "Twin house (semi-detached)" },
      { typeCode: "townhouse", label: "Townhouse / Row villa" },
    ],
    "apartment",
    "Multi-storey residential blocks (Omara) dominate Egyptian urban centres; compound villas and townhouses dominate new suburban developments",
    "CAPMAS Egyptian census housing stock data; New Urban Communities Authority (NUCA) residential typologies",
    "industry_standard",
  ),
  TZ: P(
    "TZ",
    [
      { typeCode: "bungalow", label: "Bungalow (detached single storey)" },
      { typeCode: "swahili_house", label: "Swahili house (courtyard rental)" },
      { typeCode: "two_storey", label: "Two-storey residential house" },
      { typeCode: "apartment", label: "Apartment unit" },
    ],
    "bungalow",
    "Detached bungalows dominate self-builds; Swahili corridor/courtyard houses are common urban high-density rental units",
    "Tanzania National Housing Corporation (NHC) housing profiles; Ardhi University housing studies",
    "industry_standard",
  ),
  CI: P(
    "CI",
    [
      { typeCode: "villa_basse", label: "Villa basse (bungalow)" },
      { typeCode: "villa_duplex", label: "Villa duplex (two-storey house)" },
      {
        typeCode: "immeuble_rapport",
        label: "Immeuble de rapport (apartment block)",
      },
      {
        typeCode: "cour_commune",
        label: "Cour commune (traditional compound)",
      },
    ],
    "villa_basse",
    "Villas basses and duplexes represent the majority of suburban residential construction in Abidjan (Cocody, Bingerville, Songon)",
    "Direction Générale de l'Habitat de Côte d'Ivoire; Chambre des Métiers du Bâtiment",
    "industry_standard",
  ),
  ES: P(
    "ES",
    [
      { typeCode: "piso", label: "Piso en bloque plurifamiliar (apartment)" },
      {
        typeCode: "chalet_unifamiliar",
        label: "Chalet unifamiliar aislado (detached villa)",
      },
      {
        typeCode: "chalet_adosado",
        label: "Chalet adosado / pareado (townhouse)",
      },
      { typeCode: "atico", label: "Ático con terraza (penthouse)" },
    ],
    "piso",
    "Urban multi-family apartment blocks (pisos) house ~65% of the Spanish population; chalets unifamiliares and adosados dominate coastal and suburban developments",
    "Instituto Nacional de Estadística (INE) Censo de Viviendas; Ministerio de Transportes, Movilidad y Agenda Urbana",
    "verified",
  ),
  NL: P(
    "NL",
    [
      {
        typeCode: "rijtjeshuis",
        label: "Rijtjeshuis / Tussenwoning (terraced home)",
      },
      {
        typeCode: "twee_onder_een_kap",
        label: "Twee-onder-een-kap (semi-detached)",
      },
      { typeCode: "vrijstaand", label: "Vrijstaande woning (detached house)" },
      { typeCode: "appartement", label: "Appartement / Galerijwoning" },
    ],
    "rijtjeshuis",
    "Rijtjeshuizen (terraced houses) represent over 40% of the entire Dutch housing stock; twee-onder-een-kap and apartments make up the remainder",
    "Centraal Bureau voor de Statistiek (CBS) Woningvoorraad statistieken; BBL woningclassificaties",
    "verified",
  ),
  PL: P(
    "PL",
    [
      {
        typeCode: "dom_jednorodzinny",
        label: "Dom jednorodzinny wolnostojący (detached home)",
      },
      { typeCode: "blizniak", label: "Bliźniak (semi-detached house)" },
      {
        typeCode: "szeregowiec",
        label: "Dom w zabudowie szeregowej (terraced house)",
      },
      { typeCode: "mieszkanie", label: "Mieszkanie w bloku / apartament" },
    ],
    "dom_jednorodzinny",
    "Dom jednorodzinny wolnostojący (single-family detached) is the predominant private building type in suburban/rural Poland; apartments dominate city centres",
    "Główny Urząd Statystyczny (GUS) Budownictwo mieszkaniowe w Polsce; Instytut Techniki Budowlanej (ITB)",
    "verified",
  ),
  SE: P(
    "SE",
    [
      {
        typeCode: "villa_småhus",
        label: "Villa / Friliggande småhus (detached house)",
      },
      { typeCode: "radhus", label: "Radhus (terraced house)" },
      {
        typeCode: "kedjehus",
        label: "Kedjehus / Parhus (semi-detached / linked)",
      },
      {
        typeCode: "bostadsrätt",
        label: "Lägenhet / Flerbostadshus (apartment)",
      },
    ],
    "villa_småhus",
    "Villas / friliggande småhus dominate Swedish suburban and rural housing stock; over 80% are manufactured or built from timber framing",
    "Statistiska centralbyrån (SCB) Bostadsbeståndet i Sverige; Boverket housing indicators",
    "verified",
  ),
  CH: P(
    "CH",
    [
      {
        typeCode: "mehrfamilienhaus",
        label: "Wohnung im Mehrfamilienhaus (apartment)",
      },
      {
        typeCode: "einfamilienhaus",
        label: "Einfamilienhaus (detached single-family home)",
      },
      {
        typeCode: "reihenhaus",
        label: "Reihenhaus / Doppelhaushälfte (terraced / semi-detached)",
      },
      {
        typeCode: "terrassenhaus",
        label: "Terrassenhaus (steep-slope terrace home)",
      },
    ],
    "mehrfamilienhaus",
    "Multi-family buildings (Mehrfamilienhäuser) account for ~60% of Swiss dwellings; detached homes represent high-capital private suburban investment",
    "Bundesamt für Statistik (BFS) Gebäude- und Wohnungsstatistik Schweiz; SIA Merkblätter",
    "verified",
  ),
  SG: P(
    "SG",
    [
      { typeCode: "hdb_flat", label: "HDB Flat (public housing: 3/4/5-room)" },
      {
        typeCode: "executive_condo",
        label: "Executive Condominium (EC / Private condo)",
      },
      { typeCode: "landed_terrace", label: "Landed terrace house" },
      {
        typeCode: "landed_detached",
        label: "Landed semi-detached / Good Class Bungalow (GCB)",
      },
    ],
    "hdb_flat",
    "Housing & Development Board (HDB) flats house ~80% of Singapore resident population; private condominiums and landed houses make up the remainder",
    "Singapore Housing & Development Board (HDB) Annual Report; BCA market classifications",
    "verified",
  ),
  TR: P(
    "TR",
    [
      {
        typeCode: "apartman_dairesi",
        label: "Apartman dairesi (apartment in multi-storey block)",
      },
      {
        typeCode: "mustakil_ev",
        label: "Müstakil ev / villa (detached single-family house)",
      },
      {
        typeCode: "site_ici_villa",
        label: "Site içi villa / ikiz villa (gated community villa)",
      },
      {
        typeCode: "koy_evi",
        label: "Köy / bağ evi (traditional rural masonry house)",
      },
    ],
    "apartman_dairesi",
    "Multi-storey reinforced concrete apartment buildings (apartmanlar) house the vast majority of urban Turkish residents; villas and single-family houses are suburban/coastal",
    "Türkiye İstatistik Kurumu (TÜİK) Yapı İzin İstatistikleri; TBDY bina envanter raporları",
    "verified",
  ),
  NZ: P(
    "NZ",
    [
      {
        typeCode: "standalone_house",
        label: "Standalone house (single or two-storey)",
      },
      { typeCode: "townhouse", label: "Townhouse / Terraced unit" },
      { typeCode: "lifestyle_block", label: "Lifestyle block dwelling" },
      { typeCode: "apartment", label: "Apartment unit" },
    ],
    "standalone_house",
    "Standalone single-storey and two-storey timber-framed homes dominate New Zealand residential stock; townhouses are expanding in Auckland and Christchurch",
    "Stats NZ Building Consents; BRANZ House Condition Survey",
    "verified",
  ),
  AT: P(
    "AT",
    [
      {
        typeCode: "einfamilienhaus",
        label: "Einfamilienhaus (detached family home)",
      },
      {
        typeCode: "doppelhaushälfte",
        label: "Doppelhaushälfte (semi-detached house)",
      },
      { typeCode: "reihenhaus", label: "Reihenhaus (terraced house)" },
      { typeCode: "wohnung", label: "Wohnung im Mehrparteienhaus (apartment)" },
    ],
    "einfamilienhaus",
    "Einfamilienhäuser built in solid brick masonry (Ziegel massiv) are the cultural standard for Austrian private homeowners; apartments dominate Vienna and Linz",
    "Statistik Austria Gebäude- und Wohnungsregister; OIB Bauwerkskategorien",
    "verified",
  ),
  BE: P(
    "BE",
    [
      {
        typeCode: "open_bebouwing",
        label: "Vrijstaande woning / Maison 4 façades (open bebouwing)",
      },
      {
        typeCode: "halfopen_bebouwing",
        label: "Halfopen bebouwing / Maison 3 façades (semi-detached)",
      },
      {
        typeCode: "gesloten_bebouwing",
        label: "Rijwoning / Maison mitoyenne / 2 façades (terraced)",
      },
      {
        typeCode: "appartement",
        label: "Appartement / Immeuble à appartements",
      },
    ],
    "open_bebouwing",
    "Open and half-open bebouwing dominate suburban Flanders and Wallonia; terraced row homes dominate historic urban centres",
    "Statbel (Algemene Directie Statistiek België) Woningstatistieken; Buildwise typologie-overzicht",
    "verified",
  ),
  DK: P(
    "DK",
    [
      {
        typeCode: "parcelhus",
        label: "Parcelhus (detached single-family house)",
      },
      {
        typeCode: "raekkehus",
        label: "Rækkehus / Kædehus (terraced / linked house)",
      },
      {
        typeCode: "ejerlejlighed",
        label: "Ejerlejlighed / Etagebolig (apartment)",
      },
      {
        typeCode: "sommerhus",
        label: "Sommerhus (timber recreational cottage)",
      },
    ],
    "parcelhus",
    "The yellow/red brick parcelhus is the archetypal Danish home, representing over 50% of dwellings; rækkehuse represent urban family homes",
    "Danmarks Statistik Boligopgørelsen; Bolius boligviden undersøgelser",
    "verified",
  ),
  FI: P(
    "FI",
    [
      {
        typeCode: "omakotitalo",
        label: "Omakotitalo (detached single-family house)",
      },
      { typeCode: "paritalo", label: "Paritalo (semi-detached home)" },
      { typeCode: "rivitalo", label: "Rivitalo (terraced row house)" },
      {
        typeCode: "kerrostalo",
        label: "Kerrostaloasunto (apartment in multi-storey block)",
      },
    ],
    "omakotitalo",
    "Omakotitalot (detached timber-built homes) are the dominant preference in private construction; rivitalot and kerrostalot dominate urban rentals and condominiums",
    "Tilastokeskus Rakennukset ja asunnot; Puuinfo rakennuskannan kartoitukset",
    "verified",
  ),
  IE: P(
    "IE",
    [
      {
        typeCode: "semi_detached",
        label: "Semi-detached house (standard suburban home)",
      },
      {
        typeCode: "detached_house",
        label: "Detached house (bungalow or two-storey)",
      },
      { typeCode: "terraced_house", label: "Terraced house / Townhouse" },
      { typeCode: "apartment", label: "Apartment unit" },
    ],
    "semi_detached",
    "Semi-detached houses represent the dominant suburban typology across Dublin, Cork and Galway; detached bungalows dominate rural one-off housing",
    "Central Statistics Office (CSO) Census of Housing; Irish Building Control Authorities",
    "verified",
  ),
  MY: P(
    "MY",
    [
      {
        typeCode: "rumah_teres",
        label: "Terraced house (Rumah Teres: 1 or 2-storey)",
      },
      { typeCode: "rumah_semi_d", label: "Semi-detached house (Rumah Semi-D)" },
      { typeCode: "bungalow", label: "Bungalow / Detached house" },
      { typeCode: "kondominium", label: "Condominium / Serviced apartment" },
    ],
    "rumah_teres",
    "Terraced houses (Rumah Teres 22x75 ft or 20x70 ft) are the single most prolific housing form in Malaysian townships; high-rise condominiums dominate the Klang Valley",
    "National Property Information Centre (NAPIC) Property Market Report; CIDB Malaysia",
    "verified",
  ),
  NO: P(
    "NO",
    [
      { typeCode: "enebolig", label: "Enebolig (detached single-family home)" },
      {
        typeCode: "tomannsbolig",
        label: "Tomannsbolig (semi-detached / duplex home)",
      },
      { typeCode: "rekkehus", label: "Rekkehus (terraced row house)" },
      { typeCode: "leilighet", label: "Leilighet i blokk (apartment)" },
    ],
    "enebolig",
    "Eneboliger (timber-built detached homes) represent the cornerstone of Norwegian family living; rekkehus and leiligheter dominate urban growth in Oslo and Bergen",
    "Statistisk sentralbyrå (SSB) Boligstatistikk; Byggforsk housing studies",
    "verified",
  ),
  PH: P(
    "PH",
    [
      {
        typeCode: "single_detached",
        label: "Single detached house (bungalow or 2-storey)",
      },
      { typeCode: "townhouse", label: "Townhouse / Row house" },
      { typeCode: "duplex", label: "Two-storey duplex" },
      { typeCode: "condo", label: "Condominium unit in mid/high-rise tower" },
    ],
    "single_detached",
    "Single-detached two-storey concrete homes dominate suburban subdivisions (Cavite, Laguna, Bulacan); townhouses are ubiquitous in Metro Manila",
    "Philippine Statistics Authority (PSA) Construction Statistics; Housing and Land Use Regulatory Board (DHSUD)",
    "verified",
  ),
  PK: P(
    "PK",
    [
      {
        typeCode: "kothi_double_storey",
        label: "Double-storey house (Kothi: 5-marla / 10-marla / 1-kanal)",
      },
      { typeCode: "single_storey", label: "Single-storey detached house" },
      {
        typeCode: "portion",
        label: "Upper or lower residential portion (family division)",
      },
      {
        typeCode: "apartment",
        label: "Apartment unit in multi-storey complex",
      },
    ],
    "kothi_double_storey",
    "5-marla (125 sq yd), 10-marla (250 sq yd), and 1-kanal (500 sq yd) double-storey kothis dominate planned housing societies (DHA, Bahria, LDA)",
    "Pakistan Bureau of Statistics Housing Census; Pakistan Engineering Council guidelines",
    "verified",
  ),
  PT: P(
    "PT",
    [
      {
        typeCode: "moradia_isolada",
        label: "Moradia isolada (detached villa)",
      },
      {
        typeCode: "moradia_geminada",
        label: "Moradia geminada / em banda (semi-detached / townhouse)",
      },
      {
        typeCode: "apartamento",
        label: "Apartamento em prédio de habitação (apartment)",
      },
      { typeCode: "quinta", label: "Quinta / Casa rústica tradicional" },
    ],
    "moradia_isolada",
    "Moradias isoladas and geminadas dominate suburban and peri-urban construction; apartamentos represent the majority in Lisbon, Porto and the Algarve",
    "Instituto Nacional de Estatística (INE) Censos da Habitação; LNEC building surveys",
    "verified",
  ),
  TH: P(
    "TH",
    [
      {
        typeCode: "baan_diao",
        label: "Baan Diao (single detached house: 2-storey)",
      },
      { typeCode: "townhome", label: "Townhome / Townhouse (2 or 3-storey)" },
      {
        typeCode: "baan_faed",
        label: "Baan Faed (twin / semi-detached house)",
      },
      { typeCode: "condo", label: "Condominium unit" },
    ],
    "baan_diao",
    "Two-storey single detached houses (Baan Diao) on minimum 50 sq wah plots are the prime suburban aspiration in Bangkok and provincial centres; townhomes provide affordable urban living",
    "Real Estate Information Center (REIC) Thailand Housing Market Report; Department of Lands",
    "verified",
  ),
};

/** Generic fallback for markets not yet profiled — explicitly UNVERIFIED. */
export function resolveTypologyProfile(marketCode: string): TypologyProfile {
  return (
    PROFILES[marketCode] ?? {
      marketCode,
      typologies: [
        { typeCode: "bungalow", label: "Bungalow" },
        { typeCode: "two_storey", label: "Two Storey" },
        { typeCode: "apartment", label: "Apartment" },
        { typeCode: "office", label: "Office" },
      ],
      defaultType: "bungalow",
      note: "Market typologies not yet profiled — generic options (unverified for this market)",
      source: "No market-specific typology verified yet",
      confidence: "pending_verification",
    }
  );
}

export function listTypologyMarkets(): { code: string; profiled: boolean }[] {
  return Object.keys(PROFILES).map((code) => ({ code, profiled: true }));
}
