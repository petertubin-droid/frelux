import { useId, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy } from "lucide-react";
import { useSeo } from "@/lib/seo";
import { Button } from "@/components/ui/shadcn/button";
import {
  EMBED_DEFAULT_HEIGHT,
  EMBED_PAGE_PATH,
  EMBED_PATH,
  buildEmbedSnippet,
  embedMarkets,
  resolveEmbedMarket,
} from "@/embed/embed-config";

/**
 * Where a publisher gets the block calculator for their own site: pick the
 * market, copy one snippet, see exactly what their readers will see.
 */
export default function EmbedCalculator() {
  const markets = useMemo(() => embedMarkets(), []);
  const [market, setMarket] = useState("NG");
  const [autoResize, setAutoResize] = useState(true);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const marketId = useId();
  const resizeId = useId();
  const snippetId = useId();

  const code = resolveEmbedMarket(market);
  const snippet = buildEmbedSnippet({ market: code, autoResize });
  const countryName = markets.find((m) => m.code === code)?.name ?? code;

  useSeo({
    title: "Free Block and Cement Calculator for Your Website | FRELUX",
    description:
      "Add a free block, cement and sand calculator to your blog or company website with one line of HTML. Works on phones, no sign-up, no ads.",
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
        Add a free block calculator to your website
      </h1>
      <p className="mt-3 max-w-3xl text-base text-muted-foreground">
        Give your readers a calculator that works out how many blocks, bags of cement and how much sand a wall needs.
        Paste one snippet into your page. It works on phones, needs no account, and shows no ads. The figures come from
        the same engine as the <Link className="text-primary underline" to="/masonry-calculator">FRELUX masonry calculator</Link>.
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
            Sets the block size and cement bag weight your readers see.
          </p>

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
          <p className="mt-3 text-xs text-muted-foreground">
            Free to use. Please keep the credit line under the calculator.
          </p>
        </section>

        <section aria-labelledby="embed-preview">
          <h2 id="embed-preview" className="text-lg font-semibold text-foreground">
            Preview for {countryName}
          </h2>
          <iframe
            key={code}
            title={`Block and cement calculator preview, ${countryName}`}
            src={`${EMBED_PATH}?market=${encodeURIComponent(code)}`}
            className="mt-3 w-full rounded-lg border-0"
            style={{ height: EMBED_DEFAULT_HEIGHT + 120, maxWidth: 520 }}
            loading="lazy"
          />
        </section>
      </div>
    </div>
  );
}
