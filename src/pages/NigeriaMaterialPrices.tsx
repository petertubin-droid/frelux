import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, Loader2 } from "lucide-react";
import { useSeo } from "@/lib/seo";
import { SITE_URL } from "@/lib/site-config";
import { Button } from "@/components/ui/shadcn/button";
import { fetchNgPriceGuide, type GuideRow } from "@/lib/pricing/ng-price-guide";
import {
  NG_PRICE_GUIDE_GROUPS,
  NG_PRICE_GUIDE_PATH,
  formatNaira,
  guideCitation,
  guideLinkHtml,
  guideUpdatedOn,
  monthYear,
} from "../../scripts/lib/ng-material-prices.mjs";

type Status = "loading" | "ready" | "error";

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="mt-3">
      <p className="text-xs font-semibold text-foreground">{label}</p>
      <div className="mt-1 flex items-start gap-2">
        <code className="min-w-0 flex-1 break-words rounded-md border border-border bg-background px-3 py-2 text-xs text-foreground">
          {value}
        </code>
        <Button type="button" variant="outline" size="sm" onClick={copy} aria-label={`Copy ${label.toLowerCase()}`}>
          {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          <span className="ml-1">{copied ? "Copied" : "Copy"}</span>
        </Button>
      </div>
    </div>
  );
}

export default function NigeriaMaterialPrices() {
  const [rows, setRows] = useState<GuideRow[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    fetchNgPriceGuide()
      .then((r) => {
        if (cancelled) return;
        setRows(r);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const updated = guideUpdatedOn(rows);
  const cement = rows.find((r) => r.slug === "cement-per-bag");

  useSeo({
    title: `Building Material Prices in Nigeria${updated ? `, ${monthYear(updated)}` : ""}: Cement, Blocks, Iron Rods`,
    description: `Current Nigerian prices for cement${
      cement ? ` (${formatNaira(cement.price)} a 50 kg bag)` : ""
    }, sandcrete blocks, iron rods, sand, granite and roofing sheets, from the FRELUX price book, each with its unit and date.`,
    canonicalPath: NG_PRICE_GUIDE_PATH,
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
      <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
        Building material prices in Nigeria
      </h1>
      <p className="mt-3 text-base text-muted-foreground">
        Current prices of cement, blocks, iron rods, sand, granite and roofing in Nigeria, from the FRELUX price book
        {updated ? <>, last updated <time dateTime={updated}>{updated}</time></> : null}. Each figure shows its sale
        unit, the date it was recorded and how it was sourced. Prices vary by city and supplier, so use them as a guide
        and confirm with your supplier.
      </p>

      {status === "loading" && (
        <p className="mt-8 flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading current prices
        </p>
      )}

      {status === "error" && (
        <div className="mt-8 rounded-xl border border-border bg-card p-5" role="alert">
          <p className="text-sm text-foreground">The prices could not be loaded. Check your connection and try again.</p>
          <Button type="button" className="mt-3" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Button>
        </div>
      )}

      {status === "ready" && rows.length === 0 && (
        <p className="mt-8 text-sm text-muted-foreground">
          No current Nigerian prices are published in the price book yet.
        </p>
      )}

      {status === "ready" &&
        NG_PRICE_GUIDE_GROUPS.map((group) => {
          const inGroup = rows.filter((r) => r.group === group);
          if (inGroup.length === 0) return null;
          return (
            <section key={group} className="mt-8" aria-labelledby={`g-${group}`}>
              <h2 id={`g-${group}`} className="text-lg font-semibold text-foreground">
                {group}
              </h2>
              <div className="mt-3 overflow-x-auto rounded-xl border border-border bg-card">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                      <th scope="col" className="px-4 py-2 font-medium">Material</th>
                      <th scope="col" className="px-4 py-2 font-medium">Unit</th>
                      <th scope="col" className="px-4 py-2 font-medium">Price</th>
                      <th scope="col" className="px-4 py-2 font-medium">Recorded</th>
                      <th scope="col" className="px-4 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inGroup.map((r) => (
                      <tr key={r.slug} className="border-b border-border/50 last:border-0">
                        <th scope="row" className="px-4 py-2 font-medium text-foreground">{r.name}</th>
                        <td className="px-4 py-2 text-muted-foreground">{r.unit}</td>
                        <td className="px-4 py-2 font-semibold tabular-nums text-foreground">{formatNaira(r.price)}</td>
                        <td className="px-4 py-2 text-muted-foreground">
                          <time dateTime={r.date}>{r.date}</time>
                        </td>
                        <td className="px-4 py-2 text-muted-foreground">{r.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}

      <section className="mt-10 rounded-xl border border-border bg-card p-5" aria-labelledby="cite">
        <h2 id="cite" className="text-lg font-semibold text-foreground">Cite or link to this data</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Writers, bloggers and researchers are welcome to quote these prices. Please credit FRELUX with a link.
        </p>
        <CopyField label="Citation" value={guideCitation(SITE_URL, updated)} />
        <CopyField label="Link HTML" value={guideLinkHtml(SITE_URL)} />
      </section>

      <nav className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm" aria-label="Related">
        <Link className="font-medium text-primary underline-offset-4 hover:underline" to="/material-price-index">Prices by city</Link>
        <Link className="font-medium text-primary underline-offset-4 hover:underline" to="/cost-estimator">Building cost estimator</Link>
        <Link className="font-medium text-primary underline-offset-4 hover:underline" to="/building-types/2br-bungalow">2 bedroom bungalow cost</Link>
        <Link className="font-medium text-primary underline-offset-4 hover:underline" to="/embed-calculator">Block calculator for your website</Link>
      </nav>
    </div>
  );
}
