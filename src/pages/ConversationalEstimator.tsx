import CalculatorResetButton from "@/components/calculators/CalculatorResetButton";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import { QuoteShareButton } from "@/components/calculators/QuoteShareButton";
import { methodologyText } from "@/lib/calculatorMethodology";
import { useEffect, useState } from "react";
import { CityPriceSelect } from "@/components/price-index/CityPriceSelect";
import { useProjectCity } from "@/lib/price-index/use-project-city";
import { Link } from "react-router-dom";
import { track } from "@/lib/analytics";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import AdSlot from "@/components/ui/AdSlot";
import {
  buildConversationalEstimate,
  type ConversationalEstimate,
  type ConversationLanguage,
  type LanguagePack,
} from "@/lib/estimation/conversational-engine";
import type { CalcConfig } from "@/lib/calc";
import type { DbPaintType } from "@/types/database";
import { fetchPaintTypes } from "@/lib/queries";
import { resolvePrice } from "@/lib/pricing/price-gateway";
import { fetchPackSizeById } from "@/lib/estimation/queries";
import { useMarket } from "@/lib/international/market-context";
import { useLanguage } from "@/lib/i18n";
import {
  fetchConversationalPacks,
  insertConversationalParseLog,
} from "@/lib/estimation/queries";
import { formatNumber } from "@/lib/utils";
import { useAreaUnit, useMarketAreaUnit } from "@/lib/use-length-unit";
import {
  marketSellsPaintByGallon,
  paintPackLabel,
} from "@/lib/estimation/paint-packaging";

const LANGUAGE_LABELS: Record<ConversationLanguage | "auto", string> = {
  auto: "Auto-detect",
  en: "English",
};

const LANGUAGES: Array<ConversationLanguage | "auto"> = ["auto", "en"];

const SAMPLES: Record<ConversationLanguage, string> = {
  en: "Hello, I want to paint my room. It is 4 by 3 meters, 2 coats, in my city",
};

export default function ConversationalEstimator() {
  const { t } = useLanguage();
  // Areas read in the market's unit; the engines stay in square metres.
  const areaUnit = useAreaUnit(useMarketAreaUnit());
  const area = (m2: number) =>
    `${formatNumber(areaUnit.fromSqm(m2))} ${areaUnit.label}`;

  const { marketCode, market } = useMarket();
  const { citySlug } = useProjectCity();
  const [thread, setThread] = useState("");
  const [language, setLanguage] = useState<ConversationLanguage | "auto">(
    "auto",
  );
  const [packs, setPacks] = useState<LanguagePack[] | null>(null);
  const [result, setResult] = useState<ConversationalEstimate | null>(null);
  const [busy, setBusy] = useState(false);
  // P3.15: market-routed paint configuration (coverage + container sizes)
  // resolved from FRELUX-configured paint types and the visitor's
  // market role price book. No config = engine defaults, disclosed.
  const [marketCalcConfig, setMarketCalcConfig] = useState<CalcConfig | null>(
    null,
  );
  const [marketPackNote, setMarketPackNote] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    async function loadMarketPaintConfig() {
      try {
        const [typesRes, roleRes] = await Promise.all([
          fetchPaintTypes(),
          resolvePrice({
            market: marketCode,
            role: "interior-paint" as never,
            citySlug,
          }),
        ]);
        if (!alive) return;
        // The price row references its retail pack by id, resolve the
        // litres through the estimation_pack_sizes join.
        let packLitres: number | null = null;
        const packSizeId = roleRes?.provenance?.packSizeId ?? null;
        if (packSizeId) {
          const { data: pack } = await fetchPackSizeById(packSizeId);
          const size = pack?.pack_size;
          if (Number.isFinite(size) && (size ?? 0) > 0)
            packLitres = size as number;
        }
        if (!alive) return;
        const firstType = (typesRes.data ?? [])[0] as
          | (DbPaintType & {
              coverage_rate?: number;
              container_sizes?: number[];
            })
          | undefined;
        const config: CalcConfig = { marketCode };
        const gallonMarket = marketSellsPaintByGallon(marketCode);
        const rate = Number(firstType?.coverage_rate);
        if (Number.isFinite(rate) && rate > 0) config.coverageRate = rate;
        // Configured litre sizes are metric shelf stock; a gallon market keeps
        // its own quart/gallon/drum ladder from the engine.
        if (!gallonMarket && firstType?.container_sizes?.length) {
          config.containerSizes = firstType.container_sizes;
        }
        if (packLitres != null && !gallonMarket) {
          // The market's verified retail pack becomes the engine's
          // container hint so "how many buckets" answers in local packs.
          config.containerSizes = [packLitres as number];
          setMarketPackNote(
            `${roleRes!.message} Retail pack ${packLitres} L.${roleRes!.warnings.length > 0 ? ` ${roleRes!.warnings.join(" ")}` : ""}`,
          );
        } else if (gallonMarket) {
          setMarketPackNote(
            "Paint here is bought in quarts, gallons and 5 gal drums; quantities only, no price implied.",
          );
        } else {
          setMarketPackNote(
            "Interior paint prices are not yet verified in this market, quantities only, no price implied.",
          );
        }
        setMarketCalcConfig(config);
      } catch {
        if (alive) setMarketPackNote(null);
      }
    }
    loadMarketPaintConfig();
    return () => {
      alive = false;
    };
  }, [marketCode, citySlug]);

  useEffect(() => {
    let alive = true;
    fetchConversationalPacks(true).then(({ data }) => {
      if (!alive) return;
      if (data && data.length > 0) {
        setPacks(
          data.map((p) => ({
            language: p.language_code as ConversationLanguage,
            category: p.category as LanguagePack["category"],
            keywords: p.keywords,
            weight: p.weight,
          })),
        );
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  /** Start over clears the described job and its reading. The language packs and
   *  market configuration stay, since they are the vocabulary, not an input. */
  const resetInputs = () => {
    setThread("");
    setResult(null);
  };

  const buildQuote = () => {
    if (!result) return null;
    const paint = result.paintEstimate;
    return {
      title: "FRELUX Conversational Estimate",
      metaRows: [
        ["Read as", result.intent],
        ["Language", result.language],
        ...result.understood.map((u) => [u.label, u.value] as [string, string]),
      ] as Array<[string, string]>,
      lines: paint
        ? paint.containers.map((c) => ({
            label: `${paintPackLabel(c.size, marketCode)} container`,
            quantity: String(c.count),
            unit: "container(s)",
          }))
        : [],
      totals: paint
        ? [
            // paintableArea is square metres; show it in the market's unit.
            { label: "Paintable area", value: area(paint.paintableArea) },
            { label: "Litres required", value: `${paint.liters.toFixed(2)} L` },
            {
              label: "Coats applied",
              value: String(paint.coats),
              strong: true,
            },
          ]
        : [],
      warnings: [
        ...(result.notFoundNote ? [result.notFoundNote] : []),
        ...result.followUpQuestions,
        ...(paint?.assumptions ?? []),
        ...(paint?.warnings ?? []),
      ],
    };
  };

  async function onEstimate() {
    if (thread.trim().length === 0) return;
    setBusy(true);
    try {
      const estimate = buildConversationalEstimate(thread, {
        language,
        packs,
        calcConfig: marketCalcConfig ?? { marketCode },
        market: marketCode,
      });
      setResult(estimate);
      track("conversational_estimate_run", {
        language: estimate.language,
        intent: estimate.intent,
        had_estimate: estimate.paintEstimate != null,
      });
      // Best-effort telemetry - never blocks or breaks the reply.
      insertConversationalParseLog({
        raw_thread: thread.slice(0, 4000),
        detected_language: estimate.language,
        intent: estimate.intent,
        extracted_params: Object.fromEntries([
          ...estimate.understood.map((u) => [u.label, u.value] as const),
          ["market", marketCode] as const,
        ]),
        had_estimate: estimate.paintEstimate != null,
        language_override:
          language !== "auto" && language !== estimate.detection.language,
      }).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ToolShell route="/conversational-estimator">
      <Container>
        <div className="mx-auto flex w-full max-w-5xl justify-end px-4 pt-4 sm:px-6">
          <CityPriceSelect />
        </div>

        <section className="mx-auto max-w-3xl space-y-4">
          <div className="rounded-lg border bg-card p-4">
            <label htmlFor="thread" className="block text-sm font-medium">
              {t("Your WhatsApp chat / voice-note transcript")}
            </label>
            <textarea
              id="thread"
              value={thread}
              onChange={(e) => setThread(e.target.value)}
              rows={6}
              placeholder={SAMPLES.en}
              className="mt-2 w-full rounded-md border p-3 font-mono text-sm"
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <select
                value={language}
                onChange={(e) =>
                  setLanguage(e.target.value as ConversationLanguage | "auto")
                }
                className="rounded-md border bg-background px-3 py-2 text-sm"
                aria-label={t("Language")}
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {LANGUAGE_LABELS[l]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={onEstimate}
                disabled={busy || thread.trim().length === 0}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                {busy ? "Reading your message…" : "Get my estimate"}
              </button>
              {(["en"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setThread(SAMPLES[l as ConversationLanguage])}
                  className="rounded-md border px-3 py-2 text-xs text-muted-foreground hover:bg-accent"
                >
                  Try {LANGUAGE_LABELS[l as ConversationLanguage]}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Everything runs in your browser: deterministic parsing, no AI
              upload, nothing sent anywhere. Voice notes: paste WhatsApp&apos;s
              transcript of the note.
            </p>
          </div>

          {result && (
            <div className="space-y-4">
              {/* The reply bubble: same language the customer wrote in */}
              <div className="rounded-lg border bg-card p-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold">{result.replyTitle}</h2>
                  <span className="rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground">
                    {LANGUAGE_LABELS[result.language]}
                    {language === "auto" ? " (detected)" : ""}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Estimated under the {market.countryName ?? marketCode} market
                  context. {marketPackNote ?? ""}
                </p>

                {result.understood.length > 0 && (
                  <ul className="mt-3 space-y-1 text-sm">
                    {result.understood.map((u) => (
                      <li key={u.label}>
                        <span className="font-medium">{u.label}:</span>{" "}
                        {u.value}
                        {u.evidence && (
                          <span className="text-muted-foreground">
                            {" "}
                            : “{u.evidence}”
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {result.notFoundNote && (
                  <p className="mt-3 text-sm text-muted-foreground">
                    {result.notFoundNote}
                  </p>
                )}

                {result.followUpQuestions.length > 0 && (
                  <div className="mt-3 rounded-md bg-muted p-3 text-sm">
                    {result.followUpQuestions.map((q) => (
                      <p key={q}>{q}</p>
                    ))}
                    <p className="mt-2 text-xs text-muted-foreground">
                      Reply with the size in the same chat and paste again: the
                      estimate appears immediately.
                    </p>
                  </div>
                )}
              </div>

              {result.paintEstimate && (
                <div className="rounded-lg border bg-card p-4">
                  <h3 className="font-semibold">{t("Your paint estimate")}</h3>
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                    <div>
                      <dt className="text-muted-foreground">
                        {t("Paintable area")}
                      </dt>
                      <dd className="font-medium">
                        {area(result.paintEstimate.paintableArea)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">
                        {t("Paint needed")}
                      </dt>
                      <dd className="font-medium">
                        {result.paintEstimate.liters.toFixed(2)} litres (incl.
                        waste)
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">{t("Coats")}</dt>
                      <dd className="font-medium">
                        {result.paintEstimate.coats}
                      </dd>
                    </div>
                  </dl>
                  {result.paintEstimate.containers.length > 0 && (
                    <p className="mt-3 text-sm">
                      <span className="font-medium">Buy:</span>{" "}
                      {result.paintEstimate.containers
                        .map(
                          (c) =>
                            `${c.count} × ${paintPackLabel(c.size, marketCode)}`,
                        )
                        .join(", ")}
                    </p>
                  )}
                  {result.paintEstimate.assumptions.length > 0 && (
                    <div className="mt-3 rounded-md border border-dashed p-3 text-xs">
                      <p className="font-medium">
                        Assumed because your message did not say:
                      </p>
                      <ul
                        className="mt-1 space-y-1 text-muted-foreground"
                        aria-label="Assumptions"
                      >
                        {result.paintEstimate.assumptions.map((a) => (
                          <li key={a}>• {a}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {result.paintEstimate.warnings.length > 0 && (
                    <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
                      {result.paintEstimate.warnings.map((w) => (
                        <li key={w}>• {w}</li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-4 text-sm">
                    <Link
                      to="/paint-calculator"
                      className="font-medium text-primary underline"
                      onClick={() =>
                        track("conversational_route_click", {
                          to: "/paint-calculator",
                        })
                      }
                    >
                      Continue in the full Paint Calculator for exact products
                      and costs →
                    </Link>
                  </p>
                </div>
              )}

              {result.routedCalculatorPath && !result.paintEstimate && (
                <div className="rounded-lg border bg-card p-4">
                  <p className="text-sm">
                    <Link
                      to={result.routedCalculatorPath}
                      className="font-medium text-primary underline"
                      onClick={() =>
                        track("conversational_route_click", {
                          to: result.routedCalculatorPath!,
                        })
                      }
                    >
                      Open the right calculator with your numbers →
                    </Link>
                  </p>
                </div>
              )}
            </div>
          )}
        </section>

        <div className="mt-6 space-y-3">
          <QuoteShareButton
            showPdf
            build={buildQuote}
            kind="Conversational Estimate"
            link="/conversational-estimator"
          />
          <CalculatorResetButton onReset={resetInputs} />
          <HowCalculatedSection
            methodologyText={methodologyText("conversational")}
          />
        </div>
        <AdSlot slotKey="calculator_mid" className="mt-8" />
        <AdSlot slotKey="calculator_native" className="mt-8" />
      </Container>
    </ToolShell>
  );
}
