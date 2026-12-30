import {
  SlidersHorizontal,
  Info,
  Users,
  DollarSign,
  BadgeCheck,
} from "lucide-react";
import { buildRoleLabour } from "@/lib/estimation/build-to-roof-engine";
import type { BuildToRoofInput } from "@/types/build-to-roof";
import { rebarStockLabel } from "@/lib/estimation/build-to-roof-display";
import {
  Field,
  SectionCard,
  priceFieldProps,
} from "@/components/build-to-roof/fields";

import type { Dispatch, SetStateAction } from "react";

export interface RatesPhaseProps {
  currencySymbol: string;
  input: BuildToRoofInput;
  marketCementNote: string | null;
  marketCode: string;
  marketRebarNote: string | null;
  missingLocalPrices: string[];
  restoreBookRates: () => void;
  setMissingLocalPrices: Dispatch<SetStateAction<string[]>>;
  setUseStandardRates: Dispatch<SetStateAction<boolean>>;
  t: (key: string) => string;
  update: <K extends keyof BuildToRoofInput>(
    key: K,
    value: BuildToRoofInput[K],
  ) => void;
  useStandardRates: boolean;
}

export function RatesPhase({
  currencySymbol,
  input,
  marketCementNote,
  marketCode,
  marketRebarNote,
  missingLocalPrices,
  restoreBookRates,
  setMissingLocalPrices,
  setUseStandardRates,
  t,
  update,
  useStandardRates,
}: RatesPhaseProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-foreground">
              {t("Material & Labor Rates Mode")}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Select whether to calculate using verified country market books or
              your own custom rates.
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-border bg-muted/40 p-1">
            <button
              type="button"
              aria-pressed={useStandardRates}
              data-testid="btr-rates-standard"
              onClick={restoreBookRates}
              className={`rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-all ${
                useStandardRates
                  ? "bg-brand-purple text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("Country Standard Rates")}
            </button>
            <button
              type="button"
              aria-pressed={!useStandardRates}
              data-testid="btr-rates-custom"
              onClick={() => setUseStandardRates(false)}
              className={`rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-all ${
                !useStandardRates
                  ? "bg-brand-purple text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("Custom Contractor Rates")}
            </button>
          </div>
        </div>

        {useStandardRates ? (
          <div className="mt-4 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-3.5 text-xs text-emerald-800 dark:text-emerald-200">
            <div className="flex items-center gap-2 font-semibold">
              <BadgeCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Active: Country Standard Rates for {marketCode}</span>
            </div>
            <p className="mt-1 text-emerald-700 dark:text-emerald-300">
              The prices and labour rates below are the ones loaded from the{" "}
              {marketCode} price book. Editing any of them switches to custom
              rates; choosing this option again puts the book rates back.
            </p>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-800 dark:text-amber-200">
            <div className="flex items-center gap-2 font-semibold">
              <SlidersHorizontal className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>Active: Custom Contractor Rates</span>
            </div>
            <p className="mt-1 text-amber-700 dark:text-amber-300">
              You have changed rates from the price book, and the estimate uses
              your figures. Choose "Country Standard Rates" to put the book
              rates back.
            </p>
          </div>
        )}
      </div>
      <div className="space-y-4">
        <SectionCard
          title={`Material Prices (${currencySymbol})`}
          icon={DollarSign}
        >
          {marketCementNote && (
            <p
              className="mb-3 rounded-md border border-border bg-muted/40 p-2 text-xs text-muted-foreground"
              data-testid="market-cement-note"
            >
              {marketCementNote}
            </p>
          )}
          {marketRebarNote && (
            <p
              className="mb-3 rounded-md border border-border bg-muted/40 p-2 text-xs text-muted-foreground"
              data-testid="market-rebar-note"
            >
              {marketRebarNote}
            </p>
          )}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <Field
              label="Cement per bag"
              unit={currencySymbol}
              {...priceFieldProps(
                "cement_per_bag",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Block per piece"
              unit={currencySymbol}
              {...priceFieldProps(
                "block_per_piece",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Sand per m³ (ref)"
              unit={currencySymbol}
              {...priceFieldProps(
                "sand_per_m3",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Sand per trip (3.5m³)"
              unit={currencySymbol}
              {...priceFieldProps(
                "sand_per_trip",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Granite per m³ (ref)"
              unit={currencySymbol}
              {...priceFieldProps(
                "granite_per_m3",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Granite per trip (3.5m³)"
              unit={currencySymbol}
              {...priceFieldProps(
                "granite_per_trip",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Reinforcement per tonne (bulk)"
              unit={currencySymbol}
              {...priceFieldProps(
                "reinforcement_per_tonne",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <div className="col-span-2">
              <p className="text-xs text-muted-foreground mb-1">
                Rebar prices (per {rebarStockLabel(marketCode)} stock length):
              </p>
            </div>
            <Field
              label={`12mm rebar per ${rebarStockLabel(marketCode)} length`}
              unit={currencySymbol}
              {...priceFieldProps(
                "rebar_12mm_per_length",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label={`16mm rebar per ${rebarStockLabel(marketCode)} length`}
              unit={currencySymbol}
              {...priceFieldProps(
                "rebar_16mm_per_length",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="20mm rebar/length"
              unit={currencySymbol}
              {...priceFieldProps(
                "rebar_20mm_per_length",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label={`25mm rebar per ${rebarStockLabel(marketCode)} length`}
              unit={currencySymbol}
              {...priceFieldProps(
                "rebar_25mm_per_length",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Binding wire per kg"
              unit={currencySymbol}
              {...priceFieldProps(
                "binding_wire_per_kg",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Timber per meter"
              unit={currencySymbol}
              {...priceFieldProps(
                "timber_per_m",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Roofing sheet per piece"
              unit={currencySymbol}
              {...priceFieldProps(
                "roofing_sheet_per_piece",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Ridge cap per meter"
              unit={currencySymbol}
              {...priceFieldProps(
                "ridge_cap_per_meter",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Roofing screws per piece"
              unit={currencySymbol}
              {...priceFieldProps(
                "roofing_screws_per_piece",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Fascia per meter"
              unit={currencySymbol}
              {...priceFieldProps(
                "fascia_per_meter",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Long span per m² (cover area)"
              unit={currencySymbol}
              {...priceFieldProps(
                "roofing_sheet_per_m2",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Long span per metre run (0.9 m cover)"
              unit={currencySymbol}
              {...priceFieldProps(
                "roofing_long_span_per_m",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Partition block per piece"
              unit={currencySymbol}
              {...priceFieldProps(
                "internal_block_per_piece",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="2×6 timber per meter"
              unit={currencySymbol}
              {...priceFieldProps(
                "timber_2x6_per_m",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Gutter per meter"
              unit={currencySymbol}
              {...priceFieldProps(
                "gutter_per_meter",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Flashing per meter"
              unit={currencySymbol}
              {...priceFieldProps(
                "flashing_per_meter",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Valley gutter per meter"
              unit={currencySymbol}
              {...priceFieldProps(
                "valley_gutter_per_meter",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Ceiling insulation per m²"
              unit={currencySymbol}
              {...priceFieldProps(
                "insulation_per_m2",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="DPC per meter"
              unit={currencySymbol}
              {...priceFieldProps(
                "dpc_per_meter",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Formwork per m²"
              unit={currencySymbol}
              {...priceFieldProps(
                "formwork_per_m2",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Hardcore per m³"
              unit={currencySymbol}
              {...priceFieldProps(
                "hardcore_per_m3",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="DPM per m²"
              unit={currencySymbol}
              {...priceFieldProps(
                "dpm_per_m2",
                input.prices,
                update,
                missingLocalPrices,
                setMissingLocalPrices,
              )}
            />
            <Field
              label="Contingency"
              unit="%"
              value={input.contingency_percent}
              onChange={(v) =>
                update("contingency_percent", parseFloat(v) || 0)
              }
            />
          </div>
          <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <Info aria-hidden="true" className="w-3.5 h-3.5" />
            <span>
              Prices are user-configurable and not permanently stored. Update
              with current local market rates.
            </span>
          </div>
        </SectionCard>
      </div>
      <div className="space-y-4">
        <SectionCard
          title={`Task-Based Labour Rates (${currencySymbol})`}
          icon={Users}
        >
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <Field
              label="Excavation per m³"
              unit={currencySymbol}
              value={input.labour.excavation_per_m3}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  excavation_per_m3: parseFloat(v) || 0,
                })
              }
            />
            <Field
              label="Blockwork per block"
              unit={currencySymbol}
              value={input.labour.blockwork_per_block}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  blockwork_per_block: parseFloat(v) || 0,
                })
              }
            />
            <Field
              label="Concrete per m³"
              unit={currencySymbol}
              value={input.labour.concrete_per_m3}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  concrete_per_m3: parseFloat(v) || 0,
                })
              }
            />
            <Field
              label="Reinforcement per tonne"
              unit={currencySymbol}
              value={input.labour.reinforcement_per_tonne}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  reinforcement_per_tonne: parseFloat(v) || 0,
                })
              }
            />
            <Field
              label="Formwork per m²"
              unit={currencySymbol}
              value={input.labour.formwork_per_m2}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  formwork_per_m2: parseFloat(v) || 0,
                })
              }
            />
            <Field
              label="Roofing per m²"
              unit={currencySymbol}
              value={input.labour.roofing_per_m2}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  roofing_per_m2: parseFloat(v) || 0,
                })
              }
            />
            <Field
              label="Blinding per m³"
              unit={currencySymbol}
              value={input.labour.blinding_per_m3}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  blinding_per_m3: parseFloat(v) || 0,
                })
              }
            />
            <Field
              label="Hardcore per m³"
              unit={currencySymbol}
              value={input.labour.hardcore_per_m3}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  hardcore_per_m3: parseFloat(v) || 0,
                })
              }
            />
            <Field
              label="Sand filling per m³"
              unit={currencySymbol}
              value={input.labour.sand_filling_per_m3}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  sand_filling_per_m3: parseFloat(v) || 0,
                })
              }
            />
            <Field
              label="Compaction per m³"
              unit={currencySymbol}
              value={input.labour.compaction_per_m3}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  compaction_per_m3: parseFloat(v) || 0,
                })
              }
            />
            <Field
              label="Backfilling per m³"
              unit={currencySymbol}
              value={input.labour.backfilling_per_m3}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  backfilling_per_m3: parseFloat(v) || 0,
                })
              }
            />
            <Field
              label="General labour per day"
              unit={currencySymbol}
              value={input.labour.general_labour_per_day}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  general_labour_per_day: parseFloat(v) || 0,
                })
              }
            />
            <Field
              label="Site prep days"
              unit="days"
              value={input.labour.general_labour_days}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  general_labour_days: parseFloat(v) || 0,
                })
              }
            />
          </div>
        </SectionCard>
        <SectionCard
          title={`Role-Based Daily/Contract Rates (${currencySymbol})`}
          icon={Users}
        >
          <div className="col-span-full -mt-2 mb-2 rounded-lg bg-blue-50 border border-blue-100 p-2.5 dark:bg-blue-950/30 dark:border-blue-900">
            <p className="text-xs text-blue-600 dark:text-blue-400">
              <strong>Construction labour roles:</strong> Foreman, supervisor
              and contractor are always added. Bricklayer, carpenter and
              concrete labourer days are only added when their per-block, per-m²
              or per-m³ rate above is 0, so the same work is never paid twice.
            </p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <Field
              label="Bricklayer per day"
              unit={`${currencySymbol}/day`}
              value={input.labour.bricklayer_per_day}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  bricklayer_per_day: parseFloat(v) || 0,
                })
              }
            />
            <Field
              label="Bricklayer days"
              unit="days"
              value={input.labour.bricklayer_days}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  bricklayer_days: parseFloat(v) || 0,
                })
              }
            />
            <div></div>
            <Field
              label="Foreman per day"
              unit={`${currencySymbol}/day`}
              value={input.labour.foreman_per_day}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  foreman_per_day: parseFloat(v) || 0,
                })
              }
            />
            <Field
              label="Foreman days"
              unit="days"
              value={input.labour.foreman_days}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  foreman_days: parseFloat(v) || 0,
                })
              }
            />
            <div></div>
            <Field
              label="Supervisor per day"
              unit={`${currencySymbol}/day`}
              value={input.labour.supervisor_per_day}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  supervisor_per_day: parseFloat(v) || 0,
                })
              }
            />
            <Field
              label="Supervisor days"
              unit="days"
              value={input.labour.supervisor_days}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  supervisor_days: parseFloat(v) || 0,
                })
              }
            />
            <div></div>
            <Field
              label="Carpenter per day"
              unit={`${currencySymbol}/day`}
              value={input.labour.carpenter_per_day}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  carpenter_per_day: parseFloat(v) || 0,
                })
              }
            />
            <Field
              label="Carpenter days"
              unit="days"
              value={input.labour.carpenter_days}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  carpenter_days: parseFloat(v) || 0,
                })
              }
            />
            <div></div>
            <Field
              label="Concrete labourer per day"
              unit={`${currencySymbol}/day`}
              value={input.labour.concrete_labourer_per_day}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  concrete_labourer_per_day: parseFloat(v) || 0,
                })
              }
            />
            <Field
              label="Concrete labourer days"
              unit="days"
              value={input.labour.concrete_labourer_days}
              onChange={(v) =>
                update("labour", {
                  ...input.labour,
                  concrete_labourer_days: parseFloat(v) || 0,
                })
              }
            />
            <div></div>
            <div className="md:col-span-3 border-t border-border/50 pt-4 mt-2">
              <p className="text-sm font-medium text-card-foreground mb-3">
                {t("Contractor Payment")}
              </p>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="btr-contractor-fee-type"
                    className="text-sm font-medium text-muted-foreground mb-1 block"
                  >
                    {t("Payment type")}
                  </label>
                  <select
                    id="btr-contractor-fee-type"
                    value={input.labour.contractor_fee_type}
                    onChange={(e) =>
                      update("labour", {
                        ...input.labour,
                        contractor_fee_type: e.target.value as
                          "daily" | "contract" | "percent",
                      })
                    }
                    className="w-full rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-foreground focus:border-brand-purple focus:outline-none focus:ring-2 focus:ring-brand-purple/20 transition-all"
                  >
                    <option value="percent">
                      {t("Percentage of the job")}
                    </option>
                    <option value="contract">{t("Lump sum (contract)")}</option>
                    <option value="daily">{t("Daily rate")}</option>
                  </select>
                </div>
                {input.labour.contractor_fee_type === "percent" ? (
                  <Field
                    label="Contractor fee"
                    unit="% of materials and measured labour"
                    value={input.labour.contractor_fee_percent ?? 0}
                    onChange={(v) =>
                      update("labour", {
                        ...input.labour,
                        contractor_fee_percent: parseFloat(v) || 0,
                      })
                    }
                  />
                ) : input.labour.contractor_fee_type === "contract" ? (
                  <Field
                    label="Contractor fee (lump sum)"
                    unit={currencySymbol}
                    value={input.labour.contractor_fee}
                    onChange={(v) =>
                      update("labour", {
                        ...input.labour,
                        contractor_fee: parseFloat(v) || 0,
                      })
                    }
                  />
                ) : (
                  <>
                    <Field
                      label="Contractor per day"
                      unit={`${currencySymbol}/day`}
                      value={input.labour.contractor_fee}
                      onChange={(v) =>
                        update("labour", {
                          ...input.labour,
                          contractor_fee: parseFloat(v) || 0,
                        })
                      }
                    />
                    <Field
                      label="Contractor days"
                      unit="days"
                      value={input.labour.contractor_days}
                      onChange={(v) =>
                        update("labour", {
                          ...input.labour,
                          contractor_days: parseFloat(v) || 0,
                        })
                      }
                    />
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="mt-4 rounded-lg bg-muted/50 border border-border/50 p-3 space-y-1">
            {(() => {
              // The same rule the engine uses, so the panel
              // never shows a trade the estimate will not pay.
              const roles = buildRoleLabour(input.labour, 0, 0);
              const dayTotal = roles.reduce((sum, r) => sum + r.total, 0);
              const skipped = roles.filter((r) => r.total === 0);
              return (
                <>
                  <p className="text-xs text-muted-foreground">
                    Day-rate total: {currencySymbol}
                    {dayTotal.toLocaleString()}
                    {input.labour.contractor_fee_type === "percent"
                      ? `, plus ${input.labour.contractor_fee_percent ?? 0}% contractor's fee on the job`
                      : ""}
                  </p>
                  {skipped.map((r) => (
                    <p key={r.role} className="text-xs text-muted-foreground">
                      {r.note}
                    </p>
                  ))}
                </>
              );
            })()}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
