/**
 * The embeddable block and cement calculator.
 *
 * Plain DOM, no React: it loads inside an iframe on a publisher's page, often
 * on a phone, so it ships only the masonry engine and this form. Every figure
 * comes from `calculateMasonryTakeoff`, the same function the FRELUX masonry
 * calculator runs, so the widget and the site cannot disagree.
 */
import {
  calculateMasonryTakeoff,
  defaultLeafCountFor,
  resolveMarketMasonryConfig,
  type MasonryCalculationResult,
  type MasonryOpening,
} from "@/lib/estimation/masonry-standalone-engine";
import {
  EMBED_HEIGHT_MESSAGE,
  attributionUrl,
  resolveEmbedMarket,
} from "./embed-config";

type Unit = "m" | "ft";

/** Standard openings, stated on the form so nobody has to guess the deduction. */
const OPENINGS: Record<Unit, { door: [number, number]; window: [number, number] }> = {
  m: { door: [0.9, 2.1], window: [1.2, 1.2] },
  ft: { door: [3, 7], window: [4, 4] },
};

const IMPERIAL_MARKETS = new Set(["US"]);

export interface BlockCalculatorInput {
  market: string;
  unit: Unit;
  length: number;
  height: number;
  doors: number;
  windows: number;
  unitId?: string;
  wastePercent: number;
}

export type FieldError = { field: string; message: string };

/** Reads the form's numbers and says plainly which ones cannot be used. */
export function validateInput(raw: Record<string, string>): {
  errors: FieldError[];
  values: Omit<BlockCalculatorInput, "market" | "unit" | "unitId">;
} {
  const errors: FieldError[] = [];
  const read = (
    field: string,
    label: string,
    { min, max, integer, required }: { min: number; max: number; integer?: boolean; required?: boolean },
  ) => {
    const text = (raw[field] ?? "").trim();
    if (text === "") {
      if (required) errors.push({ field, message: `Enter the ${label}.` });
      return 0;
    }
    const value = Number(text.replace(",", "."));
    if (!Number.isFinite(value)) {
      errors.push({ field, message: `The ${label} must be a number.` });
      return 0;
    }
    if (integer && !Number.isInteger(value)) {
      errors.push({ field, message: `The ${label} must be a whole number.` });
      return 0;
    }
    if (value < min || value > max) {
      errors.push({
        field,
        message:
          min > 0 && value <= 0
            ? `The ${label} must be more than 0.`
            : `The ${label} must be between ${min} and ${max}.`,
      });
      return 0;
    }
    return value;
  };
  const length = read("length", "total wall length", { min: 0.01, max: 100000, required: true });
  const height = read("height", "wall height", { min: 0.01, max: 100, required: true });
  const doors = read("doors", "number of doors", { min: 0, max: 1000, integer: true });
  const windows = read("windows", "number of windows", { min: 0, max: 1000, integer: true });
  const wastePercent = read("waste", "waste allowance", { min: 0, max: 30 });
  return {
    errors,
    values: {
      length,
      height,
      doors,
      windows,
      wastePercent: (raw.waste ?? "").trim() === "" ? 5 : wastePercent,
    },
  };
}

/** The engine call the widget makes, exposed so tests can hold it to the engine. */
export function calculateBlocks(input: BlockCalculatorInput): MasonryCalculationResult {
  const market = resolveEmbedMarket(input.market);
  const sizes = OPENINGS[input.unit];
  const openings: MasonryOpening[] = [];
  if (input.doors > 0)
    openings.push({
      id: "doors",
      description: "Doors",
      widthM: sizes.door[0],
      heightM: sizes.door[1],
      quantity: input.doors,
    });
  if (input.windows > 0)
    openings.push({
      id: "windows",
      description: "Windows",
      widthM: sizes.window[0],
      heightM: sizes.window[1],
      quantity: input.windows,
    });
  return calculateMasonryTakeoff({
    marketCode: market,
    wallLengthM: input.length,
    wallHeightM: input.height,
    wallCount: 1,
    lengthUnit: input.unit,
    selectedUnitId: input.unitId,
    wastePercent: input.wastePercent,
    leafCount: defaultLeafCountFor(market),
    openings,
  });
}

const fmt = (value: number, digits = 2) =>
  value.toLocaleString("en", { maximumFractionDigits: digits });

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

export interface MountOptions {
  market?: string | null;
  /** Where to post the frame's height. Defaults to the parent window. */
  postTarget?: Pick<Window, "postMessage"> | null;
}

export function mountBlockCalculator(root: HTMLElement, options: MountOptions = {}) {
  const market = resolveEmbedMarket(options.market);
  const config = resolveMarketMasonryConfig(market);
  let unit: Unit = IMPERIAL_MARKETS.has(market) ? "ft" : "m";
  const leaves = defaultLeafCountFor(market);

  root.textContent = "";
  root.classList.add("fx");
  const heading = el("h1", { class: "fx-title" }, "Block and cement calculator");
  const intro = el(
    "p",
    { class: "fx-intro" },
    `Blocks, mortar cement and sand for a wall in ${config.countryName}, using the ${config.defaultUnit.name.replace(/\s*\(.*\)$/, "")} and ${config.cementBagWeightKg} kg cement bags.`,
  );

  const form = el("form", { class: "fx-form", novalidate: "" });
  const errorSummary = el("div", { class: "fx-errors", role: "alert", hidden: "" });

  const field = (
    name: string,
    label: string,
    attrs: Record<string, string>,
    hint?: string,
  ) => {
    const id = `fx-${name}`;
    const wrap = el("div", { class: "fx-field" });
    const lab = el("label", { for: id }, label);
    const input = el("input", {
      id,
      name,
      inputmode: "decimal",
      autocomplete: "off",
      ...attrs,
    });
    const describedBy: string[] = [];
    wrap.append(lab, input);
    if (hint) {
      const hintEl = el("p", { id: `${id}-hint`, class: "fx-hint" }, hint);
      wrap.append(hintEl);
      describedBy.push(hintEl.id);
    }
    const err = el("p", { id: `${id}-error`, class: "fx-error", hidden: "" });
    wrap.append(err);
    if (describedBy.length) input.setAttribute("aria-describedby", describedBy.join(" "));
    return { wrap, input, err, hintIds: describedBy };
  };

  const unitLabel = () => (unit === "ft" ? "ft" : "m");
  const unitSelectWrap = el("div", { class: "fx-field" });
  const unitSelect = el("select", { id: "fx-unit", name: "unit" });
  unitSelect.append(
    el("option", { value: "m" }, "Metres"),
    el("option", { value: "ft" }, "Feet"),
  );
  unitSelect.value = unit;
  unitSelectWrap.append(el("label", { for: "fx-unit" }, "Measure in"), unitSelect);

  const length = field("length", `Total wall length (${unitLabel()})`, { placeholder: unit === "ft" ? "e.g. 240" : "e.g. 73" }, "All the walls added up, each wall counted once.");
  const height = field("height", `Wall height (${unitLabel()})`, { placeholder: unit === "ft" ? "e.g. 10" : "e.g. 3" });
  const doors = field("doors", "Doors", { inputmode: "numeric", value: "0" });
  const windows = field("windows", "Windows", { inputmode: "numeric", value: "0" });
  const waste = field("waste", "Waste allowance (%)", { value: "5" });

  const openingHint = () => {
    const s = OPENINGS[unit];
    return `Each door is taken as ${s.door[0]} x ${s.door[1]} ${unitLabel()} and each window as ${s.window[0]} x ${s.window[1]} ${unitLabel()}.`;
  };
  const openingNote = el("p", { class: "fx-hint", id: "fx-openings-hint" }, openingHint());
  doors.input.setAttribute("aria-describedby", "fx-openings-hint");
  windows.input.setAttribute("aria-describedby", "fx-openings-hint");

  const blockWrap = el("div", { class: "fx-field" });
  const blockSelect = el("select", { id: "fx-block", name: "block" });
  for (const u of config.availableUnits)
    blockSelect.append(el("option", { value: u.id }, u.name));
  blockSelect.value = config.defaultUnit.id;
  blockWrap.append(el("label", { for: "fx-block" }, "Block or brick"), blockSelect);

  const row = el("div", { class: "fx-row" });
  row.append(doors.wrap, windows.wrap);
  const submit = el("button", { type: "submit", class: "fx-submit" }, "Calculate");
  form.append(
    errorSummary,
    unitSelectWrap,
    length.wrap,
    height.wrap,
    row,
    openingNote,
    blockWrap,
    waste.wrap,
    submit,
  );

  const results = el("section", { class: "fx-results", "aria-live": "polite", "aria-label": "Results" });
  const credit = el("p", { class: "fx-credit" });
  const creditLink = el(
    "a",
    { href: attributionUrl(market, "iframe"), target: "_blank", rel: "noopener" },
    "FRELUX",
  );
  credit.append("Calculator by ", creditLink, " · full takeoff, prices and plans");
  root.append(heading, intro, form, results, credit);

  const fields = { length, height, doors, windows, waste };

  const relabel = () => {
    length.wrap.querySelector("label")!.textContent = `Total wall length (${unitLabel()})`;
    height.wrap.querySelector("label")!.textContent = `Wall height (${unitLabel()})`;
    length.input.placeholder = unit === "ft" ? "e.g. 240" : "e.g. 73";
    height.input.placeholder = unit === "ft" ? "e.g. 10" : "e.g. 3";
    openingNote.textContent = openingHint();
  };
  unitSelect.addEventListener("change", () => {
    unit = unitSelect.value === "ft" ? "ft" : "m";
    relabel();
    results.textContent = "";
    reportHeight();
  });

  const showErrors = (errors: FieldError[]) => {
    for (const f of Object.values(fields)) {
      f.input.removeAttribute("aria-invalid");
      f.err.hidden = true;
      f.err.textContent = "";
      const ids = f.hintIds.length ? f.hintIds : f === doors || f === windows ? ["fx-openings-hint"] : [];
      if (ids.length) f.input.setAttribute("aria-describedby", ids.join(" "));
      else f.input.removeAttribute("aria-describedby");
    }
    errorSummary.textContent = "";
    errorSummary.hidden = errors.length === 0;
    if (!errors.length) return;
    errorSummary.append(el("p", {}, errors.length === 1 ? "Fix this to calculate:" : `Fix these ${errors.length} to calculate:`));
    const list = el("ul");
    for (const error of errors) {
      const f = fields[error.field as keyof typeof fields];
      if (f) {
        f.input.setAttribute("aria-invalid", "true");
        f.err.hidden = false;
        f.err.textContent = error.message;
        f.input.setAttribute(
          "aria-describedby",
          [f.err.id, ...(f.input.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean)].join(" "),
        );
      }
      const item = el("li");
      item.append(el("a", { href: `#fx-${error.field}` }, error.message));
      list.append(item);
    }
    errorSummary.append(list);
    fields[errors[0].field as keyof typeof fields]?.input.focus();
  };

  const render = (result: MasonryCalculationResult, waste: number) => {
    results.textContent = "";
    results.append(el("h2", {}, "You need"));
    const dl = el("dl", { class: "fx-list" });
    const add = (term: string, value: string, note?: string) => {
      const item = el("div", { class: "fx-item" });
      item.append(el("dt", {}, term), el("dd", {}, value));
      if (note) item.append(el("dd", { class: "fx-note" }, note));
      dl.append(item);
    };
    add(
      result.unit.name.replace(/\s*\(.*\)$/, ""),
      `${fmt(result.unitsRequiredGross, 0)}`,
      `${fmt(result.unitsPerM2Effective)} per m² of wall${leaves > 1 ? ` (${leaves} leaves)` : ""}, plus ${fmt(waste, 1)}% waste`,
    );
    add(
      `Cement (${result.cementBagWeightKg} kg bags)`,
      `${fmt(result.cementBagsRequired, 0)} bags`,
      `For ${result.unit.standardMixRatio} mortar`,
    );
    add("Sharp sand", `${fmt(result.sandVolumeM3)} m³`, `About ${fmt(result.sandWeightTonnes)} tonnes`);
    add("Wall area after openings", `${fmt(result.netWallAreaM2)} m²`, `${fmt(result.grossWallAreaM2)} m² less ${fmt(result.openingsAreaM2)} m² of doors and windows`);
    results.append(dl);
    for (const notice of result.notices)
      results.append(el("p", { class: "fx-notice" }, notice.message));
    results.append(
      el(
        "p",
        { class: "fx-fine" },
        "Mortar only: no concrete, lintels or plaster. Counts are rounded up to whole blocks and bags.",
      ),
    );
    reportHeight();
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const raw: Record<string, string> = {};
    for (const [name, f] of Object.entries(fields)) raw[name] = f.input.value;
    const { errors, values } = validateInput(raw);
    showErrors(errors);
    if (errors.length) {
      results.textContent = "";
      reportHeight();
      return;
    }
    const result = calculateBlocks({
      ...values,
      market,
      unit,
      unitId: blockSelect.value || undefined,
    });
    render(result, values.wastePercent);
  });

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
  let observer: ResizeObserver | null = null;
  if (typeof ResizeObserver !== "undefined") {
    observer = new ResizeObserver(() => reportHeight());
    observer.observe(root);
  }
  reportHeight();

  return {
    market,
    destroy() {
      observer?.disconnect();
      root.textContent = "";
    },
  };
}
