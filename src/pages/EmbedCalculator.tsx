import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy } from "lucide-react";
import { useSeo } from "@/lib/seo";
import { Button } from "@/components/ui/shadcn/button";
import {
  EMBED_CALCULATORS,
  EMBED_CALCULATOR_KEYS,
  EMBED_DEFAULT_HEIGHT,
  EMBED_HEIGHT_MESSAGE,
  EMBED_PAGE_PATH,
  buildEmbedSnippet,
  embedMarkets,
  embedPreviewSrc,
  embedTitle,
  normalizeAccent,
  resolveEmbedMarket,
  resolveEmbedCalc,
  type EmbedCalculatorKey,
  type EmbedTheme,
  type EmbedUnit,
} from "@/embed/embed-config";

const DEFAULT_ACCENT = "#1d4ed8";

/**
 * Where a publisher gets the block calculator for their own site: pick the
 * market, copy one snippet, see exactly what their readers will see.
 */
export default function EmbedCalculator() {
  const markets = useMemo(() => embedMarkets(), []);
  const [market, setMarket] = useState("NG");
  const [autoResize, setAutoResize] = useState(true);
  const [theme, setTheme] = useState<EmbedTheme>("light");
  const [accent, setAccent] = useState(DEFAULT_ACCENT);
  const [unit, setUnit] = useState<EmbedUnit | "">("");
  const [prices, setPrices] = useState(true);
  const [calcs, setCalcs] = useState<EmbedCalculatorKey[]>([...EMBED_CALCULATOR_KEYS]);
  const [startCalc, setStartCalc] = useState<EmbedCalculatorKey>("blocks");
  const calcsId = useId();
  const startId = useId();
  const themeId = useId();
  const accentId = useId();
  const unitId = useId();
  const pricesId = useId();
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const marketId = useId();
  const resizeId = useId();
  const snippetId = useId();

  const code = resolveEmbedMarket(market);
  const accentValue = normalizeAccent(accent);
  const display = {
    theme,
    accent: accentValue && accentValue !== DEFAULT_ACCENT ? accentValue : null,
    unit: unit || null,
    prices,
    calcs,
    calc: resolveEmbedCalc(startCalc, calcs),
  };
  const frameTitle = embedTitle(calcs);
  const toggleCalc = (key: EmbedCalculatorKey, on: boolean) => {
    setCalcs((list) => {
      const next = EMBED_CALCULATOR_KEYS.filter((k) => (k === key ? on : list.includes(k)));
      // At least one calculator stays in the frame.
      return next.length ? next : list;
    });
    setCopyState("idle");
  };
  const snippet = buildEmbedSnippet({ market: code, autoResize, ...display });
  const previewSrc = embedPreviewSrc(code, display);
  const changed = <T,>(set: (v: T) => void) => (value: T) => {
    set(value);
    setCopyState("idle");
  };
  const countryName = markets.find((m) => m.code === code)?.name ?? code;

  // The preview frame reports its height like it does on a publisher's page,
  // so the publisher sees the whole calculator without a second scrollbar.
  const previewRef = useRef<HTMLIFrameElement>(null);
  const [previewHeight, setPreviewHeight] = useState(EMBED_DEFAULT_HEIGHT);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const frame = previewRef.current;
      if (!frame || e.source !== frame.contentWindow) return;
      const data = e.data as { type?: unknown; height?: unknown } | null;
      if (!data || data.type !== EMBED_HEIGHT_MESSAGE) return;
      const h = Number(data.height);
      if (Number.isFinite(h) && h > 0 && h < 4000) setPreviewHeight(Math.ceil(h));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  const openCalc = resolveEmbedCalc(startCalc, calcs);
  const labelOf = (key: EmbedCalculatorKey) => EMBED_CALCULATORS.find((c) => c.key === key)!.label;
  const previewSummary =
    calcs.length === 1
      ? `Shows the ${embedTitle(calcs).toLowerCase()} on its own, with no selector.`
      : `Shows ${calcs.map(labelOf).join(", ")} in the selector. Opens on ${labelOf(openCalc)}.`;

  useSeo({
    title: "Free Construction Calculators for Your Website | FRELUX",
    description:
      "Add free block, concrete, plaster and paving calculators to your website with one snippet. Works on phones, no sign-up, no ads.",
    canonicalPath: EMBED_PAGE_PATH,
  });

  async function copy() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopyState("copied");
      window.setTimeout(() => setCopyState("idle"), 2000);
    } catch {
      setCopyState("failed");
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
      <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
        Add free construction calculators to your website
      </h1>
      <p className="mt-3 max-w-3xl text-base text-muted-foreground">
        Give your readers blocks and cement for a wall, concrete for a slab, plaster for walls and pavers for a drive,
        in one frame with a selector to switch between them. Paste one snippet into your page. It works on phones, needs no account, and shows no ads. The figures come from
        the same engines as the FRELUX{" "}
        <Link className="text-primary underline" to="/masonry-calculator">masonry</Link>,{" "}
        <Link className="text-primary underline" to="/concrete-takeoff-calculator">concrete</Link>,{" "}
        <Link className="text-primary underline" to="/plastering-calculator">plastering</Link> and{" "}
        <Link className="text-primary underline" to="/paving-calculator">paving</Link> calculators.
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="embed-setup" className="rounded-xl border border-border bg-card p-5">
          <h2 id="embed-setup" className="text-lg font-semibold text-foreground">Get the code</h2>

          <label htmlFor={marketId} className="mt-4 block text-sm font-semibold text-foreground">
            Country
          </label>
          <select
            id={marketId}
            className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
            value={code}
            onChange={(e) => {
              setMarket(e.target.value);
              setCopyState("idle");
            }}
          >
            {markets.map((m) => (
              <option key={m.code} value={m.code}>
                {m.name}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-muted-foreground">
            Sets the block size, cement bag weight and usual units your readers see.
          </p>

          <fieldset className="mt-4" aria-describedby={`${calcsId}-hint`}>
            <legend className="text-sm font-semibold text-foreground">Calculators in the frame</legend>
            <div className="mt-1 grid gap-2 sm:grid-cols-2">
              {EMBED_CALCULATORS.map((c) => {
                const on = calcs.includes(c.key);
                return (
                  <label key={c.key} className="flex min-h-11 items-center gap-2 text-sm text-foreground">
                    <input
                      type="checkbox"
                      className="h-4 w-4"
                      checked={on}
                      disabled={on && calcs.length === 1}
                      onChange={(e) => toggleCalc(c.key, e.target.checked)}
                    />
                    {c.title}
                  </label>
                );
              })}
            </div>
            <p id={`${calcsId}-hint`} className="mt-1 text-xs text-muted-foreground">
              With more than one, readers pick from a selector at the top. Keep at least one.
            </p>
          </fieldset>

          {calcs.length > 1 && (
            <div className="mt-4">
              <label htmlFor={startId} className="block text-sm font-semibold text-foreground">
                Opens on
              </label>
              <select
                id={startId}
                className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                value={resolveEmbedCalc(startCalc, calcs)}
                onChange={(e) => changed(setStartCalc)(e.target.value as EmbedCalculatorKey)}
              >
                {EMBED_CALCULATORS.filter((c) => calcs.includes(c.key)).map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={themeId} className="block text-sm font-semibold text-foreground">
                Colour theme
              </label>
              <select
                id={themeId}
                className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                value={theme}
                onChange={(e) => changed(setTheme)(e.target.value as EmbedTheme)}
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="auto">Match the reader&apos;s device</option>
              </select>
            </div>
            <div>
              <label htmlFor={unitId} className="block text-sm font-semibold text-foreground">
                Units
              </label>
              <select
                id={unitId}
                className="mt-1 h-11 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                value={unit}
                onChange={(e) => changed(setUnit)(e.target.value as EmbedUnit | "")}
              >
                <option value="">Usual for the country</option>
                <option value="m">Metres</option>
                <option value="ft">Feet</option>
              </select>
            </div>
          </div>

          <div className="mt-4">
            <label htmlFor={accentId} className="block text-sm font-semibold text-foreground">
              Button colour
            </label>
            <div className="mt-1 flex items-center gap-3">
              <input
                id={accentId}
                type="color"
                className="h-11 w-16 cursor-pointer rounded-md border border-input bg-background"
                value={accentValue ?? DEFAULT_ACCENT}
                onChange={(e) => changed(setAccent)(e.target.value)}
              />
              <Button
                type="button"
                variant="outline"
                disabled={accentValue === DEFAULT_ACCENT}
                onClick={() => changed(setAccent)(DEFAULT_ACCENT)}
              >
                Use the FRELUX blue
              </Button>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Button text switches between white and dark so it stays readable on your colour.
            </p>
          </div>

          <div className="mt-4 flex items-start gap-2">
            <input
              id={pricesId}
              type="checkbox"
              className="mt-1 h-4 w-4"
              checked={prices}
              onChange={(e) => changed(setPrices)(e.target.checked)}
            />
            <label htmlFor={pricesId} className="text-sm text-foreground">
              Let readers add their own prices (block calculator)
              <span className="block text-xs text-muted-foreground">
                Readers type their supplier&apos;s prices for a cost total. The calculator never shows prices of its own.
              </span>
            </label>
          </div>

          <div className="mt-4 flex items-start gap-2">
            <input
              id={resizeId}
              type="checkbox"
              className="mt-1 h-4 w-4"
              checked={autoResize}
              onChange={(e) => {
                setAutoResize(e.target.checked);
                setCopyState("idle");
              }}
            />
            <label htmlFor={resizeId} className="text-sm text-foreground">
              Grow the frame to fit the results
              <span className="block text-xs text-muted-foreground">
                Adds a short script. Turn it off if your site does not allow scripts; the frame then stays{" "}
                {EMBED_DEFAULT_HEIGHT} px tall.
              </span>
            </label>
          </div>

          <label htmlFor={snippetId} className="mt-4 block text-sm font-semibold text-foreground">
            Embed code
          </label>
          <textarea
            id={snippetId}
            readOnly
            value={snippet}
            rows={8}
            className="mt-1 w-full rounded-md border border-border bg-background p-3 font-mono text-xs text-foreground"
            onFocus={(e) => e.currentTarget.select()}
          />
          <div className="mt-2 flex items-center gap-3">
            <Button type="button" onClick={copy}>
              {copyState === "copied" ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              <span className="ml-1">{copyState === "copied" ? "Copied" : "Copy embed code"}</span>
            </Button>
            <p role="status" className="text-sm text-muted-foreground">
              {copyState === "copied"
                ? "Embed code copied."
                : copyState === "failed"
                  ? "Your browser blocked copying. Select the code above and copy it."
                  : ""}
            </p>
          </div>

          <h3 className="mt-6 text-sm font-semibold text-foreground">How to add it</h3>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            <li>WordPress: add a Custom HTML block and paste the code.</li>
            <li>Blogger, Wix or Squarespace: add an HTML or Embed element and paste the code.</li>
            <li>Any other site: paste it where the calculator should appear.</li>
          </ol>
          <h3 className="mt-6 text-sm font-semibold text-foreground">Fill in a wall for your readers (block calculator)</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Add numbers to the frame&apos;s address to start it with a wall already measured, for example{" "}
            <code className="rounded bg-muted px-1 text-xs">&amp;length=40&amp;height=3&amp;doors=2</code> or, wall by
            wall, <code className="rounded bg-muted px-1 text-xs">&amp;walls=10x3,6x2.7</code>. The result shows as soon as
            the page opens.
          </p>
          <p className="mt-3 text-xs text-muted-foreground">
            Free to use. Please keep the credit line under the calculator.
          </p>
        </section>

        <section aria-labelledby="embed-preview" className="lg:sticky lg:top-20 lg:self-start">
          <h2 id="embed-preview" className="text-lg font-semibold text-foreground">
            Live preview for {countryName}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground" data-testid="embed-preview-summary" aria-live="polite">
            {previewSummary}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            This is the frame your snippet makes. It updates as you change the settings, and you can try it before you copy
            the code.
          </p>
          <iframe
            ref={previewRef}
            key={previewSrc}
            title={`${frameTitle} preview, ${countryName}`}
            src={previewSrc}
            className="mt-3 w-full rounded-lg border border-border"
            style={{ height: previewHeight, maxWidth: 520 }}
          />
        </section>
      </div>
    </div>
  );
}
