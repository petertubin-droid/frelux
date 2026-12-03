import { parapetFasciaCalculatorGuide } from "@/content/calculator-guides/parapet-fascia-calculator";
/**
 * Parapet & Concrete Fascia Calculator page.
 *
 * The page owns the inputs and the buyer's own supplier rates; the engine owns
 * every number. The geometry summary under the inputs is computed by the same
 * function the priced run uses, so what a reader sees while typing cannot
 * disagree with the estimate they then print.
 *
 * Three typologies are offered because they are three different bills of
 * quantity, not three skins on the same one: blockwork buys blocks and mortar,
 * a cast parapet buys concrete, steel and formwork, and a precast parapet buys
 * panels and fixings.
 */

import { useMemo, useState } from "react";
import {
  DEFAULT_PARAPET_FASCIA_RULES,
  FASCIA_TYPOLOGY_LABELS,
  PARAPET_PROFILES,
  PARAPET_TYPOLOGY_LABELS,
  calculateParapetFascia,
  parapetGeometry,
  parseParapetFasciaRules,
  type FasciaTypology,
  type ParapetFasciaInput,
  type ParapetTypology,
} from "@/lib/estimation/parapet-fascia-engine";
import type { SpecialtyResult } from "@/lib/estimation/specialty";
import type { ConcreteMixKey } from "@/lib/estimation/german-floor";
import {
  mergePriceOverrides,
  useSpecialtyPrices,
} from "@/components/calculators/useSpecialtyPrices";
import SpecialtyCalculatorShell from "@/components/calculators/SpecialtyCalculatorShell";
import {
  FieldGroup,
  NumberField,
  SelectField,
} from "@/components/calculators/SpecialtyFields";
import UnitToggle from "@/components/measurement/UnitToggle";
import { track } from "@/lib/analytics";
import { useMarket } from "@/lib/international/market-context";
import { usePriceBook } from "@/lib/pricing/price-book-context";
import { applyPriceBook } from "@/lib/pricing/price-book";
import { unitShortLabel, unitToMeters } from "@/lib/utils";
import type { Unit } from "@/types";
import { MASONRY_UNITS, type MasonryUnitKey } from "@/config/masonry-units";

const MIX_OPTIONS: { value: ConcreteMixKey; label: string }[] = [
  { value: "1:1.5:3", label: "1:1.5:3 (about C25)" },
  { value: "1:2:4", label: "1:2:4 (about C20, usual)" },
  { value: "1:3:6", label: "1:3:6 (about C10, lean)" },
];

const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

export default function ParapetFasciaCalculator() {
  const { priceMap, ruleRows, bookSummary } =
    useSpecialtyPrices("parapet_fascia");
  const { marketCode } = useMarket();
  const { resolve } = usePriceBook();
  const priceCurrency = useMarket().market?.currencyCode ?? "NGN";
  const bookRates = resolve(priceCurrency).rates;

  // A parapet is measured on site in the visitor's unit; the engine takes metres.
  const [unit, setUnit] = useState<Unit>("meters");
  const [length, setLength] = useState("10");
  const [height, setHeight] = useState("1");
  const [typology, setTypology] = useState<ParapetTypology>("masonry");
  const [blockKey, setBlockKey] = useState<MasonryUnitKey>("ng-block-9");
  const [thicknessMm, setThicknessMm] = useState("");
  const [mixKey, setMixKey] = useState<ConcreteMixKey>("1:2:4");
  const [steelKg, setSteelKg] = useState("");
  const [coping, setCoping] = useState("yes");
  const [copingProjection, setCopingProjection] = useState("25");
  const [renderFaces, setRenderFaces] = useState("0");
  const [dpc, setDpc] = useState("yes");
  const [fasciaType, setFasciaType] = useState<FasciaTypology>("none");
  const [fasciaDepth, setFasciaDepth] = useState("250");
  const [fasciaWidth, setFasciaWidth] = useState("150");
  const [jointSpacing, setJointSpacing] = useState("6");
  const [panelLength, setPanelLength] = useState("1.2");
  const [wastagePct, setWastagePct] = useState("5");
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [result, setResult] = useState<SpecialtyResult | null>(null);

  const rules = useMemo(() => parseParapetFasciaRules(ruleRows), [ruleRows]);
  const prices = useMemo(
    () => mergePriceOverrides(applyPriceBook(priceMap, bookRates), overrides),
    [priceMap, overrides, bookRates],
  );

  const lengthM = unitToMeters(Number(length), unit);
  const heightM = unitToMeters(Number(height), unit);
  const profile = PARAPET_PROFILES[typology];

  const input: ParapetFasciaInput = {
    length_m: lengthM,
    height_m: heightM,
    typology,
    marketCode,
    block_key: blockKey,
    thickness_mm: thicknessMm.trim() === "" ? null : Number(thicknessMm),
    mix_key: mixKey,
    steel_kg_per_m3: steelKg.trim() === "" ? null : Number(steelKg),
    coping_included: coping === "yes",
    coping_projection_mm:
      copingProjection.trim() === "" ? 0 : Number(copingProjection),
    coping_thickness_mm: 75,
    dpc_included: dpc === "yes",
    render_faces: renderFaces === "2" ? 2 : renderFaces === "1" ? 1 : 0,
    fascia_typology: fasciaType,
    fascia_depth_mm: fasciaDepth.trim() === "" ? null : Number(fasciaDepth),
    fascia_width_mm: fasciaWidth.trim() === "" ? null : Number(fasciaWidth),
    movement_joint_spacing_m:
      jointSpacing.trim() === "" ? null : Number(jointSpacing),
    wastage: wastagePct.trim() === "" ? null : Number(wastagePct) / 100,
    panel_length_m: panelLength.trim() === "" ? null : Number(panelLength),
  };

  const preview = useMemo(() => {
    if (!Number.isFinite(lengthM) || lengthM <= 0) return null;
    if (!Number.isFinite(heightM) || heightM <= 0) return null;
    return parapetGeometry(input, rules);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    lengthM,
    heightM,
    typology,
    blockKey,
    thicknessMm,
    coping,
    copingProjection,
    fasciaType,
    fasciaDepth,
    fasciaWidth,
    jointSpacing,
    panelLength,
    marketCode,
    rules,
  ]);

  const run = () => {
    const res = calculateParapetFascia(input, rules, prices);
    setResult(res);
    track("calculator_completed", {
      calculator: "parapet_fascia",
      typology,
      incomplete: res.incomplete,
      lines: res.lines.length,
    });
  };

  const resetInputs = () => {
    setLength("10");
    setHeight("1");
    setTypology("masonry");
    setBlockKey("ng-block-9");
    setThicknessMm("");
    setMixKey("1:2:4");
    setSteelKg("");
    setCoping("yes");
    setCopingProjection("25");
    setRenderFaces("0");
    setDpc("yes");
    setFasciaType("none");
    setFasciaDepth("250");
    setFasciaWidth("150");
    setJointSpacing("6");
    setPanelLength("1.2");
    setWastagePct("5");
    setOverrides({});
    setResult(null);
  };

  const masonryUnits = Object.values(MASONRY_UNITS);

  return (
    <SpecialtyCalculatorShell
      guide={parapetFasciaCalculatorGuide}
      onReset={resetInputs}
      methodology="parapet-fascia"
      calculatorType="parapet_fascia"
      routePath="/parapet-fascia-calculator"
      limitations={[
        "This is a material takeoff, not a structural design. Parapet height, stem thickness, anchorage to the slab and the reinforcement schedule are engineering decisions, and wind uplift is what usually governs a parapet.",
        "Scaffold, edge protection, lifting plant, mastic and backing rod for movement joints, and the waterproofing upstand are outside the shopping list.",
        "A precast parapet is priced per panel only where you enter the supplier's rate. The engine will not guess a panel price, and the line stays unpriced until you do.",
      ]}
      result={result}
      onRun={run}
      priceOverrides={overrides}
      onPriceOverride={(slug, value) =>
        setOverrides((prev) => ({ ...prev, [slug]: value }))
      }
      bookSummary={bookSummary}
      quoteTitle="FRELUX Parapet & Fascia Estimate"
      quoteFooter="Indicative material takeoff, not a structural design. Confirm parapet height, anchorage and reinforcement with a structural engineer before you build."
      crossLinks={[
        {
          label: "Concrete slab takeoff",
          to: "/concrete-takeoff-calculator",
          description:
            "The slab the parapet stands on: volume, cement, sand and aggregate from your own mix.",
        },
        {
          label: "Soffit, fascia and gutter",
          to: "/rainwater-gutter-soffit-cost-estimator",
          description:
            "The roof edge below the parapet, including fascia boards and gutter runs.",
        },
        {
          label: "Fence block calculator",
          to: "/fence-block-calculator",
          description:
            "The same blockwork arithmetic applied to a perimeter wall.",
        },
      ]}
      inputs={
        <>
          <FieldGroup title="Parapet">
            <SelectField
              label="How is the parapet built?"
              value={typology}
              onChange={(v) => setTypology(v as ParapetTypology)}
              options={Object.entries(PARAPET_TYPOLOGY_LABELS).map(
                ([value, label]) => ({ value, label }),
              )}
              hint={profile.summary}
            />
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <NumberField
                  label="Parapet run"
                  value={length}
                  onChange={setLength}
                  unit={unitShortLabel(unit)}
                  required
                />
              </div>
              <UnitToggle value={unit} onChange={setUnit} />
            </div>
            <NumberField
              label="Height above the roof or deck"
              value={height}
              onChange={setHeight}
              unit={unitShortLabel(unit)}
              hint="The visible height of the parapet, not including any upstand below the waterproofing."
              required
            />
            {typology === "masonry" ? (
              <SelectField
                label="Block or brick"
                value={blockKey}
                onChange={(v) => setBlockKey(v as MasonryUnitKey)}
                options={masonryUnits.map((u) => ({
                  value: u.key,
                  label: `${u.label} (${Math.round(u.thicknessM * 1000)} mm)`,
                }))}
                hint="The wall thickness follows the unit you choose unless you state one below."
              />
            ) : null}
            <NumberField
              label="Stem thickness"
              value={thicknessMm}
              onChange={setThicknessMm}
              unit="mm"
              placeholder={String(profile.defaultThicknessMm)}
              help="stem-thickness"
              hint={`Leave blank to use the usual ${profile.defaultThicknessMm} mm for this typology.`}
            />
          </FieldGroup>

          {typology === "reinforced_concrete" ? (
            <FieldGroup title="Concrete">
              <SelectField
                label="Mix"
                value={mixKey}
                onChange={(v) => setMixKey(v as ConcreteMixKey)}
                options={MIX_OPTIONS}
              />
              <NumberField
                label="Steel content"
                value={steelKg}
                onChange={setSteelKg}
                unit="kg/m³"
                placeholder={String(
                  DEFAULT_PARAPET_FASCIA_RULES.steel_kg_per_m3,
                )}
                hint="Replace this with the engineer's schedule where one exists. The default is an assumption, not a design."
                help="steel-content"
              />
            </FieldGroup>
          ) : null}

          {typology === "precast_panel" ? (
            <FieldGroup title="Panels">
              <NumberField
                label="Panel length"
                value={panelLength}
                onChange={setPanelLength}
                unit="m"
                hint="Panels are counted as whole units, so the run is rounded up."
              />
            </FieldGroup>
          ) : null}

          <FieldGroup title="Finishes and protection">
            <SelectField
              label="Concrete coping on top?"
              value={coping}
              onChange={setCoping}
              options={YES_NO}
              hint="A coping sheds water off the top of the wall, which is where most parapets start to fail."
            />
            {coping === "yes" ? (
              <NumberField
                label="Coping projection each side"
                value={copingProjection}
                onChange={setCopingProjection}
                unit="mm"
                help="coping-projection"
              />
            ) : null}
            <SelectField
              label="Render"
              value={renderFaces}
              onChange={setRenderFaces}
              options={[
                { value: "0", label: "No render" },
                { value: "1", label: "One face" },
                { value: "2", label: "Both faces" },
              ]}
            />
            {typology === "masonry" ? (
              <SelectField
                label="Damp proof course at the base?"
                value={dpc}
                onChange={setDpc}
                options={YES_NO}
              />
            ) : null}
            <NumberField
              label="Movement joints at"
              value={jointSpacing}
              onChange={setJointSpacing}
              unit="m centres"
              hint="Leave blank for none. Sealant and backing rod are not priced."
              help="movement-joints"
            />
            <NumberField
              label="Waste allowance"
              value={wastagePct}
              onChange={setWastagePct}
              unit="%"
              hint="Breakage, cutting and site loss. Five percent is the usual allowance."
              help="waste-allowance"
            />
          </FieldGroup>

          <FieldGroup title="Concrete fascia">
            <SelectField
              label="Fascia at the slab edge"
              value={fasciaType}
              onChange={(v) => setFasciaType(v as FasciaTypology)}
              options={Object.entries(FASCIA_TYPOLOGY_LABELS).map(
                ([value, label]) => ({ value, label }),
              )}
            />
            {fasciaType !== "none" ? (
              <>
                <NumberField
                  label="Fascia depth"
                  value={fasciaDepth}
                  onChange={setFasciaDepth}
                  unit="mm"
                />
                <NumberField
                  label="Fascia width"
                  value={fasciaWidth}
                  onChange={setFasciaWidth}
                  unit="mm"
                  hint="The slab edge thickness the beam wraps."
                />
              </>
            ) : null}
          </FieldGroup>
        </>
      }
      notes={
        preview ? (
          <div className="space-y-2 text-sm">
            <p className="font-medium text-foreground">
              Geometry this estimate is built on
            </p>
            <ul className="space-y-1 text-muted-foreground">
              <li>
                Face area: {preview.face_area_m2} m² on one side,{" "}
                {preview.both_faces_m2} m² both faces
              </li>
              <li>
                Stem: {preview.thickness_mm} mm thick
                {preview.stem_volume_m3 > 0
                  ? `, ${preview.stem_volume_m3} m³ of concrete`
                  : " (blockwork, no site concrete)"}
              </li>
              {preview.coping_length_m > 0 ? (
                <li>
                  Coping: {preview.coping_length_m} m,{" "}
                  {preview.coping_volume_m3} m³
                </li>
              ) : (
                <li>Coping: none counted</li>
              )}
              {preview.fascia_length_m > 0 ? (
                <li>
                  Fascia: {preview.fascia_length_m} m
                  {preview.fascia_volume_m3 > 0
                    ? `, ${preview.fascia_volume_m3} m³`
                    : " (precast)"}
                </li>
              ) : null}
              {preview.panels > 0 ? <li>Panels: {preview.panels}</li> : null}
              {preview.movement_joints > 0 ? (
                <li>Movement joints: {preview.movement_joints}</li>
              ) : null}
              <li>
                Standard cited: {preview.standard.code} —{" "}
                {preview.standard.geography}
              </li>
            </ul>
            <p className="text-xs text-muted-foreground">
              {profile.unitRateNote}
            </p>
          </div>
        ) : null
      }
    />
  );
}
