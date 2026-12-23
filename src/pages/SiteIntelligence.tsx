/**
 * Site & Soil Intelligence.
 *
 * A site brings together what can be screened about a location, what a person
 * states about the ground, and what an uploaded investigation actually says.
 * The page keeps those three apart on screen, because conflating them is how a
 * map pin ends up being treated as a soil report.
 *
 * Nothing here sizes a foundation from a city, a coordinate or a soil name: a
 * scenario runs only on a bearing capacity the user types or a reviewer verified.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  FileCheck2,
  FileUp,
  Info,
  Loader2,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import { GlobeMap } from "@/components/map/GlobeMap";
import { Button } from "@/components/ui/shadcn/button";
import { useSeo } from "@/lib/seo";
import { useMarket } from "@/lib/international/market-context";
import { useProjectCity } from "@/lib/price-index/use-project-city";
import { searchPlaces, type PlaceResult } from "@/lib/map/geocode";
import { supabase } from "@/lib/supabase";
import { buildScreening, slopeBand } from "@/lib/site-intelligence/screening";
import { SoilTestClassifier } from "@/components/site-intelligence/SoilTestClassifier";
import {
  COST_MATERIALS_MARKET,
  runScenario,
  ScenarioInputError,
} from "@/lib/site-intelligence/foundation";
import {
  fetchMyProjects,
  fetchReports,
  fetchSites,
  fetchSoilClassifications,
  saveSite,
  signedReportUrl,
  uploadReport,
} from "@/lib/site-intelligence/queries";
import type {
  BearingSource,
  FoundationScenarioResult,
  FoundationType,
  GeotechReport,
  ProjectSite,
  SiteScreening,
  SoilClassification,
} from "@/lib/site-intelligence/types";
import {
  useAreaUnit,
  useLengthUnit,
  useMarketAreaUnit,
} from "@/lib/use-length-unit";
import { formatByCode } from "@/lib/international/currency-format";
import { tx, useLanguage } from "@/lib/i18n";
import { mapViewForMarket } from "@/lib/site-intelligence/market-map-view";

const FOUNDATION_TYPES: { key: FoundationType; label: string }[] = [
  { key: "strip", label: "Strip foundation" },
  { key: "pad", label: "Pad foundation" },
  { key: "raft", label: "Raft foundation" },
  { key: "pile", label: "Pile foundation" },
  { key: "ground_improvement", label: "Ground improvement" },
];

// Amounts keep their minor units and the site's display locale, in the
// currency the scenario was priced in (naira for the index market, the
// visitor's own currency for rates they typed elsewhere).
const moneyAmount = (amount: number, currency: string) =>
  currency
    ? formatByCode(amount, currency, { decimals: "native" })
    : amount.toLocaleString(undefined, { maximumFractionDigits: 2 });

/**
 * Read a typed number. Blank gives null, anything that is not a number gives
 * NaN; thousands separators ("1,500") are accepted.
 */
/** Which step a page message belongs to. */
type NoticeArea = "location" | "compare" | "reports";

/** Fills {name} slots in a translated template. */
function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

function readNumber(raw: string): number | null {
  const text = raw.replace(/[,\s]/g, "");
  if (!text) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : Number.NaN;
}

type ScenarioRow = {
  type: FoundationType;
  result: FoundationScenarioResult | null;
  /** Why this option was not compared (missing inputs for it). */
  skipped: string | null;
};

function ConfidenceChip({ level }: { level: string }) {
  const styles: Record<string, string> = {
    screening:
      "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    sourced: "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300",
    unknown: "border-border bg-muted text-muted-foreground",
  };
  const labels: Record<string, string> = {
    screening: "Screening",
    sourced: "Published source",
    unknown: "Not available",
  };
  return (
    <span
      className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${styles[level] ?? styles.unknown}`}
    >
      {labels[level] ? tx(labels[level]) : level}
    </span>
  );
}

const REPORT_TYPE_LABELS: Record<string, string> = {
  soil_investigation: "Soil investigation report",
  borehole_log: "Borehole log",
  laboratory: "Laboratory results",
  bearing_capacity: "Bearing capacity report",
  groundwater: "Groundwater report",
};

const STATUS_LABELS: Record<string, string> = {
  verified: "Verified",
  rejected: "Rejected",
  unverified: "Unverified",
};

/** Places most enquiries start from, so the first step is a tap not a guess. */
const PLACE_SHORTCUTS = [
  "Ikeja, Lagos",
  "Lekki, Lagos",
  "Abuja",
  "Port Harcourt",
];

/**
 * Turn the screening record into the sentence an owner would say out loud,
 * before the row-by-row detail with its confidence and source columns.
 */
export function describeScreening(screening: SiteScreening): string {
  const parts: string[] = [];
  const elevation = screening.elevation_m.value;
  const slope = screening.slope_degrees.value;
  const flood = screening.flood_exposure.value;
  const coast = screening.coastal_distance_km.value;

  if (elevation != null) {
    parts.push(
      elevation < 5
        ? fill(
            tx(
              "The ground sits low, about {elevation} m above sea level, which is where drainage needs watching",
            ),
            { elevation },
          )
        : fill(tx("The ground sits about {elevation} m above sea level"), {
            elevation,
          }),
    );
  } else {
    parts.push(tx("The terrain model has no elevation for this exact point"));
  }

  if (slope != null) {
    parts.push(
      slope < 2
        ? tx("it is close to flat, so cut and fill should be small")
        : slope < 8
          ? fill(tx("it falls at roughly {slope}°, so expect some levelling"), {
              slope,
            })
          : fill(
              tx(
                "it falls steeply at roughly {slope}°, so retaining and terracing will drive cost",
              ),
              { slope },
            ),
    );
  }

  if (flood && flood !== "unknown") {
    parts.push(
      flood === "high"
        ? tx(
            "regional mapping puts flood exposure high here, so check the drainage path before siting the slab",
          )
        : flood === "moderate"
          ? tx("regional mapping shows moderate flood exposure")
          : tx("regional mapping shows low flood exposure"),
    );
  }

  if (coast != null && coast < 15) {
    parts.push(
      fill(
        tx(
          "the coast is about {coast} km away, so salt and groundwater depth are worth asking about",
        ),
        { coast },
      ),
    );
  }

  return `${parts.join("; ")}. ${tx("None of this replaces a test pit on the plot.")}`;
}

function ScreeningRow({
  label,
  value,
  confidence,
  source,
  limitation,
}: {
  label: string;
  value: string | null;
  confidence: string;
  source: string | null;
  limitation: string | null;
}) {
  return (
    <div className="rounded-lg border border-border/70 bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{tx(label)}</p>
        <ConfidenceChip level={confidence} />
      </div>
      <p className="mt-1 text-sm font-medium">
        {value ?? tx("No data for this location")}
      </p>
      {source && (
        <p className="mt-0.5 text-xs text-muted-foreground">{source}</p>
      )}
      {limitation && (
        <p className="mt-1 text-xs text-muted-foreground">{limitation}</p>
      )}
    </div>
  );
}

export default function SiteIntelligence() {
  const { t: tr } = useLanguage();
  const { marketCode, market } = useMarket();
  const currencyCode = market?.currencyCode ?? "";
  // The material lines are costed from the Nigerian price index; elsewhere
  // they are stated as unpriced rather than quoted in another country's money.
  const indexPriced = marketCode === COST_MATERIALS_MARKET;
  const { citySlug } = useProjectCity();

  useSeo({
    title: "Site & Soil Intelligence | FRELUXTOOLS",
    description:
      "Screen a project location for soil classification, groundwater, flood and terrain signals, compare preliminary foundation scenarios, and attach geotechnical reports. Screening information only, never a design.",
    canonicalPath: "/site-intelligence",
  });

  const [classes, setClasses] = useState<SoilClassification[]>([]);
  const [point, setPoint] = useState<{ lat: number; lon: number } | null>(null);
  const [address, setAddress] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [screening, setScreening] = useState<SiteScreening | null>(null);
  const [screeningBusy, setScreeningBusy] = useState(false);
  const [screeningFailed, setScreeningFailed] = useState(false);
  const [screeningAttempt, setScreeningAttempt] = useState(0);
  const searchSeq = useRef(0);
  /** The saved site on screen; reports attach to it and only its reports show. */
  const [siteId, setSiteId] = useState<string | null>(null);
  const [soilSlug, setSoilSlug] = useState("");
  const [sites, setSites] = useState<ProjectSite[]>([]);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [projectId, setProjectId] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /**
   * Which step a message belongs to. Messages used to collect at the very
   * bottom of the page, far below the button that caused them; they now
   * appear inside the step the visitor is working in.
   */
  const [noticeArea, setNoticeArea] = useState<NoticeArea>("location");

  // Scenario assumptions, all user supplied. The starting figures describe the
  // same small building in either unit: they used to be metric numbers shown
  // under feet labels, so a US visitor began with a 1 ft founding depth and a
  // 20 × 12 ft building.
  const imperial = useMarketAreaUnit() === "sqft";
  const [bearing, setBearing] = useState("");
  const [bearingSource, setBearingSource] =
    useState<BearingSource>("user_assumption");
  const [depth, setDepth] = useState(imperial ? "3" : "1.0");
  const [wallLoad, setWallLoad] = useState("40");
  const [columnLoad, setColumnLoad] = useState("600");
  const [length, setLength] = useState(imperial ? "65" : "20");
  const [width, setWidth] = useState(imperial ? "40" : "12");
  const [pileCount, setPileCount] = useState("8");
  const [pileDepth, setPileDepth] = useState(imperial ? "40" : "12");
  const [improveArea, setImproveArea] = useState(imperial ? "1600" : "150");
  const [pileRate, setPileRate] = useState("");
  const [improveRate, setImproveRate] = useState("");
  const [dewatering, setDewatering] = useState("");
  // Dimensions and areas are typed in the market's unit; the engines work in
  // metres and square metres, and rates are converted with them so a per-foot
  // rate cannot be multiplied by a metre depth.
  const areaUnit = useAreaUnit(useMarketAreaUnit());
  const lengthUnit = useLengthUnit(imperial ? "feet" : "meters");
  const perMetre = (value: number | null) =>
    value == null ? null : value / lengthUnit.toMetres(1);
  const perSquareMetre = (value: number | null) =>
    value == null ? null : value / areaUnit.toSqm(1);
  const [scenarios, setScenarios] = useState<ScenarioRow[]>([]);
  const [running, setRunning] = useState(false);

  // Reports
  const [reports, setReports] = useState<GeotechReport[]>([]);
  const [reportType, setReportType] =
    useState<GeotechReport["report_type"]>("soil_investigation");
  const [reportTitle, setReportTitle] = useState("");
  const [reportPreparedBy, setReportPreparedBy] = useState("");
  const [reportBearing, setReportBearing] = useState("");
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [uploading, setUploading] = useState(false);

  const fail = (text: string, area: NoticeArea) => {
    setMessage(null);
    setNoticeArea(area);
    setError(text);
  };
  const succeed = (text: string, area: NoticeArea) => {
    setError(null);
    setNoticeArea(area);
    setMessage(text);
  };

  useEffect(() => {
    fetchSoilClassifications().then(setClasses);
    fetchSites().then(setSites);
    fetchMyProjects().then(setProjects);
    supabase.auth.getUser().then(({ data }) => setSignedIn(Boolean(data.user)));
  }, []);

  // Reports belong to one site. The page used to load every report the
  // account owns, so another plot's verified bearing capacity was offered here.
  useEffect(() => {
    if (!siteId) {
      setReports([]);
      return;
    }
    let cancelled = false;
    fetchReports(siteId).then((rows) => {
      if (!cancelled)
        setReports(rows.filter((r) => r.project_site_id === siteId));
    });
    return () => {
      cancelled = true;
    };
  }, [siteId]);

  useEffect(() => {
    if (!point) return;
    let cancelled = false;
    setScreeningBusy(true);
    setScreeningFailed(false);
    buildScreening({
      lat: point.lat,
      lon: point.lon,
      countryCode: marketCode,
      citySlug,
    })
      .then((result) => {
        if (!cancelled) setScreening(result);
      })
      .catch(() => {
        if (!cancelled) {
          setScreening(null);
          setScreeningFailed(true);
        }
      })
      .finally(() => {
        if (!cancelled) setScreeningBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [point, marketCode, citySlug, screeningAttempt]);

  const selectedClass = useMemo(
    () => classes.find((c) => c.slug === soilSlug) ?? null,
    [classes, soilSlug],
  );

  const verifiedBearing = useMemo(() => {
    const verified = reports.filter(
      (r) => r.verification_status === "verified" && r.bearing_capacity_kpa,
    );
    return verified[0]?.bearing_capacity_kpa ?? null;
  }, [reports]);

  const handleSearch = useCallback(
    async (term?: string) => {
      const text = (term ?? query).trim();
      if (text.length < 3) return;
      // Only the latest search may fill the list: a slow answer for an older
      // term used to replace the results of the newer one.
      const seq = ++searchSeq.current;
      setSearching(true);
      setError(null);
      try {
        const found = await searchPlaces(text);
        if (seq !== searchSeq.current) return;
        setResults(found.slice(0, 6));
        if (!found.length)
          fail(tr("No place matched that search."), "location");
      } catch {
        if (seq !== searchSeq.current) return;
        fail(tr("The place search is unavailable right now."), "location");
      } finally {
        if (seq === searchSeq.current) setSearching(false);
      }
    },
    [query, tr],
  );

  const choose = (coords: { lat: number; lon: number }, label?: string) => {
    searchSeq.current += 1;
    setSearching(false);
    setPoint(coords);
    setScreening(null);
    // A new point is a new, unsaved site: reports must not attach to the
    // previous one, and the old comparison no longer describes this ground.
    setSiteId(null);
    setScenarios([]);
    setError(null);
    setMessage(null);
    if (label) setAddress(label);
    setResults([]);
  };

  function openSite(id: string) {
    const site = sites.find((s) => s.id === id);
    if (!site) return;
    searchSeq.current += 1;
    setResults([]);
    setPoint({ lat: Number(site.latitude), lon: Number(site.longitude) });
    setScreening(null);
    setAddress(site.address || site.label);
    setProjectId(site.project_id ?? "");
    setSoilSlug(
      classes.find((c) => c.id === site.soil_classification_id)?.slug ?? "",
    );
    setScenarios([]);
    setSiteId(site.id);
    setError(null);
    setMessage(null);
  }

  async function handleSaveSite() {
    if (!point) return;
    if (!signedIn) {
      fail(tr("Sign in to save a site to your projects."), "location");
      return;
    }
    setSaving(true);
    setError(null);
    const { site, error: saveError } = await saveSite({
      ...(siteId ? { id: siteId } : {}),
      label:
        address ||
        fill(tr("Site at {coords}"), {
          coords: `${point.lat.toFixed(4)}, ${point.lon.toFixed(4)}`,
        }),
      latitude: point.lat,
      longitude: point.lon,
      address: address || null,
      country_code: marketCode,
      city_slug: citySlug,
      project_id: projectId || null,
      soil_classification_id: selectedClass?.id ?? null,
      soil_source: selectedClass ? "user_selection" : "not_stated",
      screening: (screening ?? {}) as unknown as Record<string, unknown>,
    });
    setSaving(false);
    if (saveError || !site) {
      fail(saveError ?? tr("The site could not be saved."), "location");
      return;
    }
    succeed(
      siteId
        ? tr("Site updated.")
        : tr("Site saved. Reports and scenarios attach to it."),
      "location",
    );
    setSites((prev) => [site, ...prev.filter((s) => s.id !== site.id)]);
    setSiteId(site.id);
  }

  // "Verified report" is only true when the number in the box is the one a
  // reviewer accepted for this site; picking the option alone proves nothing.
  const effectiveBearingSource: BearingSource =
    bearingSource === "report_verified" &&
    verifiedBearing != null &&
    readNumber(bearing) === Number(verifiedBearing)
      ? "report_verified"
      : "user_assumption";

  async function handleCompare() {
    const bearingValue = readNumber(bearing);
    if (bearingValue == null || !(bearingValue > 0)) {
      fail(
        tr("Enter the allowable bearing capacity you want to compare on."),
        "compare",
      );
      return;
    }
    const problems: string[] = [];
    const required = (label: string, raw: string, allowZero = false) => {
      const value = readNumber(raw);
      if (
        value == null ||
        Number.isNaN(value) ||
        value < 0 ||
        (!allowZero && value === 0)
      ) {
        problems.push(tr(label));
        return Number.NaN;
      }
      return value;
    };
    const optional = (
      label: string,
      raw: string,
      opts: { integer?: boolean } = {},
    ) => {
      const value = readNumber(raw);
      if (value == null) return null;
      if (
        Number.isNaN(value) ||
        value <= 0 ||
        (opts.integer && !Number.isInteger(value))
      ) {
        problems.push(tr(label));
        return null;
      }
      return value;
    };
    const depthValue = required("Founding depth", depth);
    const wallValue = required("Wall load", wallLoad, true);
    const columnValue = required("Column load", columnLoad, true);
    const lengthValue = required("Building length", length);
    const widthValue = required("Building width", width);
    const pileCountValue = optional("Pile count", pileCount, { integer: true });
    const pileDepthValue = optional("Pile depth", pileDepth);
    const improveValue = optional("Area to improve", improveArea);
    const pileRateValue = optional("Piling rate", pileRate);
    const improveRateValue = optional("Ground improvement rate", improveRate);
    const dewateringValue = optional("Dewatering allowance", dewatering);
    if (problems.length) {
      fail(
        fill(
          tr(
            problems.length === 1
              ? "Check this box: {boxes}. Use a number above 0 (loads may be 0, pile count a whole number)."
              : "Check these boxes: {boxes}. Use a number above 0 (loads may be 0, pile count a whole number).",
          ),
          { boxes: problems.join(", ") },
        ),
        "compare",
      );
      return;
    }
    setRunning(true);
    setError(null);
    const assumptions = {
      bearing_capacity_kpa: bearingValue,
      bearing_source: effectiveBearingSource,
      depth_m: lengthUnit.toMetres(depthValue),
      wall_load_kn_m: wallValue,
      column_load_kn: columnValue,
      building_length_m: lengthUnit.toMetres(lengthValue),
      building_width_m: lengthUnit.toMetres(widthValue),
      pile_count: pileCountValue ?? undefined,
      pile_depth_m:
        pileDepthValue == null
          ? undefined
          : lengthUnit.toMetres(pileDepthValue),
      ground_improvement_area_m2:
        improveValue == null ? undefined : areaUnit.toSqm(improveValue),
      dewatering_allowance: dewateringValue ?? undefined,
    };
    // Each option runs on its own: a blank pile count used to throw inside
    // Promise.all and blank the strip, pad and raft rows with it.
    const rows = await Promise.all(
      FOUNDATION_TYPES.map(async (t): Promise<ScenarioRow> => {
        try {
          const result = await runScenario({
            type: t.key,
            assumptions,
            citySlug,
            marketCode,
            currencyCode,
            pileRate: perMetre(pileRateValue),
            groundImprovementRate: perSquareMetre(improveRateValue),
            dewateringRate: dewateringValue != null ? 1 : null,
          });
          return { type: t.key, result, skipped: null };
        } catch (e) {
          return {
            type: t.key,
            result: null,
            skipped:
              e instanceof ScenarioInputError
                ? tr(e.message)
                : tr("This option could not be compared."),
          };
        }
      }),
    );
    setScenarios(rows);
    setRunning(false);
  }

  async function handleUpload() {
    if (!siteId) {
      fail(
        tr("Save this site first, then attach the report to it."),
        "reports",
      );
      return;
    }
    if (!reportFile) {
      fail(tr("Choose a file to attach."), "reports");
      return;
    }
    const stated = readNumber(reportBearing);
    if (stated != null && !(stated > 0)) {
      fail(
        tr(
          "The bearing capacity stated in the report must be a number above 0, or left blank.",
        ),
        "reports",
      );
      return;
    }
    setUploading(true);
    setError(null);
    const { report, error: uploadError } = await uploadReport({
      siteId,
      file: reportFile,
      reportType,
      title: reportTitle.trim() || reportFile.name,
      preparedBy: reportPreparedBy.trim(),
      bearingCapacityKpa: stated,
    });
    setUploading(false);
    if (uploadError || !report) {
      fail(uploadError ?? tr("The report could not be attached."), "reports");
      return;
    }
    setReports((prev) => [report, ...prev]);
    succeed(
      tr(
        "Report attached as unverified. A reviewer must confirm its findings.",
      ),
      "reports",
    );
    setReportFile(null);
    setFileInputKey((k) => k + 1);
    setReportTitle("");
    setReportBearing("");
  }

  async function openReport(path: string) {
    const link = await signedReportUrl(path);
    if (link) window.open(link, "_blank", "noopener,noreferrer");
    else fail(tr("That document could not be opened."), "reports");
  }

  const currentSite = siteId
    ? (sites.find((s) => s.id === siteId) ?? null)
    : null;
  const openingView = mapViewForMarket(marketCode);
  /** The message for one step, shown inside that step next to its buttons. */
  const notice = (area: NoticeArea) =>
    noticeArea !== area ? null : error ? (
      <p
        role="alert"
        className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
      >
        {error}
      </p>
    ) : message ? (
      <p
        role="status"
        className="rounded-lg border border-emerald-500/40 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400"
      >
        {message}
      </p>
    ) : null;
  const depthMetres = (() => {
    const value = readNumber(depth);
    return value != null && value > 0 ? lengthUnit.toMetres(value) : null;
  })();

  return (
    <>
      <PageHeader
        variant="tool"
        eyebrow={tr("Site intelligence")}
        title={tr("Site & Soil Intelligence")}
        subtitle={tr(
          "Screen a location, record what is known about the ground, and compare preliminary foundation scenarios on a bearing capacity you supply.",
        )}
        breadcrumbs={[
          { label: tr("Home"), path: "/" },
          { label: tr("Tools"), path: "/tools" },
          { label: tr("Site & Soil Intelligence") },
        ]}
      />

      <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 text-sm">
          <p className="flex gap-3">
            <ShieldAlert
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
            />
            <span>
              <strong>{tr("Screening, not a survey.")}</strong>{" "}
              {tr(
                "These figures come from terrain models, so treat them as a first look at the ground, never as a soil test.",
              )}
            </span>
          </p>
          <details className="mt-2 pl-7">
            <summary className="cursor-pointer text-xs font-medium text-amber-700 dark:text-amber-400">
              {tr("Read the full limits")}
            </summary>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {tr(
                "Values marked as screening come from terrain models and published regional sources. They cannot identify your soil, prove a bearing capacity, or justify a foundation choice. Every foundation decision needs a geotechnical investigation and structural engineer review.",
              )}
            </p>
          </details>
        </div>

        {/* 1. Location */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">
            {tr("1. Where is the site?")}
          </h2>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                placeholder={tr("Search an address, city or neighbourhood")}
                aria-label={tr("Search an address, city or neighbourhood")}
                className="h-10 w-full rounded-md border border-border/70 bg-card pl-9 pr-3 text-sm"
              />
            </div>
            <Button
              onClick={() => void handleSearch()}
              disabled={searching || query.trim().length < 3}
            >
              {searching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                tr("Search")
              )}
            </Button>
          </div>

          {sites.length > 0 && (
            <label className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-muted-foreground">
                {tr("Open a saved site:")}
              </span>
              <select
                value={siteId ?? ""}
                onChange={(e) => e.target.value && openSite(e.target.value)}
                className="h-9 rounded-md border border-border/70 bg-card px-2 text-sm"
              >
                <option value="">{tr("Choose a saved site")}</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          {marketCode === "NG" && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">
                {tr("Common starting points:")}
              </span>
              {PLACE_SHORTCUTS.map((place) => (
                <button
                  key={place}
                  type="button"
                  onClick={() => {
                    setQuery(place);
                    void handleSearch(place);
                  }}
                  className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-brand-purple/40 hover:text-foreground"
                >
                  {place}
                </button>
              ))}
            </div>
          )}

          {results.length > 0 && (
            <ul className="divide-y divide-border/60 overflow-hidden rounded-lg border border-border/70 bg-card text-sm">
              {results.map((r) => (
                <li key={`${r.lat}-${r.lon}-${r.label}`}>
                  <button
                    type="button"
                    className="w-full px-3 py-2 text-left hover:bg-accent"
                    onClick={() => choose({ lat: r.lat, lon: r.lon }, r.label)}
                  >
                    {r.label}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="overflow-hidden rounded-xl border border-border/70">
            <GlobeMap
              points={
                point
                  ? [
                      {
                        id: "site",
                        name: address || tr("Project site"),
                        lat: point.lat,
                        lon: point.lon,
                      } as never,
                    ]
                  : []
              }
              center={point ?? { lat: openingView.lat, lon: openingView.lon }}
              zoom={point ? 12 : openingView.zoom}
              height={320}
              label={tr("Project site location picker")}
              onPickCoordinate={(coords) =>
                choose(
                  coords,
                  fill(tr("Map point ({coords})"), {
                    coords: `${coords.lat.toFixed(4)}, ${coords.lon.toFixed(4)}`,
                  }),
                )
              }
              emptyTitle={tr("Tap the map to place your site")}
              emptyHint={tr("Or search an address above.")}
            />
          </div>

          {point && (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <MapPin aria-hidden="true" className="h-4 w-4" />
                {point.lat.toFixed(4)}, {point.lon.toFixed(4)}
              </span>
              {projects.length > 0 && (
                <select
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  aria-label={tr("Attach to project")}
                  className="h-9 rounded-md border border-border/70 bg-card px-2 text-sm"
                >
                  <option value="">{tr("Not linked to a project")}</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              )}
              <Button
                variant="outline"
                onClick={handleSaveSite}
                disabled={saving}
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : siteId ? (
                  tr("Update this site")
                ) : (
                  tr("Save this site")
                )}
              </Button>
              <span className="text-xs text-muted-foreground">
                {currentSite
                  ? fill(tr("Saved as “{label}”"), { label: currentSite.label })
                  : tr("Not saved yet")}
              </span>
            </div>
          )}
          {notice("location")}
        </section>

        {/* 2. Soil */}
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">
            {tr("2. What do you know about the ground?")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {tr(
              "A classification describes material. It carries no strength value, and selecting one does not establish what is under your site.",
            )}
          </p>
          <select
            value={soilSlug}
            onChange={(e) => setSoilSlug(e.target.value)}
            aria-label={tr("Soil classification")}
            className="h-10 w-full rounded-md border border-border/70 bg-card px-3 text-sm sm:max-w-sm"
          >
            <option value="">{tr("Not stated")}</option>
            {classes.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>

          {selectedClass && (
            <div className="rounded-lg border border-border/70 bg-card p-4 text-sm">
              <p className="font-medium">{selectedClass.name}</p>
              <p className="mt-1 text-muted-foreground">
                {selectedClass.summary}
              </p>
              <p className="mt-2">{selectedClass.engineering_notes}</p>
              <p className="mt-2 text-muted-foreground">
                {selectedClass.implication}
              </p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {selectedClass.dewatering_flag && (
                  <span className="rounded-full border border-border px-2 py-0.5">
                    {tr("Dewatering may be needed")}
                  </span>
                )}
                {selectedClass.ground_improvement_flag && (
                  <span className="rounded-full border border-border px-2 py-0.5">
                    {tr("Ground improvement may be needed")}
                  </span>
                )}
                <span className="rounded-full border border-border px-2 py-0.5">
                  {tr("Investigation:")} {selectedClass.investigation_priority}
                </span>
              </div>
            </div>
          )}
          <SoilTestClassifier
            regional={screening?.regional_soil ?? null}
            userSelectionSlug={soilSlug || null}
            foundationDepthM={depthMetres}
            onApplyClass={(slug) => {
              if (classes.some((c) => c.slug === slug)) setSoilSlug(slug);
            }}
            onApplyBearing={(kpa) => {
              setBearing(String(kpa));
              setBearingSource("user_assumption");
            }}
          />
        </section>

        {/* 3. Screening */}
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">
            {tr("3. What maps can tell us")}
          </h2>
          {screeningBusy && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />{" "}
              {tr("Screening this location…")}
            </p>
          )}
          {!point && (
            <p className="text-sm text-muted-foreground">
              {tr("Choose a location to see screening information.")}
            </p>
          )}
          {point && screeningFailed && !screeningBusy && !screening && (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            >
              {tr("Screening could not load for this location.")}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setScreeningAttempt((n) => n + 1)}
              >
                {tr("Try again")}
              </Button>
            </div>
          )}
          {screening && (
            <div className="rounded-lg border border-border bg-card p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {tr("In plain terms")}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-foreground">
                {describeScreening(screening)}
              </p>
            </div>
          )}
          {screening && (
            <div className="grid gap-3 sm:grid-cols-2">
              <ScreeningRow
                label="Elevation"
                value={
                  screening.elevation_m.value != null
                    ? `${screening.elevation_m.value} m`
                    : null
                }
                confidence={screening.elevation_m.confidence}
                source={screening.elevation_m.source}
                limitation={screening.elevation_m.limitation}
              />
              <ScreeningRow
                label="Terrain slope"
                value={
                  screening.slope_degrees.value != null
                    ? `${screening.slope_degrees.value}° (${slopeBand(screening.slope_degrees.value)})`
                    : null
                }
                confidence={screening.slope_degrees.confidence}
                source={screening.slope_degrees.source}
                limitation={screening.slope_degrees.limitation}
              />
              <ScreeningRow
                label="Distance to coast"
                value={
                  screening.coastal_distance_km.value != null
                    ? `${screening.coastal_distance_km.value} km`
                    : null
                }
                confidence={screening.coastal_distance_km.confidence}
                source={screening.coastal_distance_km.source}
                limitation={screening.coastal_distance_km.limitation}
              />
              <ScreeningRow
                label="Flood exposure (regional)"
                value={screening.flood_exposure.value}
                confidence={screening.flood_exposure.confidence}
                source={screening.flood_exposure.source}
                limitation={screening.flood_exposure.limitation}
              />
              <ScreeningRow
                label="Drainage (regional)"
                value={screening.drainage_note.value}
                confidence={screening.drainage_note.confidence}
                source={screening.drainage_note.source}
                limitation={screening.drainage_note.limitation}
              />
              <ScreeningRow
                label="Groundwater (regional)"
                value={screening.groundwater_note.value}
                confidence={screening.groundwater_note.confidence}
                source={screening.groundwater_note.source}
                limitation={screening.groundwater_note.limitation}
              />
              <ScreeningRow
                label="Erosion (regional)"
                value={screening.erosion_note.value}
                confidence={screening.erosion_note.confidence}
                source={screening.erosion_note.source}
                limitation={screening.erosion_note.limitation}
              />
              <ScreeningRow
                label="Soil (regional profile)"
                value={
                  screening.regional_soil
                    ? screening.regional_soil.table_range_kpa
                      ? fill(
                          tr(
                            "{soil} ground (assumed allowable range for these soil families: {min}–{max} kPa)",
                          ),
                          {
                            soil: screening.regional_soil.classification_slug,
                            min: screening.regional_soil.table_range_kpa.min,
                            max: screening.regional_soil.table_range_kpa.max,
                          },
                        )
                      : fill(tr("{soil} ground"), {
                          soil: screening.regional_soil.classification_slug,
                        })
                    : null
                }
                confidence={screening.regional_soil ? "screening" : "unknown"}
                source={screening.regional_soil?.source ?? null}
                limitation={
                  screening.regional_soil?.limitation ??
                  tr(
                    "No regional soil classification recorded for this location.",
                  )
                }
              />
              <ScreeningRow
                label="Geotechnical reports attached"
                value={
                  reports.length
                    ? fill(tr("{verified} verified of {total}"), {
                        verified: reports.filter(
                          (r) => r.verification_status === "verified",
                        ).length,
                        total: reports.length,
                      })
                    : tr("None attached")
                }
                confidence={reports.length ? "sourced" : "unknown"}
                source={null}
                limitation={tr("Attachment count reflects your records only.")}
              />
            </div>
          )}
        </section>

        {/* 4. Scenarios */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">
            {tr("4. Compare foundation options")}
          </h2>
          <div className="flex gap-3 rounded-xl border border-border/70 bg-muted/40 p-3 text-sm">
            <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              {tr(
                "This compares cost and quantity consequences of assumptions you enter. It does not choose a foundation, and it does not replace design.",
              )}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs">
              <span className="text-muted-foreground">
                {tr("Allowable bearing capacity (kN/m²)")}
              </span>
              <input
                value={bearing}
                onChange={(e) => {
                  setBearing(e.target.value);
                  // Editing the number makes it the visitor's own assumption.
                  if (bearingSource === "report_verified")
                    setBearingSource("user_assumption");
                }}
                inputMode="decimal"
                placeholder={tr("e.g. 150")}
                className="mt-1 h-9 w-full rounded-md border border-border/70 bg-card px-2 text-sm"
              />
            </label>
            <label className="text-xs">
              <span className="text-muted-foreground">
                {tr("Where the value came from")}
              </span>
              <select
                value={effectiveBearingSource}
                onChange={(e) => {
                  const next = e.target.value as BearingSource;
                  setBearingSource(next);
                  if (next === "report_verified" && verifiedBearing != null)
                    setBearing(String(verifiedBearing));
                }}
                className="mt-1 h-9 w-full rounded-md border border-border/70 bg-card px-2 text-sm"
              >
                <option value="user_assumption">
                  {tr("My own assumption")}
                </option>
                <option
                  value="report_verified"
                  disabled={verifiedBearing == null}
                >
                  {verifiedBearing != null
                    ? fill(
                        tr("Verified report for this site ({value} kN/m²)"),
                        {
                          value: verifiedBearing,
                        },
                      )
                    : tr("Verified report (none for this site)")}
                </option>
              </select>
            </label>
            <label className="text-xs">
              <span className="text-muted-foreground">
                {tr("Founding depth")} ({lengthUnit.label})
              </span>
              <input
                value={depth}
                onChange={(e) => setDepth(e.target.value)}
                inputMode="decimal"
                className="mt-1 h-9 w-full rounded-md border border-border/70 bg-card px-2 text-sm"
              />
            </label>
            <label className="text-xs">
              <span className="text-muted-foreground">
                {tr("Wall load (kN/m)")}
              </span>
              <input
                value={wallLoad}
                onChange={(e) => setWallLoad(e.target.value)}
                inputMode="decimal"
                className="mt-1 h-9 w-full rounded-md border border-border/70 bg-card px-2 text-sm"
              />
            </label>
            <label className="text-xs">
              <span className="text-muted-foreground">
                {tr("Column load (kN)")}
              </span>
              <input
                value={columnLoad}
                onChange={(e) => setColumnLoad(e.target.value)}
                inputMode="decimal"
                className="mt-1 h-9 w-full rounded-md border border-border/70 bg-card px-2 text-sm"
              />
            </label>
            <label className="text-xs">
              <span className="text-muted-foreground">
                {tr("Building length")} ({lengthUnit.label})
              </span>
              <input
                value={length}
                onChange={(e) => setLength(e.target.value)}
                inputMode="decimal"
                className="mt-1 h-9 w-full rounded-md border border-border/70 bg-card px-2 text-sm"
              />
            </label>
            <label className="text-xs">
              <span className="text-muted-foreground">
                {tr("Building width")} ({lengthUnit.label})
              </span>
              <input
                value={width}
                onChange={(e) => setWidth(e.target.value)}
                inputMode="decimal"
                className="mt-1 h-9 w-full rounded-md border border-border/70 bg-card px-2 text-sm"
              />
            </label>
            <label className="text-xs">
              <span className="text-muted-foreground">
                {tr("Area to improve")} ({areaUnit.label})
              </span>
              <input
                value={improveArea}
                onChange={(e) => setImproveArea(e.target.value)}
                inputMode="decimal"
                className="mt-1 h-9 w-full rounded-md border border-border/70 bg-card px-2 text-sm"
              />
            </label>
            <label className="text-xs">
              <span className="text-muted-foreground">{tr("Pile count")}</span>
              <input
                value={pileCount}
                onChange={(e) => setPileCount(e.target.value)}
                inputMode="decimal"
                className="mt-1 h-9 w-full rounded-md border border-border/70 bg-card px-2 text-sm"
              />
            </label>
            <label className="text-xs">
              <span className="text-muted-foreground">
                {tr("Pile depth")} ({lengthUnit.label})
              </span>
              <input
                value={pileDepth}
                onChange={(e) => setPileDepth(e.target.value)}
                inputMode="decimal"
                className="mt-1 h-9 w-full rounded-md border border-border/70 bg-card px-2 text-sm"
              />
            </label>
            <label className="text-xs">
              <span className="text-muted-foreground">
                {fill(tr("Piling rate ({currency} per {unit})"), {
                  currency: currencyCode || tr("currency"),
                  unit: lengthUnit.label,
                })}
              </span>
              <input
                value={pileRate}
                onChange={(e) => setPileRate(e.target.value)}
                inputMode="decimal"
                placeholder={tr("From your piling contractor")}
                className="mt-1 h-9 w-full rounded-md border border-border/70 bg-card px-2 text-sm"
              />
            </label>
            <label className="text-xs">
              <span className="text-muted-foreground">
                {fill(tr("Ground improvement rate ({currency} per {unit})"), {
                  currency: currencyCode || tr("currency"),
                  unit: areaUnit.label,
                })}
              </span>
              <input
                value={improveRate}
                onChange={(e) => setImproveRate(e.target.value)}
                inputMode="decimal"
                placeholder={tr("From your contractor")}
                className="mt-1 h-9 w-full rounded-md border border-border/70 bg-card px-2 text-sm"
              />
            </label>
            <label className="text-xs">
              <span className="text-muted-foreground">
                {tr("Dewatering allowance")} ({currencyCode || tr("amount")})
              </span>
              <input
                value={dewatering}
                onChange={(e) => setDewatering(e.target.value)}
                inputMode="decimal"
                placeholder={tr("What you are allowing for it")}
                className="mt-1 h-9 w-full rounded-md border border-border/70 bg-card px-2 text-sm"
              />
            </label>
          </div>

          {verifiedBearing != null && (
            <p className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400">
              <ShieldCheck aria-hidden="true" className="h-4 w-4" />
              {fill(
                tr(
                  "A reviewed report gives {value} kN/m². Use it here if it applies to this site.",
                ),
                { value: verifiedBearing },
              )}
            </p>
          )}

          <Button onClick={handleCompare} disabled={running}>
            {running ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              tr("Compare scenarios")
            )}
          </Button>
          {notice("compare")}

          {scenarios.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-border/70">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">{tr("Scenario")}</th>
                    <th className="px-3 py-2 font-medium">
                      {tr("Excavation")}
                    </th>
                    <th className="px-3 py-2 font-medium">{tr("Concrete")}</th>
                    <th className="px-3 py-2 font-medium">
                      {tr("Reinforcement")}
                    </th>
                    <th className="px-3 py-2 font-medium">
                      {tr("Material cost")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {scenarios.map(({ type, result, skipped }) => (
                    <tr key={type}>
                      <th
                        scope="row"
                        className="px-3 py-2 text-left font-medium"
                      >
                        {tr(
                          FOUNDATION_TYPES.find((f) => f.key === type)?.label ??
                            type,
                        )}
                      </th>
                      {result ? (
                        <>
                          <td className="px-3 py-2">
                            {result.quantities.excavation_m3} m³
                          </td>
                          <td className="px-3 py-2">
                            {result.quantities.concrete_m3} m³
                          </td>
                          <td className="px-3 py-2">
                            {result.quantities.reinforcement_kg} kg
                          </td>
                          <td className="px-3 py-2">
                            {result.cost?.subtotal != null ? (
                              moneyAmount(
                                result.cost.subtotal,
                                result.cost.currency,
                              )
                            ) : (
                              <span className="text-muted-foreground">
                                {tr("Incomplete:")}{" "}
                                {result.cost?.unpriced
                                  .map((u) => tr(u))
                                  .join(", ") || tr("no priced lines")}
                              </span>
                            )}
                          </td>
                        </>
                      ) : (
                        <td
                          colSpan={4}
                          className="px-3 py-2 text-muted-foreground"
                        >
                          {tr("Not compared:")} {skipped}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {scenarios.some((s) => s.result?.warnings.length) && (
            <div className="space-y-2 rounded-xl border border-border/70 bg-card p-4 text-xs">
              <p className="flex items-center gap-2 font-medium">
                <AlertTriangle
                  aria-hidden="true"
                  className="h-4 w-4 text-amber-600"
                />
                {tr("Assumptions behind these numbers")}
              </p>
              <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                {Array.from(
                  new Set(scenarios.flatMap((s) => s.result?.warnings ?? [])),
                ).map((w) => (
                  <li key={w}>{tr(w)}</li>
                ))}
                <li>
                  {indexPriced ? (
                    <>
                      {citySlug
                        ? fill(
                            tr(
                              "Material lines use the FRELUX Material Price Index for {city} (national median where the city has too few prices).",
                            ),
                            { city: citySlug.replace(/-/g, " ") },
                          )
                        : tr(
                            "Material lines use the FRELUX Material Price Index at the national median.",
                          )}
                    </>
                  ) : (
                    <>
                      {tr(
                        "FRELUX has no material price index for this market yet, so cement, sand, granite and reinforcement are unpriced.",
                      )}
                    </>
                  )}{" "}
                  {tr("Labour, plant and margin are excluded.")}
                </li>
              </ul>
            </div>
          )}
        </section>

        {/* 5. Reports */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">
            {tr("5. Reports you already have")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {tr(
              "Attach soil investigation reports, borehole logs, laboratory results, bearing capacity or groundwater reports. Findings stay unverified until a reviewer confirms them, and only then can they be used as a verified bearing capacity.",
            )}
          </p>

          <div className="grid gap-3 rounded-xl border border-border/70 bg-card p-4 sm:grid-cols-2">
            <label className="text-xs">
              <span className="text-muted-foreground">{tr("Report type")}</span>
              <select
                value={reportType}
                onChange={(e) =>
                  setReportType(e.target.value as GeotechReport["report_type"])
                }
                className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
              >
                <option value="soil_investigation">
                  {tr("Soil investigation report")}
                </option>
                <option value="borehole_log">{tr("Borehole log")}</option>
                <option value="laboratory">{tr("Laboratory results")}</option>
                <option value="bearing_capacity">
                  {tr("Bearing capacity report")}
                </option>
                <option value="groundwater">{tr("Groundwater report")}</option>
              </select>
            </label>
            <label className="text-xs">
              <span className="text-muted-foreground">{tr("Title")}</span>
              <input
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                placeholder={tr("e.g. Borehole investigation, Phase 1")}
                className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
              />
            </label>
            <label className="text-xs">
              <span className="text-muted-foreground">
                {tr("Prepared by (firm or engineer)")}
              </span>
              <input
                value={reportPreparedBy}
                onChange={(e) => setReportPreparedBy(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
              />
            </label>
            <label className="text-xs">
              <span className="text-muted-foreground">
                {tr("Allowable bearing capacity stated in the report (kN/m²)")}
              </span>
              <input
                value={reportBearing}
                onChange={(e) => setReportBearing(e.target.value)}
                inputMode="decimal"
                placeholder={tr("Leave blank if the report does not state one")}
                className="mt-1 h-9 w-full rounded-md border border-border/70 bg-background px-2 text-sm"
              />
            </label>
            <label className="text-xs sm:col-span-2">
              <span className="text-muted-foreground">
                {tr("Document (PDF, image or Word, max 25 MB)")}
              </span>
              <input
                key={fileInputKey}
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                onChange={(e) => setReportFile(e.target.files?.[0] ?? null)}
                className="mt-1 block w-full text-sm"
              />
            </label>
            <p className="text-xs text-muted-foreground sm:col-span-2">
              {currentSite
                ? fill(tr("Reports attach to “{label}”."), {
                    label: currentSite.label,
                  })
                : tr("Save or open a site above to attach reports to it.")}
            </p>
            <div className="sm:col-span-2">
              <Button onClick={handleUpload} disabled={uploading || !signedIn}>
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <FileUp aria-hidden="true" className="mr-2 h-4 w-4" />{" "}
                    {tr("Attach report")}
                  </>
                )}
              </Button>
              {!signedIn && (
                <span className="ml-2 text-xs text-muted-foreground">
                  {tr("Sign in to attach reports.")}
                </span>
              )}
            </div>
          </div>
          {notice("reports")}

          {reports.length > 0 && (
            <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70 bg-card">
              {reports.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{r.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {tr(
                        REPORT_TYPE_LABELS[r.report_type] ??
                          r.report_type.replace(/_/g, " "),
                      )}{" "}
                      ·{" "}
                      {r.bearing_capacity_kpa
                        ? fill(tr("{value} kN/m² stated"), {
                            value: r.bearing_capacity_kpa,
                          })
                        : tr("no bearing capacity stated")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${
                        r.verification_status === "verified"
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : r.verification_status === "rejected"
                            ? "border-destructive/40 bg-destructive/10 text-destructive"
                            : "border-border bg-muted text-muted-foreground"
                      }`}
                    >
                      {r.verification_status === "verified" && (
                        <FileCheck2 aria-hidden="true" className="h-3 w-3" />
                      )}
                      {tr(
                        STATUS_LABELS[r.verification_status] ??
                          r.verification_status,
                      )}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openReport(r.storage_path)}
                    >
                      {tr("Open")}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
