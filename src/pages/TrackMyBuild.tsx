/**
 * Track My Build: what a homeowner actually pays on site against the budget
 * they started with, stage by stage, so money running ahead of the work, a
 * stage going over, or funds running out show up while there is still time
 * to act.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Cloud, Smartphone } from "lucide-react";
import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import HowCalculatedSection from "@/components/calculators/HowCalculatedSection";
import AdSlot from "@/components/ui/AdSlot";
import { useMarket } from "@/lib/international/market-context";
import {
  currencySymbolOrCode,
  formatWithSymbol,
} from "@/lib/international/currency-format";
import { useOptionalAuth } from "@/lib/auth";
import {
  loadBaseline,
  type EstimateBaseline,
} from "@/lib/quote-audit/estimate-baseline";
import type {
  BuildTracker,
  ReceiptRef,
} from "@/lib/build-tracker/build-tracker";
import {
  clearQuoteBudget,
  localReceipt,
  receiptLink,
  removeAccountReceipt,
  takeQuoteBudget,
  uploadAccountReceipt,
  type QuoteBudgetHandoff,
} from "@/lib/build-tracker/tracker-store";
import { useBuildTrackers } from "@/components/build-tracker/useBuildTrackers";
import NewBuildForm from "@/components/build-tracker/NewBuildForm";
import TrackerDashboard, {
  type ReceiptHandlers,
} from "@/components/build-tracker/TrackerDashboard";

export default function TrackMyBuild() {
  const { market, marketCode } = useMarket();
  const auth = useOptionalAuth();
  const userId = auth?.user?.id ?? null;
  const [searchParams] = useSearchParams();
  const store = useBuildTrackers(userId);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [baseline] = useState<EstimateBaseline | null>(() => loadBaseline());
  const [quote, setQuote] = useState<QuoteBudgetHandoff | null>(() =>
    takeQuoteBudget(),
  );
  const [moveNote, setMoveNote] = useState<string | null>(null);
  const from = searchParams.get("from");

  // Arriving from an estimate or a checked quote opens the start form with it chosen.
  useEffect(() => {
    if ((from === "quote" && quote) || (from === "estimate" && baseline))
      setCreating(true);
  }, [from, quote, baseline]);

  const selected = useMemo(
    () =>
      store.trackers.find((t) => t.id === selectedId) ??
      store.trackers[0] ??
      null,
    [store.trackers, selectedId],
  );

  const moneyFor = useCallback((currencyCode: string) => {
    const symbol = currencySymbolOrCode(currencyCode) || "";
    return (value: number) =>
      formatWithSymbol(value, symbol, { decimals: "auto" });
  }, []);
  const money = useMemo(
    () => moneyFor(selected?.currencyCode ?? market.currencyCode),
    [moneyFor, selected, market.currencyCode],
  );
  const newMoney = useMemo(
    () =>
      moneyFor(
        quote?.currencyCode ?? baseline?.currencyCode ?? market.currencyCode,
      ),
    [moneyFor, quote, baseline, market.currencyCode],
  );

  const receipts: ReceiptHandlers = useMemo(
    () => ({
      attach: (file: File) =>
        userId && selected
          ? uploadAccountReceipt(userId, selected.id, file)
          : localReceipt(file),
      open: (receipt: ReceiptRef) => receiptLink(receipt),
      discard: (receipt: ReceiptRef) =>
        receipt.path ? removeAccountReceipt(receipt.path) : Promise.resolve(),
    }),
    [userId, selected],
  );

  const create = async (tracker: BuildTracker) => {
    await store.save(tracker);
    setSelectedId(tracker.id);
    setCreating(false);
    if (tracker.budgetSource.kind === "quote") {
      clearQuoteBudget();
      setQuote(null);
    }
  };

  const showForm = creating || (!store.loading && store.trackers.length === 0);

  return (
    <ToolShell route="/track-my-build" hideDisclaimer>
      <Container className="py-10">
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
            role="status"
          >
            {store.where === "account" ? (
              <>
                <Cloud className="h-3.5 w-3.5" /> Saved to your account, with
                receipts kept private
              </>
            ) : (
              <>
                <Smartphone className="h-3.5 w-3.5" /> Saved on this device
                only.{" "}
                <Link
                  to="/login?redirect=/track-my-build"
                  className="font-semibold text-primary hover:underline"
                >
                  Sign in
                </Link>{" "}
                to keep it safe and open it on any device.
              </>
            )}
            {store.saveState === "saving" && " · Saving…"}
            {store.saveState === "saved" && " · Saved"}
          </p>
          {store.trackers.length > 0 && !showForm && (
            <div className="flex flex-wrap items-center gap-2">
              {store.trackers.length > 1 && (
                <label className="text-xs text-muted-foreground">
                  <span className="sr-only">Build</span>
                  <select
                    className="input-field"
                    value={selected?.id ?? ""}
                    onChange={(event) => setSelectedId(event.target.value)}
                  >
                    {store.trackers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
              >
                Track another build
              </button>
            </div>
          )}
        </div>

        {store.error && (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
          >
            {store.error}
          </p>
        )}

        {store.deviceCount > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
            <p className="flex-1 text-foreground">
              {store.deviceCount}{" "}
              {store.deviceCount === 1 ? "build is" : "builds are"} saved on
              this device but not in your account.
            </p>
            <button
              type="button"
              onClick={async () => {
                const moved = await store.moveDeviceBuilds();
                if (moved)
                  setMoveNote(
                    `Moved ${moved} ${moved === 1 ? "build" : "builds"} into your account.`,
                  );
              }}
              className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
            >
              Move into my account
            </button>
          </div>
        )}
        {moveNote && (
          <p role="status" className="mt-2 text-xs text-muted-foreground">
            {moveNote}
          </p>
        )}

        <div className="mt-6">
          {store.loading ? (
            <p role="status" className="text-sm text-muted-foreground">
              Loading your builds…
            </p>
          ) : showForm ? (
            <NewBuildForm
              baseline={baseline}
              quote={quote}
              currencyCode={market.currencyCode}
              marketCode={marketCode}
              money={newMoney}
              onCreate={(tracker) => void create(tracker)}
              onCancel={
                store.trackers.length ? () => setCreating(false) : undefined
              }
            />
          ) : selected ? (
            <>
              <h2 className="mb-4 text-xl font-semibold text-foreground">
                {selected.name}
              </h2>
              <TrackerDashboard
                key={selected.id}
                tracker={selected}
                money={money}
                receipts={receipts}
                onChange={(next) => void store.save(next)}
                onDelete={() => void store.remove(selected)}
              />
            </>
          ) : null}
        </div>

        <AdSlot slotKey="tools_mid" className="mt-8" />

        <div className="mt-10">
          <HowCalculatedSection
            methodologyText="Each stage's budget comes from your Frelux estimate, the quote you agreed, or what you typed in. Payments are added up by stage; a payment with no stage comes out of the contingency. You set how much of each stage's work is done. What the finished share of a stage should have cost is its budget times its progress: if more than a tenth of the stage's budget has been paid beyond that, the stage is paid ahead of the work. A stage's expected final cost is what it actually cost once finished; from a quarter done, what has been spent divided by the share done; before that, what has been spent plus the budget for the work still to do. The build's expected cost adds up the stages and the contingency (or the unstaged spending, if more). Money still to find is the expected cost minus the money you recorded as set aside. How long the money lasts is the money left divided by the average monthly spending over the last 90 days."
            assumptions={[
              {
                label: "Paid ahead",
                value:
                  "More than 10% of a stage's budget paid beyond the work done",
              },
              {
                label: "Spending pace",
                value: "Average of the last 90 days of payments",
              },
              {
                label: "Currency",
                value: "Every amount stays in the build's own currency",
              },
              {
                label: "Privacy",
                value:
                  "Signed in: only you can open your builds and receipts. Signed out: they stay in this browser",
              },
            ]}
          />
        </div>
      </Container>
    </ToolShell>
  );
}
