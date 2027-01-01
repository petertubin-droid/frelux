/**
 * The embeddable calculator with a selector: blocks, concrete, plaster and
 * paving in one frame.
 *
 * The block calculator is the existing widget, mounted unchanged. The other
 * three are small forms over the same engines the FRELUX pages run
 * (`calculateConcreteTakeoff`, `calculatePlasteringTakeoff`,
 * `calculatePavingTakeoff`), so the frame and the site cannot disagree.
 *
 * Every panel stays mounted once opened, so a reader can switch away and back
 * without losing what they typed. The host alone reports the frame's height.
 */
import { mountBlockCalculator, type MountOptions } from "./block-calculator";
import {
  EMBED_CALCULATORS,
  EMBED_HEIGHT_MESSAGE,
  attributionUrl,
  normalizeAccent,
  resolveEmbedCalc,
  resolveEmbedCalcs,
  resolveEmbedMarket,
  textOnAccent,
  type EmbedCalculatorKey,
} from "./embed-config";
import { calculateConcreteTakeoff } from "@/lib/estimation/advanced-takeoff-engine";
import {
  calculatePlasteringTakeoff,
  type PlasterApplicationType,
} from "@/lib/estimation/plastering-standalone-engine";
import { calculatePavingTakeoff } from "@/lib/estimation/paving-standalone-engine";
import { CEMENT_BAG_KG } from "@/config/cement-bag";
import { MASONRY_MARKET_REGISTRY } from "@/lib/estimation/masonry-standalone-engine";

type Unit = "m" | "ft";
const IMPERIAL_MARKETS = new Set(["US"]);
const FT = 0.3048;
const IN = 0.0254;
const FT2 = FT * FT;
const M3_TO_YD3 = 1.307950619;

export const CONCRETE_MIXES: Record<string, [number, number, number]> = {
  "1:1.5:3": [1, 1.5, 3],
  "1:2:4": [1, 2, 4],
  "1:3:6": [1, 3, 6],
};

export type FieldError = { field: string; message: string };
export interface PanelResult {
  errors: FieldError[];
  items: Array<{ label: string; value: string; note?: string }>;
  notes: string[];
}

const fmt = (value: number, digits = 2) => value.toLocaleString("en", { maximumFractionDigits: digits });

/** Reads one typed number with a plain reason when it cannot be used. */
function readNumber(
  raw: Record<string, string>,
  errors: FieldError[],
  field: string,
  label: string,
  min: number,
  max: number,
  fallback?: number,
): number {
  const text = (raw[field] ?? "").trim();
  if (text === "") {
    if (fallback !== undefined) return fallback;
    errors.push({ field, message: `Enter the ${label}.` });
    return 0;
  }
  const value = Number(text.replace(/\s/g, "").replace(",", "."));
  if (!Number.isFinite(value)) {
    errors.push({ field, message: `The ${label} must be a number.` });
    return 0;
  }
  if (value < min || value > max || (min === 0 && value <= 0 && fallback === undefined)) {
    errors.push({
      field,
      message: value <= 0 && fallback === undefined
        ? `The ${label} must be more than 0.`
        : `The ${label} must be between ${min} and ${max.toLocaleString("en")}.`,
    });
    return 0;
  }
  return value;
}

export function bagKgFor(market: string): number {
  return CEMENT_BAG_KG[resolveEmbedMarket(market)] ?? 50;
}

/** Concrete for a rectangular slab, footing or pad. */
export function computeConcrete(raw: Record<string, string>, market: string, unit: Unit): PanelResult {
  const errors: FieldError[] = [];
  const lu = unit === "ft" ? "ft" : "m";
  const du = unit === "ft" ? "in" : "mm";
  const length = readNumber(raw, errors, "length", `length (${lu})`, 0, unit === "ft" ? 3300 : 1000);
  const width = readNumber(raw, errors, "width", `width (${lu})`, 0, unit === "ft" ? 3300 : 1000);
  const depth = readNumber(raw, errors, "depth", `thickness (${du})`, 0, unit === "ft" ? 120 : 3000);
  const waste = readNumber(raw, errors, "waste", "allowance (%)", 0, 50, 5);
  const mix = CONCRETE_MIXES[raw.mix] ?? CONCRETE_MIXES["1:2:4"];
  if (errors.length) return { errors, items: [], notes: [] };
  const bag = bagKgFor(market);
  const result = calculateConcreteTakeoff({
    elementType: "slab",
    lengthM: unit === "ft" ? length * FT : length,
    widthM: unit === "ft" ? width * FT : width,
    depthM: unit === "ft" ? depth * IN : depth / 1000,
    cementParts: mix[0],
    sandParts: mix[1],
    aggregateParts: mix[2],
    wastePercent: waste,
    cementBagMassKg: bag,
  });
  if (!result.ok || !result.data) {
    return { errors: result.errors.map((message) => ({ field: "length", message })), items: [], notes: [] };
  }
  const d = result.data;
  const yd = unit === "ft" ? ` (${fmt(d.volumeWithWasteM3 * M3_TO_YD3)} yd³)` : "";
  return {
    errors: [],
    items: [
      { label: "Concrete to order", value: `${fmt(d.volumeWithWasteM3)} m³${yd}`, note: `${fmt(d.concreteVolumeM3)} m³ net plus ${fmt(waste, 1)}% allowance.` },
      { label: `Cement (${fmt(bag, 2)} kg bags)`, value: `${d.cementBagsToBuy} bags`, note: `Site-mixed at ${mix.join(":")}.` },
      { label: "Sand", value: `${fmt(d.sandM3)} m³` },
      { label: "Coarse aggregate", value: `${fmt(d.aggregateM3)} m³` },
    ],
    notes: [
      "Quantities for a plain rectangular pour. Reinforcement, formwork and the mix grade the design calls for are not included; a structural element needs an engineer's specification.",
    ],
  };
}

export const PLASTER_TYPES: Array<[PlasterApplicationType, string]> = [
  ["internal_plaster", "Inside walls"],
  ["external_render", "Outside render"],
  ["ceiling_plaster", "Ceiling"],
  ["waterproof_render", "Waterproof render"],
];

/** Cement and sand plaster or render for an area of wall. */
export function computePlaster(raw: Record<string, string>, market: string, unit: Unit): PanelResult {
  const errors: FieldError[] = [];
  const au = unit === "ft" ? "ft²" : "m²";
  const area = readNumber(raw, errors, "area", `area to plaster (${au})`, 0, unit === "ft" ? 1_000_000 : 100_000);
  const thickness = readNumber(raw, errors, "thickness", "thickness (mm)", 3, 50, 0);
  const waste = readNumber(raw, errors, "waste", "allowance (%)", 0, 50, 5);
  const type = (PLASTER_TYPES.find(([k]) => k === raw.type)?.[0] ?? "internal_plaster") as PlasterApplicationType;
  const coats = raw.coats === "2" ? 2 : 1;
  if (errors.length) return { errors, items: [], notes: [] };
  const r = calculatePlasteringTakeoff({
    marketCode: resolveEmbedMarket(market),
    surfaceAreaM2: unit === "ft" ? area * FT2 : area,
    applicationType: type,
    thicknessMm: thickness > 0 ? thickness : undefined,
    coats,
    wastePercent: waste,
  });
  const items: PanelResult["items"] = [
    { label: "Area", value: `${fmt(r.totalAreaM2)} m²`, note: `${r.thicknessMm} mm, ${r.coats} coat${r.coats === 1 ? "" : "s"}, mix ${r.mixRatio}.` },
    { label: `Cement (${fmt(r.cementBagWeightKg, 2)} kg bags)`, value: `${r.cementBagsRequired} bags` },
    { label: "Sand", value: `${fmt(r.sandVolumeM3)} m³`, note: `About ${fmt(r.sandWeightTonnes)} tonnes.` },
    { label: "Water", value: `${fmt(r.waterLiters, 0)} litres` },
  ];
  if (r.bondingAgentLiters) items.push({ label: "Bonding agent", value: `${fmt(r.bondingAgentLiters, 1)} litres` });
  return {
    errors: [],
    items,
    notes: [...r.warnings, "Quantities only. Surface preparation, beads and mesh are not included."],
  };
}

export const PAVING_PATTERNS: Array<[string, string]> = [
  ["running", "Stretcher bond"],
  ["herringbone", "Herringbone"],
  ["basketweave", "Basketweave"],
];

/** Pavers, bedding and jointing sand and sub-base for an area. */
export function computePaving(raw: Record<string, string>, market: string, unit: Unit): PanelResult {
  const errors: FieldError[] = [];
  const au = unit === "ft" ? "ft²" : "m²";
  const area = readNumber(raw, errors, "area", `area to pave (${au})`, 0, unit === "ft" ? 1_000_000 : 100_000);
  const length = readNumber(raw, errors, "paverLength", "paver length (mm)", 20, 2000, 200);
  const width = readNumber(raw, errors, "paverWidth", "paver width (mm)", 20, 2000, 100);
  const subbase = readNumber(raw, errors, "subbase", "sub-base depth (mm)", 0, 1000, 150);
  const pattern = (PAVING_PATTERNS.find(([k]) => k === raw.pattern)?.[0] ?? "running") as "running" | "herringbone" | "basketweave";
  if (errors.length) return { errors, items: [], notes: [] };
  const r = calculatePavingTakeoff({
    marketCode: resolveEmbedMarket(market),
    areaM2: unit === "ft" ? area * FT2 : area,
    paverLengthMm: length,
    paverWidthMm: width,
    layingPattern: pattern,
    subbaseDepthMm: subbase,
  });
  return {
    errors: [],
    items: [
      { label: "Pavers", value: `${r.paversRequired.toLocaleString("en")}`, note: `${length} × ${width} mm, ${r.paverWastePercent}% for cuts.` },
      { label: "Bedding sand", value: `${fmt(r.beddingSandVolumeM3)} m³`, note: `About ${fmt(r.beddingSandTonnes)} tonnes, loose.` },
      { label: "Jointing sand", value: `${fmt(r.jointingSandKg, 0)} kg` },
      { label: "Sub-base", value: `${fmt(r.subbaseTonnes)} tonnes`, note: `${fmt(r.looseSubbaseVolumeM3)} m³ loose for ${subbase} mm compacted.` },
    ],
    notes: ["Planning quantities. Ground conditions and traffic decide the real sub-base depth."],
  };
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, text?: string) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

interface FieldSpec {
  name: string;
  label: (unit: Unit) => string;
  placeholder?: (unit: Unit) => string;
  hint?: string;
  choices?: Array<[string, string]>;
  value?: string;
}

const PANELS: Record<
  Exclude<EmbedCalculatorKey, "blocks">,
  { intro: (country: string) => string; fields: FieldSpec[]; compute: typeof computeConcrete }
> = {
  concrete: {
    intro: (country) => `Concrete, cement bags, sand and stone for a slab or pad in ${country}.`,
    fields: [
      { name: "length", label: (u) => `Length (${u})`, placeholder: (u) => (u === "ft" ? "e.g. 20" : "e.g. 6") },
      { name: "width", label: (u) => `Width (${u})`, placeholder: (u) => (u === "ft" ? "e.g. 12" : "e.g. 4") },
      { name: "depth", label: (u) => `Thickness (${u === "ft" ? "in" : "mm"})`, placeholder: (u) => (u === "ft" ? "e.g. 4" : "e.g. 150") },
      { name: "mix", label: () => "Mix (cement : sand : stone)", choices: Object.keys(CONCRETE_MIXES).map((k) => [k, k]), value: "1:2:4" },
      { name: "waste", label: () => "Allowance (%)", placeholder: () => "5", hint: "For spillage and uneven ground. Leave blank for 5%." },
    ],
    compute: computeConcrete,
  },
  plaster: {
    intro: (country) => `Cement, sand and water to plaster or render walls in ${country}.`,
    fields: [
      { name: "area", label: (u) => `Area to plaster (${u === "ft" ? "ft²" : "m²"})`, placeholder: (u) => (u === "ft" ? "e.g. 1100" : "e.g. 100"), hint: "Wall area with doors and windows taken off." },
      { name: "type", label: () => "Where", choices: PLASTER_TYPES, value: "internal_plaster" },
      { name: "coats", label: () => "Coats", choices: [["1", "One coat"], ["2", "Two coats"]], value: "1" },
      { name: "thickness", label: () => "Thickness (mm)", placeholder: () => "usual for the job", hint: "Leave blank for the usual thickness for where it goes." },
      { name: "waste", label: () => "Allowance (%)", placeholder: () => "5" },
    ],
    compute: computePlaster,
  },
  paving: {
    intro: (country) => `Pavers, sand and sub-base for a drive, path or patio in ${country}.`,
    fields: [
      { name: "area", label: (u) => `Area to pave (${u === "ft" ? "ft²" : "m²"})`, placeholder: (u) => (u === "ft" ? "e.g. 400" : "e.g. 40") },
      { name: "pattern", label: () => "Pattern", choices: PAVING_PATTERNS, value: "running" },
      { name: "paverLength", label: () => "Paver length (mm)", placeholder: () => "200" },
      { name: "paverWidth", label: () => "Paver width (mm)", placeholder: () => "100" },
      { name: "subbase", label: () => "Sub-base depth (mm)", placeholder: () => "150" },
    ],
    compute: computePaving,
  },
};

function mountFormPanel(
  root: HTMLElement,
  key: Exclude<EmbedCalculatorKey, "blocks">,
  market: string,
  startUnit: Unit,
) {
  const spec = PANELS[key];
  const meta = EMBED_CALCULATORS.find((c) => c.key === key)!;
  const country = MASONRY_MARKET_REGISTRY[market]?.countryName ?? market;
  let unit = startUnit;
  root.classList.add("fx");
  root.append(el("h1", { class: "fx-title" }, meta.title), el("p", { class: "fx-intro" }, spec.intro(country)));
  const form = el("form", { class: "fx-form", novalidate: "" });
  const summary = el("div", { class: "fx-errors", role: "alert", hidden: "" });
  const unitId = `fx-${key}-unit`;
  const unitWrap = el("div", { class: "fx-field" });
  const unitSelect = el("select", { id: unitId, name: "unit" });
  unitSelect.append(el("option", { value: "m" }, "Metres"), el("option", { value: "ft" }, "Feet"));
  unitSelect.value = unit;
  unitWrap.append(el("label", { for: unitId }, "Measure in"), unitSelect);
  form.append(summary, unitWrap);
  const inputs = new Map<string, { control: HTMLInputElement | HTMLSelectElement; label: HTMLLabelElement; err: HTMLParagraphElement; spec: FieldSpec }>();
  for (const f of spec.fields) {
    const id = `fx-${key}-${f.name}`;
    const wrap = el("div", { class: "fx-field" });
    const label = el("label", { for: id }, f.label(unit));
    let control: HTMLInputElement | HTMLSelectElement;
    if (f.choices) {
      control = el("select", { id, name: f.name });
      for (const [v, t] of f.choices) control.append(el("option", { value: v }, t));
      control.value = f.value ?? f.choices[0][0];
    } else {
      control = el("input", { id, name: f.name, inputmode: "decimal", autocomplete: "off", placeholder: f.placeholder?.(unit) ?? "" });
    }
    wrap.append(label, control);
    if (f.hint) {
      const hint = el("p", { id: `${id}-hint`, class: "fx-hint" }, f.hint);
      wrap.append(hint);
      control.setAttribute("aria-describedby", hint.id);
    }
    const err = el("p", { id: `${id}-error`, class: "fx-error", hidden: "" });
    wrap.append(err);
    form.append(wrap);
    inputs.set(f.name, { control, label, err, spec: f });
  }
  const submit = el("button", { type: "submit", class: "fx-submit" }, "Calculate");
  form.append(submit);
  const results = el("section", { class: "fx-results", "aria-label": "Results", "aria-live": "polite", hidden: "" });
  const credit = el("p", { class: "fx-credit" });
  const link = el("a", { href: attributionUrl(market, "iframe", key), target: "_blank", rel: "noopener" }, `Full ${meta.title.toLowerCase()} on FRELUX`);
  credit.append(link);
  root.append(form, results, credit);

  const relabel = () => {
    for (const { control, label, spec: f } of inputs.values()) {
      label.textContent = f.label(unit);
      if (control instanceof HTMLInputElement && f.placeholder) control.placeholder = f.placeholder(unit);
    }
  };
  unitSelect.addEventListener("change", () => {
    unit = unitSelect.value === "ft" ? "ft" : "m";
    relabel();
    // Figures for the other unit would now be wrong.
    results.hidden = true;
    results.textContent = "";
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const raw: Record<string, string> = {};
    for (const [name, { control }] of inputs) raw[name] = control.value;
    const out = spec.compute(raw, market, unit);
    for (const { control, err } of inputs.values()) {
      err.hidden = true;
      err.textContent = "";
      control.removeAttribute("aria-invalid");
    }
    summary.hidden = true;
    summary.textContent = "";
    if (out.errors.length) {
      results.hidden = true;
      summary.append(el("p", {}, "Check these and try again:"));
      const list = el("ul");
      for (const e of out.errors) {
        const field = inputs.get(e.field);
        if (field) {
          field.err.textContent = e.message;
          field.err.hidden = false;
          field.control.setAttribute("aria-invalid", "true");
          field.control.setAttribute("aria-describedby", [field.control.getAttribute("aria-describedby"), field.err.id].filter(Boolean).join(" "));
        }
        const li = el("li");
        li.append(el("a", { href: `#fx-${key}-${e.field}` }, e.message));
        list.append(li);
      }
      summary.append(list);
      summary.hidden = false;
      (inputs.get(out.errors[0].field)?.control ?? unitSelect).focus();
      return;
    }
    results.textContent = "";
    results.append(el("h2", {}, "You will need"));
    const dl = el("dl", { class: "fx-list" });
    for (const item of out.items) {
      const box = el("div", { class: "fx-item" });
      box.append(el("dt", {}, item.label), el("dd", {}, item.value));
      if (item.note) box.append(el("dd", { class: "fx-note" }, item.note));
      dl.append(box);
    }
    results.append(dl);
    for (const note of out.notes) results.append(el("p", { class: "fx-fine" }, note));
    results.hidden = false;
  });
}

export interface MultiMountOptions extends MountOptions {
  calcs?: readonly EmbedCalculatorKey[] | null;
  calc?: EmbedCalculatorKey | null;
}

export function mountEmbedCalculators(root: HTMLElement, options: MultiMountOptions = {}) {
  const market = resolveEmbedMarket(options.market);
  const calcs = resolveEmbedCalcs(options.calcs ?? null);
  let active = resolveEmbedCalc(options.calc ?? null, calcs);
  const unit: Unit = options.unit === "m" || options.unit === "ft" ? options.unit : IMPERIAL_MARKETS.has(market) ? "ft" : "m";

  root.textContent = "";
  root.classList.add("fxm");
  root.dataset.theme = options.theme ?? "light";
  const accent = normalizeAccent(options.accent);
  if (accent) {
    root.style.setProperty("--fx-accent", accent);
    root.style.setProperty("--fx-on-accent", textOnAccent(accent));
  }

  const nav = el("div", { class: "fx-picker", role: "group", "aria-label": "Calculator" });
  const buttons = new Map<EmbedCalculatorKey, HTMLButtonElement>();
  const panels = new Map<EmbedCalculatorKey, HTMLElement>();
  const blocks: Array<{ destroy: () => void }> = [];
  if (calcs.length > 1) {
    for (const key of calcs) {
      const meta = EMBED_CALCULATORS.find((c) => c.key === key)!;
      const button = el("button", { type: "button", class: "fx-pick", "aria-pressed": "false", "data-calc": key }, meta.label);
      button.addEventListener("click", () => show(key, true));
      buttons.set(key, button);
      nav.append(button);
    }
    root.append(nav);
  }

  function panelFor(key: EmbedCalculatorKey): HTMLElement {
    let panel = panels.get(key);
    if (panel) return panel;
    panel = el("div", { class: "fx-panel", "data-calc": key });
    root.append(panel);
    if (key === "blocks") {
      // The host reports the height, so the block widget posts nothing itself.
      blocks.push(mountBlockCalculator(panel, { ...options, market, postTarget: null }));
    } else {
      mountFormPanel(panel, key, market, unit);
    }
    panels.set(key, panel);
    return panel;
  }

  function show(key: EmbedCalculatorKey, focus = false) {
    active = key;
    const panel = panelFor(key);
    for (const [k, p] of panels) p.hidden = k !== key;
    for (const [k, b] of buttons) b.setAttribute("aria-pressed", String(k === key));
    if (focus) panel.querySelector<HTMLElement>("input, select")?.focus();
    reportHeight();
  }

  const target =
    options.postTarget !== undefined
      ? options.postTarget
      : typeof window !== "undefined" && window.parent !== window
        ? window.parent
        : null;
  let lastHeight = -1;
  function reportHeight() {
    if (!target) return;
    const h = Math.ceil(root.getBoundingClientRect().height || root.scrollHeight || 0);
    if (h === lastHeight) return;
    lastHeight = h;
    target.postMessage({ type: EMBED_HEIGHT_MESSAGE, height: h }, "*");
  }
  const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => reportHeight()) : null;
  observer?.observe(root);

  show(active);

  return {
    market,
    calcs,
    get active() {
      return active;
    },
    show,
    destroy() {
      observer?.disconnect();
      blocks.forEach((b) => b.destroy());
      root.textContent = "";
      root.classList.remove("fxm");
      delete root.dataset.theme;
      root.style.removeProperty("--fx-accent");
      root.style.removeProperty("--fx-on-accent");
    },
  };
}
