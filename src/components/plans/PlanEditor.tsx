/**
 * Edit a design plan, room by room.
 *
 * The plan is not a picture with numbers printed on it: it is a room schedule
 * that happens to be drawn. So the editor edits the schedule and everything
 * downstream follows. Type a bedroom's width and the drawing redraws, the floor
 * area and the wall run move, the door schedule is recounted from the access
 * rules, and the price is recomputed by the same engines that price the
 * published plan, because they read the preset rebuilt from these rooms.
 *
 * Dimensions are the room's own, in metres, rounded to 50 mm. Nothing is
 * clamped silently: the minimum and maximum are stated on the page.
 */

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { RotateCcw } from "lucide-react";

import { planSvg } from "@/lib/plans/plan-svg";
import { planPrice } from "@/lib/plans/plan-pricing";
import { marketSampleResolver } from "@/lib/home/market-sample-rates";
import type { SampleRateResolver } from "@/lib/home/bungalow-sample";
import type { PlanSpecification } from "@/lib/plans/plan-presets";
import {
  editableRooms,
  editRoom,
  PLAN_ROOM_MAX_M,
  PLAN_ROOM_MIN_M,
} from "@/lib/plans/plan-edit";
import {
  PRESET_MIN_SERVICE_ROOM_M,
  minSideForRoom,
  presetGridFor,
} from "@/lib/plans/preset-document";
import { DraftNumberField } from "./DraftNumberField";
import { presetBuildToRoofPatch } from "@/lib/measurement/template-engine-inputs";
import { planSeed } from "@/lib/plans/plan-handoff";
import { useMarket } from "@/lib/international/market-context";
import { planCurrencySymbol } from "@/lib/plans/plan-pricing";
import {
  formatArea,
  formatLength,
  CONVERSIONS,
  getStoredUnitSystem,
  inputUnitLabel,
  metresToInput,
} from "@/lib/international/units-display";

interface PlanEditorProps {
  plan: PlanSpecification;
  marketCode: string;
}

const money = (value: number, symbol: string) =>
  `${symbol}${Math.round(value).toLocaleString("en-NG")}`;

export default function PlanEditor({ plan, marketCode }: PlanEditorProps) {
  const { market } = useMarket();
  const [edited, setEdited] = useState<PlanSpecification>(plan);

  // The published plan, so a visitor can always get back to it.
  const changed =
    edited.floorAreaM2 !== plan.floorAreaM2 ||
    edited.rooms.some(
      (room, index) =>
        room.lengthM !== plan.rooms[index]?.lengthM ||
        room.widthM !== plan.rooms[index]?.widthM,
    );

  const rooms = useMemo(() => editableRooms(edited), [edited]);
  const svg = useMemo(
    () =>
      planSvg(edited.geometry, {
        title: edited.name,
        subtitle: `${edited.typeLabel} · ${edited.tier}`,
        widthM: edited.footprint.lengthM,
        depthM: edited.footprint.widthM,
        totalAreaM2: edited.floorAreaM2,
        units: getStoredUnitSystem(),
      }),
    [edited],
  );
  // The market's recorded prices, so an edited plan is priced from the same
  // book the gallery used rather than from the bundled fallback alone.
  const [rates, setRates] = useState<SampleRateResolver | null>(null);
  useEffect(() => {
    let alive = true;
    setRates(null);
    marketSampleResolver(marketCode).then((resolver) => {
      if (alive) setRates(() => resolver);
    });
    return () => {
      alive = false;
    };
  }, [marketCode]);
  const price = useMemo(
    () => planPrice(edited, marketCode, { fresh: true, rates }),
    [edited, marketCode, rates],
  );
  const publishedPrice = useMemo(
    () => planPrice(plan, marketCode, { rates }),
    [plan, marketCode, rates],
  );
  /**
   * A price carries its own symbol. Falling back to naira put a naira sign in
   * front of a US or UK plan, so an unknown currency falls back to the visitor's
   * market symbol and then to nothing at all rather than to another market's.
   */
  const symbol = planCurrencySymbol({
    priceSymbol: price?.symbol,
    publishedSymbol: publishedPrice?.symbol,
    marketCode: marketCode || market.marketCode,
  });

  /**
   * The field shows the visitor's unit and the document stores metres, so the
   * typed number is converted on the way in. An imperial visitor typing 13 ft
   * stores 3.96 m rather than 13 m.
   */
  // Typed in the visitor's unit and stored in metres, without the 10 mm
  // rounding of the shared converter: a size typed in feet is snapped to the
  // inch instead, so 12 ft reads back as 12, not 11.98.
  const set = (index: number, key: "lengthM" | "widthM", value: number) => {
    const system = getStoredUnitSystem();
    const metres = system === "imperial" ? value / CONVERSIONS.M_TO_FT : value;
    setEdited((current) =>
      editRoom(current, index, { [key]: metres }, presetGridFor(system)),
    );
  };

  // The estimator reads a preset, so the edited rooms are handed over as the
  // patch that seeds it: what the visitor measured here is what gets priced.
  const handoff = {
    ...presetBuildToRoofPatch(edited.preset, marketCode, "m"),
    // The drawn footprint, storey height and roof, exactly as the plan link
    // seeds them, so the published values are not laid back over the edit.
    ...planSeed(edited, marketCode),
  } as Record<string, unknown>;

  return (
    <div className="mt-4 space-y-4 border-t border-border pt-4 dark:border-white/10">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
          Edit the plan
        </p>
        <p className="text-xs text-muted-foreground">
          Rooms are measured in{" "}
          {getStoredUnitSystem() === "imperial" ? "feet" : "metres"},{" "}
          {formatLength(PLAN_ROOM_MIN_M, getStoredUnitSystem())} (
          {formatLength(PRESET_MIN_SERVICE_ROOM_M, getStoredUnitSystem())} for
          corridors, stores and wet rooms) to{" "}
          {formatLength(PLAN_ROOM_MAX_M, getStoredUnitSystem())}, rounded to{" "}
          {getStoredUnitSystem() === "imperial" ? "the inch" : "50 mm"}.
        </p>
      </div>

      <div
        className="overflow-hidden rounded-lg border border-border bg-white dark:border-white/10"
        // The drawing is generated here from the rooms above, never pasted in.
        dangerouslySetInnerHTML={{ __html: svg }}
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Floor area</dt>
            <dd className="font-semibold tabular-nums text-foreground">
              {formatArea(edited.floorAreaM2, getStoredUnitSystem())}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Rooms</dt>
            <dd className="font-semibold tabular-nums text-foreground">
              {edited.roomCount} +{" "}
              {formatArea(edited.circulationAreaM2, getStoredUnitSystem())}{" "}
              circulation
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Footprint</dt>
            <dd className="font-semibold tabular-nums text-foreground">
              {formatLength(edited.footprint.lengthM, getStoredUnitSystem())} ×{" "}
              {formatLength(edited.footprint.widthM, getStoredUnitSystem())}
            </dd>
          </div>
        </dl>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Doors and windows</dt>
            <dd className="font-semibold tabular-nums text-foreground">
              {edited.rooms.reduce((total, room) => total + room.doors, 0)}{" "}
              doors ,{" "}
              {edited.rooms.reduce((total, room) => total + room.windows, 0)}{" "}
              windows
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Priced by the engines</dt>
            <dd className="font-semibold tabular-nums text-foreground">
              {price ? money(price.total, symbol) : "Not priced in this market"}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted-foreground">Per m²</dt>
            <dd className="font-semibold tabular-nums text-foreground">
              {price ? money(price.perM2, symbol) : "—"}
            </dd>
          </div>
        </dl>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">
            Room dimensions for {edited.name}, editable
          </caption>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
              <th scope="col" className="py-1 pr-3 font-semibold">
                Room
              </th>
              <th scope="col" className="py-1 pr-3 font-semibold">
                Length (m)
              </th>
              <th scope="col" className="py-1 pr-3 font-semibold">
                Width (m)
              </th>
              <th scope="col" className="py-1 text-right font-semibold">
                Area
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border dark:divide-white/10">
            {rooms.map((room) => (
              <tr key={`${room.index}-${room.name}`}>
                <th scope="row" className="py-1.5 pr-3 text-left font-normal">
                  <span className="text-foreground">{room.name}</span>
                  {room.circulation ? (
                    <span className="ml-2 text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                      circulation
                    </span>
                  ) : null}
                </th>
                <td className="py-1.5 pr-3">
                  <label
                    className="sr-only"
                    htmlFor={`len-${edited.id}-${room.index}`}
                  >
                    {room.name} length in{" "}
                    {inputUnitLabel() === "ft" ? "feet" : "metres"}
                  </label>
                  <DraftNumberField
                    id={`len-${edited.id}-${room.index}`}
                    min={metresToInput(minSideForRoom(room))}
                    max={metresToInput(PLAN_ROOM_MAX_M)}
                    value={metresToInput(room.lengthM)}
                    onCommit={(value) => set(room.index, "lengthM", value)}
                    className="w-20 rounded border border-border bg-background px-2 py-1 tabular-nums text-foreground"
                  />
                </td>
                <td className="py-1.5 pr-3">
                  <label
                    className="sr-only"
                    htmlFor={`wid-${edited.id}-${room.index}`}
                  >
                    {room.name} width in{" "}
                    {inputUnitLabel() === "ft" ? "feet" : "metres"}
                  </label>
                  <DraftNumberField
                    id={`wid-${edited.id}-${room.index}`}
                    min={metresToInput(minSideForRoom(room))}
                    max={metresToInput(PLAN_ROOM_MAX_M)}
                    value={metresToInput(room.widthM)}
                    onCommit={(value) => set(room.index, "widthM", value)}
                    className="w-20 rounded border border-border bg-background px-2 py-1 tabular-nums text-foreground"
                  />
                </td>
                <td className="py-1.5 text-right tabular-nums text-muted-foreground">
                  {formatArea(
                    edited.rooms[room.index]?.areaM2 ?? 0,
                    getStoredUnitSystem(),
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Link
          to={`/build-to-roof-estimator?plan=${edited.id}&type=${edited.typeKey}`}
          state={{ mathematicalElevationPatch: handoff }}
          className="text-xs font-semibold uppercase tracking-[0.1em] text-brand-purple hover:underline"
        >
          Open in the estimator with these rooms
        </Link>
        {changed ? (
          <button
            type="button"
            onClick={() => setEdited(plan)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground hover:underline"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            Reset to the published plan
          </button>
        ) : null}
        {market ? (
          <span className="text-[11px] text-muted-foreground">
            Priced in {market.currencyCode} for {market.countryName}
          </span>
        ) : null}
      </div>
    </div>
  );
}
